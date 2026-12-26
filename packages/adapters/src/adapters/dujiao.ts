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
  price_amount?: number | string;
  manual_stock_total?: number;
  auto_stock_available?: number;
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
  is_sold_out?: boolean;
  url?: string;
  skus?: DujiaoSkuRow[];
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
  const { timeoutMs = 7000, fxUsdCny = DEFAULT_USD_CNY_RATE } = options;

  let safeUrl: URL;
  try {
    safeUrl = assertSafePublicUrl(entry.feedUrl);
  } catch (err) {
    return { ok: false, quotes: [], note: err instanceof Error ? err.message : "Invalid URL" };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(safeUrl.toString(), {
      headers: {
        Accept: "application/json",
        "User-Agent": "FerretPriceBot/0.1 (+https://github.com/mihoojj/ferret; MIT)",
      },
      signal: controller.signal,
    });

    if (res.status === 403 || res.status === 429 || res.status === 503) {
      return {
        ok: false,
        quotes: [],
        note: `站点返回 HTTP ${res.status}（受限或频率限制），已按合规原则跳过`,
      };
    }

    if (!res.ok) {
      return { ok: false, quotes: [], note: `HTTP ${res.status}` };
    }

    const payload = (await res.json()) as unknown;
    const rawItems = extractDujiaoList(payload);
    const quotes: SubscriptionQuote[] = [];

    for (let i = 0; i < rawItems.length; i += 1) {
      const item = rawItems[i]!;
      if (item.is_sold_out) continue;

      const title = readLocalizedText(item.title) || readLocalizedText(item.name);
      const firstActiveSku = item.skus?.find((s) => s.is_active !== false && !s.is_sold_out);
      const price = Number(
        item.price ?? item.price_amount ?? firstActiveSku?.price_amount ?? 0,
      );
      const stock = Math.max(
        0,
        Math.floor(
          Number(
            item.stock ??
              item.in_stock ??
              (Number(item.manual_stock_available ?? 0) + Number(item.auto_stock_available ?? 0)),
          ),
        ),
      );
      if (!title || !Number.isFinite(price) || price <= 0) continue;

      const skuId = matchSubscriptionSku(title);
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
        id: `live-dj-${entry.id}-${skuId}-${item.id ?? i}`,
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
        stock,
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

    return { ok: true, quotes, note: `解析到 ${quotes.length} 条匹配报价` };
  } catch (err) {
    return {
      ok: false,
      quotes: [],
      note: err instanceof Error ? err.message : "抓取失败",
    };
  } finally {
    clearTimeout(timer);
  }
}
