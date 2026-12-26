import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  MerchantRegistrySchema,
  OFFICIAL_REGIONS,
  RELAY_PROVIDERS,
  RelayRegistrySchema,
  SKUS,
  buildSummarySlice,
  recomputeSkuMetrics,
  round2,
} from "@ferret/core";
import type { RelayProvider, SkuItem, SubscriptionQuote, SyncMetaSlice } from "@ferret/core";
import { fetchBigejiaQuotes } from "../adapters/bigejia.js";
import { fetchDujiaoPublicQuotes } from "../adapters/dujiao.js";
import { applyFxRatesToRegions, fetchLiveFxRates } from "../adapters/fx-rate.js";
import { fetchJsonLdQuotes } from "../adapters/jsonld.js";
import { fetchAndValidateOpenFeedUrl, openFeedReportToQuotes } from "../adapters/openfeed.js";
import { fetchPublicCatalogQuotes } from "../adapters/public-catalog.js";
import { probeRelayEndpoint } from "../adapters/relay-probe.js";
import { FerretSqliteStore } from "../db/sqlite.js";
import { appendAffParam } from "../security.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../../../..");
const slicesDir = path.join(repoRoot, "apps/web/public/slices");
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

  // 2. Load community merchant registry & fetch enabled feeds concurrently
  const liveQuotesBySku = new Map<string, SubscriptionQuote[]>();
  let liveMerchantsSynced = 0;

  const merchantRegRaw = await readJsonSafe(path.join(repoRoot, "registry/merchants.json"));
  const merchantReg = MerchantRegistrySchema.safeParse(merchantRegRaw);

  if (merchantReg.success) {
    for (const entry of merchantReg.data.merchants) {
      if (!entry.enabled) {
        adapterSummary.push({
          sourceId: entry.id,
          adapter: entry.adapter,
          status: "skipped",
          itemsCount: 0,
          latencyMs: 0,
          note: "registry 中未启用（enabled: false）",
        });
        continue;
      }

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

      if (ok) {
        liveMerchantsSynced += 1;
        for (const q of quotes) {
          const list = liveQuotesBySku.get(q.skuId) ?? [];
          list.push(q);
          liveQuotesBySku.set(q.skuId, list);
        }
        adapterSummary.push({
          sourceId: entry.id,
          adapter: entry.adapter,
          status: "ok",
          itemsCount: quotes.length,
          latencyMs: Math.round(performance.now() - t0),
          note,
        });
      } else {
        adapterSummary.push({
          sourceId: entry.id,
          adapter: entry.adapter,
          status: "error",
          itemsCount: 0,
          latencyMs: Math.round(performance.now() - t0),
          note: note || "未解析到匹配商品",
        });
      }
    }
  }

  // 3. Open SQLite store & probe enabled relays concurrently
  const store = new FerretSqliteStore(dbPath);
  const liveRelays: RelayProvider[] = [];
  let liveRelaysProbed = 0;

  const relayRegRaw = await readJsonSafe(path.join(repoRoot, "registry/relays.json"));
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

  // 4. Recompute SKUs: live quotes REPLACE demo quotes on any SKU with live coverage
  let skusWithLiveQuotes = 0;
  const hydratedSkus: SkuItem[] = SKUS.map((seedSku) => {
    const rawLive = liveQuotesBySku.get(seedSku.id) ?? [];
    const liveQuotes = capQuotesPerMerchant(rawLive, 3);
    const hasLive = liveQuotes.length > 0;
    if (hasLive) skusWithLiveQuotes += 1;

    const chosenQuotes: SubscriptionQuote[] = hasLive
      ? liveQuotes
      : seedSku.quotes.map((q) => ({ ...q, dataOrigin: "demo" as const }));

    return recomputeSkuMetrics(
      {
        id: seedSku.id,
        brand: seedSku.brand,
        brandName: seedSku.brandName,
        categoryGroup: seedSku.categoryGroup,
        subGroup: seedSku.subGroup,
        name: seedSku.name,
        shortName: seedSku.shortName,
        subtitle: seedSku.subtitle,
        officialUsd: seedSku.officialUsd,
        lowRegionNote: seedSku.lowRegionNote,
        resetPlatformRef: seedSku.resetPlatformRef,
        billingCycle: seedSku.billingCycle,
        badge: seedSku.badge,
        quotes: chosenQuotes,
      },
      fx.usdCny,
    );
  });

  // 5. Persist into SQLite & load canonical 30d history back
  store.upsertCatalogSnapshot(hydratedSkus, mergedRelays, startedAt);
  store.recordSyncRun({
    generatedAt: startedAt,
    fxUsdCny: fx.usdCny,
    fxSource: fx.source,
    liveMerchants: liveMerchantsSynced,
    liveRelays: liveRelaysProbed,
  });

  const finalSkus: SkuItem[] = hydratedSkus.map((sku) => ({
    ...sku,
    priceHistory30d: store.getPriceHistory30d(sku.id),
  }));
  store.close();

  // 6. Apply live FX to Official Regions & write static JSON slices
  const updatedRegions = applyFxRatesToRegions(OFFICIAL_REGIONS, fx);
  const summary = buildSummarySlice(finalSkus, mergedRelays, fx.usdCny);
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
  await writeFile(path.join(slicesDir, "summary.json"), JSON.stringify(summary, null, 2), "utf8");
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
    `[ferret:sync] OK | FX USD/CNY=${fx.usdCny} (${fx.source}) | SKUs=${finalSkus.length} (live=${skusWithLiveQuotes}) | Relays=${mergedRelays.length} (live=${liveRelaysProbed}) | LiveFeeds=${liveMerchantsSynced} | DB=data/ferret.db | Slices=${finalSkus.length + 4}`,
  );
}

main().catch((err) => {
  console.error("[ferret:sync] Fatal:", err);
  process.exit(1);
});
