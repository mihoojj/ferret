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

interface Shop16688Item {
  goods_no?: string;
  name?: string;
  price?: number | string;
  stock_available_quantity?: number | string;
  stock_available_status?: string;
  delivery_method?: string;
}

function extractShopNo(entry: MerchantRegistryEntry): string | null {
  try {
    const feed = new URL(entry.feedUrl);
    const q = feed.searchParams.get("shop_no") || feed.searchParams.get("code");
    if (q && q.trim()) return q.trim();
  } catch {
    // ignore
  }
  const match = entry.siteUrl.match(/\/shop\/([A-Za-z0-9_.-]+)/i);
  return match?.[1] ?? null;
}

function parse16688Stock(item: Shop16688Item): number {
  const status = String(item.stock_available_status ?? "").toLowerCase().trim();
  if (status === "out") return 0;
  const qty = Number(item.stock_available_quantity ?? 0);
  if (Number.isFinite(qty) && qty > 0) return Math.floor(qty);
  if (status === "high" || status === "sufficient") return 50;
  if (status === "normal" || status === "in") return 15;
  if (status === "low") return 3;
  return 0;
}

/**
 * Clean AGPL-3.0 adapter for public 16688.com.cn storefront JSON API
 * (`POST /shopApi/goods/list` with `{ shop_no }`). Zero CAPTCHA, read-only public catalog.
 */
export async function fetchShop16688Quotes(
  entry: MerchantRegistryEntry,
  options: { timeoutMs?: number; fxUsdCny?: number } = {},
): Promise<{ ok: boolean; quotes: SubscriptionQuote[]; note?: string }> {
  const { timeoutMs = 14000, fxUsdCny = DEFAULT_USD_CNY_RATE } = options;

  let apiUrl: URL;
  try {
    apiUrl = assertSafePublicUrl(entry.feedUrl);
  } catch (err) {
    return { ok: false, quotes: [], note: err instanceof Error ? err.message : "Invalid URL" };
  }

  const shopNo = extractShopNo(entry);
  if (!shopNo) {
    return { ok: false, quotes: [], note: "缺少 16688 shop_no 参数" };
  }

  // Strip query string when posting to /shopApi/goods/list
  const endpoint = `${apiUrl.origin}${apiUrl.pathname}`;

  try {
    let res: Response | null = null;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      if (attempt > 0) {
        await new Promise((r) => setTimeout(r, 450 * attempt + Math.floor(Math.random() * 250)));
      }
      try {
        res = await fetch(endpoint, {
          method: "POST",
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
            Referer: entry.siteUrl,
          },
          body: JSON.stringify({ shop_no: shopNo }),
          signal: AbortSignal.timeout(timeoutMs),
        });
        if (res.status !== 429 && res.status !== 503 && res.status !== 502 && res.status !== 522 && res.status !== 524) {
          break;
        }
      } catch (e) {
        if (attempt === 2) throw e;
      }
    }

    if (!res) {
      return { ok: false, quotes: [], note: "请求超时" };
    }
    if (res.status === 403 || res.status === 429 || res.status === 503) {
      return { ok: false, quotes: [], note: `HTTP ${res.status}（受限跳过）` };
    }
    if (!res.ok) {
      return { ok: false, quotes: [], note: `HTTP ${res.status}` };
    }

    const payload = (await res.json()) as {
      code?: number;
      msg?: string;
      data?: { list?: Shop16688Item[] };
    };
    const items = Array.isArray(payload?.data?.list) ? payload.data.list : [];
    if (items.length === 0) {
      return { ok: false, quotes: [], note: payload?.msg || "店铺无商品" };
    }

    const quotes: SubscriptionQuote[] = [];
    const seen = new Set<string>();

    for (let i = 0; i < items.length; i += 1) {
      const it = items[i]!;
      const goodsNo = String(it.goods_no ?? i);
      if (seen.has(goodsNo)) continue;
      seen.add(goodsNo);

      const title = String(it.name ?? "").trim();
      const price = Number(it.price ?? 0);
      if (!title || !Number.isFinite(price) || price <= 0) continue;

      const stock = parse16688Stock(it);
      const skuId = matchSubscriptionSku(title, { price });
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

      const itemUrl =
        /^G[A-Za-z0-9_-]+$/i.test(goodsNo)
          ? `${apiUrl.origin}/goods/${goodsNo}`
          : entry.siteUrl;
      const buyUrl = appendAffParam(itemUrl, entry.affParam);
      quotes.push({
        id: `live-16688-${entry.id}-${skuId}-${goodsNo}`,
        skuId,
        merchantId: entry.id,
        merchantName: entry.name,
        merchantPlatform: "16688发卡",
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

    return {
      ok: quotes.length > 0,
      quotes,
      note: `拉取 ${items.length} 件商品，匹配 ${quotes.length} 条报价`,
    };
  } catch (err) {
    return {
      ok: false,
      quotes: [],
      note: err instanceof Error ? err.message : "抓取失败",
    };
  }
}
