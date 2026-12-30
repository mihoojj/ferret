import { z } from "zod";
import type {
  MerchantDirectoryEntry,
  MerchantGrade,
  PitfallTag,
  SkuForm,
  SkuItem,
  SubscriptionQuote,
} from "./types.js";

export const DEFAULT_USD_CNY_RATE = 7.24;

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

export function calculateLandedPrice(rawPriceCny: number, paymentFeeRate: number): number {
  return round2(rawPriceCny * (1 + Math.max(0, paymentFeeRate)));
}

export function convertToUsdt(landedPriceCny: number, usdCnyRate = DEFAULT_USD_CNY_RATE): number {
  return round2(landedPriceCny / usdCnyRate);
}

/**
 * Infers canonical product form so direct top-up, ready accounts, shared seats,
 * CDK/credit packs, and infra tools never pollute each other's lowest price.
 */
export function inferSkuForm(params: {
  id: string;
  name: string;
  subGroup?: string;
  categoryGroup?: string;
}): SkuForm {
  const id = params.id.toLowerCase();
  const text = `${params.id} ${params.name} ${params.subGroup || ""}`;
  if (
    id.includes("family") ||
    id.includes("team-short") ||
    /拼车|家庭组|合租|共享/.test(text)
  ) {
    return "shared";
  }
  if (
    id.includes("cdk") ||
    id.includes("credits") ||
    id.includes("points") ||
    id.includes("gift-card") ||
    id.includes("api") ||
    /卡密|cdk|点数|积分|额度包|礼品卡/i.test(text)
  ) {
    return "cdk";
  }
  if (
    id.includes("email") ||
    id.includes("mail") ||
    id.includes("sms") ||
    id.includes("apple-id") ||
    id.includes("residential-ip") ||
    id.includes("virtual-card") ||
    id.includes("kyc") ||
    id.includes("telegram") ||
    /邮箱|接码|虚拟卡|住宅|apple\s*id|kyc|实名/i.test(text)
  ) {
    return "tool";
  }
  if (
    id.includes("account") ||
    id.includes("acct") ||
    id.includes("muse-account") ||
    /成品号|独享号|白号|普号|积分号/.test(text)
  ) {
    return "account";
  }
  return "direct";
}

const BAIT_TITLE_PATTERN =
  /补差价|补价|差价专拍|定金|预付|咨询拍|拍前联系|联系客服|专拍链接|测试商品|测试拍|一元拍|1元拍|代理加盟|合伙人|批发专拍|体验1天|1天体验|首单体验|仅拍运费|运费补拍|占位/i;

/**
 * Transparent anti-bait filter: flags deposit/placeholder/ultra-short hook listings
 * so they never distort a SKU's real lowest landed price.
 */
export function detectBaitQuote(params: {
  title: string;
  landedPriceCny: number;
  officialCny: number;
  medianLandedCny: number;
  form: SkuForm;
}): { isBait: boolean; reason?: string } {
  const { title, landedPriceCny, officialCny, medianLandedCny, form } = params;

  if (!Number.isFinite(landedPriceCny) || landedPriceCny <= 0) {
    return { isBait: true, reason: "无效价格" };
  }
  if (BAIT_TITLE_PATTERN.test(title)) {
    return { isBait: true, reason: "引流/差价/咨询专拍" };
  }
  if (form !== "tool" && landedPriceCny < 2) {
    return { isBait: true, reason: "极低引流标价" };
  }
  if (form === "direct" && officialCny >= 100 && landedPriceCny < officialCny * 0.22) {
    return { isBait: true, reason: "远低于官价底线" };
  }
  if (form === "account" && officialCny >= 100 && landedPriceCny < officialCny * 0.14) {
    return { isBait: true, reason: "疑似空号/天卡引流" };
  }
  if (form === "cdk" && officialCny >= 80 && landedPriceCny < officialCny * 0.18) {
    return { isBait: true, reason: "异常低价卡密" };
  }
  if (
    form !== "tool" &&
    medianLandedCny >= 30 &&
    landedPriceCny < medianLandedCny * 0.32
  ) {
    return { isBait: true, reason: "偏离中位价过低" };
  }

  return { isBait: false };
}

/**
 * Computes transparent A/B/C/D public-signal grades for every live merchant.
 * Grades reflect breadth, stock health, cleanliness & platform transparency — never paid.
 */
export function computeMerchantDirectory(
  skus: SkuItem[],
  registryHints?: Map<
    string,
    { siteUrl?: string; note?: string; estimatedSales?: number; defaultFeeRate?: number }
  >,
): { entries: MerchantDirectoryEntry[]; gradeByMerchantId: Map<string, MerchantGrade> } {
  interface Acc {
    id: string;
    name: string;
    siteUrl: string;
    platform: string;
    skuIds: Set<string>;
    quotesCount: number;
    inStockCount: number;
    baitCount: number;
    minPriceCny: number;
    categories: Set<string>;
    forms: Set<SkuForm>;
    feeRate: number;
    sales: number;
    verifiedMin: number;
    dataOrigin: "live" | "demo";
  }

  const accMap = new Map<string, Acc>();
  const BRAND_LABEL: Record<string, string> = {
    openai: "ChatGPT",
    claude: "Claude",
    gemini: "Gemini",
    antigravity: "反重力",
    cursor: "Cursor",
    grok: "Grok",
    copilot: "Copilot",
    windsurf: "Windsurf",
    perplexity: "Perplexity",
    midjourney: "Midjourney",
    muse: "Muse",
    mail: "邮箱",
    sms: "接码",
    apple: "Apple ID",
    infra: "工具",
  };

  for (const sku of skus) {
    const form = sku.form ?? inferSkuForm(sku);
    const catLabel = BRAND_LABEL[sku.brand] || sku.brandName || "AI";
    for (const q of sku.quotes) {
      if (q.dataOrigin === "demo") continue;
      let acc = accMap.get(q.merchantId);
      if (!acc) {
        let originUrl = q.merchantUrl;
        try {
          originUrl = new URL(q.merchantUrl).origin;
        } catch {
          // keep raw
        }
        const hint = registryHints?.get(q.merchantId);
        acc = {
          id: q.merchantId,
          name: q.merchantName,
          siteUrl: hint?.siteUrl || originUrl,
          platform: q.merchantPlatform,
          skuIds: new Set(),
          quotesCount: 0,
          inStockCount: 0,
          baitCount: 0,
          minPriceCny: Number.POSITIVE_INFINITY,
          categories: new Set(),
          forms: new Set(),
          feeRate: q.paymentFeeRate,
          sales: q.merchantSales || hint?.estimatedSales || 0,
          verifiedMin: q.verifiedMinutesAgo,
          dataOrigin: "live",
        };
        accMap.set(q.merchantId, acc);
      }
      acc.skuIds.add(sku.id);
      acc.quotesCount += 1;
      if (q.stock > 0) acc.inStockCount += 1;
      if (q.isBait) acc.baitCount += 1;
      if (!q.isBait && q.stock > 0 && q.landedPriceCny < acc.minPriceCny) {
        acc.minPriceCny = q.landedPriceCny;
      }
      acc.categories.add(catLabel);
      acc.forms.add(form);
      acc.verifiedMin = Math.min(acc.verifiedMin, q.verifiedMinutesAgo);
    }
  }

  const entries: MerchantDirectoryEntry[] = [];
  const gradeByMerchantId = new Map<string, MerchantGrade>();

  for (const acc of accMap.values()) {
    const skusCount = acc.skuIds.size;
    const stockRatio = acc.quotesCount > 0 ? acc.inStockCount / acc.quotesCount : 0;
    const baitRatio = acc.quotesCount > 0 ? acc.baitCount / acc.quotesCount : 0;

    // 0-100 transparent public-signal score
    const breadthScore = Math.min(45, skusCount * 3.5 + Math.min(20, acc.quotesCount * 0.45));
    const stockScore = Math.round(stockRatio * 20);
    const cleanScore = Math.round((1 - Math.min(1, baitRatio * 1.6)) * 15);
    const platScore = /独角|Dujiao|异次元|16688|云猫|链动|OpenFeed|bigejia/i.test(acc.platform)
      ? 10
      : 7;
    const signalScore = acc.sales >= 3000 ? 10 : acc.sales > 0 ? 6 : 4;
    const score = Math.max(10, Math.min(99, Math.round(breadthScore + stockScore + cleanScore + platScore + signalScore)));

    let grade: MerchantGrade = "C";
    if (
      acc.inStockCount === 0 ||
      stockRatio < 0.15 ||
      baitRatio > 0.5 ||
      !acc.name ||
      acc.name.includes("待认领")
    ) {
      grade = "D";
    } else if (
      score >= 76 &&
      skusCount >= 4 &&
      acc.quotesCount >= 10 &&
      stockRatio >= 0.5 &&
      baitRatio <= 0.25
    ) {
      grade = "A";
    } else if (score >= 56 && skusCount >= 2 && acc.quotesCount >= 3 && stockRatio >= 0.3) {
      grade = "B";
    } else if (acc.quotesCount >= 1) {
      grade = "C";
    } else {
      grade = "D";
    }

    gradeByMerchantId.set(acc.id, grade);
    const hint = registryHints?.get(acc.id);
    entries.push({
      id: acc.id,
      name: acc.name,
      siteUrl: acc.siteUrl,
      platform: acc.platform,
      grade,
      score,
      skusCount,
      quotesCount: acc.quotesCount,
      inStockCount: acc.inStockCount,
      baitCount: acc.baitCount,
      minPriceCny: Number.isFinite(acc.minPriceCny) ? round2(acc.minPriceCny) : 0,
      categories: [...acc.categories].slice(0, 6),
      forms: [...acc.forms],
      paymentFeeRate: acc.feeRate,
      verifiedMinutesAgo: acc.verifiedMin,
      note: hint?.note,
      dataOrigin: acc.dataOrigin,
    });
  }

  const gradeRank: Record<MerchantGrade, number> = { A: 0, B: 1, C: 2, D: 3 };
  entries.sort(
    (a, b) =>
      gradeRank[a.grade] - gradeRank[b.grade] ||
      b.score - a.score ||
      b.quotesCount - a.quotesCount,
  );

  return { entries, gradeByMerchantId };
}

export interface PitfallAnalysis {
  requiresPassword: boolean;
  firstLoginOnly: boolean;
  isAnomalyLow: boolean;
  tags: PitfallTag[];
}

/** Quotes that may be promoted as "the lowest price": no bait, no abnormal low price, no first-login-only cover, no D-grade shop. */
export function isSafeQuote(
  q: Pick<SubscriptionQuote, "isBait" | "isAnomalyLow" | "firstLoginOnly" | "merchantGrade">,
): boolean {
  return !q.isBait && !q.isAnomalyLow && !q.firstLoginOnly && q.merchantGrade !== "D";
}

/**
 * Transparent rule-based AI pitfall detector.
 * Flags hidden terms in merchant titles and abnormal low-price outliers.
 */
export function analyzeQuotePitfalls(params: {
  title: string;
  landedPriceCny: number;
  medianLandedCny: number;
  extraTags?: PitfallTag[];
}): PitfallAnalysis {
  const { title, landedPriceCny, medianLandedCny, extraTags = [] } = params;
  const tags: PitfallTag[] = [];
  const lower = title.toLowerCase();

  const firstLoginOnly = /仅保首登|首登质保|临时通道|不保售后|首登即止/.test(title);
  const shortWarranty15 = /(?:质保|保)15天|15天质保/.test(title);
  const shortWarrantyAny =
    shortWarranty15 || /(?:质保|保)(?:14|10|7|3|1)天|(?:14|10|7|3|1)天质保|保\d+[hH小时]/.test(title);
  const noBanWarranty = /不质保封号|不包封号|封号不保/.test(title);
  const existingSubOnly = /限老号续费|订阅期间续费|当前是free不行|仅限老号|老号专充/.test(title);
  const requiresPassword = /需交密码|需发邮箱密码|人工代登|提供密码|上号代充|协助充值/.test(title);
  const isShared = /共享|合租|拼车|车位|4人车|5人车|家庭组|可能中途掉车/.test(title);

  const dualWarranty = /双质保|保订阅.{0,3}保封号|全保|满月全保|全月质保|30天全保/.test(title);
  const warranty30 = /质保30天|保30天|质保订阅30天|质保一个月|30天订阅保|质保订阅/.test(title);
  const warranty25 = /质保25天|25天质保|质保28天/.test(title);
  const selfAccount = /充自己号|直冲自己账号|直充自己账号|本人号|本人账号|官方直充|官方充值|官方代充/.test(title);
  const noPassword = /免交密码|免登自助|无需密码/.test(title);
  const cardKey = /卡密|cdk|激活码|兑换码|自助充值|自助卡充/i.test(title);
  const bankCard = /银行卡充|卡充|卡付|正规卡|美卡/.test(title);
  const iosIap = /ios|苹果内购|app\s*store/i.test(lower);
  const autoDeliver = /自动发货|自动秒发|秒发|24h|全自动/i.test(lower);
  const renewable = /可原号续费|原号续费|老号续费|可原家庭组续期/.test(title);
  const stockable = /可囤卡|可屯/.test(title);
  const exclusive = /独享|独立账号|个人独享|个人号独享|成品号/.test(title);
  const invoice = /可开票|可开发票|带发票/.test(title);
  const receipt = /带账单|官方账单|带凭证/.test(title);
  const has2fa = /2fa/i.test(lower);

  const regionChecks: Array<[string, string, RegExp]> = [
    ["reg_ph", "菲区", /菲区|菲律宾/],
    ["reg_us", "美区", /美区|美国/],
    ["reg_jp", "日区", /日区|日本/],
    ["reg_cl", "智利区", /智利/],
    ["reg_eg", "埃及区", /埃及/],
    ["reg_tr", "土区", /土区|土耳其/],
    ["reg_br", "巴西区", /巴西/],
  ];

  const isAnomalyLow = medianLandedCny > 0 && landedPriceCny < medianLandedCny * 0.65;

  // Risk & warning tags first (always highlighted)
  if (isAnomalyLow) tags.push({ code: "anomaly_low", label: "异常低价预警", tone: "risk" });
  if (firstLoginOnly) tags.push({ code: "first_login_only", label: "仅保首登", tone: "warn" });
  if (noBanWarranty) tags.push({ code: "no_ban_warranty", label: "封号不保", tone: "warn" });
  if (existingSubOnly) tags.push({ code: "existing_sub_only", label: "限老号续费", tone: "warn" });
  if (requiresPassword) tags.push({ code: "requires_password", label: "需交密码", tone: "warn" });
  if (isShared) tags.push({ code: "shared", label: "拼车共享", tone: "warn" });

  // Core positive guarantees (never grant 满月全保 / 质保30天 when title specifies short warranty like 质保15天)
  if (shortWarranty15 && !firstLoginOnly) {
    tags.push({ code: "warranty_15d", label: "质保15天", tone: "warn" });
  } else if (shortWarrantyAny && !firstLoginOnly) {
    tags.push({ code: "warranty_short", label: "短周期质保", tone: "warn" });
  } else if (dualWarranty && !firstLoginOnly) {
    tags.push({ code: "dual_warranty", label: "满月全保", tone: "safe" });
  } else if (warranty30 && !firstLoginOnly) {
    tags.push({ code: "warranty_30d", label: "质保30天", tone: "safe" });
  } else if (warranty25 && !firstLoginOnly) {
    tags.push({ code: "warranty_25d", label: "质保25天", tone: "safe" });
  }
  if (noPassword && !requiresPassword) {
    tags.push({ code: "no_password", label: "免交密码", tone: "safe" });
  }

  // Informational attributes (rendered cleanly with dot separators in QuoteTable)
  if (selfAccount) tags.push({ code: "self_account", label: "充自己号", tone: "neutral" });
  for (const [code, label, re] of regionChecks) {
    if (re.test(title)) {
      tags.push({ code, label, tone: "neutral" });
      break;
    }
  }
  if (cardKey) tags.push({ code: "card_key", label: "卡密兑换", tone: "neutral" });
  if (iosIap) tags.push({ code: "ios_iap", label: "iOS内购", tone: "neutral" });
  else if (bankCard) tags.push({ code: "bank_card", label: "银行卡充", tone: "neutral" });
  if (autoDeliver) tags.push({ code: "auto_deliver", label: "自动发货", tone: "neutral" });
  if (renewable) tags.push({ code: "renewable", label: "支持续费", tone: "neutral" });
  if (receipt) tags.push({ code: "receipt", label: "带账单", tone: "neutral" });
  if (invoice) tags.push({ code: "invoice", label: "可开发票", tone: "neutral" });
  if (stockable) tags.push({ code: "stockable", label: "可囤卡", tone: "neutral" });
  if (has2fa) tags.push({ code: "has_2fa", label: "含2FA", tone: "neutral" });
  if (exclusive && !isShared && !selfAccount) {
    tags.push({ code: "exclusive", label: "独享", tone: "neutral" });
  }

  for (const t of extraTags) {
    if (!tags.some((existing) => existing.code === t.code)) {
      tags.push(t);
    }
  }

  return {
    requiresPassword,
    firstLoginOnly,
    isAnomalyLow,
    tags: tags.slice(0, 8),
  };
}

/**
 * Open MIT Merchant Feed Specification (for community PR / Issue auto-onboarding).
 */
export const MerchantFeedSchema = z.object({
  schemaVersion: z.literal(1),
  merchant: z.object({
    id: z.string().min(2).max(64),
    name: z.string().min(1).max(64),
    siteUrl: z.string().url(),
    platform: z.enum(["OpenFeed", "独角数卡", "自研系统", "New-API", "One-API"]),
    paymentFeeRate: z.number().min(0).max(0.2).default(0),
  }),
  updatedAt: z.string(),
  items: z.array(
    z.object({
      skuId: z.string(),
      title: z.string().min(2).max(160),
      priceCny: z.number().positive(),
      stock: z.number().int().min(0),
      buyUrl: z.string().url(),
      warrantyLabel: z.string().optional(),
    }),
  ),
});

export type MerchantFeedPayload = z.infer<typeof MerchantFeedSchema>;

/**
 * Community Registry schemas for `registry/merchants.json` & `registry/relays.json`.
 * Validated automatically by GitHub Actions on every PR.
 */
export const MerchantRegistryEntrySchema = z.object({
  id: z.string().min(2).max(64).regex(/^[a-z0-9-]+$/),
  name: z.string().min(1).max(64),
  adapter: z.enum(["openfeed", "dujiao", "acgfaka", "shop16688", "catfk", "bigejia", "public-catalog", "jsonld"]),
  enabled: z.boolean().default(true),
  siteUrl: z.string().url(),
  feedUrl: z.string().url(),
  defaultFeeRate: z.number().min(0).max(0.2).default(0),
  estimatedSales: z.number().int().min(0).default(0),
  affParam: z.string().max(120).optional(),
  categoryFilter: z.string().max(200).optional(),
  maxPages: z.number().int().min(1).max(20).optional(),
  note: z.string().max(160).optional(),
});

export const MerchantRegistrySchema = z.object({
  schemaVersion: z.literal(1),
  merchants: z.array(MerchantRegistryEntrySchema),
});

export const RelayRegistryEntrySchema = z.object({
  id: z.string().min(2).max(64).regex(/^[a-z0-9-]+$/),
  name: z.string().min(1).max(64),
  enabled: z.boolean().default(true),
  protocol: z.enum(["new-api", "sub2api-plaza", "provider-pricing", "martllm"]).default("new-api"),
  siteUrl: z.string().url(),
  probeUrl: z.string().url(),
  pricingUrl: z.string().url().optional(),
  tier: z.enum(["官转直连", "混合渠道", "高并发专线"]),
  cnyPerOfficialUsd: z.number().positive().max(20),
  models: z.array(z.string().min(1)).min(1),
  paymentMethods: z.array(z.string().min(1)).min(1),
  affParam: z.string().max(120).optional(),
  note: z.string().max(160).optional(),
});

export const RelayRegistrySchema = z.object({
  schemaVersion: z.literal(1),
  relays: z.array(RelayRegistryEntrySchema),
});

export type MerchantRegistryEntry = z.infer<typeof MerchantRegistryEntrySchema>;
export type RelayRegistryEntry = z.infer<typeof RelayRegistryEntrySchema>;

/**
 * Infer warranty label & delivery type from raw merchant title when omitted.
 */
export function inferQuoteMetadata(title: string): {
  deliveryType: "card_key" | "direct_topup" | "account_handover" | "team_invite";
  warrantyLabel: string;
} {
  let deliveryType: "card_key" | "direct_topup" | "account_handover" | "team_invite" = "direct_topup";
  if (/卡密|激活码|兑换码/.test(title)) {
    deliveryType = "card_key";
  } else if (/席位|邀请|team|家庭组|车位/i.test(title)) {
    deliveryType = "team_invite";
  } else if (/成品号|独享号|独立账号|新号/.test(title)) {
    deliveryType = "account_handover";
  }

  let warrantyLabel = "按店规质保";
  if (/仅保首登|首登质保|临时通道|不保售后/.test(title)) {
    warrantyLabel = "仅保首登";
  } else if (/满月全保|全月质保|翻车包补|翻车按天退/.test(title)) {
    warrantyLabel = "满月全保";
  } else if (/官方直充|正规礼品卡|苹果内购/.test(title)) {
    warrantyLabel = "官方通道质保";
  }

  return { deliveryType, warrantyLabel };
}
