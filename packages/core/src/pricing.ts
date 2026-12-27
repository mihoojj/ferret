import { z } from "zod";
import type { PitfallTag } from "./types.js";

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

export interface PitfallAnalysis {
  requiresPassword: boolean;
  firstLoginOnly: boolean;
  isAnomalyLow: boolean;
  tags: PitfallTag[];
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

  // Core positive guarantees
  if (dualWarranty && !firstLoginOnly) {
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
  adapter: z.enum(["openfeed", "dujiao", "bigejia", "public-catalog", "jsonld"]),
  enabled: z.boolean().default(true),
  siteUrl: z.string().url(),
  feedUrl: z.string().url(),
  defaultFeeRate: z.number().min(0).max(0.2).default(0),
  estimatedSales: z.number().int().min(0).default(0),
  affParam: z.string().max(120).optional(),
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
