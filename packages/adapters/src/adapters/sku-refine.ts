/** Sells passing Google's Antigravity check on an account the buyer already has. */
const ANTIGRAVITY_VERIFY_SERVICE = /反重力全自动验证|(?<!已)代过/;

/**
 * Second pass over a title match: listings that mention a product but sell something else
 * (aged site accounts, one-off mail codes, relay credit, how-to guides) leave the SKU here,
 * so ranking can stay purely by price. Return null to drop the listing.
 */
const REFINERS: Record<string, (title: string) => string | null> = {
  "chatgpt-plus": (t) => {
    if (/老账?号\s*\d+\s*[-–~]\s*\d+\s*天/.test(t)) return "chatgpt-plus-short";
    if (/codex\s*go(?![a-z]).*8\s*刀/i.test(t)) return "chatgpt-go";
    if (/帐号/.test(t)) return /质保\s*\d+\s*小时/.test(t) ? "chatgpt-plus-short" : "chatgpt-plus-account";
    return "chatgpt-plus";
  },
  "chatgpt-plus-short": (t) => {
    if (/试用资格号/.test(t)) return "gpt-free-account";
    return /\bgo\s*会员/i.test(t) ? "chatgpt-go" : "chatgpt-plus-short";
  },
  "chatgpt-pro": (t) => {
    if (/剩余约?\s*\d+\s*天/.test(t)) return "chatgpt-pro-short";
    if (/codex\s*100\s*10x|10x.*一百刀/i.test(t)) return "chatgpt-pro-100";
    return /pro\s*500|50x/i.test(t) && !/pro\s*200|20x/i.test(t) ? "chatgpt-pro-500" : "chatgpt-pro";
  },
  "chatgpt-pro-short": (t) => {
    if (/普通账号|适合充\s*pro/i.test(t)) return "gpt-free-account";
    return /codex\s*100\s*10x/i.test(t) ? "chatgpt-pro-100" : "chatgpt-pro-short";
  },
  "chatgpt-team-short": (t) => (/free\s*普号/i.test(t) ? "gpt-free-account" : "chatgpt-team-short"),
  "chatgpt-team-5x-fixed": (t) => (/临期|team\s*1x/i.test(t) ? "chatgpt-team-short" : "chatgpt-team-5x-fixed"),
  "claude-pro": (t) => (/试用|7\s*天兑换/.test(t) ? null : "claude-pro"),
  "claude-pro-account": (t) => {
    if (/gpt\s*plus/i.test(t)) return "chatgpt-plus-account";
    return /天试用|7\s*天权益|咨询/.test(t) ? null : "claude-pro-account";
  },
  "claude-max-5x": (t) => {
    if (/claude\s*pro\s*20刀/i.test(t)) return "claude-pro-account";
    return /额度.*美金|claude-(?:haiku|sonnet|opus)-/i.test(t) ? "claude-api-credits" : "claude-max-5x";
  },
  "claude-max-account": (t) => {
    if (/cvp\s*服务/i.test(t)) return null;
    return /pro\s*\d{3}\s*\/\s*max/i.test(t) ? "claude-pro-account" : "claude-max-account";
  },
  "grok-account": (t) => (/gpt\s*plus/i.test(t) ? "chatgpt-plus-account" : "grok-account"),
  "elevenlabs-creator": (t) =>
    /免费版|入门版|starter|基础套餐|注册满|月龄/i.test(t) ? null : "elevenlabs-creator",
  "minimax-hailuo": (t) => (/中转|coding\s*plan/i.test(t) ? null : "minimax-hailuo"),
  "perplexity-pro": (t) => (/绿色软件/.test(t) ? null : "perplexity-pro"),
  "grok-plus": (t) => (/普号|可开通\s*plus/i.test(t) ? null : "grok-plus"),
  "gemini-pro-short": (t) =>
    /18\s*个月(?:pro激活链接|直充)|\b3\s*个月/i.test(t) ? "gemini-pro-year" : "gemini-pro-short",
  "gemini-ai-ultra": (t) => {
    if (ANTIGRAVITY_VERIFY_SERVICE.test(t)) return null;
    if (/名额/.test(t)) return "gemini-ultra-family";
    if (/ultra\s*5\s*倍/i.test(t)) return "gemini-ai-ultra-5x";
    return /gemini\s*pro/i.test(t) && !/ultra|ulrta|20x|250|200/i.test(t) ? null : "gemini-ai-ultra";
  },
  "gemini-ai-ultra-5x": (t) => {
    // "正价代充/pro/ultra 5x [Free 开通 · Pro（iOS 渠道）]": the bracket is the variant being sold
    const variant = t.match(/\[([^\]]+)\]\s*$/)?.[1] ?? "";
    return /\bpro\b/i.test(variant) && !/ultra/i.test(variant) ? "gemini-ai-pro" : "gemini-ai-ultra-5x";
  },
  "muse-account": (t) => {
    if (/课程|教程|攻略/.test(t)) return null;
    return /充值卡/.test(t) && !/成品|账号/.test(t) ? "muse-boost" : "muse-account";
  },
  "virtual-card": (t) => {
    if (!/muse/i.test(t)) return "virtual-card";
    if (/成品/.test(t)) return "muse-account";
    return /代绑/.test(t) ? null : "virtual-card";
  },
  "muse-boost": (t) => {
    if (/非代邀请|注册邀请|^muse\s*(?:ai\s*)?邀请码/i.test(t)) return null;
    if (/邀请码/.test(t) && !/助力|词元|token|自助邀请|代邀请|一次|1次|\d+亿/i.test(t)) return null;
    return "muse-boost";
  },
  "residential-ip": (t) =>
    !/facebook|instagram/i.test(t) && /住宅|静态|isp|节点|socks|代理/i.test(t) ? "residential-ip" : null,
  "overseas-email": (t) => {
    if (/开通的\s*free|可生图/i.test(t)) return "gpt-free-account";
    return /短效|短期|临时|租赁|出租|验证码|收码|接码|收信|使用时[间长]|\d+\s*分钟有效|\d+\s*小时(?:拥有|有效)|24h\s*[-–]\s*48h/i.test(t)
      ? null
      : "overseas-email";
  },
  "outlook-mail": (t) => (/收信体验|收信\s*cdk|自动[取提]码|秒[取提]码/i.test(t) ? null : "outlook-mail"),
  "gpt-sms-verify": (t) => {
    if (/性别|格式[:：]\s*login|paypal|dutch\s*bros|threads|yahoo|google\s*voice|google\s*-\s*混合/i.test(t)) return null;
    if (/(?:专用|全能)邮箱短信验证|注册gmail邮箱/i.test(t)) return null;
    return /邮箱|(?:gmail|outlook|hotmail|icloud)[^a-z]{0,6}接[码马]/i.test(t) &&
      !/短信|手机|号码|sms/i.test(t)
      ? null
      : "gpt-sms-verify";
  },
  "cursor-pro": (t) => (/激活器/.test(t) ? null : "cursor-pro"),
  "cursor-shared": (t) => (/激活器/.test(t) ? null : "cursor-shared"),
  "gamma-ppt": (t) => (/\d\s*[–-]\s*\d\s*年/.test(t) ? null : "gamma-ppt"),
  "gemini-student": (t) => {
    if (/这是(?:虚拟|线上支付)卡/.test(t)) return "virtual-card";
    return /解读|教程|申请流程/.test(t) ? null : "gemini-student";
  },
  "codex-credits": (t) => {
    if (/畅用加强卡|\d+\s*并发/.test(t)) return null;
    return /中转|专线|api\s*编程|token\s*cdk/i.test(t) && !/非\s*api/i.test(t) ? null : "codex-credits";
  },
  "google-ai-plus": (t) => {
    if (/12\s*(?:个月|m\b)|年卡|一年/i.test(t)) return null;
    return /[36]\s*个月/.test(t) ? "gemini-pro-year" : "google-ai-plus";
  },
  "gemini-ai-pro": (t) => {
    if (/\bai\s*plus\b/i.test(t) && !/\bpro\b/i.test(t)) return "google-ai-plus";
    if (/年注册的账号|包谷歌云没封|盲盒/.test(t)) return null;
    if (/18\s*个月/.test(t)) return "gemini-pro-year";
    if (!/(?:3|6|12)\s+个月/.test(t)) return "gemini-ai-pro";
    return /\bplus\b/i.test(t) ? null : "gemini-pro-year";
  },
  "gemini-ai-pro-account": (t) =>
    /(?:3|6|12)\s+个月/.test(t) ? "gemini-pro-year" : "gemini-ai-pro-account",
  "antigravity-pro": (t) => {
    if (ANTIGRAVITY_VERIFY_SERVICE.test(t) || /中转\s*api/i.test(t)) return null;
    if (/谷歌\s*ads/i.test(t) && !/\bpro\b/i.test(t)) return "antigravity-free";
    if (/(?:反重力|antigravity)已?封禁|不是反重力/i.test(t)) return "gemini-pro-short";
    if (/不包\s*gcp[,，、\s]*反重力|代过验证|实操指南/i.test(t)) return null;
    if (/过反重力的邮箱/.test(t)) return "antigravity-free";
    return /gemini\s*plus/i.test(t) && !/\bpro\b/i.test(t) ? null : "antigravity-pro";
  },
  "opencode-pro": (t) => (/opencode\s*go\s*月卡/i.test(t) ? null : "opencode-pro"),
  "supergrok-heavy": (t) => (/grok\s*super\s*月卡/i.test(t) ? "supergrok" : "supergrok-heavy"),
  supergrok: (t) => {
    if (/按档位核对/.test(t)) return null;
    if (/(?:^|[^质保\d])(?:1|7|14)\s*(?:天|d\b)/i.test(t)) return "grok-account";
    return /订阅-plus/i.test(t) ? "grok-plus" : "supergrok";
  },
};

/** One subscription split between strangers ("三人车", "拼车", "4人共享"), but not "非拼车". */
const SHARED_SEAT =
  /(?<![非不])(?:拼车|合租)|[二两三四五六七八九十2-9]\s*人\s*(?:车|共享|拼|合租)/;
/** Personal plans. A shared seat is a different product, and these brands have no SKU for it. */
const PERSONAL_PLAN = /^(?:claude-(?:pro|max)|supergrok|grok-)/;

export function refineSku(skuId: string, title: string): string | null {
  if (SHARED_SEAT.test(title)) {
    if (PERSONAL_PLAN.test(skuId)) return null;
    if (skuId === "chatgpt-plus" || skuId === "chatgpt-plus-account") return "chatgpt-plus-shared";
  }
  const refine = REFINERS[skuId];
  return refine ? refine(title) : skuId;
}
