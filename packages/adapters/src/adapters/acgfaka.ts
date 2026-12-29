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

interface AcgCategoryNode {
  id: number | string;
  name?: string;
  status?: number;
  hide?: number;
  order_paused?: boolean | number;
  commodity_count?: number;
  children?: AcgCategoryNode[];
}

interface AcgCommodityItem {
  id?: number | string;
  name?: string;
  price?: number | string;
  user_price?: number | string;
  stock?: number | string;
  stock_state?: number;
  order_sold?: number;
  order_paused?: number | boolean;
  status?: number;
  hide?: number;
  category?: { id?: number | string; name?: string };
}

const DEFAULT_AI_CAT_RE =
  /gpt|openai|claude|gemini|grok|cursor|codex|antigravity|反重力|perplexity|midjourney|suno|elevenlabs|copilot|windsurf|notion|figma|muse|ai|谷歌邮箱|gmail|微软邮箱|outlook|hotmail|apple\s*id|苹果\s*id|礼品卡|接码|telegram|tg|住宅|虚拟卡/i;

function parseAcgStock(item: AcgCommodityItem): number {
  if (item.order_paused || item.stock_state === 0) return 0;
  if (typeof item.stock === "number") return Math.max(0, Math.floor(item.stock));
  const raw = String(item.stock ?? "").trim();
  if (/无|没有|缺货|售罄/.test(raw)) return 0;
  if (/充足|现货|有货/.test(raw)) return 50;
  const num = Number(raw);
  if (Number.isFinite(num) && num >= 0) return Math.floor(num);
  return item.stock_state === 1 ? 20 : 0;
}

/**
 * Clean AGPL-3.0 adapter for public ACG-Faka (异次元发卡) storefronts exposing
 * read-only `/user/api/index/data` and `/user/api/index/commodity?categoryId=...`.
 */
export async function fetchAcgFakaQuotes(
  entry: MerchantRegistryEntry,
  options: { timeoutMs?: number; fxUsdCny?: number } = {},
): Promise<{ ok: boolean; quotes: SubscriptionQuote[]; note?: string }> {
  const { timeoutMs = 8000, fxUsdCny = DEFAULT_USD_CNY_RATE } = options;

  let indexUrl: URL;
  try {
    indexUrl = assertSafePublicUrl(entry.feedUrl);
  } catch (err) {
    return { ok: false, quotes: [], note: err instanceof Error ? err.message : "Invalid URL" };
  }

  const headers = {
    Accept: "application/json",
    "User-Agent": "FerretPriceBot/0.2 (+https://github.com/mihoojj/ferret; AGPL-3.0)",
  };

  try {
    const res = await fetch(indexUrl.toString(), {
      headers,
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (res.status === 403 || res.status === 429 || res.status === 503) {
      return { ok: false, quotes: [], note: `HTTP ${res.status}（受限跳过）` };
    }
    if (!res.ok) return { ok: false, quotes: [], note: `HTTP ${res.status}` };

    const json = (await res.json()) as { data?: AcgCategoryNode[] };
    const roots = Array.isArray(json?.data) ? json.data : [];

    const catRegex = entry.categoryFilter
      ? new RegExp(entry.categoryFilter, "i")
      : DEFAULT_AI_CAT_RE;

    const leafCats: Array<{ id: string | number; label: string }> = [];
    const walk = (nodes: AcgCategoryNode[], prefix = "") => {
      for (const n of nodes) {
        if (n.hide === 1 || n.status === 0 || n.order_paused) continue;
        const label = prefix ? `${prefix} / ${n.name || ""}` : String(n.name || "");
        if (Array.isArray(n.children) && n.children.length > 0) {
          walk(n.children, label);
        } else if ((n.commodity_count ?? 1) > 0 && catRegex.test(label)) {
          leafCats.push({ id: n.id, label });
        }
      }
    };
    walk(roots);

    // Prioritize core AI subscription categories before generic mail/apple/sms categories
    const CORE_AI_RE = /gpt|openai|claude|gemini|grok|cursor|codex|antigravity|反重力|perplexity|midjourney|suno|copilot|windsurf|muse|\bai\b/i;
    leafCats.sort((a, b) => Number(CORE_AI_RE.test(b.label)) - Number(CORE_AI_RE.test(a.label)));

    // Cap to top 40 matching leaf categories to stay fast & polite
    const targetCats = leafCats.slice(0, 40);
    const origin = new URL(entry.siteUrl).origin;
    const allItems: Array<{ item: AcgCommodityItem; catLabel: string }> = [];

    const CONCURRENCY = 6;
    for (let start = 0; start < targetCats.length; start += CONCURRENCY) {
      const batch = targetCats.slice(start, start + CONCURRENCY);
      const results = await Promise.all(
        batch.map(async (cat) => {
          try {
            const url = `${origin}/user/api/index/commodity?categoryId=${encodeURIComponent(String(cat.id))}`;
            const r = await fetch(url, { headers, signal: AbortSignal.timeout(6500) });
            if (!r.ok) return [];
            const payload = (await r.json()) as { data?: AcgCommodityItem[] };
            const rows = Array.isArray(payload?.data) ? payload.data : [];
            return rows.map((item) => ({ item, catLabel: cat.label }));
          } catch {
            return [];
          }
        }),
      );
      for (const list of results) allItems.push(...list);
    }

    const quotes: SubscriptionQuote[] = [];
    const seenIds = new Set<string>();

    for (let i = 0; i < allItems.length; i += 1) {
      const { item, catLabel } = allItems[i]!;
      if (item.hide === 1 || item.status === 0 || item.order_paused) continue;
      const itemKey = String(item.id ?? i);
      if (seenIds.has(itemKey)) continue;
      seenIds.add(itemKey);

      const title = String(item.name ?? "").trim();
      const price = Number(item.price ?? item.user_price ?? 0);
      if (!title || !Number.isFinite(price) || price <= 0) continue;

      const stock = parseAcgStock(item);
      const skuId = matchSubscriptionSku(title, {
        brand: catLabel,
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

      const buyUrl = appendAffParam(`${origin}/item/${item.id ?? ""}`, entry.affParam);
      quotes.push({
        id: `live-acg-${entry.id}-${skuId}-${itemKey}`,
        skuId,
        merchantId: entry.id,
        merchantName: entry.name,
        merchantPlatform: "异次元发卡",
        merchantSales: Math.max(entry.estimatedSales, Number(item.order_sold ?? 0)),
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
      note: `扫描 ${targetCats.length} 个分类，同步 ${quotes.length} 条报价`,
    };
  } catch (err) {
    return {
      ok: false,
      quotes: [],
      note: err instanceof Error ? err.message : "抓取失败",
    };
  }
}
