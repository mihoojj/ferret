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

/** Documented page size for the public goodsList API. */
const PAGE_SIZE = 20;

interface WzypCategory {
  id: number | string;
  name?: string;
  goods_count?: number;
}

interface WzypItem {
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

type PostResult =
  | { kind: "ok"; json: unknown }
  | { kind: "restricted"; status: number }
  | { kind: "error"; status: number; message?: string };

/**
 * Adapter for public 链动小铺 (wzyp.cn) storefronts via the merchant-documented
 * read-only `/shopApi/Shop/categoryList` + `/shopApi/Shop/goodsList` JSON API.
 * Registry entry shape: siteUrl `https://wzyp.cn/shop/<token>`,
 * feedUrl `https://wzyp.cn/shopApi/Shop/goodsList?token=<token>`.
 *
 * wzyp.cn sits behind Alibaba ESA bot checks from some egress IPs and answers
 * with an HTML JS-challenge page instead of JSON. Per CONTRIBUTING we never
 * bypass CAPTCHA/challenges: such responses are reported as restricted and
 * the shop is skipped for this sync round.
 */
export async function fetchWzypQuotes(
  entry: MerchantRegistryEntry,
  options: {
    timeoutMs?: number;
    fxUsdCny?: number;
    /** Injectable for tests; defaults to global fetch. */
    fetchImpl?: typeof fetch;
  } = {},
): Promise<{ ok: boolean; quotes: SubscriptionQuote[]; note?: string }> {
  const { timeoutMs = 9000, fxUsdCny = DEFAULT_USD_CNY_RATE, fetchImpl = fetch } = options;

  let apiUrl: URL;
  try {
    apiUrl = assertSafePublicUrl(entry.feedUrl);
  } catch (err) {
    return { ok: false, quotes: [], note: err instanceof Error ? err.message : "Invalid URL" };
  }

  const token = extractToken(entry);
  if (!token) {
    return { ok: false, quotes: [], note: "缺少 wzyp token 参数" };
  }

  const origin = apiUrl.origin;
  const headers = {
    Accept: "application/json",
    "Content-Type": "application/json",
    "User-Agent": "FerretPriceBot/0.2 (+https://github.com/mihoojj/ferret; AGPL-3.0)",
    Referer: entry.siteUrl,
  };

  const postJson = async (path: string, body: Record<string, unknown>): Promise<PostResult> => {
    let res: Response;
    try {
      res = await fetchImpl(`${origin}${path}`, {
        method: "POST",
        headers,
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (err) {
      return { kind: "error", status: 0, message: err instanceof Error ? err.message : "网络错误" };
    }
    if (res.status === 403 || res.status === 429 || res.status === 503) {
      return { kind: "restricted", status: res.status };
    }
    const text = await res.text().catch(() => "");
    let json: unknown = null;
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
    if (json === null) {
      // ESA serves its JS human-verification page as HTTP 200 HTML.
      if (/acw_tc|cdn_sec_tc|_waf_|denied by http_custom/i.test(text)) {
        return { kind: "restricted", status: res.status };
      }
      return { kind: "error", status: res.status, message: "响应不是 JSON" };
    }
    if (!res.ok) return { kind: "error", status: res.status };
    return { kind: "ok", json };
  };

  const restrictedNote = (status: number) =>
    `HTTP ${status} ESA 人机验证拦截（受限跳过，不绕过验证）`;

  try {
    // Step 1: discover categories so large stores only fetch AI-relevant ones.
    // categoryList is best-effort: if it is missing/errors we fall back to
    // paginating the whole store; a WAF challenge aborts the shop outright.
    const catRes = await postJson("/shopApi/Shop/categoryList", { token, goods_type: "card" });
    if (catRes.kind === "restricted") {
      return { ok: false, quotes: [], note: restrictedNote(catRes.status) };
    }
    const allCats: WzypCategory[] =
      catRes.kind === "ok" && Array.isArray((catRes.json as { data?: unknown })?.data)
        ? ((catRes.json as { data: WzypCategory[] }).data)
        : [];
    const catRegex = entry.categoryFilter ? new RegExp(entry.categoryFilter, "i") : DEFAULT_AI_CAT_RE;
    const matchedCats = allCats
      .filter((c) => (c.goods_count ?? 1) > 0 && catRegex.test(String(c.name ?? "")))
      .slice(0, 28);

    const rawItems: Array<{ item: WzypItem; catName: string }> = [];
    let restrictedStatus: number | null = null;

    const fetchPage = async (
      body: Record<string, unknown>,
    ): Promise<{ list: WzypItem[]; total: number }> => {
      const r = await postJson("/shopApi/Shop/goodsList", body);
      if (r.kind === "restricted") {
        restrictedStatus = r.status;
        return { list: [], total: 0 };
      }
      if (r.kind !== "ok") return { list: [], total: 0 };
      const data = (r.json as { data?: unknown })?.data as
        | { list?: WzypItem[]; records?: WzypItem[]; total?: number | string }
        | WzypItem[]
        | undefined;
      if (Array.isArray(data)) return { list: data, total: data.length };
      const list = Array.isArray(data?.list)
        ? data.list
        : Array.isArray(data?.records)
          ? data.records
          : [];
      return { list, total: Number(data?.total ?? list.length) };
    };

    const pageBody = (categoryId: number | string, current: number) => ({
      token,
      keywords: "",
      category_id: categoryId,
      goods_type: "card",
      current,
      pageSize: PAGE_SIZE,
    });

    if (matchedCats.length > 0) {
      // Up to 5 pages (100 items) per matched category, 6 categories at a time.
      const CONCURRENCY = 6;
      for (let i = 0; i < matchedCats.length; i += CONCURRENCY) {
        const batch = matchedCats.slice(i, i + CONCURRENCY);
        const results = await Promise.all(
          batch.map(async (cat) => {
            const catName = String(cat.name ?? "");
            const p1 = await fetchPage(pageBody(cat.id, 1));
            const items = [...p1.list];
            const pages = Math.min(5, Math.ceil(p1.total / PAGE_SIZE));
            for (let p = 2; p <= pages; p += 1) {
              const next = await fetchPage(pageBody(cat.id, p));
              items.push(...next.list);
            }
            return items.map((item) => ({ item, catName }));
          }),
        );
        for (const chunk of results) rawItems.push(...chunk);
      }
    } else {
      // Fallback: paginate the whole store (category_id 0).
      const maxPages = entry.maxPages ?? 10;
      const p1 = await fetchPage(pageBody(0, 1));
      for (const item of p1.list) rawItems.push({ item, catName: String(item.category?.name ?? "") });
      const totalPages = Math.min(maxPages, Math.ceil(p1.total / PAGE_SIZE));
      if (totalPages > 1) {
        const rest = await Promise.all(
          Array.from({ length: totalPages - 1 }, (_, idx) => fetchPage(pageBody(0, idx + 2))),
        );
        for (const res of rest) {
          for (const item of res.list) {
            rawItems.push({ item, catName: String(item.category?.name ?? "") });
          }
        }
      }
    }

    if (rawItems.length === 0 && restrictedStatus !== null) {
      return { ok: false, quotes: [], note: restrictedNote(restrictedStatus) };
    }

    const quotes: SubscriptionQuote[] = [];
    const seen = new Set<string>();

    for (let i = 0; i < rawItems.length; i += 1) {
      const { item, catName } = rawItems[i]!;
      const key = String(item.goods_key ?? item.link ?? `${item.name ?? ""}:${item.price ?? i}`);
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
        id: `qt-wzyp-${entry.id}-${skuId}-${key}`,
        skuId,
        merchantId: entry.id,
        merchantName: entry.name,
        merchantPlatform: "链动小铺",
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
