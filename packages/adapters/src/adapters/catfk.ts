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

interface CatfkCategory {
  id: number | string;
  name?: string;
  goods_count?: number;
}

interface CatfkItem {
  link?: string;
  goods_key?: string;
  name?: string;
  price?: number | string;
  category?: { id?: number | string; name?: string };
  extend?: { stock_count?: number | string };
}

const DEFAULT_AI_CAT_RE =
  /gpt|openai|claude|gemini|哈吉米|grok|gork|cursor|codex|antigravity|反重力|perplexity|midjourney|suno|elevenlabs|copilot|windsurf|notion|figma|muse|ai|谷歌邮箱|gmail|微软邮箱|outlook|hotmail|apple|苹果|礼品卡|接码|telegram|tg|住宅|虚拟卡|k12|sora|plus|pro/i;

function extractToken(entry: MerchantRegistryEntry): string | null {
  try {
    const feed = new URL(entry.feedUrl);
    const t = feed.searchParams.get("token");
    if (t && t.trim()) return t.trim();
  } catch {
    // ignore
  }
  const m = entry.siteUrl.match(/\/shop\/([A-Za-z0-9_.-]+)/i);
  return m?.[1] ?? null;
}

/**
 * Clean AGPL-3.0 adapter for public 云猫寄售 (catfk.com) storefronts exposing
 * read-only `/shopApi/Shop/categoryList` and `/shopApi/Shop/goodsList` (zero CAPTCHA).
 */
export async function fetchCatfkQuotes(
  entry: MerchantRegistryEntry,
  options: { timeoutMs?: number; fxUsdCny?: number } = {},
): Promise<{ ok: boolean; quotes: SubscriptionQuote[]; note?: string }> {
  const { timeoutMs = 9000, fxUsdCny = DEFAULT_USD_CNY_RATE } = options;

  let apiUrl: URL;
  try {
    apiUrl = assertSafePublicUrl(entry.feedUrl);
  } catch (err) {
    return { ok: false, quotes: [], note: err instanceof Error ? err.message : "Invalid URL" };
  }

  const token = extractToken(entry);
  if (!token) {
    return { ok: false, quotes: [], note: "缺少 catfk token 参数" };
  }

  const origin = apiUrl.origin;
  const headers = {
    Accept: "application/json",
    "Content-Type": "application/json",
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
    Referer: entry.siteUrl,
  };

  try {
    // Step 1: Discover categories so large stores (500-800+ items) only fetch AI-relevant categories
    const catRes = await fetch(`${origin}/shopApi/Shop/categoryList`, {
      method: "POST",
      headers,
      body: JSON.stringify({ token, goods_type: "card" }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (catRes.status === 403 || catRes.status === 429 || catRes.status === 503) {
      return { ok: false, quotes: [], note: `HTTP ${catRes.status}（受限跳过）` };
    }
    if (!catRes.ok) {
      return { ok: false, quotes: [], note: `HTTP ${catRes.status}` };
    }

    const catJson = (await catRes.json()) as { code?: number; data?: CatfkCategory[] };
    const allCats = Array.isArray(catJson?.data) ? catJson.data : [];
    const catRegex = entry.categoryFilter ? new RegExp(entry.categoryFilter, "i") : DEFAULT_AI_CAT_RE;
    const matchedCats = allCats
      .filter((c) => (c.goods_count ?? 1) > 0 && catRegex.test(String(c.name ?? "")))
      .slice(0, 28);

    const rawItems: Array<{ item: CatfkItem; catName: string }> = [];

    const fetchPage = async (body: Record<string, unknown>): Promise<{ list: CatfkItem[]; total: number }> => {
      try {
        const r = await fetch(`${origin}/shopApi/Shop/goodsList`, {
          method: "POST",
          headers,
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(7000),
        });
        if (!r.ok) return { list: [], total: 0 };
        const j = (await r.json()) as { data?: { list?: CatfkItem[]; total?: number } };
        return {
          list: Array.isArray(j?.data?.list) ? j.data.list : [],
          total: Number(j?.data?.total ?? 0),
        };
      } catch {
        return { list: [], total: 0 };
      }
    };

    if (matchedCats.length > 0) {
      // Fetch matching AI categories concurrently (up to 3 pages / 60 items per category)
      const CONCURRENCY = 6;
      for (let i = 0; i < matchedCats.length; i += CONCURRENCY) {
        const batch = matchedCats.slice(i, i + CONCURRENCY);
        const results = await Promise.all(
          batch.map(async (cat) => {
            const catName = String(cat.name ?? "");
            const p1 = await fetchPage({ token, goods_type: "card", category_id: cat.id, page: 1 });
            const items = [...p1.list];
            const pages = Math.min(3, Math.ceil(p1.total / Math.max(1, p1.list.length || 20)));
            for (let p = 2; p <= pages; p += 1) {
              const next = await fetchPage({ token, goods_type: "card", category_id: cat.id, page: p });
              items.push(...next.list);
            }
            return items.map((item) => ({ item, catName }));
          }),
        );
        for (const chunk of results) rawItems.push(...chunk);
      }
    } else {
      // Fallback: paginate store directly (up to maxPages || 8 pages)
      const maxPages = entry.maxPages ?? 8;
      const p1 = await fetchPage({ token, goods_type: "card", page: 1 });
      for (const item of p1.list) rawItems.push({ item, catName: String(item.category?.name ?? "") });
      const totalPages = Math.min(maxPages, Math.ceil(p1.total / Math.max(1, p1.list.length || 20)));
      if (totalPages > 1) {
        const rest = await Promise.all(
          Array.from({ length: totalPages - 1 }, (_, idx) =>
            fetchPage({ token, goods_type: "card", page: idx + 2 }),
          ),
        );
        for (const res of rest) {
          for (const item of res.list) {
            rawItems.push({ item, catName: String(item.category?.name ?? "") });
          }
        }
      }
    }

    const quotes: SubscriptionQuote[] = [];
    const seen = new Set<string>();

    for (let i = 0; i < rawItems.length; i += 1) {
      const { item, catName } = rawItems[i]!;
      const key = String(item.goods_key ?? i);
      if (seen.has(key)) continue;
      seen.add(key);

      const title = String(item.name ?? "").trim();
      const price = Number(item.price ?? 0);
      if (!title || !Number.isFinite(price) || price <= 0) continue;

      const stock = Math.max(0, Math.floor(Number(item.extend?.stock_count ?? 0)));
      const skuId = matchSubscriptionSku(title, {
        brand: catName || item.category?.name || "",
        price,
      });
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

      const rawUrl = item.link && item.link.startsWith("http") ? item.link : entry.siteUrl;
      quotes.push({
        id: `live-catfk-${entry.id}-${skuId}-${key}`,
        skuId,
        merchantId: entry.id,
        merchantName: entry.name,
        merchantPlatform: "云猫寄售",
        merchantSales: entry.estimatedSales,
        merchantUrl: appendAffParam(rawUrl, entry.affParam),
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
      note: `扫描 ${matchedCats.length || "全店"} 分类（${rawItems.length} 件），匹配 ${quotes.length} 条报价`,
    };
  } catch (err) {
    return {
      ok: false,
      quotes: [],
      note: err instanceof Error ? err.message : "抓取失败",
    };
  }
}
