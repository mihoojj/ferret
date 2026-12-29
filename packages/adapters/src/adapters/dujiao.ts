import {
  DEFAULT_USD_CNY_RATE,
  SKUS,
  analyzeQuotePitfalls,
  calculateLandedPrice,
  convertToUsdt,
  inferQuoteMetadata,
} from "@ferret/core";
import type { MerchantRegistryEntry, SubscriptionQuote } from "@ferret/core";
import { appendAffParam, assertSafePublicUrl } from "../security.js";
import { matchSubscriptionSku } from "./bigejia.js";

const SKU_MAP = new Map(SKUS.map((s) => [s.id, s]));

interface DujiaoSkuRow {
  id?: string | number;
  sku_code?: string;
  spec_values?: Record<string, string> | null;
  price_amount?: number | string;
  manual_stock_total?: number;
  auto_stock_available?: number;
  stock_status?: string;
  is_sold_out?: boolean;
  is_active?: boolean;
}

interface DujiaoRawProduct {
  id?: string | number;
  slug?: string;
  title?: string | Record<string, string>;
  name?: string | Record<string, string>;
  price?: number | string;
  price_amount?: number | string;
  stock?: number | string;
  in_stock?: number | string;
  manual_stock_available?: number;
  auto_stock_available?: number;
  stock_status?: string;
  is_sold_out?: boolean;
  url?: string;
  category?: { slug?: string; name?: string | Record<string, string> };
  skus?: DujiaoSkuRow[];
}

interface DujiaoCategoryRow {
  id: number | string;
  slug?: string;
  name?: string | Record<string, string>;
}

function readLocalizedText(val: string | Record<string, string> | undefined): string {
  if (!val) return "";
  if (typeof val === "string") return val.trim();
  return String(val["zh-CN"] || val["zh-TW"] || val["en-US"] || Object.values(val)[0] || "").trim();
}

function extractDujiaoList(payload: unknown): DujiaoRawProduct[] {
  if (Array.isArray(payload)) return payload as DujiaoRawProduct[];
  if (payload && typeof payload === "object") {
    const obj = payload as Record<string, unknown>;
    if (Array.isArray(obj.data)) return obj.data as DujiaoRawProduct[];
    if (obj.data && typeof obj.data === "object") {
      const inner = obj.data as Record<string, unknown>;
      if (Array.isArray(inner.items)) return inner.items as DujiaoRawProduct[];
      if (Array.isArray(inner.list)) return inner.list as DujiaoRawProduct[];
      if (Array.isArray(inner.products)) return inner.products as DujiaoRawProduct[];
    }
    if (Array.isArray(obj.items)) return obj.items as DujiaoRawProduct[];
    if (Array.isArray(obj.products)) return obj.products as DujiaoRawProduct[];
  }
  return [];
}

/**
 * Clean MIT public storefront adapter for Dujiao-next / Dujiao public JSON endpoints.
 * Supports localized `{ "zh-CN": "..." }` titles and `skus[]` pricing.
 */
export async function fetchDujiaoPublicQuotes(
  entry: MerchantRegistryEntry,
  options: { timeoutMs?: number; fxUsdCny?: number } = {},
): Promise<{ ok: boolean; quotes: SubscriptionQuote[]; note?: string }> {
  const { timeoutMs = 8000, fxUsdCny = DEFAULT_USD_CNY_RATE } = options;

  let safeUrl: URL;
  try {
    safeUrl = assertSafePublicUrl(entry.feedUrl);
  } catch (err) {
    return { ok: false, quotes: [], note: err instanceof Error ? err.message : "Invalid URL" };
  }

  const headers = {
    Accept: "application/json",
    "User-Agent": "FerretPriceBot/0.2 (+https://github.com/mihoojj/ferret; AGPL-3.0)",
  };

  try {
    const rawItems: DujiaoRawProduct[] = [];
    const seenIds = new Set<string>();
    const origin = safeUrl.origin;

    const pushBatch = (list: DujiaoRawProduct[]) => {
      for (const item of list) {
        const key = String(item.id ?? item.slug ?? Math.random());
        if (seenIds.has(key)) continue;
        seenIds.add(key);
        rawItems.push(item);
      }
    };

    if (entry.categoryFilter) {
      const catRe = new RegExp(entry.categoryFilter, "i");
      const catRes = await fetch(`${origin}/api/v1/public/categories`, {
        headers,
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (catRes.ok) {
        const catJson = (await catRes.json()) as { data?: DujiaoCategoryRow[] };
        const cats = (Array.isArray(catJson?.data) ? catJson.data : []).filter((c) => {
          const text = `${c.slug || ""} ${readLocalizedText(c.name)}`;
          return catRe.test(text);
        });
        const CONCURRENCY = 6;
        const targetCats = cats.slice(0, 32);
        for (let i = 0; i < targetCats.length; i += CONCURRENCY) {
          const batch = targetCats.slice(i, i + CONCURRENCY);
          const pages = await Promise.all(
            batch.map(async (c) => {
              try {
                const u = new URL(safeUrl.toString());
                u.searchParams.set("category_id", String(c.id));
                u.searchParams.set("page", "1");
                u.searchParams.set("page_size", "100");
                const r = await fetch(u.toString(), { headers, signal: AbortSignal.timeout(timeoutMs) });
                if (!r.ok) return [];
                return extractDujiaoList(await r.json());
              } catch {
                return [];
              }
            }),
          );
          for (const p of pages) pushBatch(p);
        }
      }
    } else {
      const maxPages = entry.maxPages ?? 4;
      for (let page = 1; page <= maxPages; page += 1) {
        const u = new URL(safeUrl.toString());
        u.searchParams.set("page", String(page));
        u.searchParams.set("page_size", "100");
        const res = await fetch(u.toString(), {
          headers,
          signal: AbortSignal.timeout(timeoutMs),
        });
        if (page === 1 && (res.status === 403 || res.status === 429 || res.status === 503)) {
          return {
            ok: false,
            quotes: [],
            note: `站点返回 HTTP ${res.status}（受限或频率限制），已按合规原则跳过`,
          };
        }
        if (!res.ok) {
          if (page === 1) return { ok: false, quotes: [], note: `HTTP ${res.status}` };
          break;
        }
        const payload = (await res.json()) as {
          pagination?: { total?: number; total_page?: number; page_size?: number };
        };
        const batch = extractDujiaoList(payload);
        pushBatch(batch);
        const totalPages = Number(payload?.pagination?.total_page ?? 0);
        if (batch.length < 100 || (totalPages > 0 && page >= totalPages)) break;
      }
    }

    const quotes: SubscriptionQuote[] = [];

    for (let i = 0; i < rawItems.length; i += 1) {
      const item = rawItems[i]!;
      const baseTitle = readLocalizedText(item.title) || readLocalizedText(item.name);
      if (!baseTitle) continue;
      const catHint = `${item.category?.slug || ""} ${readLocalizedText(item.category?.name)}`;

      const activeSkus =
        Array.isArray(item.skus) && item.skus.length > 0
          ? item.skus.filter((s) => s.is_active !== false)
          : [null];

      for (let j = 0; j < activeSkus.length; j += 1) {
        const skuRow = activeSkus[j];
        const soldOut = Boolean(item.is_sold_out || skuRow?.is_sold_out);
        const specSuffix =
          skuRow?.spec_values && typeof skuRow.spec_values === "object"
            ? Object.values(skuRow.spec_values).filter(Boolean).join(" / ")
            : "";
        const title = specSuffix ? `${baseTitle} [${specSuffix}]` : baseTitle;
        const price = Number(skuRow?.price_amount ?? item.price ?? item.price_amount ?? 0);
        if (!Number.isFinite(price) || price <= 0) continue;

        const unlimited =
          skuRow?.stock_status === "unlimited" ||
          item.stock_status === "unlimited" ||
          skuRow?.manual_stock_total === -1 ||
          item.manual_stock_available === -1;

        const rawStock = soldOut
          ? 0
          : unlimited
            ? 99
            : Math.max(
                0,
                Math.floor(
                  Number(
                    skuRow?.auto_stock_available ??
                      skuRow?.manual_stock_total ??
                      item.stock ??
                      item.in_stock ??
                      (Math.max(0, Number(item.manual_stock_available ?? 0)) +
                        Math.max(0, Number(item.auto_stock_available ?? 0))),
                  ),
                ),
              );

        const skuId = matchSubscriptionSku(title, { brand: catHint, price });
        if (!skuId) continue;
        const sku = SKU_MAP.get(skuId);
        if (!sku) continue;

        const landedPriceCny = calculateLandedPrice(price, entry.defaultFeeRate);
        const usdtPrice = convertToUsdt(landedPriceCny, fxUsdCny);
        const inferred = inferQuoteMetadata(title);
        const analysis = analyzeQuotePitfalls({
          title,
          landedPriceCny,
          medianLandedCny: sku.medianLandedCny,
        });

        const rawBuyUrl = item.url
          ? new URL(item.url, entry.siteUrl).toString()
          : item.slug
            ? new URL(`/products/${item.slug}`, entry.siteUrl).toString()
            : entry.siteUrl;
        const buyUrl = appendAffParam(rawBuyUrl, entry.affParam);

        quotes.push({
          id: `live-dj-${entry.id}-${skuId}-${item.id ?? i}-${skuRow?.id ?? j}`,
          skuId,
          merchantId: entry.id,
          merchantName: entry.name,
          merchantPlatform: "独角数卡",
          merchantSales: entry.estimatedSales,
          merchantUrl: buyUrl,
          title,
          rawPriceCny: price,
          paymentFeeRate: entry.defaultFeeRate,
          landedPriceCny,
          usdtPrice,
          stock: rawStock,
          verifiedMinutesAgo: 1,
          deliveryType: inferred.deliveryType,
          warrantyLabel: inferred.warrantyLabel,
          requiresPassword: analysis.requiresPassword,
          firstLoginOnly: analysis.firstLoginOnly,
          isAnomalyLow: analysis.isAnomalyLow,
          dataOrigin: "live",
          tags: analysis.tags,
        });
      }
    }

    return {
      ok: quotes.length > 0,
      quotes,
      note: `读取 ${rawItems.length} 件商品，匹配 ${quotes.length} 条报价`,
    };
  } catch (err) {
    return {
      ok: false,
      quotes: [],
      note: err instanceof Error ? err.message : "抓取失败",
    };
  }
}
