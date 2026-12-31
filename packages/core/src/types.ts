export type BrandId =
  | "openai"
  | "claude"
  | "gemini"
  | "cursor"
  | "grok"
  | "deepseek"
  | "midjourney"
  | "perplexity"
  | "copilot"
  | "windsurf"
  | "antigravity"
  | "trae"
  | "suno"
  | "elevenlabs"
  | "notion"
  | "kiro"
  | "muse"
  | "video"
  | "mail"
  | "sms"
  | "apple"
  | "infra";

export type PitfallTone = "safe" | "warn" | "risk" | "neutral";

export type SkuForm = "direct" | "account" | "shared" | "cdk" | "tool";

export type MerchantGrade = "A" | "B" | "C" | "D";

export interface PitfallTag {
  code: string;
  label: string;
  tone: PitfallTone;
  detail?: string;
}

export interface SubscriptionQuote {
  id: string;
  skuId: string;
  merchantId: string;
  merchantName: string;
  merchantPlatform: string;
  merchantSales: number;
  merchantUrl: string;
  title: string;
  rawPriceCny: number;
  paymentFeeRate: number; // e.g. 0.03 for 3%
  landedPriceCny: number;
  usdtPrice: number;
  stock: number;
  /** Age at the moment the slice was generated; use verifiedAt for display. */
  verifiedMinutesAgo: number;
  /** ISO time the source shop last answered with this quote. */
  verifiedAt?: string;
  deliveryType: "card_key" | "direct_topup" | "account_handover" | "team_invite";
  warrantyLabel: string;
  requiresPassword: boolean;
  firstLoginOnly: boolean;
  isAnomalyLow: boolean;
  isBait?: boolean;
  baitReason?: string;
  merchantGrade?: MerchantGrade;
  dataOrigin?: "live" | "demo";
  tags: PitfallTag[];
}

export interface PriceHistoryPoint {
  date: string; // YYYY-MM-DD
  minCny: number;
  safeMinCny: number;
  medianCny: number;
}

export interface SkuItem {
  id: string;
  brand: BrandId;
  brandName: string;
  categoryGroup: "gpt" | "claude" | "gemini" | "coding" | "grok" | "infra" | "creative";
  subGroup: string;
  form?: SkuForm;
  name: string;
  shortName: string;
  subtitle: string;
  officialUsd: number;
  officialCny: number;
  lowRegionNote: string;
  resetPlatformRef?: ResetPlatformKey;
  billingCycle: "月付" | "季付" | "年付" | "额度包";
  badge?: string;
  quotesCount: number;
  inStockCount: number;
  outOfStockCount?: number;
  filteredBaitCount?: number;
  minLandedCny: number;
  minRawLandedCny?: number;
  medianLandedCny: number;
  maxLandedCny: number;
  minSafeLandedCny: number;
  lowestMerchantId?: string;
  lowestMerchantName?: string;
  lowestMerchantGrade?: MerchantGrade;
  lowestQuoteTitle?: string;
  priceHistory30d?: PriceHistoryPoint[];
  quotes: SubscriptionQuote[];
}

/** A SKU without its quotes: enough for navigation, search and price labels. */
export type SkuSummary = Omit<SkuItem, "quotes">;

export interface RelayProvider {
  id: string;
  name: string;
  siteUrl: string;
  tier: "官转直连" | "混合渠道" | "高并发专线";
  cnyPerOfficialUsd: number; // ¥ per official $1 usage
  officialRatioLabel: string; // e.g. "0.35x 官方"
  gptCnyPerUsd?: number; // real ¥ per official $1 for GPT models
  claudeCnyPerUsd?: number; // real ¥ per official $1 for Claude models
  geminiCnyPerUsd?: number; // real ¥ per official $1 for Gemini models
  ttftMs: number;
  uptime24h: number; // 0-100
  models: string[];
  paymentMethods: string[];
  verifiedMinutesAgo: number;
  dataOrigin?: "live" | "demo";
  tags: PitfallTag[];
  note: string;
}

export interface OfficialRegionOffer {
  id: string;
  brand: BrandId;
  productName: string;
  regionCode: string;
  regionName: string;
  lat: number;
  lng: number;
  localCurrency: string;
  localPrice: number;
  cnyPrice: number;
  usCnyPrice: number;
  diffPercent: number; // negative means cheaper than US
  paymentNote: string;
  requiresLocalCard: boolean;
}

export interface MarqueeProduct {
  id: string;
  brand: BrandId;
  label: string;
  sublabel: string;
  targetSkuId: string;
  minPriceCny: number;
}

export type ResetPlatformKey = "codex" | "antigravity" | "claude" | "grok";

export interface ResetPlatformMeta {
  key: ResetPlatformKey;
  brand: BrandId;
  name: string;
  endpoint: string;
  subtitle: string;
  sourceUrl: string;
  accountsLabel: string;
  handles: string[];
}

export interface ResetPostContext {
  id?: string;
  author?: string;
  relation?: string;
  text?: string;
  originalText?: string;
  url?: string;
}

export interface ResetPost {
  id: string;
  author: string;
  publishedAt: string;
  stage?: string;
  text: string;
  originalText?: string;
  fullText?: string;
  fullOriginalText?: string;
  context?: ResetPostContext[];
  quotedAuthor?: string;
  quotedText?: string;
  url: string;
}

export interface ResetEventEstimate {
  from?: string;
  through?: string;
  basis?: string;
  label?: string;
  reason?: string;
}

export interface ResetEventPresentation {
  status?: string;
  /** "announced" until the reset starts; `expired` is set once its expected window has passed. */
  phase?: string;
  expired?: boolean;
  reportedAt?: string;
  scopeKnown?: boolean;
  scopeLabel?: string | null;
  kindExplicit?: boolean;
  timeInferred?: boolean;
  audienceZh?: string | null;
  productsZh?: string | null;
}

export interface ResetEvent {
  id: string;
  type: "quota_reset" | "reset_credit" | "outage" | string;
  label: string;
  displayLabel?: string;
  status: string;
  title?: string;
  scope?: string;
  createdAt: string;
  updatedAt?: string;
  confirmedAt?: string | null;
  occurredOn?: string | null;
  confirmationBasis?: string;
  presentation?: ResetEventPresentation;
  estimate?: ResetEventEstimate | null;
  schedule?: ResetEventEstimate | null;
  posts?: ResetPost[];
  url?: string;
}

export interface ResetOutage {
  postId?: string;
  author?: string;
  publishedAt?: string;
  text?: string;
  originalText?: string;
  recoveredAt?: string | null;
  resetEventId?: string | null;
  url?: string;
}

export interface ResetMonitorMeta {
  status?: string;
  lastAttemptAt?: string;
  lastCollectedAt?: string;
  lastVerifiedAt?: string;
  heldWindowCount?: number;
  pendingCount?: number;
  reviewCount?: number;
}

export interface ResetApiPayload {
  schemaVersion: number;
  timezone: string;
  today: string;
  checkedAt: string;
  historyFrom: string;
  count: number;
  events: ResetEvent[];
  monitor?: ResetMonitorMeta;
  outage?: ResetOutage | null;
  isPartial?: boolean;
  sourceMode?: "live" | "cached_snapshot";
}

export interface ResetStatsSummary {
  quotaResets90d: number;
  resetCredits90d: number;
  medianIntervalDays: number | null;
  lastQuotaResetDate: string | null;
}

export interface SyncMetaSlice {
  generatedAt: string;
  fxUsdCny: number;
  fxSource: string;
  liveMerchantsSynced: number;
  liveRelaysProbed: number;
  sqliteDbPath: string;
  adapterSummary: Array<{
    sourceId: string;
    adapter: string;
    status: "ok" | "skipped" | "error";
    itemsCount: number;
    latencyMs: number;
    note?: string;
  }>;
}

export interface MerchantDirectoryEntry {
  id: string;
  name: string;
  siteUrl: string;
  platform: string;
  grade: MerchantGrade;
  score: number;
  skusCount: number;
  quotesCount: number;
  inStockCount: number;
  baitCount: number;
  minPriceCny: number;
  categories: string[];
  forms: SkuForm[];
  paymentFeeRate: number;
  verifiedMinutesAgo: number;
  note?: string;
  dataOrigin: "live" | "demo";
}

export interface MerchantDirectorySlice {
  generatedAt: string;
  totalMerchants: number;
  gradeCounts: Record<MerchantGrade, number>;
  items: MerchantDirectoryEntry[];
}

/** Observed daily prices only, never back-filled with estimates. Kept in its own slice so CI, which has no database, can carry it forward. */
export interface PriceHistorySlice {
  generatedAt: string;
  skus: Record<string, PriceHistoryPoint[]>;
}

export interface CatalogSummarySlice {
  generatedAt: string;
  fxUsdCny: number;
  merchantCount: number;
  skuCount: number;
  relayCount: number;
  totalQuotesCount?: number;
  filteredBaitTotal?: number;
  marquee: MarqueeProduct[];
  skus: SkuSummary[];
}
