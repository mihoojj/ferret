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

interface PublicCatalogItem {
  uid?: string;
  shopId?: string;
  shopName?: string;
  shopShortName?: string;
  shopUrl?: string;
  buyerUrl?: string;
  title?: string;
  price?: number | string;
  stockStatus?: string;
  stockCount?: number;
  onSale?: boolean;
  brand?: string | null;
  plan?: string | null;
  fulfillment?: string | null;
  warranty?: string | null;
  warrantyTier?: string | null;
}

const BRAND_QUERIES = [
  "openai",
  "claude",
  "gemini",
  "grok",
  "coding",
  "muse",
  "video",
  "api",
  "mail",
  "sms",
];

/**
 * Clean MIT adapter for structured public merchant catalog JSON APIs
 * (such as `compare.mengzeshop.com/api/items` openly published by 梦泽AI & Muse海贼团).
 */
export async function fetchPublicCatalogQuotes(
  entry: MerchantRegistryEntry,
  options: { timeoutMs?: number; fxUsdCny?: number } = {},
): Promise<{ ok: boolean; quotes: SubscriptionQuote[]; note?: string }> {
  const { timeoutMs = 9000, fxUsdCny = DEFAULT_USD_CNY_RATE } = options;

  let baseUrl: URL;
  try {
    baseUrl = assertSafePublicUrl(entry.feedUrl);
  } catch (err) {
    return { ok: false, quotes: [], note: err instanceof Error ? err.message : "Invalid URL" };
  }

  const allItems: PublicCatalogItem[] = [];
  const seenUids = new Set<string>();

  try {
    const requests = BRAND_QUERIES.map(async (brand) => {
      const url = new URL(baseUrl.toString());
      url.searchParams.set("brand", brand);
      url.searchParams.set("pageSize", brand === "openai" ? "100" : "50");
      url.searchParams.set("compact", "0");
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const res = await fetch(url.toString(), {
          headers: {
            Accept: "application/json",
            "User-Agent": "FerretPriceBot/0.1 (+https://github.com/mihoojj/ferret; MIT)",
          },
          signal: controller.signal,
        });
        if (!res.ok) return [] as PublicCatalogItem[];
        const json = (await res.json()) as { items?: PublicCatalogItem[] };
        return Array.isArray(json?.items) ? json.items : [];
      } catch {
        return [] as PublicCatalogItem[];
      } finally {
        clearTimeout(timer);
      }
    });

    const batches = await Promise.all(requests);
    for (const batch of batches) {
      for (const item of batch) {
        const key = String(item.uid || item.buyerUrl || item.title || "");
        if (!key || seenUids.has(key)) continue;
        seenUids.add(key);
        allItems.push(item);
      }
    }

    const quotes: SubscriptionQuote[] = [];
    for (let i = 0; i < allItems.length; i += 1) {
      const it = allItems[i]!;
      if (it.onSale === false) continue;
      const title = String(it.title ?? "").trim();
      const price = Number(it.price ?? 0);
      const stock = Math.max(0, Math.floor(Number(it.stockCount ?? 0)));
      if (!title || !Number.isFinite(price) || price <= 0 || stock <= 0) continue;

      const skuId = matchSubscriptionSku(title, {
        brand: it.brand,
        plan: it.plan,
        fulfillment: it.fulfillment,
        price,
      });
      if (!skuId) continue;
      const sku = SKU_MAP.get(skuId);
      if (!sku) continue;

      if (/2个月|3个月|半年|年卡|12个月/.test(title) && sku.billingCycle === "月付") continue;

      const shopLabel = it.shopShortName || entry.name;
      const merchantId = `${entry.id}-${(it.shopId || "shop").toLowerCase()}`;
      const platform =
        it.shopId === "liandong" ? "链动小铺" : it.shopId === "16688" ? "16688发卡" : "公开目录";
      const platformFeeRate =
        it.shopId === "16688" ? 0.028 : it.shopId === "liandong" ? 0.03 : entry.defaultFeeRate;

      const landedPriceCny = calculateLandedPrice(price, platformFeeRate);
      const usdtPrice = convertToUsdt(landedPriceCny, fxUsdCny);
      const inferred = inferQuoteMetadata(title);
      const analysis = analyzeQuotePitfalls({
        title,
        landedPriceCny,
        medianLandedCny: sku.medianLandedCny,
      });

      const rawUrl = it.buyerUrl || it.shopUrl || entry.siteUrl;

      quotes.push({
        id: `live-cat-${merchantId}-${skuId}-${i}`,
        skuId,
        merchantId,
        merchantName: shopLabel,
        merchantPlatform: platform,
        merchantSales: entry.estimatedSales,
        merchantUrl: appendAffParam(rawUrl, entry.affParam),
        title,
        rawPriceCny: price,
        paymentFeeRate: platformFeeRate,
        landedPriceCny,
        usdtPrice,
        stock,
        verifiedMinutesAgo: 1,
        deliveryType: inferred.deliveryType,
        warrantyLabel: it.warranty || inferred.warrantyLabel,
        requiresPassword: analysis.requiresPassword,
        firstLoginOnly: analysis.firstLoginOnly,
        isAnomalyLow: analysis.isAnomalyLow,
        dataOrigin: "live",
        tags: analysis.tags,
      });
    }

    return { ok: quotes.length > 0, quotes, note: `同步 ${quotes.length} 条真实在售报价` };
  } catch (err) {
    return {
      ok: false,
      quotes: [],
      note: err instanceof Error ? err.message : "抓取失败",
    };
  }
}
