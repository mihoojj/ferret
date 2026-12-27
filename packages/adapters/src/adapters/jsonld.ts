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

interface JsonLdOffer {
  "@type"?: string | string[];
  name?: string;
  description?: string;
  price?: number | string;
  lowPrice?: number | string;
  priceCurrency?: string;
  availability?: string;
  url?: string;
  itemOffered?: { name?: string; description?: string; url?: string };
  offers?: JsonLdOffer | JsonLdOffer[];
  itemListElement?: Array<{ item?: JsonLdOffer } | JsonLdOffer>;
}

interface JsonLdNode {
  "@type"?: string | string[];
  "@graph"?: JsonLdNode[];
  name?: string;
  description?: string;
  url?: string;
  offers?: JsonLdOffer | JsonLdOffer[];
  hasOfferCatalog?: JsonLdNode | JsonLdNode[];
  itemListElement?: Array<{ item?: JsonLdNode | JsonLdOffer } | JsonLdNode | JsonLdOffer>;
}

interface ExtractedOffer {
  name: string;
  description: string;
  price: number;
  currency: string;
  availability: string;
  url: string;
}

function flattenOffers(
  raw: unknown,
  parentName: string,
  parentDesc: string,
  parentUrl: string,
  out: ExtractedOffer[],
): void {
  if (!raw) return;
  if (Array.isArray(raw)) {
    for (const item of raw) flattenOffers(item, parentName, parentDesc, parentUrl, out);
    return;
  }
  if (typeof raw !== "object") return;
  const obj = raw as JsonLdOffer & { item?: JsonLdOffer };
  if (obj.item && typeof obj.item === "object") {
    flattenOffers(obj.item, parentName, parentDesc, parentUrl, out);
    return;
  }

  const nextName = String(obj.itemOffered?.name || obj.name || parentName || "").trim();
  const nextDesc = String(obj.itemOffered?.description || obj.description || parentDesc || "").trim();
  const nextUrl = String(obj.url || obj.itemOffered?.url || parentUrl || "").trim();

  if (Array.isArray(obj.itemListElement) && obj.itemListElement.length > 0) {
    flattenOffers(obj.itemListElement, nextName, nextDesc, nextUrl, out);
  }
  if (obj.offers) {
    flattenOffers(obj.offers, nextName, nextDesc, nextUrl, out);
  }

  const rawPrice = Number(obj.price ?? obj.lowPrice ?? 0);
  if (Number.isFinite(rawPrice) && rawPrice > 0 && nextName) {
    out.push({
      name: nextName,
      description: nextDesc,
      price: rawPrice,
      currency: String(obj.priceCurrency || "CNY").toUpperCase(),
      availability: String(obj.availability || ""),
      url: nextUrl,
    });
  }
}

function collectNodeOffers(node: unknown, out: ExtractedOffer[]): void {
  if (!node) return;
  if (Array.isArray(node)) {
    for (const item of node) collectNodeOffers(item, out);
    return;
  }
  if (typeof node !== "object") return;
  const obj = node as JsonLdNode;
  const types = Array.isArray(obj["@type"]) ? obj["@type"] : obj["@type"] ? [obj["@type"]] : [];
  const isCatalogHost = types.some((t) =>
    /Product|OfferCatalog|SoftwareApplication|Service|Offer/i.test(String(t)),
  );
  const pName = String(obj.name || "").trim();
  const pDesc = String(obj.description || "").trim();
  const pUrl = String(obj.url || "").trim();

  if (isCatalogHost) {
    if (obj.offers) flattenOffers(obj.offers, pName, pDesc, pUrl, out);
    if (obj.hasOfferCatalog) flattenOffers(obj.hasOfferCatalog, pName, pDesc, pUrl, out);
    if (types.some((t) => /^Offer$/i.test(String(t)))) {
      flattenOffers(obj, pName, pDesc, pUrl, out);
    }
  }

  if (Array.isArray(obj["@graph"])) {
    collectNodeOffers(obj["@graph"], out);
  }
  if (Array.isArray(obj.itemListElement)) {
    for (const el of obj.itemListElement) {
      if (el && typeof el === "object" && "item" in el && el.item) {
        collectNodeOffers(el.item, out);
      } else {
        collectNodeOffers(el, out);
      }
    }
  }
}

/**
 * Clean Schema.org JSON-LD Product / Service / OfferCatalog adapter for independent shops
 * that publish open structured data for search engines and price comparison bots.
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

    const extracted: ExtractedOffer[] = [];
    for (const m of scriptMatches) {
      try {
        const parsed = JSON.parse(m[1]!.trim()) as unknown;
        collectNodeOffers(parsed, extracted);
      } catch {
        // skip malformed ld+json block
      }
    }

    const quotes: SubscriptionQuote[] = [];
    const seen = new Set<string>();

    for (let i = 0; i < extracted.length; i += 1) {
      const off = extracted[i]!;
      const priceCny =
        off.currency === "USD" ? Math.round(off.price * fxUsdCny * 10) / 10 : off.price;
      if (!Number.isFinite(priceCny) || priceCny <= 0) continue;

      const outOfStock = /OutOfStock|SoldOut/i.test(off.availability);
      const baseName = off.name.trim();
      const desc = off.description.trim();
      const fullTitle =
        desc && !baseName.includes("质保") && baseName.length < 40
          ? `${baseName} · ${desc.slice(0, 48)}`
          : baseName;

      // Match SKU on clean product name first so marketing copy in description never hijacks SKU
      const skuId =
        matchSubscriptionSku(baseName, { price: priceCny }) ??
        matchSubscriptionSku(fullTitle, { price: priceCny });
      if (!skuId) continue;
      const sku = SKU_MAP.get(skuId);
      if (!sku) continue;

      const dedupeKey = `${skuId}:${priceCny}:${baseName.slice(0, 24)}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);

      const landedPriceCny = calculateLandedPrice(priceCny, entry.defaultFeeRate);
      const usdtPrice = convertToUsdt(landedPriceCny, fxUsdCny);
      const inferred = inferQuoteMetadata(fullTitle);
      const analysis = analyzeQuotePitfalls({
        title: fullTitle,
        landedPriceCny,
        medianLandedCny: sku.medianLandedCny,
      });

      let absUrl = entry.siteUrl;
      try {
        absUrl = new URL(off.url || entry.siteUrl, entry.siteUrl).toString();
      } catch {
        absUrl = entry.siteUrl;
      }

      quotes.push({
        id: `live-ld-${entry.id}-${skuId}-${i}`,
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

    return {
      ok: quotes.length > 0,
      quotes,
      note: `解析 JSON-LD ${quotes.length} 条报价`,
    };
  } catch (err) {
    return {
      ok: false,
      quotes: [],
      note: err instanceof Error ? err.message : "Fetch error",
    };
  } finally {
    clearTimeout(timer);
  }
}
