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

interface JsonLdNode {
  "@type"?: string | string[];
  "@graph"?: JsonLdNode[];
  name?: string;
  description?: string;
  url?: string;
  offers?: JsonLdOffer | JsonLdOffer[];
  itemListElement?: Array<{ item?: JsonLdNode } | JsonLdNode>;
}

interface JsonLdOffer {
  "@type"?: string;
  name?: string;
  price?: number | string;
  lowPrice?: number | string;
  priceCurrency?: string;
  availability?: string;
  url?: string;
}

function collectProducts(node: unknown, out: JsonLdNode[]): void {
  if (!node) return;
  if (Array.isArray(node)) {
    for (const item of node) collectProducts(item, out);
    return;
  }
  if (typeof node !== "object") return;
  const obj = node as JsonLdNode;
  const types = Array.isArray(obj["@type"]) ? obj["@type"] : obj["@type"] ? [obj["@type"]] : [];
  if (types.some((t) => /Product|OfferCatalog|SoftwareApplication/i.test(String(t))) && obj.offers) {
    out.push(obj);
  }
  if (Array.isArray(obj["@graph"])) {
    collectProducts(obj["@graph"], out);
  }
  if (Array.isArray(obj.itemListElement)) {
    for (const el of obj.itemListElement) {
      collectProducts("item" in el ? el.item : el, out);
    }
  }
}

/**
 * Clean Schema.org JSON-LD Product/Offer adapter for independent shops
 * (e.g. oachong.com, gpt-alipay.com) that publish open structured data for search & price bots.
 */
export async function fetchJsonLdQuotes(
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

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(safeUrl.toString(), {
      headers: {
        Accept: "text/html,application/xhtml+xml",
        "User-Agent": "FerretPriceBot/0.1 (+https://github.com/mihoojj/ferret; AGPL-3.0)",
      },
      signal: controller.signal,
    });
    if (!res.ok) {
      return { ok: false, quotes: [], note: `HTTP ${res.status}` };
    }

    const html = await res.text();
    const scriptMatches = [
      ...html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi),
    ];

    const products: JsonLdNode[] = [];
    for (const m of scriptMatches) {
      try {
        const parsed = JSON.parse(m[1]!.trim()) as unknown;
        collectProducts(parsed, products);
      } catch {
        // skip malformed ld+json block
      }
    }

    const quotes: SubscriptionQuote[] = [];
    for (let i = 0; i < products.length; i += 1) {
      const prod = products[i]!;
      const offers = Array.isArray(prod.offers) ? prod.offers : prod.offers ? [prod.offers] : [];

      for (let j = 0; j < offers.length; j += 1) {
        const off = offers[j]!;
        const currency = String(off.priceCurrency || "CNY").toUpperCase();
        const rawPrice = Number(off.price ?? off.lowPrice ?? 0);
        if (!Number.isFinite(rawPrice) || rawPrice <= 0) continue;
        const priceCny = currency === "USD" ? Math.round(rawPrice * fxUsdCny * 10) / 10 : rawPrice;

        const outOfStock = /OutOfStock|SoldOut/i.test(String(off.availability || ""));
        const baseName = String(off.name || prod.name || "").trim();
        const desc = String(prod.description || "").trim();
        const fullTitle = desc && !baseName.includes("质保") ? `${baseName} · ${desc.slice(0, 48)}` : baseName;
        if (!baseName) continue;

        const skuId = matchSubscriptionSku(fullTitle, { price: priceCny });
        if (!skuId) continue;
        const sku = SKU_MAP.get(skuId);
        if (!sku) continue;

        const landedPriceCny = calculateLandedPrice(priceCny, entry.defaultFeeRate);
        const usdtPrice = convertToUsdt(landedPriceCny, fxUsdCny);
        const inferred = inferQuoteMetadata(fullTitle);
        const analysis = analyzeQuotePitfalls({
          title: fullTitle,
          landedPriceCny,
          medianLandedCny: sku.medianLandedCny,
        });

        const rawUrl = off.url || prod.url || entry.siteUrl;
        const absUrl = new URL(rawUrl, entry.siteUrl).toString();

        quotes.push({
          id: `live-ld-${entry.id}-${skuId}-${i}-${j}`,
          skuId,
          merchantId: entry.id,
          merchantName: entry.name,
          merchantPlatform: "独立站",
          merchantSales: entry.estimatedSales,
          merchantUrl: appendAffParam(absUrl, entry.affParam),
          title: fullTitle,
          rawPriceCny: priceCny,
          paymentFeeRate: entry.defaultFeeRate,
          landedPriceCny,
          usdtPrice,
          stock: outOfStock ? 0 : 99,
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

    return { ok: quotes.length > 0, quotes, note: `解析 JSON-LD ${quotes.length} 条报价` };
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
