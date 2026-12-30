import { EXTRA_SKU_SEEDS, OFFICIAL_REGIONS_2026 } from "./catalog-extra.js";
import type { RawQuoteSeed, RawSkuSeed } from "./catalog-extra.js";
import {
  DEFAULT_USD_CNY_RATE,
  analyzeQuotePitfalls,
  calculateLandedPrice,
  computeMerchantDirectory,
  convertToUsdt,
  detectBaitQuote,
  inferSkuForm,
  round1,
} from "./pricing.js";
import type {
  BrandId,
  CatalogSummarySlice,
  MarqueeProduct,
  MerchantDirectorySlice,
  MerchantGrade,
  OfficialRegionOffer,
  PriceHistoryPoint,
  RelayProvider,
  SkuItem,
  SubscriptionQuote,
} from "./types.js";

function generateBaselineHistory(
  skuId: string,
  minLandedCny: number,
  safeMinCny: number,
  medianLandedCny: number,
  days = 30,
): PriceHistoryPoint[] {
  let seed = 0;
  for (let i = 0; i < skuId.length; i += 1) {
    seed = (seed * 31 + skuId.charCodeAt(i)) % 997;
  }
  const now = new Date();
  const points: PriceHistoryPoint[] = [];
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const d = new Date(now);
    d.setUTCDate(d.getUTCDate() - offset);
    const date = d.toISOString().slice(0, 10);
    if (offset === 0) {
      points.push({
        date,
        minCny: round1(minLandedCny),
        safeMinCny: round1(safeMinCny),
        medianCny: round1(medianLandedCny),
      });
      continue;
    }
    const wave = Math.sin((offset + seed) * 0.42) * 0.032 + Math.cos((offset * 1.7 + seed) * 0.23) * 0.018;
    const drift = (offset / days) * 0.025;
    const factor = 1 + wave + drift;
    points.push({
      date,
      minCny: round1(Math.max(1, minLandedCny * factor)),
      safeMinCny: round1(Math.max(1, safeMinCny * (1 + wave * 0.7 + drift * 0.8))),
      medianCny: round1(Math.max(1, medianLandedCny * (1 + wave * 0.55 + drift * 0.6))),
    });
  }
  return points;
}

export function recomputeSkuMetrics(
  base: Omit<
    SkuItem,
    | "quotesCount"
    | "inStockCount"
    | "outOfStockCount"
    | "filteredBaitCount"
    | "minLandedCny"
    | "minRawLandedCny"
    | "medianLandedCny"
    | "maxLandedCny"
    | "minSafeLandedCny"
    | "lowestMerchantId"
    | "lowestMerchantName"
    | "lowestMerchantGrade"
    | "lowestQuoteTitle"
    | "officialCny"
  >,
  fxUsdCny = DEFAULT_USD_CNY_RATE,
  historyOverride?: PriceHistoryPoint[],
  merchantGrades?: Map<string, MerchantGrade>,
): SkuItem {
  const form = base.form ?? inferSkuForm(base);
  const officialCny = round1(base.officialUsd * fxUsdCny);

  // First pass: calculate raw landed prices and rough median on positive prices
  const rawLanded = base.quotes
    .map((q) => calculateLandedPrice(q.rawPriceCny, q.paymentFeeRate))
    .filter((n) => Number.isFinite(n) && n > 0)
    .sort((a, b) => a - b);
  const roughMedian = rawLanded[Math.floor(rawLanded.length / 2)] ?? 0;

  const analyzedQuotes: SubscriptionQuote[] = base.quotes
    .map((q) => {
      const landedPriceCny = calculateLandedPrice(q.rawPriceCny, q.paymentFeeRate);
      const usdtPrice = convertToUsdt(landedPriceCny, fxUsdCny);
      const bait = detectBaitQuote({
        title: q.title,
        landedPriceCny,
        officialCny,
        medianLandedCny: roughMedian,
        form,
      });
      const analysis = analyzeQuotePitfalls({
        title: q.title,
        landedPriceCny,
        medianLandedCny: roughMedian,
      });
      const grade = merchantGrades?.get(q.merchantId) ?? q.merchantGrade;
      const tags = [...analysis.tags];
      if (bait.isBait && !tags.some((t) => t.code === "bait_filtered")) {
        tags.unshift({
          code: "bait_filtered",
          label: bait.reason || "疑似引流价",
          tone: "risk",
        });
      }
      return {
        ...q,
        skuId: base.id,
        landedPriceCny,
        usdtPrice,
        requiresPassword: analysis.requiresPassword,
        firstLoginOnly: analysis.firstLoginOnly,
        isAnomalyLow: analysis.isAnomalyLow || bait.isBait,
        isBait: bait.isBait,
        baitReason: bait.reason,
        merchantGrade: grade,
        tags: tags.slice(0, 8),
      };
    })
    .sort((a, b) => {
      const aBait = a.isBait ? 1 : 0;
      const bBait = b.isBait ? 1 : 0;
      if (aBait !== bBait) return aBait - bBait;
      const aOos = a.stock > 0 ? 0 : 1;
      const bOos = b.stock > 0 ? 0 : 1;
      if (aOos !== bOos) return aOos - bOos;
      return a.landedPriceCny - b.landedPriceCny;
    });

  const nonBaitQuotes = analyzedQuotes.filter((q) => !q.isBait);
  const cleanLanded = nonBaitQuotes.map((q) => q.landedPriceCny).sort((a, b) => a - b);
  const medianLandedCny =
    cleanLanded[Math.floor(cleanLanded.length / 2)] ?? roughMedian;
  const maxLandedCny =
    cleanLanded[cleanLanded.length - 1] ?? rawLanded[rawLanded.length - 1] ?? 0;

  const inStockQuotes = analyzedQuotes.filter((q) => q.stock > 0);
  const outOfStockCount = analyzedQuotes.length - inStockQuotes.length;
  const filteredBaitCount = analyzedQuotes.filter((q) => q.isBait).length;

  const rawInStock = [...inStockQuotes].sort((a, b) => a.landedPriceCny - b.landedPriceCny);
  const minRawLandedCny = rawInStock[0]?.landedPriceCny ?? analyzedQuotes[0]?.landedPriceCny ?? 0;

  const cleanInStock = inStockQuotes
    .filter((q) => !q.isBait && q.merchantGrade !== "D")
    .sort((a, b) => a.landedPriceCny - b.landedPriceCny);
  const cleanFallback = nonBaitQuotes
    .filter((q) => q.merchantGrade !== "D")
    .sort((a, b) => a.landedPriceCny - b.landedPriceCny);
  const pool =
    cleanInStock.length > 0
      ? cleanInStock
      : cleanFallback.length > 0
        ? cleanFallback
        : rawInStock.length > 0
          ? rawInStock
          : analyzedQuotes;

  const safePool = pool.filter(
    (q) => !q.firstLoginOnly && !q.isAnomalyLow && !q.isBait,
  );
  const bestQuote = pool[0];
  const minLandedCny = bestQuote?.landedPriceCny ?? 0;
  const minSafeLandedCny = safePool[0]?.landedPriceCny ?? minLandedCny;

  return {
    ...base,
    form,
    officialCny,
    quotesCount: analyzedQuotes.length,
    inStockCount: inStockQuotes.filter((q) => !q.isBait).length,
    outOfStockCount,
    filteredBaitCount,
    minLandedCny,
    minRawLandedCny,
    medianLandedCny,
    maxLandedCny,
    minSafeLandedCny,
    lowestMerchantId: bestQuote?.merchantId,
    lowestMerchantName: bestQuote?.merchantName,
    lowestMerchantGrade: bestQuote?.merchantGrade,
    lowestQuoteTitle: bestQuote?.title,
    priceHistory30d:
      historyOverride && historyOverride.length > 0
        ? historyOverride
        : generateBaselineHistory(base.id, minLandedCny, minSafeLandedCny, medianLandedCny),
    quotes: analyzedQuotes,
  };
}

function hydrateSku(seed: RawSkuSeed): SkuItem {
  const placeholderQuotes: SubscriptionQuote[] = seed.quotes.map((q) => ({
    ...q,
    skuId: seed.id,
    landedPriceCny: calculateLandedPrice(q.rawPriceCny, q.paymentFeeRate),
    usdtPrice: convertToUsdt(calculateLandedPrice(q.rawPriceCny, q.paymentFeeRate), DEFAULT_USD_CNY_RATE),
    requiresPassword: false,
    firstLoginOnly: false,
    isAnomalyLow: false,
    tags: [],
  }));

  return recomputeSkuMetrics(
    {
      id: seed.id,
      brand: seed.brand,
      brandName: seed.brandName,
      categoryGroup: seed.categoryGroup,
      subGroup: seed.subGroup,
      name: seed.name,
      shortName: seed.shortName,
      subtitle: seed.subtitle,
      officialUsd: seed.officialUsd,
      lowRegionNote: seed.lowRegionNote,
      resetPlatformRef: seed.resetPlatformRef,
      billingCycle: seed.billingCycle,
      badge: seed.badge,
      quotes: placeholderQuotes,
    },
    DEFAULT_USD_CNY_RATE,
  );
}

const RAW_SKU_SEEDS: RawSkuSeed[] = [
  {
    id: "chatgpt-plus",
    brand: "openai",
    brandName: "OpenAI",
    categoryGroup: "gpt",
    subGroup: "PLUS",
    name: "ChatGPT Plus 月付直充",
    shortName: "Plus 月付直充",
    subtitle: "含自助卡密 CDK、官方直充与老号续费，直接充入本人账号，聊天记录完整保留",
    officialUsd: 20,
    lowRegionNote: "菲区 PHP 982 (省 23%)",
    resetPlatformRef: "codex",
    billingCycle: "月付",
    badge: "最热",
    quotes: [
      {
        id: "q-gpt-1",
        merchantId: "m-flash",
        merchantName: "快闪体验车",
        merchantPlatform: "独角数卡",
        merchantSales: 860,
        merchantUrl: "https://example.com/flash-gpt",
        title: "ChatGPT Plus 临时通道代充（特价限购·仅保首登）",
        rawPriceCny: 68,
        paymentFeeRate: 0.04,
        stock: 8,
        verifiedMinutesAgo: 21,
        deliveryType: "direct_topup",
        warrantyLabel: "仅保首登",
      },
      {
        id: "q-gpt-2",
        merchantId: "m-polaris",
        merchantName: "北极星发卡",
        merchantPlatform: "OpenFeed",
        merchantSales: 12400,
        merchantUrl: "https://example.com/polaris-gpt",
        title: "GPT Plus 官方直充卡密 · 免登自助 · 满月全保 · 可原号续费",
        rawPriceCny: 90,
        paymentFeeRate: 0.03,
        stock: 34,
        verifiedMinutesAgo: 8,
        deliveryType: "card_key",
        warrantyLabel: "满月全保",
      },
      {
        id: "q-gpt-3",
        merchantId: "m-aurora",
        merchantName: "极光数字铺",
        merchantPlatform: "独角数卡",
        merchantSales: 5420,
        merchantUrl: "https://example.com/aurora-gpt",
        title: "Plus 月付人工代充 · 稳定老店 · 满月全保 · 需发邮箱密码",
        rawPriceCny: 95,
        paymentFeeRate: 0.02,
        stock: 19,
        verifiedMinutesAgo: 14,
        deliveryType: "direct_topup",
        warrantyLabel: "满月全保",
      },
      {
        id: "q-gpt-4",
        merchantId: "m-lumen",
        merchantName: "拾光数字社",
        merchantPlatform: "OpenFeed",
        merchantSales: 31200,
        merchantUrl: "https://example.com/lumen-gpt",
        title: "正规美区礼品卡直充 Plus 月付 · 独享 · 免交密码 · 带账单截图",
        rawPriceCny: 102,
        paymentFeeRate: 0.01,
        stock: 51,
        verifiedMinutesAgo: 5,
        deliveryType: "card_key",
        warrantyLabel: "满月全保",
      },
      {
        id: "q-gpt-5",
        merchantId: "m-nord",
        merchantName: "北欧慢充所",
        merchantPlatform: "OpenFeed",
        merchantSales: 9100,
        merchantUrl: "https://example.com/nord-gpt",
        title: "ChatGPT Plus 苹果内购稳定直充 · 满月全保 · 可原号续费 · 独享",
        rawPriceCny: 108,
        paymentFeeRate: 0,
        stock: 22,
        verifiedMinutesAgo: 11,
        deliveryType: "card_key",
        warrantyLabel: "满月全保",
      },
    ],
  },
  {
    id: "chatgpt-pro",
    brand: "openai",
    brandName: "OpenAI",
    categoryGroup: "gpt",
    subGroup: "PRO",
    name: "ChatGPT Pro ($200 档)",
    shortName: "Pro 200 刀档",
    subtitle: "深度推理、Codex 最高限额与无限常规对话",
    officialUsd: 200,
    lowRegionNote: "菲区 PHP 8,920 (省 30%)",
    resetPlatformRef: "codex",
    billingCycle: "月付",
    quotes: [
      {
        id: "q-gptpro-1",
        merchantId: "m-share",
        merchantName: "深空拼车栈",
        merchantPlatform: "独角数卡",
        merchantSales: 1480,
        merchantUrl: "https://example.com/share-pro",
        title: "ChatGPT Pro 4人车位共享 · 仅保首登",
        rawPriceCny: 368,
        paymentFeeRate: 0.03,
        stock: 6,
        verifiedMinutesAgo: 18,
        deliveryType: "account_handover",
        warrantyLabel: "仅保首登",
      },
      {
        id: "q-gptpro-2",
        merchantId: "m-lumen",
        merchantName: "拾光数字社",
        merchantPlatform: "OpenFeed",
        merchantSales: 31200,
        merchantUrl: "https://example.com/lumen-pro",
        title: "ChatGPT Pro 独享官方直充 · 满月全保 · 免交密码 · 带账单",
        rawPriceCny: 1180,
        paymentFeeRate: 0.01,
        stock: 12,
        verifiedMinutesAgo: 6,
        deliveryType: "direct_topup",
        warrantyLabel: "满月全保",
      },
      {
        id: "q-gptpro-3",
        merchantId: "m-polaris",
        merchantName: "北极星发卡",
        merchantPlatform: "OpenFeed",
        merchantSales: 12400,
        merchantUrl: "https://example.com/polaris-pro",
        title: "GPT Pro $200 独享原号续费 · 满月全保 · 翻车按天退",
        rawPriceCny: 1220,
        paymentFeeRate: 0.02,
        stock: 9,
        verifiedMinutesAgo: 9,
        deliveryType: "direct_topup",
        warrantyLabel: "满月全保",
      },
    ],
  },
  {
    id: "chatgpt-team",
    brand: "openai",
    brandName: "OpenAI",
    categoryGroup: "gpt",
    subGroup: "TEAM",
    name: "ChatGPT Team 独立席位",
    shortName: "Team 正规席位",
    subtitle: "邮箱邀请加入独立工作区，数据不参与训练",
    officialUsd: 30,
    lowRegionNote: "官方 2 席起 ¥217/席",
    resetPlatformRef: "codex",
    billingCycle: "月付",
    quotes: [
      {
        id: "q-team-1",
        merchantId: "m-polaris",
        merchantName: "北极星发卡",
        merchantPlatform: "OpenFeed",
        merchantSales: 12400,
        merchantUrl: "https://example.com/polaris-team",
        title: "ChatGPT Team 邮箱邀请独享席位 · 免交密码 · 满月全保",
        rawPriceCny: 42,
        paymentFeeRate: 0.02,
        stock: 68,
        verifiedMinutesAgo: 7,
        deliveryType: "team_invite",
        warrantyLabel: "满月全保",
      },
      {
        id: "q-team-2",
        merchantId: "m-aurora",
        merchantName: "极光数字铺",
        merchantPlatform: "独角数卡",
        merchantSales: 5420,
        merchantUrl: "https://example.com/aurora-team",
        title: "GPT Team 独立空间邀请 · 可原号续费 · 满月全保",
        rawPriceCny: 48,
        paymentFeeRate: 0.02,
        stock: 25,
        verifiedMinutesAgo: 15,
        deliveryType: "team_invite",
        warrantyLabel: "满月全保",
      },
    ],
  },
  {
    id: "claude-pro",
    brand: "claude",
    brandName: "Anthropic",
    categoryGroup: "claude",
    subGroup: "PRO",
    name: "Claude Pro 月付直充",
    shortName: "Claude Pro 直充",
    subtitle: "Sonnet / Opus 主力编码与写作，支持 Claude Code 基础额度",
    officialUsd: 20,
    lowRegionNote: "巴基斯坦 PKR 4,900 (省 12%)",
    resetPlatformRef: "claude",
    billingCycle: "月付",
    badge: "推荐",
    quotes: [
      {
        id: "q-cl-1",
        merchantId: "m-flash",
        merchantName: "快闪体验车",
        merchantPlatform: "独角数卡",
        merchantSales: 860,
        merchantUrl: "https://example.com/flash-cl",
        title: "Claude Pro 现号直发（仅保首登·质保24小时）",
        rawPriceCny: 88,
        paymentFeeRate: 0.04,
        stock: 5,
        verifiedMinutesAgo: 26,
        deliveryType: "account_handover",
        warrantyLabel: "仅保首登",
      },
      {
        id: "q-cl-2",
        merchantId: "m-lumen",
        merchantName: "拾光数字社",
        merchantPlatform: "OpenFeed",
        merchantSales: 31200,
        merchantUrl: "https://example.com/lumen-cl",
        title: "Claude Pro 正规美区 iOS 内购代充 · 免交密码 · 满月全保 · 独享",
        rawPriceCny: 132,
        paymentFeeRate: 0.01,
        stock: 29,
        verifiedMinutesAgo: 4,
        deliveryType: "card_key",
        warrantyLabel: "满月全保",
      },
      {
        id: "q-cl-3",
        merchantId: "m-nord",
        merchantName: "北欧慢充所",
        merchantPlatform: "OpenFeed",
        merchantSales: 9100,
        merchantUrl: "https://example.com/nord-cl",
        title: "Claude Pro 原号续费 · 满月全保 · 翻车包补 · 需发邮箱密码",
        rawPriceCny: 138,
        paymentFeeRate: 0,
        stock: 17,
        verifiedMinutesAgo: 12,
        deliveryType: "direct_topup",
        warrantyLabel: "满月全保",
      },
    ],
  },
  {
    id: "claude-max-5x",
    brand: "claude",
    brandName: "Anthropic",
    categoryGroup: "claude",
    subGroup: "MAX",
    name: "Claude Max 5x (Claude Code)",
    shortName: "Max 5x ($100)",
    subtitle: "重度开发者首选，5 倍 Claude Code 与长上下文限额",
    officialUsd: 100,
    lowRegionNote: "新西兰 NZD 174 (省 2%)",
    resetPlatformRef: "claude",
    billingCycle: "月付",
    badge: "开发者",
    quotes: [
      {
        id: "q-clm5-1",
        merchantId: "m-lumen",
        merchantName: "拾光数字社",
        merchantPlatform: "OpenFeed",
        merchantSales: 31200,
        merchantUrl: "https://example.com/lumen-max5",
        title: "Claude Max 5x ($100) 正规卡密直充 · 免交密码 · 满月全保 · 带账单",
        rawPriceCny: 658,
        paymentFeeRate: 0.01,
        stock: 14,
        verifiedMinutesAgo: 6,
        deliveryType: "card_key",
        warrantyLabel: "满月全保",
      },
      {
        id: "q-clm5-2",
        merchantId: "m-polaris",
        merchantName: "北极星发卡",
        merchantPlatform: "OpenFeed",
        merchantSales: 12400,
        merchantUrl: "https://example.com/polaris-max5",
        title: "Claude Max 5x 独享账号 · 可原号续费 · 满月全保",
        rawPriceCny: 675,
        paymentFeeRate: 0.02,
        stock: 8,
        verifiedMinutesAgo: 13,
        deliveryType: "direct_topup",
        warrantyLabel: "满月全保",
      },
    ],
  },
  {
    id: "claude-max-20x",
    brand: "claude",
    brandName: "Anthropic",
    categoryGroup: "claude",
    subGroup: "MAX",
    name: "Claude Max 20x ($200 档)",
    shortName: "Max 20x ($200)",
    subtitle: "全天候高频 Claude Code / Opus 并发工作流",
    officialUsd: 200,
    lowRegionNote: "新西兰 NZD 348 (省 2%)",
    resetPlatformRef: "claude",
    billingCycle: "月付",
    quotes: [
      {
        id: "q-clm20-1",
        merchantId: "m-lumen",
        merchantName: "拾光数字社",
        merchantPlatform: "OpenFeed",
        merchantSales: 31200,
        merchantUrl: "https://example.com/lumen-max20",
        title: "Claude Max 20x 独享直充 · 免交密码 · 满月全保 · 带账单",
        rawPriceCny: 1295,
        paymentFeeRate: 0.01,
        stock: 7,
        verifiedMinutesAgo: 9,
        deliveryType: "direct_topup",
        warrantyLabel: "满月全保",
      },
    ],
  },
  {
    id: "gemini-ai-pro",
    brand: "gemini",
    brandName: "Google",
    categoryGroup: "gemini",
    subGroup: "PRO",
    name: "Google AI Pro (含 2TB)",
    shortName: "AI Pro 个人/家庭",
    subtitle: "含 Gemini 2.5 Pro、NotebookLM Plus 与 2TB 云盘",
    officialUsd: 19.99,
    lowRegionNote: "玻利维亚 BOB 140 (省 40%)",
    resetPlatformRef: "antigravity",
    billingCycle: "月付",
    quotes: [
      {
        id: "q-gem-1",
        merchantId: "m-polaris",
        merchantName: "北极星发卡",
        merchantPlatform: "OpenFeed",
        merchantSales: 12400,
        merchantUrl: "https://example.com/polaris-gem",
        title: "Google AI Pro 家庭组独享席位 · 免交密码 · 满月全保",
        rawPriceCny: 28,
        paymentFeeRate: 0.02,
        stock: 92,
        verifiedMinutesAgo: 5,
        deliveryType: "team_invite",
        warrantyLabel: "满月全保",
      },
      {
        id: "q-gem-2",
        merchantId: "m-nord",
        merchantName: "北欧慢充所",
        merchantPlatform: "OpenFeed",
        merchantSales: 9100,
        merchantUrl: "https://example.com/nord-gem",
        title: "Gemini AI Pro 独立个人号成品 · 独享 · 满月全保 · 可原号续费",
        rawPriceCny: 54,
        paymentFeeRate: 0,
        stock: 41,
        verifiedMinutesAgo: 10,
        deliveryType: "account_handover",
        warrantyLabel: "满月全保",
      },
    ],
  },
  {
    id: "gemini-ai-ultra",
    brand: "gemini",
    brandName: "Google",
    categoryGroup: "gemini",
    subGroup: "ULTRA / 反重力",
    name: "Google AI Ultra (含 Antigravity)",
    shortName: "AI Ultra / 反重力",
    subtitle: "高配 Antigravity 额度、Veo 视频与最高推理配额",
    officialUsd: 249.99,
    lowRegionNote: "玻利维亚 BOB 1,400 (省 40%)",
    resetPlatformRef: "antigravity",
    billingCycle: "月付",
    quotes: [
      {
        id: "q-gemu-1",
        merchantId: "m-lumen",
        merchantName: "拾光数字社",
        merchantPlatform: "OpenFeed",
        merchantSales: 31200,
        merchantUrl: "https://example.com/lumen-ultra",
        title: "Google AI Ultra 独享个人直充 · 满月全保 · 免交密码 · 带账单",
        rawPriceCny: 980,
        paymentFeeRate: 0.01,
        stock: 6,
        verifiedMinutesAgo: 12,
        deliveryType: "direct_topup",
        warrantyLabel: "满月全保",
      },
    ],
  },
  {
    id: "cursor-pro",
    brand: "cursor",
    brandName: "Cursor",
    categoryGroup: "coding",
    subGroup: "AI IDE",
    name: "Cursor Pro 个人订阅",
    shortName: "Cursor Pro",
    subtitle: "AI 编程主力 IDE，含月度快速请求与 Tab 补全",
    officialUsd: 20,
    lowRegionNote: "官方美区 ¥144.8",
    billingCycle: "月付",
    badge: "热搜",
    quotes: [
      {
        id: "q-cur-1",
        merchantId: "m-flash",
        merchantName: "快闪体验车",
        merchantPlatform: "独角数卡",
        merchantSales: 860,
        merchantUrl: "https://example.com/flash-cur",
        title: "Cursor Pro 试用现号 · 仅保首登",
        rawPriceCny: 55,
        paymentFeeRate: 0.04,
        stock: 15,
        verifiedMinutesAgo: 19,
        deliveryType: "account_handover",
        warrantyLabel: "仅保首登",
      },
      {
        id: "q-cur-2",
        merchantId: "m-polaris",
        merchantName: "北极星发卡",
        merchantPlatform: "OpenFeed",
        merchantSales: 12400,
        merchantUrl: "https://example.com/polaris-cur",
        title: "Cursor Pro 正规卡密直充 · 免交密码 · 满月全保 · 可原号续费",
        rawPriceCny: 118,
        paymentFeeRate: 0.02,
        stock: 46,
        verifiedMinutesAgo: 6,
        deliveryType: "card_key",
        warrantyLabel: "满月全保",
      },
      {
        id: "q-cur-3",
        merchantId: "m-lumen",
        merchantName: "拾光数字社",
        merchantPlatform: "OpenFeed",
        merchantSales: 31200,
        merchantUrl: "https://example.com/lumen-cur",
        title: "Cursor Pro 美区正规直充 · 独享 · 免交密码 · 满月全保 · 带账单",
        rawPriceCny: 126,
        paymentFeeRate: 0.01,
        stock: 33,
        verifiedMinutesAgo: 4,
        deliveryType: "card_key",
        warrantyLabel: "满月全保",
      },
    ],
  },
  {
    id: "windsurf-pro",
    brand: "windsurf",
    brandName: "Windsurf",
    categoryGroup: "coding",
    subGroup: "AI IDE",
    name: "Windsurf Pro 编程订阅",
    shortName: "Windsurf Pro",
    subtitle: "Cascade 智能体流式编程体验，性价比高",
    officialUsd: 15,
    lowRegionNote: "官方美区 ¥108.6",
    billingCycle: "月付",
    quotes: [
      {
        id: "q-ws-1",
        merchantId: "m-nord",
        merchantName: "北欧慢充所",
        merchantPlatform: "OpenFeed",
        merchantSales: 9100,
        merchantUrl: "https://example.com/nord-ws",
        title: "Windsurf Pro 官方直充 · 免交密码 · 满月全保 · 可原号续费",
        rawPriceCny: 86,
        paymentFeeRate: 0,
        stock: 28,
        verifiedMinutesAgo: 11,
        deliveryType: "card_key",
        warrantyLabel: "满月全保",
      },
    ],
  },
  {
    id: "copilot-pro",
    brand: "copilot",
    brandName: "GitHub",
    categoryGroup: "coding",
    subGroup: "AI IDE",
    name: "GitHub Copilot Pro",
    shortName: "Copilot Pro",
    subtitle: "VS Code / JetBrains 原生多模型补全与 Agent",
    officialUsd: 10,
    lowRegionNote: "官方美区 ¥72.4",
    billingCycle: "月付",
    quotes: [
      {
        id: "q-cop-1",
        merchantId: "m-polaris",
        merchantName: "北极星发卡",
        merchantPlatform: "OpenFeed",
        merchantSales: 12400,
        merchantUrl: "https://example.com/polaris-cop",
        title: "GitHub Copilot Pro 个人直充 · 免交密码 · 满月全保 · 可原号续费",
        rawPriceCny: 58,
        paymentFeeRate: 0.02,
        stock: 60,
        verifiedMinutesAgo: 8,
        deliveryType: "card_key",
        warrantyLabel: "满月全保",
      },
    ],
  },
  {
    id: "supergrok",
    brand: "grok",
    brandName: "xAI",
    categoryGroup: "grok",
    subGroup: "GROK",
    name: "SuperGrok 个人订阅",
    shortName: "SuperGrok 月付",
    subtitle: "完整 Grok 深度思考、实时 X 检索与图像生成",
    officialUsd: 30,
    lowRegionNote: "美区官方 $30/月",
    resetPlatformRef: "grok",
    billingCycle: "月付",
    quotes: [
      {
        id: "q-grk-1",
        merchantId: "m-lumen",
        merchantName: "拾光数字社",
        merchantPlatform: "OpenFeed",
        merchantSales: 31200,
        merchantUrl: "https://example.com/lumen-grok",
        title: "SuperGrok 美区直充 · 独享 · 免交密码 · 满月全保 · 带账单",
        rawPriceCny: 168,
        paymentFeeRate: 0.01,
        stock: 19,
        verifiedMinutesAgo: 7,
        deliveryType: "card_key",
        warrantyLabel: "满月全保",
      },
      {
        id: "q-grk-2",
        merchantId: "m-aurora",
        merchantName: "极光数字铺",
        merchantPlatform: "独角数卡",
        merchantSales: 5420,
        merchantUrl: "https://example.com/aurora-grok",
        title: "SuperGrok 人工代充 · 满月全保 · 需发邮箱密码",
        rawPriceCny: 175,
        paymentFeeRate: 0.02,
        stock: 11,
        verifiedMinutesAgo: 17,
        deliveryType: "direct_topup",
        warrantyLabel: "满月全保",
      },
    ],
  },
  {
    id: "perplexity-pro",
    brand: "perplexity",
    brandName: "Perplexity",
    categoryGroup: "coding",
    subGroup: "搜索与创作",
    name: "Perplexity Pro 年付兑换",
    shortName: "Perplexity Pro",
    subtitle: "多模型实时联网研报与深度搜索",
    officialUsd: 200,
    lowRegionNote: "官方年付 ¥1448",
    billingCycle: "年付",
    quotes: [
      {
        id: "q-pplx-1",
        merchantId: "m-polaris",
        merchantName: "北极星发卡",
        merchantPlatform: "OpenFeed",
        merchantSales: 12400,
        merchantUrl: "https://example.com/polaris-pplx",
        title: "Perplexity Pro 12个月官方兑换码 · 免交密码 · 独享 · 满月全保",
        rawPriceCny: 128,
        paymentFeeRate: 0.02,
        stock: 44,
        verifiedMinutesAgo: 9,
        deliveryType: "card_key",
        warrantyLabel: "满月全保",
      },
    ],
  },
  {
    id: "midjourney-pro",
    brand: "midjourney",
    brandName: "Midjourney",
    categoryGroup: "infra",
    subGroup: "视频与音频",
    name: "Midjourney Standard / Pro",
    shortName: "Midjourney",
    subtitle: "旗舰 AI 图像生成，支持 Web 端与快速出图时长",
    officialUsd: 30,
    lowRegionNote: "官方美区 ¥217.2",
    billingCycle: "月付",
    quotes: [
      {
        id: "q-mj-1",
        merchantId: "m-nord",
        merchantName: "北欧慢充所",
        merchantPlatform: "OpenFeed",
        merchantSales: 9100,
        merchantUrl: "https://example.com/nord-mj",
        title: "Midjourney Standard 独享直充 · 免交密码 · 满月全保 · 可原号续费",
        rawPriceCny: 158,
        paymentFeeRate: 0,
        stock: 16,
        verifiedMinutesAgo: 14,
        deliveryType: "card_key",
        warrantyLabel: "满月全保",
      },
    ],
  },
  {
    id: "chatgpt-go",
    brand: "openai",
    brandName: "OpenAI",
    categoryGroup: "gpt",
    subGroup: "GO",
    name: "ChatGPT Go 轻享月付",
    shortName: "Go 轻享月付",
    subtitle: "OpenAI 推出的入门轻享订阅档位，适合日常对话与轻度生图",
    officialUsd: 8,
    lowRegionNote: "埃及 EGP 193 (省 55%)",
    resetPlatformRef: "codex",
    billingCycle: "月付",
    quotes: [
      {
        id: "q-gpt-go-1",
        merchantId: "m-polaris",
        merchantName: "北极星发卡",
        merchantPlatform: "OpenFeed",
        merchantSales: 12400,
        merchantUrl: "https://example.com/polaris-gpt-go",
        title: "ChatGPT Go 印区/东南亚直充 · 免交密码 · 满月全保 · 可原号续费",
        rawPriceCny: 36,
        paymentFeeRate: 0.02,
        stock: 28,
        verifiedMinutesAgo: 6,
        deliveryType: "card_key",
        warrantyLabel: "满月全保",
      },
      {
        id: "q-gpt-go-2",
        merchantId: "m-aurora",
        merchantName: "极光数字铺",
        merchantPlatform: "独角数卡",
        merchantSales: 5420,
        merchantUrl: "https://example.com/aurora-gpt-go",
        title: "ChatGPT Go 月付人工代充 · 需发邮箱密码 · 满月全保",
        rawPriceCny: 39,
        paymentFeeRate: 0.02,
        stock: 15,
        verifiedMinutesAgo: 12,
        deliveryType: "direct_topup",
        warrantyLabel: "满月全保",
      },
    ],
  },
  {
    id: "claude-team",
    brand: "claude",
    brandName: "Anthropic",
    categoryGroup: "claude",
    subGroup: "TEAM",
    name: "Claude Team 团队席位",
    shortName: "Team 正规席位",
    subtitle: "更高对话与项目上下文额度，独立账号加入团队空间",
    officialUsd: 30,
    lowRegionNote: "官方年付 $25/席",
    resetPlatformRef: "claude",
    billingCycle: "月付",
    quotes: [
      {
        id: "q-cl-team-1",
        merchantId: "m-lumen",
        merchantName: "拾光数字社",
        merchantPlatform: "OpenFeed",
        merchantSales: 31200,
        merchantUrl: "https://example.com/lumen-claude-team",
        title: "Claude Team 企业正规席位邀请 · 独享 · 免交密码 · 满月全保",
        rawPriceCny: 165,
        paymentFeeRate: 0.01,
        stock: 14,
        verifiedMinutesAgo: 8,
        deliveryType: "team_invite",
        warrantyLabel: "满月全保",
      },
    ],
  },
  {
    id: "gemini-ai-pro-family",
    brand: "gemini",
    brandName: "Google",
    categoryGroup: "gemini",
    subGroup: "FAMILY",
    name: "Google AI Pro 家庭组席位",
    shortName: "AI Pro 家庭组",
    subtitle: "Google One 2TB + Gemini Pro 家庭组 5 席分摊，性价比最高",
    officialUsd: 20,
    lowRegionNote: "印尼区 5 人分摊约 ¥28/席",
    resetPlatformRef: "antigravity",
    billingCycle: "月付",
    quotes: [
      {
        id: "q-gem-fam-1",
        merchantId: "m-polaris",
        merchantName: "北极星发卡",
        merchantPlatform: "OpenFeed",
        merchantSales: 12400,
        merchantUrl: "https://example.com/polaris-gem-fam",
        title: "Google AI Pro 家庭组正规车位邀请 · 免交密码 · 满月全保 · 可原号续费",
        rawPriceCny: 29,
        paymentFeeRate: 0.02,
        stock: 36,
        verifiedMinutesAgo: 5,
        deliveryType: "team_invite",
        warrantyLabel: "满月全保",
      },
      {
        id: "q-gem-fam-2",
        merchantId: "m-flash",
        merchantName: "快闪体验车",
        merchantPlatform: "独角数卡",
        merchantSales: 860,
        merchantUrl: "https://example.com/flash-gem-fam",
        title: "Gemini 家庭组拼车体验席位 · 仅保首登",
        rawPriceCny: 18,
        paymentFeeRate: 0.03,
        stock: 9,
        verifiedMinutesAgo: 20,
        deliveryType: "team_invite",
        warrantyLabel: "仅保首登",
      },
    ],
  },
  {
    id: "antigravity-pro",
    brand: "antigravity",
    brandName: "Antigravity",
    categoryGroup: "gemini",
    subGroup: "ANTIGRAVITY",
    name: "Antigravity Pro 开发者档",
    shortName: "Antigravity Pro",
    subtitle: "Google Antigravity IDE 高频 Agent 额度与模型配额",
    officialUsd: 19.99,
    lowRegionNote: "绑定 Google AI Pro 账号",
    resetPlatformRef: "antigravity",
    billingCycle: "月付",
    quotes: [
      {
        id: "q-ag-pro-1",
        merchantId: "m-lumen",
        merchantName: "拾光数字社",
        merchantPlatform: "OpenFeed",
        merchantSales: 31200,
        merchantUrl: "https://example.com/lumen-ag-pro",
        title: "Antigravity / Google AI Pro 独享美区号 · 满月全保 · 带账单凭证",
        rawPriceCny: 72,
        paymentFeeRate: 0.01,
        stock: 23,
        verifiedMinutesAgo: 7,
        deliveryType: "account_handover",
        warrantyLabel: "满月全保",
      },
    ],
  },
  {
    id: "cursor-pro-plus",
    brand: "cursor",
    brandName: "Cursor",
    categoryGroup: "coding",
    subGroup: "AI IDE",
    name: "Cursor Pro+ 3x 额度档",
    shortName: "Cursor Pro+",
    subtitle: "3 倍前沿模型 Agent 用量，适合日均高强度代码重构",
    officialUsd: 60,
    lowRegionNote: "官方全球统一 $60",
    billingCycle: "月付",
    quotes: [
      {
        id: "q-cur-plus-1",
        merchantId: "m-lumen",
        merchantName: "拾光数字社",
        merchantPlatform: "OpenFeed",
        merchantSales: 31200,
        merchantUrl: "https://example.com/lumen-cursor-plus",
        title: "Cursor Pro+ 正规美卡直充 · 独享 · 免交密码 · 满月全保 · 带账单",
        rawPriceCny: 368,
        paymentFeeRate: 0.01,
        stock: 12,
        verifiedMinutesAgo: 9,
        deliveryType: "card_key",
        warrantyLabel: "满月全保",
      },
    ],
  },
  {
    id: "cursor-ultra",
    brand: "cursor",
    brandName: "Cursor",
    categoryGroup: "coding",
    subGroup: "AI IDE",
    name: "Cursor Ultra 20x 顶配档",
    shortName: "Cursor Ultra",
    subtitle: "20 倍模型配额 + 优先体验最新编码代理特性",
    officialUsd: 200,
    lowRegionNote: "官方全球统一 $200",
    billingCycle: "月付",
    quotes: [
      {
        id: "q-cur-ultra-1",
        merchantId: "m-nord",
        merchantName: "北欧慢充所",
        merchantPlatform: "OpenFeed",
        merchantSales: 9100,
        merchantUrl: "https://example.com/nord-cursor-ultra",
        title: "Cursor Ultra 200刀正规代付 · 独享 · 可原号续费 · 满月全保",
        rawPriceCny: 1260,
        paymentFeeRate: 0,
        stock: 6,
        verifiedMinutesAgo: 15,
        deliveryType: "direct_topup",
        warrantyLabel: "满月全保",
      },
    ],
  },
  {
    id: "copilot-pro-plus",
    brand: "copilot",
    brandName: "GitHub",
    categoryGroup: "coding",
    subGroup: "AI IDE",
    name: "GitHub Copilot Pro+ 顶配",
    shortName: "Copilot Pro+",
    subtitle: "包含高额 Premium Requests，解锁 Claude Opus 与最新推理模型",
    officialUsd: 39,
    lowRegionNote: "官方全球统一 $39",
    billingCycle: "月付",
    quotes: [
      {
        id: "q-cop-plus-1",
        merchantId: "m-polaris",
        merchantName: "北极星发卡",
        merchantPlatform: "OpenFeed",
        merchantSales: 12400,
        merchantUrl: "https://example.com/polaris-cop-plus",
        title: "GitHub Copilot Pro+ 官方礼品卡代付 · 独享 · 免交密码 · 满月全保",
        rawPriceCny: 238,
        paymentFeeRate: 0.02,
        stock: 17,
        verifiedMinutesAgo: 11,
        deliveryType: "card_key",
        warrantyLabel: "满月全保",
      },
    ],
  },
  {
    id: "trae-pro",
    brand: "trae",
    brandName: "Trae",
    categoryGroup: "coding",
    subGroup: "AI IDE",
    name: "Trae Pro 月付直充",
    shortName: "Trae Pro",
    subtitle: "字节系 AI 原生 IDE，高性价比快速请求额度",
    officialUsd: 10,
    lowRegionNote: "首月优惠 $3 · 常规 $10",
    billingCycle: "月付",
    quotes: [
      {
        id: "q-trae-1",
        merchantId: "m-polaris",
        merchantName: "北极星发卡",
        merchantPlatform: "OpenFeed",
        merchantSales: 12400,
        merchantUrl: "https://example.com/polaris-trae",
        title: "Trae Pro 月付正规直充 · 免交密码 · 满月全保 · 可原号续费",
        rawPriceCny: 58,
        paymentFeeRate: 0.02,
        stock: 29,
        verifiedMinutesAgo: 8,
        deliveryType: "card_key",
        warrantyLabel: "满月全保",
      },
    ],
  },
  {
    id: "suno-pro",
    brand: "suno",
    brandName: "Suno",
    categoryGroup: "infra",
    subGroup: "视频与音频",
    name: "Suno Pro 音乐生成月付",
    shortName: "Suno Pro",
    subtitle: "每月 2,500 积分与商用版权授权，AI 音乐主力订阅",
    officialUsd: 10,
    lowRegionNote: "官方年付 $8/月",
    billingCycle: "月付",
    quotes: [
      {
        id: "q-suno-1",
        merchantId: "m-nord",
        merchantName: "北欧慢充所",
        merchantPlatform: "OpenFeed",
        merchantSales: 9100,
        merchantUrl: "https://example.com/nord-suno",
        title: "Suno Pro 官方美卡代充 · 独享 · 可原号续费 · 满月全保",
        rawPriceCny: 62,
        paymentFeeRate: 0,
        stock: 21,
        verifiedMinutesAgo: 13,
        deliveryType: "card_key",
        warrantyLabel: "满月全保",
      },
    ],
  },
  {
    id: "elevenlabs-creator",
    brand: "elevenlabs",
    brandName: "ElevenLabs",
    categoryGroup: "infra",
    subGroup: "视频与音频",
    name: "ElevenLabs Creator 月付",
    shortName: "ElevenLabs",
    subtitle: "专业级语音克隆、配音与多语种音频合成",
    officialUsd: 22,
    lowRegionNote: "官方美区 $22",
    billingCycle: "月付",
    quotes: [
      {
        id: "q-el-1",
        merchantId: "m-lumen",
        merchantName: "拾光数字社",
        merchantPlatform: "OpenFeed",
        merchantSales: 31200,
        merchantUrl: "https://example.com/lumen-elevenlabs",
        title: "ElevenLabs Creator 官方代付 · 独享 · 免交密码 · 满月全保",
        rawPriceCny: 132,
        paymentFeeRate: 0.01,
        stock: 11,
        verifiedMinutesAgo: 16,
        deliveryType: "card_key",
        warrantyLabel: "满月全保",
      },
    ],
  },
  {
    id: "notion-ai-plus",
    brand: "notion",
    brandName: "Notion",
    categoryGroup: "infra",
    subGroup: "效率与设计",
    name: "Notion Plus + AI 组合",
    shortName: "Notion AI",
    subtitle: "个人知识库 + 无限 AI 写作、知识问答与会议纪要",
    officialUsd: 20,
    lowRegionNote: "官方年付折合 $16/月",
    billingCycle: "月付",
    quotes: [
      {
        id: "q-notion-1",
        merchantId: "m-nord",
        merchantName: "北欧慢充所",
        merchantPlatform: "OpenFeed",
        merchantSales: 9100,
        merchantUrl: "https://example.com/nord-notion",
        title: "Notion Plus + AI 正规代付 · 独享 · 可原号续费 · 满月全保",
        rawPriceCny: 118,
        paymentFeeRate: 0,
        stock: 18,
        verifiedMinutesAgo: 19,
        deliveryType: "direct_topup",
        warrantyLabel: "满月全保",
      },
    ],
  },
  {
    id: "supergrok-heavy",
    brand: "grok",
    brandName: "xAI",
    categoryGroup: "grok",
    subGroup: "HEAVY",
    name: "SuperGrok Heavy 300 刀档",
    shortName: "Grok Heavy",
    subtitle: "xAI 顶配多代理并行推理与超大上下文额度",
    officialUsd: 300,
    lowRegionNote: "官方美区 $300",
    resetPlatformRef: "grok",
    billingCycle: "月付",
    quotes: [
      {
        id: "q-grk-hvy-1",
        merchantId: "m-lumen",
        merchantName: "拾光数字社",
        merchantPlatform: "OpenFeed",
        merchantSales: 31200,
        merchantUrl: "https://example.com/lumen-grok-heavy",
        title: "SuperGrok Heavy 300刀正规美卡直充 · 独享 · 满月全保 · 带账单",
        rawPriceCny: 1890,
        paymentFeeRate: 0.01,
        stock: 4,
        verifiedMinutesAgo: 10,
        deliveryType: "direct_topup",
        warrantyLabel: "满月全保",
      },
    ],
  },
];

interface CanonicalSkuOverride {
  id: string;
  categoryGroup?: SkuItem["categoryGroup"];
  subGroup: string;
  shortName: string;
  name?: string;
}

/**
 * Canonical sidebar order, clean non-overlapping subGroups & Ferret original naming
 * across all 6 brand channels. Dead 0-stock SKUs omitted here are cleanly excluded.
 */
const CANONICAL_SKU_ORDER: CanonicalSkuOverride[] = [
  // ── 1. GPT / Codex (27 SKUs · 5 clean groups) ────────────────────────
  { id: "chatgpt-plus", subGroup: "PLUS", shortName: "Plus 官充月卡", name: "ChatGPT Plus 官充月卡" },
  { id: "chatgpt-plus-account", subGroup: "PLUS", shortName: "Plus 独享成品号", name: "ChatGPT Plus 独享成品号" },
  { id: "chatgpt-plus-short", subGroup: "PLUS", shortName: "日抛 Plus", name: "ChatGPT 日抛 / 短效 Plus" },
  { id: "chatgpt-plus-half", subGroup: "PLUS", shortName: "Plus 半价官充", name: "ChatGPT Plus 半价官充" },
  { id: "codex-credits", subGroup: "PLUS", shortName: "Codex 积分额度包", name: "OpenAI Codex 积分额度包" },
  { id: "chatgpt-plus-shared", subGroup: "PLUS", shortName: "Plus 拼车车位", name: "ChatGPT Plus 拼车车位" },
  { id: "chatgpt-plus-year", subGroup: "PLUS", shortName: "Plus 年付订阅", name: "ChatGPT Plus 年付订阅" },
  { id: "chatgpt-plus-student", subGroup: "PLUS", shortName: "Plus 学生优惠", name: "ChatGPT Plus 学生优惠" },

  { id: "chatgpt-pro-100", subGroup: "PRO", shortName: "Pro 100 ($100 档)", name: "ChatGPT Pro 100 ($100 · 5X/10X)" },
  { id: "chatgpt-pro", subGroup: "PRO", shortName: "Pro 200 ($200 档)", name: "ChatGPT Pro 200 ($200 · 20X)" },
  { id: "chatgpt-pro-500", subGroup: "PRO", shortName: "Pro 500 ($500 档)", name: "ChatGPT Pro 500 ($500 · 50X)" },
  { id: "chatgpt-pro-short", subGroup: "PRO", shortName: "Pro 短保成品号", name: "ChatGPT Pro 短保成品号" },

  { id: "chatgpt-team", subGroup: "TEAM", shortName: "Team 独享席位", name: "ChatGPT Team 独享席位" },
  { id: "chatgpt-team-20x", subGroup: "TEAM", shortName: "Team 20X 车位" },
  { id: "chatgpt-team-10x", subGroup: "TEAM", shortName: "Team 10X 车位" },
  { id: "chatgpt-team-5x-rot", subGroup: "TEAM", shortName: "Team 5X 轮换车" },
  { id: "chatgpt-team-5x-fixed", subGroup: "TEAM", shortName: "Team 5X 固定车" },
  { id: "chatgpt-team-short", subGroup: "TEAM", shortName: "Team 短效体验车" },
  { id: "chatgpt-team-admin", subGroup: "TEAM", shortName: "Team 整车母号", name: "ChatGPT Team 整车母号" },

  { id: "chatgpt-go", subGroup: "GO", shortName: "Go 轻享月卡", name: "ChatGPT Go 轻享月卡" },
  { id: "chatgpt-go-year", subGroup: "GO", shortName: "Go 轻享年卡", name: "ChatGPT Go 轻享年卡" },

  { id: "gpt-sms-verify", subGroup: "配套与资格", shortName: "GPT 短信接码", name: "OpenAI / GPT 短信接码" },
  { id: "gpt-free-account", subGroup: "配套与资格", shortName: "GPT 纯净白号", name: "ChatGPT 纯净白号" },
  { id: "gpt-cyber", subGroup: "配套与资格", shortName: "GPT Cyber 资格认证", name: "GPT Cyber 资格认证" },
  { id: "gpt-plus-invite", subGroup: "配套与资格", shortName: "Plus 邀请额度" },
  { id: "gpt-k12", subGroup: "配套与资格", shortName: "K12 教育认证" },
  { id: "sora-invite", subGroup: "配套与资格", shortName: "Sora 2 内测邀请码", name: "Sora 2 内测邀请码" },

  // ── 2. Claude (10 SKUs · 3 clean groups) ────────────────────────────
  { id: "claude-pro", subGroup: "PRO", shortName: "Claude Pro 官充月卡", name: "Claude Pro 官充月卡" },
  { id: "claude-pro-account", subGroup: "PRO", shortName: "Claude Pro 独享成品号", name: "Claude Pro 独享成品号" },

  { id: "claude-max-5x", subGroup: "MAX", shortName: "Max 5X 官充 ($100)", name: "Claude Max 5X 官充 ($100)" },
  { id: "claude-max-20x", subGroup: "MAX", shortName: "Max 20X 官充 ($200)", name: "Claude Max 20X 官充 ($200)" },
  { id: "claude-max-account", subGroup: "MAX", shortName: "Max 5X 成品号", name: "Claude Max 5X 独享成品号" },
  { id: "claude-max-20x-account", subGroup: "MAX", shortName: "Max 20X 成品号", name: "Claude Max 20X 独享成品号" },

  { id: "claude-team", subGroup: "TEAM 与配套", shortName: "Claude Team 席位", name: "Claude Team 团队席位" },
  { id: "claude-kyc", subGroup: "TEAM 与配套", shortName: "Claude KYC 实名代过", name: "Claude KYC 实名代过" },
  { id: "claude-free-account", subGroup: "TEAM 与配套", shortName: "Claude 纯净白号", name: "Claude 纯净白号" },
  { id: "claude-api-credits", subGroup: "TEAM 与配套", shortName: "Claude API 额度卡", name: "Claude API 编程额度卡" },

  // ── 3. Gemini / 反重力 (12 SKUs · 3 clean groups) ────────────────────
  { id: "google-ai-plus", subGroup: "PLUS & PRO", shortName: "Google AI Plus 轻享", name: "Google AI Plus 轻享月卡" },
  { id: "gemini-ai-pro", subGroup: "PLUS & PRO", shortName: "Gemini Pro 官充月卡", name: "Gemini AI Pro 官充月卡" },
  { id: "gemini-ai-pro-account", subGroup: "PLUS & PRO", shortName: "Gemini Pro 独享成品号", name: "Gemini Pro 独享成品号" },
  { id: "gemini-pro-short", subGroup: "PLUS & PRO", shortName: "Gemini 日抛 / 首登号", name: "Gemini Pro 日抛 / 首登号" },
  { id: "gemini-ai-pro-family", subGroup: "PLUS & PRO", shortName: "Gemini Pro 家庭组", name: "Gemini AI Pro 家庭组" },
  { id: "gemini-pro-year", subGroup: "PLUS & PRO", shortName: "Gemini 季卡 / 年付", name: "Gemini Pro / Plus 季卡与年付" },
  { id: "gemini-student", subGroup: "PLUS & PRO", shortName: "Gemini 学生认证", name: "Gemini 学生优惠 / 教育认证" },

  { id: "gemini-ai-ultra-5x", subGroup: "ULTRA", shortName: "Gemini Ultra 5X ($100)", name: "Google AI Ultra 5X ($100)" },
  { id: "gemini-ai-ultra", subGroup: "ULTRA", shortName: "Gemini Ultra 20X ($250)", name: "Google AI Ultra 20X ($250)" },
  { id: "gemini-ultra-family", subGroup: "ULTRA", shortName: "Gemini Ultra 家庭组", name: "Google AI Ultra 家庭组" },

  { id: "antigravity-pro", subGroup: "反重力 ANTIGRAVITY", shortName: "Antigravity Pro 会员号", name: "Antigravity 反重力 Pro 会员" },
  { id: "antigravity-free", subGroup: "反重力 ANTIGRAVITY", shortName: "Antigravity 资格白号", name: "Antigravity 反重力资格白号" },

  // ── 4. Cursor & 编程 (10 SKUs · 2 clean groups) ─────────────────────
  { id: "cursor-pro", subGroup: "AI 编程 IDE", shortName: "Cursor Pro 官充", name: "Cursor Pro 官充月卡" },
  { id: "cursor-pro-account", subGroup: "AI 编程 IDE", shortName: "Cursor Pro 成品号", name: "Cursor Pro 独享成品号" },
  { id: "cursor-shared", subGroup: "AI 编程 IDE", shortName: "Cursor 日抛 / 拼车", name: "Cursor 日抛 / 拼车体验号" },
  { id: "cursor-ultra", subGroup: "AI 编程 IDE", shortName: "Cursor Ultra", name: "Cursor Ultra 20X 顶配" },
  { id: "kiro-pro", subGroup: "AI 编程 IDE", shortName: "Kiro Pro", name: "AWS Kiro Pro 编程订阅" },
  { id: "opencode-pro", subGroup: "AI 编程 IDE", shortName: "OpenCode 额度", name: "OpenCode Pro 额度直充" },
  { id: "copilot-pro", subGroup: "AI 编程 IDE", shortName: "Copilot Pro", name: "GitHub Copilot Pro" },
  { id: "copilot-max", subGroup: "AI 编程 IDE", shortName: "Copilot Max ($100)", name: "GitHub Copilot Max ($100 档)" },

  { id: "perplexity-pro", subGroup: "AI 搜索与 Agent", shortName: "Perplexity Pro", name: "Perplexity Pro 年付 / 月卡" },
  { id: "manus-pro", subGroup: "AI 搜索与 Agent", shortName: "Manus AI Pro", name: "Manus AI Pro 订阅" },

  // ── 5. Grok (6 SKUs · 2 clean groups) ───────────────────────────────
  { id: "grok-plus", subGroup: "官方订阅", shortName: "Grok Plus ($8 · X 联合)", name: "Grok Plus ($8 · X 联合订阅)" },
  { id: "supergrok", subGroup: "官方订阅", shortName: "SuperGrok 月付 ($30)", name: "SuperGrok 月付订阅 ($30)" },
  { id: "grok-super-100", subGroup: "官方订阅", shortName: "Grok Super ($100)", name: "Grok Super 15X ($100)" },
  { id: "supergrok-heavy", subGroup: "官方订阅", shortName: "Grok Heavy ($200+)", name: "SuperGrok Heavy / Ultra ($200+)" },

  { id: "grok-account", subGroup: "成品号与年付", shortName: "Grok 独享成品号", name: "SuperGrok 独享成品号" },
  { id: "grok-year", subGroup: "成品号与年付", shortName: "Grok / X 联合年付", name: "Grok / X 联合年付会员" },

  // ── 6. 创作与配套 (19 SKUs · 3 clean groups, Muse first!) ────────────
  { id: "muse-account", categoryGroup: "infra", subGroup: "MUSE 专区", shortName: "Muse 成品账号", name: "Muse 成品账号" },
  { id: "muse-boost", categoryGroup: "infra", subGroup: "MUSE 专区", shortName: "Muse 邀请助力 / 词元包", name: "Muse 邀请助力 / 词元包" },

  { id: "overseas-email", categoryGroup: "infra", subGroup: "海外账号基建", shortName: "谷歌 Gmail / 海外邮箱", name: "谷歌 Gmail / 海外邮箱" },
  { id: "outlook-mail", categoryGroup: "infra", subGroup: "海外账号基建", shortName: "微软 Outlook / Hotmail", name: "微软 Outlook / Hotmail 邮箱" },
  { id: "residential-ip", categoryGroup: "infra", subGroup: "海外账号基建", shortName: "海外住宅 / 静态 IP", name: "海外独享住宅 / 静态 IP" },
  { id: "virtual-card", categoryGroup: "infra", subGroup: "海外账号基建", shortName: "海外验证虚拟卡", name: "海外试用验证虚拟卡" },
  { id: "us-apple-id", categoryGroup: "infra", subGroup: "海外账号基建", shortName: "海外 Apple ID", name: "美区 / 日区 / 土区 Apple ID" },
  { id: "telegram-premium", categoryGroup: "infra", subGroup: "海外账号基建", shortName: "Telegram Premium", name: "Telegram Premium 大会员" },
  { id: "apple-gift-card", categoryGroup: "infra", subGroup: "海外账号基建", shortName: "海外 Apple 礼品卡", name: "美区 / 日区 / 土区 Apple 礼品卡" },

  { id: "elevenlabs-creator", categoryGroup: "infra", subGroup: "AI 视频 / 音频 / 设计", shortName: "ElevenLabs 语音" },
  { id: "minimax-hailuo", categoryGroup: "infra", subGroup: "AI 视频 / 音频 / 设计", shortName: "MiniMax 海螺" },
  { id: "runway-pro", categoryGroup: "infra", subGroup: "AI 视频 / 音频 / 设计", shortName: "Runway 视频" },
  { id: "suno-pro", categoryGroup: "infra", subGroup: "AI 视频 / 音频 / 设计", shortName: "Suno 音乐" },
  { id: "kling-ai", categoryGroup: "infra", subGroup: "AI 视频 / 音频 / 设计", shortName: "可灵 Kling" },
  { id: "google-veo3", categoryGroup: "infra", subGroup: "AI 视频 / 音频 / 设计", shortName: "Google Veo3 积分" },
  { id: "figma-pro", categoryGroup: "infra", subGroup: "AI 视频 / 音频 / 设计", shortName: "Figma Pro" },
  { id: "gamma-ppt", categoryGroup: "infra", subGroup: "AI 视频 / 音频 / 设计", shortName: "Gamma PPT" },
  { id: "notion-ai-plus", categoryGroup: "infra", subGroup: "AI 视频 / 音频 / 设计", shortName: "Notion AI" },
  { id: "grammarly-pro", categoryGroup: "infra", subGroup: "AI 视频 / 音频 / 设计", shortName: "Grammarly Pro" },
];

const ALL_SEED_MAP = new Map<string, RawSkuSeed>(
  [...RAW_SKU_SEEDS, ...EXTRA_SKU_SEEDS].map((s) => [s.id, s]),
);

export const SKUS: SkuItem[] = CANONICAL_SKU_ORDER.flatMap((cfg) => {
  const seed = ALL_SEED_MAP.get(cfg.id);
  if (!seed) return [];
  return [
    hydrateSku({
      ...seed,
      categoryGroup: cfg.categoryGroup ?? seed.categoryGroup,
      subGroup: cfg.subGroup,
      shortName: cfg.shortName,
      name: cfg.name ?? seed.name,
    }),
  ];
});

export const MARQUEE_PRODUCTS: MarqueeProduct[] = [
  { id: "mq-gpt", brand: "openai", label: "ChatGPT Plus", sublabel: "OpenAI", targetSkuId: "chatgpt-plus", minPriceCny: SKUS.find((s) => s.id === "chatgpt-plus")!.minSafeLandedCny },
  { id: "mq-claude", brand: "claude", label: "Claude Pro / Max", sublabel: "Anthropic", targetSkuId: "claude-pro", minPriceCny: SKUS.find((s) => s.id === "claude-pro")!.minSafeLandedCny },
  { id: "mq-gemini", brand: "gemini", label: "Gemini AI Pro", sublabel: "Google", targetSkuId: "gemini-ai-pro", minPriceCny: SKUS.find((s) => s.id === "gemini-ai-pro")!.minSafeLandedCny },
  { id: "mq-cursor", brand: "cursor", label: "Cursor Pro", sublabel: "AI IDE", targetSkuId: "cursor-pro", minPriceCny: SKUS.find((s) => s.id === "cursor-pro")!.minSafeLandedCny },
  { id: "mq-grok", brand: "grok", label: "SuperGrok", sublabel: "xAI", targetSkuId: "supergrok", minPriceCny: SKUS.find((s) => s.id === "supergrok")!.minSafeLandedCny },
  { id: "mq-kiro", brand: "kiro", label: "Kiro Pro", sublabel: "AWS IDE", targetSkuId: "kiro-pro", minPriceCny: SKUS.find((s) => s.id === "kiro-pro")!.minSafeLandedCny },
  { id: "mq-copilot", brand: "copilot", label: "Copilot Pro", sublabel: "GitHub", targetSkuId: "copilot-pro", minPriceCny: SKUS.find((s) => s.id === "copilot-pro")!.minSafeLandedCny },
  { id: "mq-pplx", brand: "perplexity", label: "Perplexity Pro", sublabel: "AI Search", targetSkuId: "perplexity-pro", minPriceCny: SKUS.find((s) => s.id === "perplexity-pro")!.minSafeLandedCny },
  { id: "mq-muse", brand: "muse", label: "Muse 账号", sublabel: "AI Creation", targetSkuId: "muse-account", minPriceCny: SKUS.find((s) => s.id === "muse-account")!.minSafeLandedCny },
  { id: "mq-ag", brand: "antigravity", label: "Antigravity Ultra", sublabel: "Google", targetSkuId: "gemini-ai-ultra", minPriceCny: SKUS.find((s) => s.id === "gemini-ai-ultra")!.minSafeLandedCny },
];

export const RELAY_PROVIDERS: RelayProvider[] = [
  {
    id: "relay-meridian",
    name: "Meridian Relay",
    siteUrl: "https://example.com/meridian-relay",
    tier: "官转直连",
    cnyPerOfficialUsd: 2.15,
    officialRatioLabel: "0.30x 官方",
    ttftMs: 164,
    uptime24h: 99.96,
    models: ["Claude 4 Sonnet", "GPT-5", "Gemini 2.5 Pro", "DeepSeek R1"],
    paymentMethods: ["支付宝", "微信", "USDT"],
    verifiedMinutesAgo: 4,
    tags: [
      { code: "official_upstream", label: "企业直连上游", tone: "safe" },
      { code: "cache_hit", label: "支持 Prompt Cache", tone: "safe" },
      { code: "invoice", label: "可开票", tone: "neutral" },
    ],
    note: "支持 Claude Code / Codex CLI 完整工具调用与缓存命中透传。",
  },
  {
    id: "relay-vertex-hub",
    name: "Polaris API Gateway",
    siteUrl: "https://example.com/polaris-api",
    tier: "高并发专线",
    cnyPerOfficialUsd: 1.85,
    officialRatioLabel: "0.26x 官方",
    ttftMs: 188,
    uptime24h: 99.84,
    models: ["Claude 4 Sonnet", "Claude 4 Opus", "GPT-5", "o3"],
    paymentMethods: ["支付宝", "USDT"],
    verifiedMinutesAgo: 6,
    tags: [
      { code: "high_rpm", label: "高并发 RPM", tone: "safe" },
      { code: "anthropic_native", label: "原生 Anthropic 协议", tone: "safe" },
    ],
    note: "亚太新加坡双线入口，实测 24h 无 529 拥堵。",
  },
  {
    id: "relay-kestrel",
    name: "Kestrel 轻骑兵中转",
    siteUrl: "https://example.com/kestrel-api",
    tier: "混合渠道",
    cnyPerOfficialUsd: 1.15,
    officialRatioLabel: "0.16x 官方",
    ttftMs: 242,
    uptime24h: 98.7,
    models: ["GPT-5", "Gemini 2.5 Pro", "DeepSeek V3"],
    paymentMethods: ["支付宝", "微信"],
    verifiedMinutesAgo: 9,
    tags: [
      { code: "low_cost", label: "极低倍率", tone: "safe" },
      { code: "reverse_pool", label: "含逆向/号池分组", tone: "warn" },
    ],
    note: "默认分组走混合号池，生产任务建议切至站内「官转」独立分组。",
  },
  {
    id: "relay-quartz",
    name: "Quartz Official Mirror",
    siteUrl: "https://example.com/quartz-api",
    tier: "官转直连",
    cnyPerOfficialUsd: 3.6,
    officialRatioLabel: "0.50x 官方",
    ttftMs: 142,
    uptime24h: 99.99,
    models: ["Claude 4 Opus", "Claude 4 Sonnet", "GPT-5", "Gemini 2.5 Pro"],
    paymentMethods: ["支付宝", "对公转账", "USDT"],
    verifiedMinutesAgo: 3,
    tags: [
      { code: "zero_log", label: "零日志承诺", tone: "safe" },
      { code: "sla", label: "99.95% SLA", tone: "safe" },
    ],
    note: "企业 Tier-5 账号直出，适合团队主力开发与长上下文代码会话。",
  },
  {
    id: "relay-flash-pool",
    name: "闪充特价中转",
    siteUrl: "https://example.com/flash-pool",
    tier: "混合渠道",
    cnyPerOfficialUsd: 0.68,
    officialRatioLabel: "0.09x 官方",
    ttftMs: 418,
    uptime24h: 94.2,
    models: ["GPT-5", "Claude 4 Sonnet"],
    paymentMethods: ["支付宝"],
    verifiedMinutesAgo: 15,
    tags: [
      { code: "stability_warn", label: "晚高峰波动", tone: "warn" },
      { code: "anomaly_low", label: "超低倍率需防掺水", tone: "risk" },
    ],
    note: "实测存在模型降级风险，建议仅用于非关键测试脚本。",
  },
];

export const OFFICIAL_REGIONS: OfficialRegionOffer[] = OFFICIAL_REGIONS_2026;

export function getSkuById(id: string): SkuItem | undefined {
  return SKUS.find((s) => s.id === id);
}

export function buildSummarySlice(
  skusInput: SkuItem[] = SKUS,
  relaysInput: RelayProvider[] = RELAY_PROVIDERS,
  fxUsdCny = DEFAULT_USD_CNY_RATE,
): CatalogSummarySlice {
  const uniqueMerchants = new Set<string>();
  let totalQuotesCount = 0;
  let filteredBaitTotal = 0;
  for (const sku of skusInput) {
    totalQuotesCount += sku.quotesCount;
    filteredBaitTotal += sku.filteredBaitCount ?? 0;
    for (const q of sku.quotes) {
      if (q.dataOrigin !== "demo") {
        uniqueMerchants.add(q.merchantId);
      }
    }
  }
  const skuMap = new Map(skusInput.map((s) => [s.id, s]));
  const marquee = MARQUEE_PRODUCTS.map((m) => ({
    ...m,
    minPriceCny:
      skuMap.get(m.targetSkuId)?.minSafeLandedCny ||
      skuMap.get(m.targetSkuId)?.minLandedCny ||
      m.minPriceCny,
  }));

  return {
    generatedAt: new Date().toISOString(),
    fxUsdCny,
    merchantCount: uniqueMerchants.size,
    skuCount: skusInput.length,
    relayCount: relaysInput.length,
    totalQuotesCount,
    filteredBaitTotal,
    verifiedMinutesAgo: 2,
    marquee,
    skus: skusInput.map(({ quotes: _quotes, ...meta }) => meta),
  };
}

export function buildMerchantDirectorySlice(
  skusInput: SkuItem[] = SKUS,
  registryHints?: Map<
    string,
    { siteUrl?: string; note?: string; estimatedSales?: number; defaultFeeRate?: number }
  >,
): MerchantDirectorySlice {
  const { entries } = computeMerchantDirectory(skusInput, registryHints);
  const gradeCounts: Record<MerchantGrade, number> = { A: 0, B: 0, C: 0, D: 0 };
  for (const e of entries) {
    gradeCounts[e.grade] += 1;
  }
  return {
    generatedAt: new Date().toISOString(),
    totalMerchants: entries.length,
    gradeCounts,
    items: entries,
  };
}
