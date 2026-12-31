import { mkdir, readdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  MerchantRegistrySchema,
  OFFICIAL_REGIONS,
  RELAY_PROVIDERS,
  RelayRegistrySchema,
  SKUS,
  buildMerchantDirectorySlice,
  buildSummarySlice,
  computeMerchantDirectory,
  recomputeSkuMetrics,
  round2,
} from "@ferret/core";
import type {
  PriceHistorySlice,
  RelayProvider,
  SkuItem,
  SubscriptionQuote,
  SyncMetaSlice,
} from "@ferret/core";
import { fetchAcgFakaQuotes } from "../adapters/acgfaka.js";
import { fetchBigejiaQuotes, matchSubscriptionSku } from "../adapters/bigejia.js";
import { fetchCatfkQuotes } from "../adapters/catfk.js";
import { fetchDujiaoPublicQuotes } from "../adapters/dujiao.js";
import { applyFxRatesToRegions, fetchLiveFxRates } from "../adapters/fx-rate.js";
import { fetchJsonLdQuotes } from "../adapters/jsonld.js";
import { fetchAndValidateOpenFeedUrl, openFeedReportToQuotes } from "../adapters/openfeed.js";
import { fetchPublicCatalogQuotes } from "../adapters/public-catalog.js";
import { probeRelayEndpoint } from "../adapters/relay-probe.js";
import { fetchShop16688Quotes } from "../adapters/shop16688.js";
import { fetchWzypQuotes } from "../adapters/wzyp.js";
import { FerretSqliteStore } from "../db/sqlite.js";
import { appendAffParam } from "../security.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../../../..");
const externalDataDir = process.env.FERRET_DATA_DIR?.trim()
  ? path.resolve(process.env.FERRET_DATA_DIR.trim())
  : null;
const registryDir = externalDataDir
  ? path.join(externalDataDir, "registry")
  : path.join(repoRoot, "registry");
const slicesDir = externalDataDir
  ? path.join(externalDataDir, "slices")
  : path.join(repoRoot, "apps/web/data/slices");
const dbPath = path.join(repoRoot, "data/ferret.db");

async function readJsonSafe<T>(filePath: string): Promise<T | null> {
  try {
    const raw = await readFile(filePath, "utf8");
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

/**
 * Keeps up to `maxPerMerchant` lowest-price distinct offers per shop per SKU
 * so a single merchant catalog never crowds out other shops.
 */
function capQuotesPerMerchant(quotes: SubscriptionQuote[], maxPerMerchant = 3): SubscriptionQuote[] {
  const sorted = [...quotes].sort((a, b) => a.landedPriceCny - b.landedPriceCny);
  const perMerchant = new Map<string, number>();
  const seenTitles = new Set<string>();
  const picked: SubscriptionQuote[] = [];

  for (const q of sorted) {
    const dedupeKey = `${q.merchantId}:${q.title}:${q.rawPriceCny}`;
    if (seenTitles.has(dedupeKey)) continue;
    const count = perMerchant.get(q.merchantId) ?? 0;
    if (count >= maxPerMerchant) continue;
    seenTitles.add(dedupeKey);
    perMerchant.set(q.merchantId, count + 1);
    picked.push(q);
  }
  return picked;
}

async function main() {
  const startedAt = new Date().toISOString();
  const adapterSummary: SyncMetaSlice["adapterSummary"] = [];

  // 1. Live FX rates
  const fxStart = performance.now();
  const fx = await fetchLiveFxRates(5000);
  adapterSummary.push({
    sourceId: "fx-rates",
    adapter: "fx-rate",
    status: "ok",
    itemsCount: Object.keys(fx.usdToCurrency).length,
    latencyMs: Math.round(performance.now() - fxStart),
    note: `USD/CNY=${fx.usdCny} (${fx.source})`,
  });

  // 2. Load previous live quotes per merchant from existing slices (stale-while-revalidate fallback
  //    so transient HTTP 522 / timeout / cloud-IP hiccups never wipe out previously healthy shops)
  const prevQuotesByMerchant = new Map<string, SubscriptionQuote[]>();
  const prevSummary = await readJsonSafe<{ generatedAt?: string }>(
    path.join(slicesDir, "summary.json"),
  );
  const prevGeneratedAt = prevSummary?.generatedAt ?? startedAt;
  try {
    const existingFiles = await readdir(slicesDir);
    for (const f of existingFiles) {
      if (!f.startsWith("sku-") || !f.endsWith(".json")) continue;
      const slice = await readJsonSafe<SkuItem>(path.join(slicesDir, f));
      if (!slice || !Array.isArray(slice.quotes)) continue;
      for (const q of slice.quotes) {
        if (q.dataOrigin === "demo") continue;
        const arr = prevQuotesByMerchant.get(q.merchantId) ?? [];
        arr.push(q);
        prevQuotesByMerchant.set(q.merchantId, arr);
      }
    }
  } catch {
    // fresh build without previous slices
  }

  // Load community merchant registry & fetch enabled feeds concurrently
  // Throttle shop16688 separately (pool of 3) to avoid origin HTTP 522 connection storms
  const liveQuotesBySku = new Map<string, SubscriptionQuote[]>();
  const registryHints = new Map<
    string,
    { siteUrl?: string; note?: string; estimatedSales?: number; defaultFeeRate?: number }
  >();
  let liveMerchantsSynced = 0;

  const merchantRegRaw = await readJsonSafe(path.join(registryDir, "merchants.json"));
  const merchantReg = MerchantRegistrySchema.safeParse(merchantRegRaw);

  if (merchantReg.success) {
    type RegEntry = (typeof merchantReg.data.merchants)[number];
    const enabledGeneral: RegEntry[] = [];
    const enabled16688: RegEntry[] = [];
    for (const entry of merchantReg.data.merchants) {
      registryHints.set(entry.id, {
        siteUrl: entry.siteUrl,
        note: entry.note,
        estimatedSales: entry.estimatedSales,
        defaultFeeRate: entry.defaultFeeRate,
      });
      if (!entry.enabled) {
        adapterSummary.push({
          sourceId: entry.id,
          adapter: entry.adapter,
          status: "skipped",
          itemsCount: 0,
          latencyMs: 0,
          note: "registry 中未启用（enabled: false）",
        });
      } else if (entry.adapter === "shop16688") {
        enabled16688.push(entry);
      } else {
        enabledGeneral.push(entry);
      }
    }

    const runEntry = async (entry: (typeof merchantReg.data.merchants)[number]) => {
      const t0 = performance.now();
      let quotes: SubscriptionQuote[] = [];
      let ok = false;
      let note: string | undefined;

      if (entry.adapter === "openfeed") {
        const report = await fetchAndValidateOpenFeedUrl(entry.feedUrl, {
          fxUsdCny: fx.usdCny,
        });
        quotes = openFeedReportToQuotes(report, entry.estimatedSales, entry.affParam);
        ok = report.ok && quotes.length > 0;
        note = report.errors[0] || `解析 ${quotes.length} 条`;
      } else if (entry.adapter === "dujiao") {
        const res = await fetchDujiaoPublicQuotes(entry, { fxUsdCny: fx.usdCny });
        quotes = res.quotes;
        ok = res.ok && quotes.length > 0;
        note = res.note;
      } else if (entry.adapter === "acgfaka") {
        const res = await fetchAcgFakaQuotes(entry, { fxUsdCny: fx.usdCny });
        quotes = res.quotes;
        ok = res.ok && quotes.length > 0;
        note = res.note;
      } else if (entry.adapter === "shop16688") {
        const res = await fetchShop16688Quotes(entry, { fxUsdCny: fx.usdCny });
        quotes = res.quotes;
        ok = res.ok && quotes.length > 0;
        note = res.note;
      } else if (entry.adapter === "catfk") {
        const res = await fetchCatfkQuotes(entry, { fxUsdCny: fx.usdCny });
        quotes = res.quotes;
        ok = res.ok && quotes.length > 0;
        note = res.note;
      } else if (entry.adapter === "wzyp") {
        const res = await fetchWzypQuotes(entry, { fxUsdCny: fx.usdCny });
        quotes = res.quotes;
        ok = res.ok && quotes.length > 0;
        note = res.note;
      } else if (entry.adapter === "bigejia") {
        const res = await fetchBigejiaQuotes(entry, { fxUsdCny: fx.usdCny });
        quotes = res.quotes;
        ok = res.ok && quotes.length > 0;
        note = res.note;
      } else if (entry.adapter === "public-catalog") {
        const res = await fetchPublicCatalogQuotes(entry, { fxUsdCny: fx.usdCny });
        quotes = res.quotes;
        ok = res.ok && quotes.length > 0;
        note = res.note;
      } else if (entry.adapter === "jsonld") {
        const res = await fetchJsonLdQuotes(entry, { fxUsdCny: fx.usdCny });
        quotes = res.quotes;
        ok = res.ok && quotes.length > 0;
        note = res.note;
      }

      return { entry, quotes, ok, note, latencyMs: Math.round(performance.now() - t0) };
    };

    const runPool = async (entries: typeof enabledGeneral, concurrency: number) => {
      const out = [];
      for (let idx = 0; idx < entries.length; idx += concurrency) {
        const batch = entries.slice(idx, idx + concurrency);
        out.push(...(await Promise.all(batch.map(runEntry))));
      }
      return out;
    };

    const [generalResults, shop16688Results] = await Promise.all([
      runPool(enabledGeneral, 8),
      runPool(enabled16688, 3),
    ]);

    const validSkuIds = new Set(SKUS.map((s) => s.id));
    for (const { entry, quotes, ok, note, latencyMs } of [...generalResults, ...shop16688Results]) {
      if (ok) {
        liveMerchantsSynced += 1;
        for (const q of quotes) {
          const list = liveQuotesBySku.get(q.skuId) ?? [];
          list.push({ ...q, verifiedAt: startedAt });
          liveQuotesBySku.set(q.skuId, list);
        }
        adapterSummary.push({
          sourceId: entry.id,
          adapter: entry.adapter,
          status: "ok",
          itemsCount: quotes.length,
          latencyMs,
          note,
        });
      } else {
        const cached = (prevQuotesByMerchant.get(entry.id) ?? []).flatMap((q) => {
          const remapped = matchSubscriptionSku(q.title, { price: q.rawPriceCny });
          const nextSkuId = remapped && validSkuIds.has(remapped) ? remapped : q.skuId;
          if (remapped === null || !validSkuIds.has(nextSkuId)) return [];
          return [{ ...q, id: q.id.replace(/^live-/, "qt-"), skuId: nextSkuId }];
        });
        if (cached.length > 0) {
          liveMerchantsSynced += 1;
          for (const q of cached) {
            const list = liveQuotesBySku.get(q.skuId) ?? [];
            const verifiedAt = q.verifiedAt ?? prevGeneratedAt;
            list.push({
              ...q,
              verifiedAt,
              verifiedMinutesAgo: Math.max(
                1,
                Math.round((Date.parse(startedAt) - Date.parse(verifiedAt)) / 60000),
              ),
            });
            liveQuotesBySku.set(q.skuId, list);
          }
          adapterSummary.push({
            sourceId: entry.id,
            adapter: entry.adapter,
            status: "ok",
            itemsCount: cached.length,
            latencyMs,
            note: `${note || "源站波动"}（已保留上次有效缓存 ${cached.length} 条）`,
          });
        } else {
          adapterSummary.push({
            sourceId: entry.id,
            adapter: entry.adapter,
            status: "error",
            itemsCount: 0,
            latencyMs,
            note: note || "未解析到匹配商品",
          });
        }
      }
    }
  }

  // 3. Open SQLite store & probe enabled relays concurrently
  const store = new FerretSqliteStore(dbPath);
  const liveRelays: RelayProvider[] = [];
  let liveRelaysProbed = 0;

  const relayRegRaw = await readJsonSafe(path.join(registryDir, "relays.json"));
  const relayReg = RelayRegistrySchema.safeParse(relayRegRaw);

  if (relayReg.success) {
    const enabledRelays = relayReg.data.relays.filter((r) => r.enabled);
    for (const skipped of relayReg.data.relays.filter((r) => !r.enabled)) {
      adapterSummary.push({
        sourceId: skipped.id,
        adapter: "relay-probe",
        status: "skipped",
        itemsCount: 0,
        latencyMs: 0,
        note: "registry 中未启用（enabled: false）",
      });
    }

    const probeResults = await Promise.all(
      enabledRelays.map(async (entry) => ({
        entry,
        outcome: await probeRelayEndpoint(entry),
      })),
    );

    for (const { entry, outcome } of probeResults) {
      store.recordRelayProbe(outcome);
      const stats24h = store.getRelay24hStats(entry.id);
      liveRelaysProbed += 1;

      const effectiveCnyPerUsd = outcome.detectedCnyPerUsd ?? entry.cnyPerOfficialUsd;
      const ratio = round2(effectiveCnyPerUsd / fx.usdCny);
      const provider: RelayProvider = {
        id: entry.id,
        name: entry.name,
        siteUrl: appendAffParam(entry.siteUrl, entry.affParam),
        tier: entry.tier,
        cnyPerOfficialUsd: effectiveCnyPerUsd,
        officialRatioLabel: `${ratio.toFixed(2)}x 官方`,
        gptCnyPerUsd: outcome.gptCnyPerUsd,
        claudeCnyPerUsd: outcome.claudeCnyPerUsd,
        geminiCnyPerUsd: outcome.geminiCnyPerUsd,
        ttftMs: outcome.ttftMs,
        uptime24h: stats24h.samples > 0 ? stats24h.uptime24h : outcome.ok ? 100 : 0,
        models:
          outcome.detectedModels && outcome.detectedModels.length > 0
            ? outcome.detectedModels
            : entry.models,
        paymentMethods: entry.paymentMethods,
        verifiedMinutesAgo: 1,
        dataOrigin: "live",
        tags: [
          {
            code: outcome.ok ? "probe_ok" : "probe_warn",
            label: outcome.ok ? "实时探活在线" : "探活波动",
            tone: outcome.ok ? "safe" : "warn",
          },
          {
            code: "public_pricing",
            label: "公开 /api/pricing",
            tone: "neutral",
          },
        ],
        note: entry.note || outcome.note || "实时探活节点",
      };

      liveRelays.push(provider);
      adapterSummary.push({
        sourceId: entry.id,
        adapter: "relay-probe",
        status: outcome.ok ? "ok" : "error",
        itemsCount: provider.models.length,
        latencyMs: outcome.ttftMs,
        note: outcome.note,
      });
    }
  }

  // Replace demo relays completely when live relays are available
  const mergedRelays: RelayProvider[] =
    liveRelays.length > 0
      ? liveRelays.sort((a, b) => a.cnyPerOfficialUsd - b.cnyPerOfficialUsd)
      : RELAY_PROVIDERS.map((r) => ({ ...r, dataOrigin: "demo" as const }));

  // 4. Two-pass hydration: 100% real verified quotes only (zero fake example.com seeds)
  let skusWithLiveQuotes = 0;
  const pass1Skus: SkuItem[] = SKUS.map((seedSku) => {
    const rawLive = liveQuotesBySku.get(seedSku.id) ?? [];
    const liveQuotes = capQuotesPerMerchant(rawLive, 4);
    if (liveQuotes.length > 0) skusWithLiveQuotes += 1;

    return recomputeSkuMetrics(
      {
        id: seedSku.id,
        brand: seedSku.brand,
        brandName: seedSku.brandName,
        categoryGroup: seedSku.categoryGroup,
        subGroup: seedSku.subGroup,
        form: seedSku.form,
        name: seedSku.name,
        shortName: seedSku.shortName,
        subtitle: seedSku.subtitle,
        officialUsd: seedSku.officialUsd,
        lowRegionNote: seedSku.lowRegionNote,
        resetPlatformRef: seedSku.resetPlatformRef,
        billingCycle: seedSku.billingCycle,
        badge: seedSku.badge,
        quotes: liveQuotes,
      },
      fx.usdCny,
    );
  });

  // Compute transparent A/B/C/D public-signal grades and re-score SKUs
  const { gradeByMerchantId } = computeMerchantDirectory(pass1Skus, registryHints);
  const hydratedSkus: SkuItem[] = pass1Skus.map((sku) =>
    recomputeSkuMetrics(
      {
        id: sku.id,
        brand: sku.brand,
        brandName: sku.brandName,
        categoryGroup: sku.categoryGroup,
        subGroup: sku.subGroup,
        form: sku.form,
        name: sku.name,
        shortName: sku.shortName,
        subtitle: sku.subtitle,
        officialUsd: sku.officialUsd,
        lowRegionNote: sku.lowRegionNote,
        resetPlatformRef: sku.resetPlatformRef,
        billingCycle: sku.billingCycle,
        badge: sku.badge,
        quotes: sku.quotes,
      },
      fx.usdCny,
      undefined,
      gradeByMerchantId,
    ),
  );

  // 5. Persist into SQLite & append today's observed prices to the history slice
  store.upsertCatalogSnapshot(hydratedSkus, mergedRelays, startedAt);
  store.recordSyncRun({
    generatedAt: startedAt,
    fxUsdCny: fx.usdCny,
    fxSource: fx.source,
    liveMerchants: liveMerchantsSynced,
    liveRelays: liveRelaysProbed,
  });

  const prevHistory = await readJsonSafe<PriceHistorySlice>(
    path.join(slicesDir, "price-history.json"),
  );
  const today = startedAt.slice(0, 10);
  const history: PriceHistorySlice = { generatedAt: startedAt, skus: {} };
  const finalSkus: SkuItem[] = hydratedSkus.map((sku) => {
    const points = (prevHistory?.skus[sku.id] ?? []).filter((p) => p.date !== today);
    if (sku.quotes.length > 0) {
      points.push({
        date: today,
        minCny: sku.minLandedCny,
        safeMinCny: sku.minSafeLandedCny,
        medianCny: sku.medianLandedCny,
      });
    }
    if (points.length > 0) history.skus[sku.id] = points.slice(-90);
    return { ...sku, priceHistory30d: points.slice(-30) };
  });
  store.close();

  // 6. Apply live FX to Official Regions & write static JSON slices
  const updatedRegions = applyFxRatesToRegions(OFFICIAL_REGIONS, fx);
  const summary = buildSummarySlice(finalSkus, mergedRelays, fx.usdCny);
  const merchantDirectory = buildMerchantDirectorySlice(finalSkus, registryHints);
  const syncMeta: SyncMetaSlice = {
    generatedAt: summary.generatedAt,
    fxUsdCny: fx.usdCny,
    fxSource: fx.source,
    liveMerchantsSynced,
    liveRelaysProbed,
    sqliteDbPath: "data/ferret.db",
    adapterSummary,
  };

  await mkdir(slicesDir, { recursive: true });
  // Remove stale orphan sku-*.json slices not in canonical SKUS
  const validSkuFiles = new Set(finalSkus.map((s) => `sku-${s.id}.json`));
  const existingFiles = await readdir(slicesDir).catch(() => [] as string[]);
  for (const f of existingFiles) {
    if (f.startsWith("sku-") && f.endsWith(".json") && !validSkuFiles.has(f)) {
      await unlink(path.join(slicesDir, f)).catch(() => {});
    }
  }

  await writeFile(path.join(slicesDir, "summary.json"), JSON.stringify(summary, null, 2), "utf8");
  await writeFile(path.join(slicesDir, "price-history.json"), JSON.stringify(history), "utf8");
  await writeFile(
    path.join(slicesDir, "merchants.json"),
    JSON.stringify(merchantDirectory, null, 2),
    "utf8",
  );
  await writeFile(
    path.join(slicesDir, "relays.json"),
    JSON.stringify({ generatedAt: summary.generatedAt, items: mergedRelays }, null, 2),
    "utf8",
  );
  await writeFile(
    path.join(slicesDir, "regions.json"),
    JSON.stringify({ generatedAt: summary.generatedAt, items: updatedRegions }, null, 2),
    "utf8",
  );
  await writeFile(path.join(slicesDir, "sync-meta.json"), JSON.stringify(syncMeta, null, 2), "utf8");

  for (const sku of finalSkus) {
    await writeFile(path.join(slicesDir, `sku-${sku.id}.json`), JSON.stringify(sku, null, 2), "utf8");
  }

  console.log(
    `[ferret:sync] OK | FX USD/CNY=${fx.usdCny} (${fx.source}) | SKUs=${finalSkus.length} (live=${skusWithLiveQuotes}) | Quotes=${summary.totalQuotesCount ?? 0} (baitFiltered=${summary.filteredBaitTotal ?? 0}) | Shops=${merchantDirectory.totalMerchants} (A:${merchantDirectory.gradeCounts.A} B:${merchantDirectory.gradeCounts.B} C:${merchantDirectory.gradeCounts.C} D:${merchantDirectory.gradeCounts.D}) | Relays=${mergedRelays.length} (live=${liveRelaysProbed}) | LiveFeeds=${liveMerchantsSynced}`,
  );
}

main().catch((err) => {
  console.error("[ferret:sync] Fatal:", err);
  process.exit(1);
});
