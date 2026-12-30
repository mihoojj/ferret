/**
 * Second pass over a title match: listings that mention a product but sell something else
 * (aged site accounts, one-off mail codes, relay credit, how-to guides) leave the SKU here,
 * so ranking can stay purely by price. Return null to drop the listing.
 */
const REFINERS: Record<string, (title: string) => string | null> = {
  "muse-boost": (t) => {
    if (/非代邀请|注册邀请|^muse\s*(?:ai\s*)?邀请码/i.test(t)) return null;
    if (/邀请码/.test(t) && !/助力|词元|token|自助邀请|代邀请|一次|1次|\d+亿/i.test(t)) return null;
    return "muse-boost";
  },
  "residential-ip": (t) => (/住宅|静态|isp|节点|socks|代理/i.test(t) ? "residential-ip" : null),
  "overseas-email": (t) =>
    /短效|短期|临时|验证码|收码|接码|收信|使用时[间长]|\d+\s*分钟有效|\d+\s*小时(?:拥有|有效)/.test(t) ? null : "overseas-email",
  "outlook-mail": (t) => (/收信体验|收信\s*cdk|自动[取提]码|秒[取提]码/i.test(t) ? null : "outlook-mail"),
  "gpt-sms-verify": (t) => {
    if (/性别|格式[:：]\s*login/i.test(t)) return null;
    return /邮箱|(?:gmail|outlook|hotmail|icloud)[^a-z]{0,6}接[码马]/i.test(t) &&
      !/短信|手机|号码|sms/i.test(t)
      ? null
      : "gpt-sms-verify";
  },
  "cursor-pro": (t) => (/激活器/.test(t) ? null : "cursor-pro"),
  "cursor-shared": (t) => (/激活器/.test(t) ? null : "cursor-shared"),
  "gamma-ppt": (t) => (/\d\s*[–-]\s*\d\s*年/.test(t) ? null : "gamma-ppt"),
  "gemini-student": (t) => (/解读|教程|申请流程/.test(t) ? null : "gemini-student"),
  "codex-credits": (t) =>
    /中转|专线|api\s*编程|token\s*cdk/i.test(t) && !/非\s*api/i.test(t) ? null : "codex-credits",
  "google-ai-plus": (t) => (/12\s*(?:个月|m\b)|年卡|一年/i.test(t) ? null : "google-ai-plus"),
  "gemini-ai-pro": (t) => {
    if (!/(?:3|6|12)\s+个月/.test(t)) return "gemini-ai-pro";
    return /\bplus\b/i.test(t) ? null : "gemini-pro-year";
  },
  "gemini-ai-pro-account": (t) =>
    /(?:3|6|12)\s+个月/.test(t) ? "gemini-pro-year" : "gemini-ai-pro-account",
  "antigravity-pro": (t) => {
    if (/(?:反重力|antigravity)已?封禁|不是反重力/i.test(t)) return "gemini-pro-short";
    return /gemini\s*plus/i.test(t) && !/\bpro\b/i.test(t) ? null : "antigravity-pro";
  },
  "opencode-pro": (t) => (/opencode\s*go\s*月卡/i.test(t) ? null : "opencode-pro"),
  "supergrok-heavy": (t) => (/grok\s*super\s*月卡/i.test(t) ? "supergrok" : "supergrok-heavy"),
  supergrok: (t) => {
    if (/按档位核对/.test(t)) return null;
    return /订阅-plus/i.test(t) ? "grok-plus" : "supergrok";
  },
};

export function refineSku(skuId: string, title: string): string | null {
  const refine = REFINERS[skuId];
  return refine ? refine(title) : skuId;
}
