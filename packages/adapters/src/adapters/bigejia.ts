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
import { refineSku } from "./sku-refine.js";

const SKU_MAP = new Map(SKUS.map((s) => [s.id, s]));

/**
 * Only excludes store admin items (agency upgrades, difference top-ups, test listings).
 */
const EXCLUDE_ADMIN_PATTERN =
  /代理|合伙人|补差价|续费链接专拍|测试商品|通用余额充值兑换码|体验充值码|标准充值码|编程主力码|进阶充值码|团队大额码|尊享批发码|国内镜像|镜像站|镜像月卡|镜像账号|共享镜像|公益镜像|中转镜像|国内直连|号池站|无限助手|环境配置方案|环境配置软件|防封.*软件|一图流|教程|验证方法|从0到1拆解|短视频|破甲工具|升级查价|扫码处理|秒解.*扫码|反重力.*扫码|扫码.*代过|登录扫码|配套自助工具|邮箱收信\s*cdk|收信\s*cdk|接验证码邮箱|换绑邮箱|过.{0,3}机验证\s*cdk|不是成品plus|生图点数|openai-image|优惠码.*印度|手动别购买/i;

function normalizeObfuscatedTitle(raw: string): string {
  return raw
    .replace(/×/g, "x")
    .replace(/chat\s*gp[,.\s*·|_-]?t/gi, "ChatGPT")
    .replace(/\bg[,.\s*·|_-]?p[,.\s*·|_-]{0,3}[t丅]\b/gi, "GPT")
    .replace(/\bgt[-_.\s]?p\b/gi, "GPT")
    .replace(/gp[,.\s*·|_-]{1,3}[t丅]/gi, "GPT")
    .replace(/c[,.\s*·|_-]?laude/gi, "Claude")
    .replace(/gem[,.\s*·|_-]?ini|哈吉米/gi, "Gemini")
    .replace(/\bgork\b|gr[,.\s*·|_-]?[o0*]k|gro[·*]/gi, "Grok")
    .replace(/cur[,.\s*·|_-]?sor/gi, "Cursor")
    .replace(/cod[,.\s*·|_-]?ex/gi, "Codex");
}

interface MatchHints {
  brand?: string | null;
  plan?: string | null;
  fulfillment?: string | null;
  price?: number;
}

export function matchSubscriptionSku(rawTitle: string, hints?: MatchHints): string | null {
  const skuId = matchByTitle(rawTitle, hints);
  return skuId && refineSku(skuId, normalizeObfuscatedTitle(rawTitle));
}

function matchByTitle(rawTitle: string, hints?: MatchHints): string | null {
  const fullTitle = normalizeObfuscatedTitle(rawTitle);
  if (EXCLUDE_ADMIN_PATTERN.test(fullTitle)) return null;

  // Dujiao multi-variant titles look like "Parent (Plus / Pro / Ultra 5X·20X) · Gemini Plus 月卡 · 卡充（保30天）".
  // Prefer the specific variant slice after the first " · " when it names a distinct product/tier.
  let title = fullTitle;
  const parts = fullTitle.split(" · ");
  if (parts.length >= 2) {
    const tail = parts.slice(1).join(" · ").trim();
    if (/(?:gemini|grok|chatgpt|gpt|claude|cursor|grammarly|wispr|kling|copilot)/i.test(tail)) {
      title = tail;
    }
  }

  const brand = (hints?.brand || "").toLowerCase();
  const plan = (hints?.plan || "").toLowerCase();
  const fulfillment = (hints?.fulfillment || "").toLowerCase();
  const price = hints?.price ?? 0;
  const text = `${brand} ${plan} ${title}`;

  const isDirectTopupSignal = /直充|代充|卡充|卡付|充值到自己|原号续费|自助充值|官方充值|官方代充|兑换码|激活码/i.test(
    title,
  );
  const isAccount =
    /独享成品|成品号|成品|白号|独立账号|新号/.test(fulfillment) ||
    /(?<!非|不是)成品号|(?<!非|不是)成品|独享号|白号|账密2fa|稳定老号/i.test(title) ||
    ((/plus\s*账号|pro\s*账号|plus\s*老号|pro\s*老号|(?:icloud|gmail|微软|谷歌)邮箱|已接[码马🐴]|未接[码马🐴]/i.test(
      title,
    ) ||
      // "已开通" without a top-up signal means the subscription is already
      // active on a merchant-owned account (ready account), e.g.
      // "自营 Plus 巴西 Pix 已开通codex" — verified 2027-01-01.
      // Same for "实卡" (e.g. "Plus质保30天 美区实卡"): the card opened a
      // merchant account that ships as email+password+token — verified
      // 2027-01-01 against two 16688 listings.
      /已开通|实卡/.test(title)) &&
      !isDirectTopupSignal);
  const cleanedShortCheck = title.replace(
    /不可超\d+天|囤卡[^\s，,。]*?\d+天|已养\d+天|非日抛/g,
    "",
  );
  const isShort =
    /日抛|短效|周卡|日卡|体验车|体验号|租(?:1|一)天|仅保首登|质保首登|质保\d+小时内?首登|质保30分钟|保\d+[hH小时]|(?<!\d)(?:1|3|7)天(?:卡|体验|质保|短效)|还剩\d+天|剩余\d+天|\bweek\b/i.test(
      cleanedShortCheck,
    );

  // ── Infrastructure & Utilities (high-precision first) ──────────────
  if (
    brand === "sms" ||
    (/(?<!已|未|要|自己)接[码马🐴]|协助接|短信验证|收码|otp\s*号码|codex\s*(?:登录|授权)?验证|手机号注册|长效手机号|邮箱验证\s*\d+次/i.test(
      title,
    ) &&
      ((!/plus|成品号|独享号|pro\b/i.test(title)) ||
        /全球接[码马🐴]|单次接[码马🐴]|(?:\d+次|一次性).*接[码马🐴]|接[码马🐴].*成功率|邮箱验证\s*\d+次/i.test(
          title,
        ) ||
        (price > 0 && price < 10)))
  ) {
    return "gpt-sms-verify";
  }
  if (brand === "mail" || /outlook|hotmail|微软邮箱/i.test(title)) {
    if (!/plus|pro|claude|gemini|grok|apple\s*id|facebook|instagram/i.test(title)) {
      if (/outlook|hotmail|微软/i.test(title)) return "outlook-mail";
      return "overseas-email";
    }
  }
  if (/gmail|protonmail|gmx邮箱|雅虎邮箱|yahoo\.com|onet\.pl|波兰邮箱|海外邮箱|谷歌邮箱|mail\.com\s*邮箱/i.test(title)) {
    if (
      /无\s*pro|不含\s*pro|普通邮箱/i.test(title) ||
      !/plus|pro\b|ultra|max\b|apple\s*id|facebook|instagram|ads|接码/i.test(title)
    ) {
      return "overseas-email";
    }
  }
  if (/apple\s*礼品卡|苹果\s*礼品卡|app\s*store.*礼品卡|itunes\s*礼品卡/i.test(title)) {
    return "apple-gift-card";
  }
  if (/apple\s*id|苹果\s*id|美区\s*id|土区\s*id|日区\s*id/i.test(title)) {
    return "us-apple-id";
  }
  if (
    /住宅\s*ip|静态住宅|美国\s*ip|日本\s*ip|共享.*ip|isp\s*节点/i.test(title) &&
    !/普号|白号|成品号|自动注册账号|chatgpt|plus|pro\b|claude|2fa|未接/i.test(title)
  ) {
    return "residential-ip";
  }
  if (/0刀卡|零刀卡/i.test(title) || (/虚拟卡|验证卡(?!密)|绑卡/i.test(title) && !/plus|pro|gemini|claude|codex/i.test(title))) {
    return "virtual-card";
  }
  if (/telegram\s*premium|tg\s*大会员|电报会员/i.test(title)) {
    return "telegram-premium";
  }

  // ── Muse & Video / Audio / Design tools ────────────────────────────
  if (brand === "muse" || /\bmuse\b/i.test(title)) {
    if (/助力|邀请|积分包|boost|不是成品|非成品/i.test(title)) return "muse-boost";
    return "muse-account";
  }
  if (/deepseek.*api|openai.*api.*额度|官方\s*api\s*额度/i.test(title)) {
    return "deepseek-api";
  }
  if (/veo\s*3|veo3/i.test(title)) {
    return "google-veo3";
  }
  if (/runway/i.test(title)) {
    return "runway-pro";
  }
  if (/可灵|kling/i.test(title)) {
    return "kling-ai";
  }
  if (/minimax|海螺/i.test(title)) {
    return "minimax-hailuo";
  }
  if (/elevenlabs/i.test(title)) {
    return "elevenlabs-creator";
  }
  if (/\bsuno\b/i.test(title)) {
    return "suno-pro";
  }
  if (/midjourney/i.test(title)) {
    return "midjourney-pro";
  }
  if (/figma/i.test(title)) {
    return "figma-pro";
  }
  if (/gamma/i.test(title)) {
    return "gamma-ppt";
  }
  if (/grammarly/i.test(title)) {
    return "grammarly-pro";
  }
  if (/notion/i.test(title)) {
    return "notion-ai-plus";
  }
  if (/manus/i.test(title)) {
    return "manus-pro";
  }
  if (/jetbrains|pycharm|idea\s*教育/i.test(title)) {
    return "jetbrains-edu";
  }
  if (/opencode/i.test(title)) {
    return "opencode-pro";
  }
  if (/kiro/i.test(title)) {
    if (/普号|白号|free|体验卡|api\s*满血|支持.*claude/i.test(title)) return null;
    return "kiro-pro";
  }
  if (/trae/i.test(title)) {
    return "trae-pro";
  }
  if (/perplexity/i.test(title)) {
    if (!/\bpro\b|会员|订阅|年卡|月卡/i.test(title) || /普号|白号|\bfree\b/i.test(title)) return null;
    return "perplexity-pro";
  }
  if (/windsurf/i.test(title)) {
    return "windsurf-pro";
  }
  if (/copilot\s*max|copilot.*100\s*(?:刀|\$)/i.test(title)) {
    return "copilot-max";
  }
  if (/copilot\s*pro\+/i.test(title)) {
    return "copilot-pro-plus";
  }
  if (/copilot/i.test(title)) {
    if (/普号|白号|\bfree\b/i.test(title)) return null;
    return "copilot-pro";
  }
  if (/cursor\s*ultra/i.test(title)) {
    return "cursor-ultra";
  }
  if (/cursor\s*pro\+/i.test(title)) {
    return "cursor-pro-plus";
  }
  if (
    /\bcursor\b/i.test(title) &&
    !/三合一|grok|gr0k|蓝v|推\.?特/i.test(title)
  ) {
    if (/拼车|共享|合租|日卡|周卡|天卡|体验|次卡/i.test(title) || (price > 0 && price < 45 && /pro|会员|订阅/i.test(title))) {
      return "cursor-shared";
    }
    if (
      /pro|会员|订阅|直充|代充|月卡|年卡|独享成品/i.test(title) &&
      !/free|白号|普号|普通账?号/i.test(title) &&
      (price === 0 || price >= 45)
    ) {
      if (isAccount) return "cursor-pro-account";
      return "cursor-pro";
    }
  }

  // ── Anthropic / Claude ─────────────────────────────────────────────
  if (brand === "claude" || /claude/i.test(text)) {
    if (/kyc|实名|persona|portal|门户验证|门户认证|验证服务/i.test(title)) return "claude-kyc";
    if (
      /api\s*(编程)?额度|token\s*cdk|api\s*\$?\d+|中转|满血中转|api.*(美元|刀)|\$100\s*api|桌面版\s*\d+\s*刀/i.test(
        title,
      ) ||
      brand === "api"
    ) {
      return "claude-api-credits";
    }
    if (
      (/\bfree\b|免费|白号|普通账?号|普号|空号|未订阅|速刷底座测试账号/i.test(title) &&
        !/\b(?:pro|max|team)\b/i.test(title)) ||
      (isAccount && !/\b(?:pro|max|team)\b|会员|订阅|月卡|年卡/i.test(title))
    ) {
      return "claude-free-account";
    }
    if (/team/i.test(text)) return "claude-team";
    if (/(?:20x|max\s*200|ultra\s*20x)/i.test(text) && isAccount && (price === 0 || price >= 700)) {
      return "claude-max-20x-account";
    }
    if (/max/i.test(text) && isAccount && (price === 0 || price >= 350)) return "claude-max-account";
    if (/20x|max\s*200/i.test(text) && (price === 0 || price >= 700)) return "claude-max-20x";
    if (/max|5x|100\s*(刀|\$)/i.test(text) && (price === 0 || price >= 350)) return "claude-max-5x";
    if (/年卡|年付|12个月|包年|年费/i.test(title) && (price === 0 || price >= 600)) {
      return "claude-pro-year";
    }
    if (!/\bpro\b|会员|订阅|月卡|直充|代充/i.test(text)) return null;
    if (isAccount) return "claude-pro-account";
    return "claude-pro";
  }

  // ── Google Gemini / Antigravity ────────────────────────────────────
  if (brand === "gemini" || /gemini|antigravity|反重力|google\s*(one|ai)/i.test(text)) {
    if (/gemini\s*api.*(?:积分|额度|token|cdk)/i.test(title)) return null;
    if (/反重力.*(?:白号|普号|资格|不带\s*pro)|(?:白号|普号|不带\s*pro).*反重力/i.test(title)) {
      return "antigravity-free";
    }
    if (/学生|教育|edu|学生权益/i.test(title)) {
      return "gemini-student";
    }
    if (/ultra.*(?<!非)(?:家庭组|拼车|车位)/i.test(title)) return "gemini-ultra-family";
    if (/ultra.*(?:5x|100\s*(?:刀|\$)|\$\s*100)|(?:5x|100\s*(?:刀|\$)|\$\s*100).*ultra/i.test(text)) {
      return "gemini-ai-ultra-5x";
    }
    if (/ultra|20x|30tb/i.test(text) && !/单人\s*pro\s*席位|1x/i.test(title)) return "gemini-ai-ultra";
    if (/(?<!非)家庭组|(?<!非)拼车|车位|5人组/i.test(text)) return "gemini-ai-pro-family";
    if (/ai\s*plus|\bplus\b/i.test(plan) || /google\s*ai\s*plus|gemini\s*(?:\d+个月)?\s*plus|plus\s*激活链接/i.test(title)) {
      return "google-ai-plus";
    }
    if (
      /反重力|antigravity/i.test(text) &&
      !/不包反重力|无反重力|反重力已封禁|反重力不可用|不可用反重力|不带\s*pro|无\s*pro|不含\s*pro/i.test(title)
    ) {
      return "antigravity-pro";
    }
    if (/3个月|6个月|12个月|年卡|年付|季卡|半年|一年/i.test(title) && !/学生|教育/i.test(title)) {
      return "gemini-pro-year";
    }
    if (
      isShort ||
      /反重力已封禁|不可用反重力|不质保订阅|保\d+[hH小时]首登|保1H|保2H/i.test(title) ||
      (isAccount && price > 0 && price < 55)
    ) {
      return "gemini-pro-short";
    }
    if (isAccount) return "gemini-ai-pro-account";
    return "gemini-ai-pro";
  }

  // ── xAI / Grok ─────────────────────────────────────────────────────
  if (brand === "grok" || /grok|gr0k|\bgro\s*(?:普号|稳定成品)/i.test(text)) {
    if (
      (/\bfree\b|普号|白号|普通账?号/i.test(title) &&
        !/plus|super|heavy|ultra|premium|月卡|年卡/i.test(title)) ||
      !/super|plus|heavy|ultra|premium|会员|订阅|月卡|年卡|年费|1m\b|30天/i.test(title)
    ) {
      return null;
    }
    if (/年费|年卡|年付|一年订阅|12个月/i.test(title) && (price === 0 || price >= 300)) {
      return "grok-year";
    }
    if (/heavy|ultra|200\s*(刀|\$)|300\s*(刀|\$)/i.test(text)) return "supergrok-heavy";
    if (/\bsuper\b/i.test(title) && price >= 400) return "grok-super-100";
    if (
      /grok\s*plus|gr0k\s*plus|gro\s*plus|8\$/i.test(title) ||
      plan === "plus" ||
      (/\bplus\b/i.test(title) && !/super|heavy|ultra|premium/i.test(title))
    ) {
      return "grok-plus";
    }
    if (isAccount) return "grok-account";
    return "supergrok";
  }

  // ── OpenAI / ChatGPT / Codex / Sora ────────────────────────────────
  if (/sora\s*2?.*(邀请码|内测|资格|invite)/i.test(title)) {
    return "sora-invite";
  }
  if (/\bk12\b|教师认证|美国教师/i.test(title)) {
    return "gpt-k12";
  }
  if (
    brand === "openai" ||
    /chatgpt|gpt|codex|openai|\bg\s*free\b|(?:20x|10x|5x|2x|1x)\s*team|team\s*(?:20x|10x|5x|2x|1x)/i.test(text)
  ) {
    if (/cyber|安全研究|安全认证/i.test(title)) {
      return "gpt-cyber";
    }
    if (
      /plus.*(?:邀请额度|好友邀请|邀请助力)|(?:邀请额度|邀请助力).*plus|好友邀请奖励|自助邀请.*额度/i.test(
        title,
      )
    ) {
      return "gpt-plus-invite";
    }
    if (/学生|教育优惠|edu.*认证/i.test(title)) {
      return "chatgpt-plus-student";
    }
    if (
      /(?:(?:g|gpt|openai|chatgpt|codex)\s*free\b|\bfree\b[^a-z]*(?:账密|成品号|独享|2fa|账号)|免费账?号|免费试用账号|未开通\s*plus|有免费\s*plus\s*资格|free\s*成品号|白号|普通账?号|普号|谱号|手工新号|未订阅|半价.{0,8}资格号?|仅半价资格|自带半价资格|不含\s*plus)/i.test(
        title,
      ) &&
      (!/plus|pro|team/i.test(title) ||
        /未开通\s*plus|免费试用|有免费\s*plus\s*资格|free\s*成品号|半价.{0,8}资格号?|仅半价资格|自带半价资格|不含\s*plus/i.test(
          title,
        ))
    ) {
      return "gpt-free-account";
    }
    if (/codex.*(额度|积分|250|500|1000|2000|2500)|额度.*codex|点数.*credits|credits.*充值/i.test(title)) {
      return "codex-credits";
    }
    if (/(?:pro\s*50x|50x\s*pro|500\s*(?:刀|usd|\$)|\$\s*500)/i.test(text) && (price === 0 || price >= 1800)) {
      return "chatgpt-pro-500";
    }
    if (/(?:pro\s*(?:5x|10x)|(?:5x|10x)\s*pro|100\s*(?:刀|usd|\$)|\$\s*100|pro\s*100)/i.test(text) && (price === 0 || price >= 380)) {
      return "chatgpt-pro-100";
    }
    if (
      (/(?:pro\s*20x|20x\s*pro|200\s*(?:刀|usd|\$)|\$\s*200|pro\s*200|\bpro\b)/i.test(text)) &&
      !/plus/i.test(title) &&
      !/plus/i.test(plan)
    ) {
      if ((isAccount || isShort || /短质保|仅保|7天|15天|体验/.test(title)) && price > 0 && price < 750) {
        return "chatgpt-pro-short";
      }
      if (price === 0 || price >= 750) {
        return "chatgpt-pro";
      }
    }
    if (/team|business|企业席位|工作区/i.test(text)) {
      if (/母号|整车|5席|管理权|admin/i.test(title)) {
        return "chatgpt-team-admin";
      }
      if (/20x/i.test(title)) {
        return "chatgpt-team-20x";
      }
      if (/10x/i.test(title)) {
        return "chatgpt-team-10x";
      }
      if (/5x/i.test(title) && /轮换|轮转/.test(title) && !/非轮转|不轮换/.test(title)) {
        return "chatgpt-team-5x-rot";
      }
      if (/5x/i.test(title) || /非轮转|不轮换|固定车/.test(title)) {
        return "chatgpt-team-5x-fixed";
      }
      if (isShort || /拼车|车位|体验/i.test(title) || (price > 0 && price < 38)) {
        return "chatgpt-team-short";
      }
      if (/年卡|年付/i.test(title) || price > 500) {
        return null;
      }
      return "chatgpt-team";
    }
    if (
      /\bgo\b/i.test(plan) ||
      (/chatgpt\s*go|gpt[^a-z0-9]{0,12}(?:codex\s*)?go\b|\bg\s+go\b|codex[\s/·_-]*go\b|\/go\b|go\s*会员/i.test(
        title,
      ) &&
        !/plus|pro\b/i.test(title))
    ) {
      if (/年卡|年付|12个月|包年|一年|12m/i.test(title) && !/1\s*个月/.test(title)) {
        return "chatgpt-go-year";
      }
      return "chatgpt-go";
    }
    if (
      /(?:免费账?号|免费试用账号|未开通\s*plus|有免费\s*plus\s*资格|free\s*成品号|白号|普通账?号|普号|谱号|手工新号|未订阅)/i.test(
        title,
      ) &&
      (!/plus|pro|team/i.test(title) || /未开通\s*plus|免费试用|有免费\s*plus\s*资格|free\s*成品号/i.test(title)) &&
      (price === 0 || price < 35)
    ) {
      return "gpt-free-account";
    }
    if (/(?<!非)拼车|(?<!非)合租|(?<!非)共享|车位/i.test(title) && /plus/i.test(text)) {
      return "chatgpt-plus-shared";
    }
    if (/半价|限优惠|优惠账号|优惠号|50%/.test(title) && !isAccount) {
      return "chatgpt-plus-half";
    }
    if (isShort || (price > 0 && price < 35 && /plus/i.test(text))) {
      return "chatgpt-plus-short";
    }
    if (/年卡|年付|12个月|包年|半年|季度/i.test(title) && (price === 0 || price >= 280)) {
      return "chatgpt-plus-year";
    }
    if (price > 320) {
      return null;
    }
    if (isAccount && /plus/i.test(text)) {
      return "chatgpt-plus-account";
    }
    // Price plausibility: a Plus month far below the cheapest official
    // region (~¥102) with no top-up signal is a ready account, not a
    // direct top-up, e.g. "ChatGPT Plus1M Apple Pay" at ¥47 — verified
    // 2027-01-01. Half-price and short-term buckets are matched above.
    if (price > 0 && price < 70 && !isDirectTopupSignal && /plus/i.test(text)) {
      return "chatgpt-plus-account";
    }
    if (/plus/i.test(text)) {
      return "chatgpt-plus";
    }
  }

  return null;
}

interface BigejiaItem {
  id?: string | number;
  title?: string;
  price?: number | string;
  status?: string;
  stock?: number | string;
  url?: string;
}

/**
 * Clean MIT adapter for open `bigejia.v1` merchant JSON feeds (e.g. `aisourceshop.com/bigejia.json`).
 */
export async function fetchBigejiaQuotes(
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
        Accept: "application/json",
        "User-Agent": "FerretPriceBot/0.1 (+https://github.com/mihoojj/ferret; MIT)",
      },
      signal: controller.signal,
    });

    if (!res.ok) {
      return { ok: false, quotes: [], note: `HTTP ${res.status}` };
    }

    const json = (await res.json()) as { items?: BigejiaItem[] };
    const rawItems = Array.isArray(json?.items) ? json.items : [];
    const quotes: SubscriptionQuote[] = [];

    for (let i = 0; i < rawItems.length; i += 1) {
      const it = rawItems[i]!;
      const title = String(it.title ?? "").trim();
      const price = Number(it.price ?? 0);
      const stock = Math.max(0, Math.floor(Number(it.stock ?? 0)));
      if (!title || !Number.isFinite(price) || price <= 0) continue;
      if (it.status && it.status !== "in_stock" && stock <= 0) continue;

      const skuId = matchSubscriptionSku(title, { price });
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

      const rawUrl = it.url ? new URL(it.url, entry.siteUrl).toString() : entry.siteUrl;
      quotes.push({
        id: `qt-bgj-${entry.id}-${skuId}-${it.id ?? i}`,
        skuId,
        merchantId: entry.id,
        merchantName: entry.name,
        merchantPlatform: "OpenFeed",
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

    return { ok: true, quotes, note: `匹配 ${quotes.length} 条真实在售报价` };
  } catch (err) {
    return {
      ok: false,
      quotes: [],
      note: err instanceof Error ? err.message : "抓取失败",
    };
  } finally {
    clearTimeout(timer);
  }
}
