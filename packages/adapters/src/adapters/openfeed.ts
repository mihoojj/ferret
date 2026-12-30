import {
  DEFAULT_USD_CNY_RATE,
  MerchantFeedSchema,
  SKUS,
  analyzeQuotePitfalls,
  calculateLandedPrice,
  convertToUsdt,
  inferQuoteMetadata,
} from "@ferret/core";
import type { MerchantFeedPayload, PitfallTag, SubscriptionQuote } from "@ferret/core";
import { appendAffParam, assertSafePublicUrl } from "../security.js";

const VALID_SKU_MAP = new Map(SKUS.map((s) => [s.id, s]));

export interface ValidatedFeedItemPreview {
  skuId: string;
  skuName: string | null;
  knownSku: boolean;
  title: string;
  rawPriceCny: number;
  paymentFeeRate: number;
  landedPriceCny: number;
  usdtPrice: number;
  stock: number;
  buyUrl: string;
  warrantyLabel: string;
  requiresPassword: boolean;
  firstLoginOnly: boolean;
  isAnomalyLow: boolean;
  tags: PitfallTag[];
}

export interface OpenFeedValidationReport {
  ok: boolean;
  errors: string[];
  warnings: string[];
  merchant?: MerchantFeedPayload["merchant"];
  updatedAt?: string;
  items: ValidatedFeedItemPreview[];
}

export function validateOpenFeedPayload(
  rawPayload: unknown,
  fxUsdCny = DEFAULT_USD_CNY_RATE,
): OpenFeedValidationReport {
  const parsed = MerchantFeedSchema.safeParse(rawPayload);
  if (!parsed.success) {
    const errors = parsed.error.issues.map((issue) => {
      const pathStr = issue.path.length ? issue.path.join(".") : "root";
      return `${pathStr}: ${issue.message}`;
    });
    return { ok: false, errors, warnings: [], items: [] };
  }

  const data = parsed.data;
  const warnings: string[] = [];
  if (data.items.length === 0) {
    warnings.push("items 数组为空，请至少提供 1 个在售商品条目");
  }

  const items: ValidatedFeedItemPreview[] = data.items.map((item) => {
    const sku = VALID_SKU_MAP.get(item.skuId);
    if (!sku) {
      warnings.push(`未识别的 skuId "${item.skuId}"（将在审核时确认或新建规格）`);
    }
    const feeRate = data.merchant.paymentFeeRate ?? 0;
    const landedPriceCny = calculateLandedPrice(item.priceCny, feeRate);
    const usdtPrice = convertToUsdt(landedPriceCny, fxUsdCny);
    const inferred = inferQuoteMetadata(item.title);
    const analysis = analyzeQuotePitfalls({
      title: item.title,
      landedPriceCny,
      medianLandedCny: sku?.medianLandedCny ?? landedPriceCny,
    });

    return {
      skuId: item.skuId,
      skuName: sku?.name ?? null,
      knownSku: Boolean(sku),
      title: item.title,
      rawPriceCny: item.priceCny,
      paymentFeeRate: feeRate,
      landedPriceCny,
      usdtPrice,
      stock: item.stock,
      buyUrl: item.buyUrl,
      warrantyLabel: item.warrantyLabel || inferred.warrantyLabel,
      requiresPassword: analysis.requiresPassword,
      firstLoginOnly: analysis.firstLoginOnly,
      isAnomalyLow: analysis.isAnomalyLow,
      tags: analysis.tags,
    };
  });

  return {
    ok: true,
    errors: [],
    warnings,
    merchant: data.merchant,
    updatedAt: data.updatedAt,
    items,
  };
}

export async function fetchAndValidateOpenFeedUrl(
  feedUrl: string,
  options: { timeoutMs?: number; fxUsdCny?: number } = {},
): Promise<OpenFeedValidationReport> {
  const { timeoutMs = 6000, fxUsdCny = DEFAULT_USD_CNY_RATE } = options;

  let safeUrl: URL;
  try {
    safeUrl = assertSafePublicUrl(feedUrl);
  } catch (err) {
    return {
      ok: false,
      errors: [err instanceof Error ? err.message : "无效 URL"],
      warnings: [],
      items: [],
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    let currentUrl = safeUrl;
    let res: Response | null = null;
    for (let hop = 0; hop <= 2; hop++) {
      res = await fetch(currentUrl.toString(), {
        headers: {
          Accept: "application/json",
          "User-Agent": "FerretPriceBot/0.1 (+https://github.com/mihoojj/ferret; AGPL-3.0)",
        },
        redirect: "manual",
        signal: controller.signal,
      });

      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get("location");
        if (!location || hop === 2) {
          return {
            ok: false,
            errors: ["Feed 重定向次数过多或缺少 Location 头"],
            warnings: [],
            items: [],
          };
        }
        try {
          currentUrl = assertSafePublicUrl(new URL(location, currentUrl).toString());
        } catch (err) {
          return {
            ok: false,
            errors: [err instanceof Error ? err.message : "重定向目标地址不安全"],
            warnings: [],
            items: [],
          };
        }
        continue;
      }
      break;
    }

    if (!res || !res.ok) {
      return {
        ok: false,
        errors: [`拉取 Feed 失败：HTTP ${res?.status ?? 0} ${res?.statusText ?? ""}`.trim()],
        warnings: [],
        items: [],
      };
    }

    const contentLength = Number(res.headers.get("content-length") || "0");
    if (contentLength > 512 * 1024) {
      return {
        ok: false,
        errors: ["Feed 文件过大（超过 512KB 上限）"],
        warnings: [],
        items: [],
      };
    }

    const text = await res.text();
    if (text.length > 512 * 1024) {
      return {
        ok: false,
        errors: ["Feed 响应体超过 512KB 上限"],
        warnings: [],
        items: [],
      };
    }

    let json: unknown;
    try {
      json = JSON.parse(text);
    } catch {
      return {
        ok: false,
        errors: ["响应内容不是合法的 JSON 格式"],
        warnings: [],
        items: [],
      };
    }

    return validateOpenFeedPayload(json, fxUsdCny);
  } catch (err) {
    const msg =
      err instanceof Error && err.name === "AbortError"
        ? `请求超时（>${timeoutMs}ms）`
        : err instanceof Error
          ? err.message
          : "网络请求失败";
    return { ok: false, errors: [msg], warnings: [], items: [] };
  } finally {
    clearTimeout(timer);
  }
}

export function openFeedReportToQuotes(
  report: OpenFeedValidationReport,
  estimatedSales = 0,
  affParam?: string,
): SubscriptionQuote[] {
  if (!report.ok || !report.merchant) return [];
  const m = report.merchant;

  return report.items
    .filter((item) => item.knownSku)
    .map((item, idx) => {
      const inferred = inferQuoteMetadata(item.title);
      return {
        id: `qt-${m.id}-${item.skuId}-${idx}`,
        skuId: item.skuId,
        merchantId: m.id,
        merchantName: m.name,
        merchantPlatform: m.platform,
        merchantSales: estimatedSales,
        merchantUrl: appendAffParam(item.buyUrl, affParam),
        title: item.title,
        rawPriceCny: item.rawPriceCny,
        paymentFeeRate: item.paymentFeeRate,
        landedPriceCny: item.landedPriceCny,
        usdtPrice: item.usdtPrice,
        stock: item.stock,
        verifiedMinutesAgo: 1,
        deliveryType: inferred.deliveryType,
        warrantyLabel: item.warrantyLabel,
        requiresPassword: item.requiresPassword,
        firstLoginOnly: item.firstLoginOnly,
        isAnomalyLow: item.isAnomalyLow,
        dataOrigin: "live",
        tags: item.tags,
      };
    });
}
