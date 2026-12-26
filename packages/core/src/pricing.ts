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
  return round1(rawPriceCny * (1 + Math.max(0, paymentFeeRate)));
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

  const firstLoginOnly = /仅保首登|首登质保|临时通道|不保售后|首登即止|不质保封号|不包封号/.test(title);
  const requiresPassword = /需交密码|需发邮箱密码|人工代登|提供密码|上号代充|协助充值/.test(title);
  const isShared = /共享|合租|拼车|车位|4人车|5人车|家庭组|可能中途掉车/.test(title);
  const fullMonth = /满月全保|全月质保|翻车包补|官方直充|官方充值|官方代充|正规礼品卡|翻车按天退|质保30天|保30天|双质保|质保订阅/.test(title);
  const noPassword = /免交密码|免登自助|卡密|激活码|链接直充|无需密码|cdk|自助充值/i.test(title);
  const renewable = /可原号续费|原号续费|老号续费|直冲自己账号|直充自己账号|可原家庭组续期/.test(title);
  const exclusive = /独享|独立账号|个人独享|个人号独享|成品号/.test(title);
  const has2fa = /2fa|带账单|带发票|可开票|可开发票/i.test(lower);

  const isAnomalyLow = medianLandedCny > 0 && landedPriceCny < medianLandedCny * 0.72;

  if (fullMonth && !firstLoginOnly) {
    tags.push({ code: "full_warranty", label: "满月全保", tone: "safe" });
  }
  if (noPassword && !requiresPassword) {
    tags.push({ code: "no_password", label: "免交密码", tone: "safe" });
  }
  if (renewable) {
    tags.push({ code: "renewable", label: "可原号续费", tone: "safe" });
  }
  if (exclusive && !isShared) {
    tags.push({ code: "exclusive", label: "独享", tone: "neutral" });
  }
  if (has2fa) {
    tags.push({ code: "receipt", label: "带账单凭证", tone: "neutral" });
  }
  if (isShared) {
    tags.push({ code: "shared", label: "多人共享车", tone: "warn" });
  }
  if (requiresPassword) {
    tags.push({ code: "requires_password", label: "需交密码", tone: "warn" });
  }
  if (firstLoginOnly) {
    tags.push({ code: "first_login_only", label: "仅保首登", tone: "warn" });
  }
  if (isAnomalyLow) {
    tags.push({ code: "anomaly_low", label: "异常低价预警", tone: "risk" });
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
    tags,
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
  adapter: z.enum(["openfeed", "dujiao", "bigejia", "public-catalog"]),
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
