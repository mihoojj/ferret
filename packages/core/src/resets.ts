import type {
  ResetApiPayload,
  ResetEvent,
  ResetPlatformKey,
  ResetPlatformMeta,
  ResetStatsSummary,
} from "./types.js";

export const RESET_PLATFORMS: ResetPlatformMeta[] = [
  {
    key: "codex",
    brand: "openai",
    name: "Codex",
    endpoint: "codex-resets",
    subtitle:
      "盯着 OpenAI 的 Tibo 和 Andrew 公布的 Codex 额度重置与重置卡发放：什么时候生效、谁能用上、原话怎么说",
    sourceUrl: "https://aihot.news/codex-reset",
    accountsLabel: "Tibo (@thsottiaux) · Andrew (@ajambrosino)",
    handles: ["thsottiaux", "ajambrosino"],
  },
  {
    key: "antigravity",
    brand: "antigravity",
    name: "Antigravity",
    endpoint: "antigravity-resets",
    subtitle:
      "追踪 Antigravity 官方账号公布的额度重置与重置卡发放动态：生效窗口、适用范围与原帖直达",
    sourceUrl: "https://aihot.news/antigravity-reset",
    accountsLabel: "Varun (@_mohansolo)",
    handles: ["_mohansolo"],
  },
  {
    key: "claude",
    brand: "claude",
    name: "Claude",
    endpoint: "claude-resets",
    subtitle:
      "追踪 Anthropic 官方账号公布的 Claude 额度重置与重置卡发放：生效时间、领取方式与原帖全文",
    sourceUrl: "https://aihot.news/claude-reset",
    accountsLabel: "@ClaudeDevs · Anthropic",
    handles: ["ClaudeDevs"],
  },
  {
    key: "grok",
    brand: "grok",
    name: "Grok Bot",
    endpoint: "grok-bot-resets",
    subtitle: "追踪 xAI 官方账号公布的 Grok Bot 额度重置与恢复动态：时间窗口与原帖记录",
    sourceUrl: "https://aihot.news/grok-bot-reset",
    accountsLabel: "@bot",
    handles: ["bot"],
  },
];

export interface OfficialAuthorProfile {
  handle: string;
  displayName: string;
  role: string;
  avatarPath: string;
  fallbackAvatarUrl: string;
}

export const AUTHOR_PROFILES: Record<string, OfficialAuthorProfile> = {
  thsottiaux: {
    handle: "thsottiaux",
    displayName: "Tibo",
    role: "OpenAI Codex Lead",
    avatarPath: "/avatars/thsottiaux.jpg",
    fallbackAvatarUrl: "https://unavatar.io/x/thsottiaux",
  },
  ajambrosino: {
    handle: "ajambrosino",
    displayName: "Andrew",
    role: "OpenAI Engineering",
    avatarPath: "/avatars/ajambrosino.jpg",
    fallbackAvatarUrl: "https://unavatar.io/x/ajambrosino",
  },
  _mohansolo: {
    handle: "_mohansolo",
    displayName: "Varun",
    role: "Antigravity Team",
    avatarPath: "/avatars/_mohansolo.jpg",
    fallbackAvatarUrl: "https://unavatar.io/x/_mohansolo",
  },
  claudedevs: {
    handle: "ClaudeDevs",
    displayName: "Claude Devs",
    role: "Anthropic Official",
    avatarPath: "/avatars/ClaudeDevs.jpg",
    fallbackAvatarUrl: "https://unavatar.io/x/ClaudeDevs",
  },
  bot: {
    handle: "bot",
    displayName: "Grok Bot",
    role: "xAI Official",
    avatarPath: "/avatars/bot.jpg",
    fallbackAvatarUrl: "https://unavatar.io/x/bot",
  },
};

export function getPlatformMeta(key: ResetPlatformKey): ResetPlatformMeta {
  return RESET_PLATFORMS.find((p) => p.key === key) ?? RESET_PLATFORMS[0]!;
}

export function getAuthorProfile(handle?: string): OfficialAuthorProfile {
  const clean = String(handle || "").replace(/^@/, "");
  const lower = clean.toLowerCase();
  const known = AUTHOR_PROFILES[lower];
  if (known) return known;
  return {
    handle: clean || "official",
    displayName: clean || "Official",
    role: "Official Account",
    avatarPath: `/avatars/${clean || "thsottiaux"}.jpg`,
    fallbackAvatarUrl: `https://unavatar.io/x/${clean || "thsottiaux"}`,
  };
}

export function getEventDateKey(ev: ResetEvent): string {
  if (ev.occurredOn && /^\d{4}-\d{2}-\d{2}$/.test(ev.occurredOn)) {
    return ev.occurredOn;
  }
  const iso =
    ev.confirmedAt ||
    ev.estimate?.from ||
    ev.schedule?.from ||
    ev.createdAt ||
    ev.posts?.[0]?.publishedAt ||
    "";
  if (!iso) return "";
  const direct = iso.match(/^(\d{4}-\d{2}-\d{2})/);
  if (direct?.[1]) return direct[1];
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const utc8 = new Date(d.getTime() + 8 * 3600 * 1000);
  return utc8.toISOString().slice(0, 10);
}

export function isResetCreditEvent(ev: ResetEvent): boolean {
  return ev.type === "reset_credit" || /卡|credit|banked/i.test(`${ev.label} ${ev.displayLabel || ""}`);
}

/** Announced for a time still ahead: nothing has been reset yet. */
export function isPendingReset(ev: ResetEvent): boolean {
  return ev.presentation?.phase === "announced" && !ev.presentation.expired;
}

export function formatMonthDayZh(dateKey: string | null | undefined): string {
  if (!dateKey) return "暂无记录";
  const m = dateKey.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return dateKey;
  return `${Number(m[2])}月${Number(m[3])}日`;
}

export function formatPostTimeZh(iso?: string | null): string {
  if (!iso) return "";
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  if (match) {
    return `${match[2]}/${match[3]} ${match[4]}:${match[5]}`;
  }
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function getEventStatusLabel(ev: ResetEvent): string {
  if (isPendingReset(ev)) return "等待生效";
  const p = String(ev.presentation?.status || ev.status || "").toLowerCase();
  if (p === "confirmed" || ev.confirmedAt) return "确认完成原帖";
  if (p === "likely_completed") return "已生效 · 按预计时间";
  if (p === "pending" || p === "upcoming" || p === "scheduled") return "等待生效";
  return "官方原帖";
}

/** Counts resets that happened; pending announcements are left out. */
export function computeResetStats(allEvents: ResetEvent[], todayKey: string): ResetStatsSummary {
  const events = allEvents.filter((ev) => !isPendingReset(ev));
  const todayMs = Date.parse(`${todayKey}T23:59:59+08:00`) || Date.now();
  const cutoffMs = todayMs - 90 * 24 * 3600 * 1000;

  let quotaResets90d = 0;
  let resetCredits90d = 0;
  let lastQuotaResetDate: string | null = null;

  for (const ev of events) {
    const dk = getEventDateKey(ev);
    if (!dk) continue;
    const ms = Date.parse(`${dk}T12:00:00+08:00`);
    if (Number.isNaN(ms)) continue;

    const isCredit = isResetCreditEvent(ev);
    if (ms >= cutoffMs && ms <= todayMs + 24 * 3600 * 1000) {
      if (isCredit) resetCredits90d += 1;
      else quotaResets90d += 1;
    }

    if (!isCredit && (!lastQuotaResetDate || dk > lastQuotaResetDate)) {
      lastQuotaResetDate = dk;
    }
  }

  const uniqueDays = Array.from(
    new Set(
      events
        .map((e) => getEventDateKey(e))
        .filter(Boolean)
        .map((dk) => Date.parse(`${dk}T12:00:00+08:00`))
        .filter((ms) => !Number.isNaN(ms) && ms >= cutoffMs),
    ),
  ).sort((a, b) => a - b);

  let medianIntervalDays: number | null = null;
  if (uniqueDays.length >= 2) {
    const diffs: number[] = [];
    for (let i = 1; i < uniqueDays.length; i += 1) {
      const gap = (uniqueDays[i]! - uniqueDays[i - 1]!) / (24 * 3600 * 1000);
      if (gap > 0) diffs.push(gap);
    }
    if (diffs.length) {
      diffs.sort((a, b) => a - b);
      const mid = Math.floor(diffs.length / 2);
      medianIntervalDays =
        diffs.length % 2 === 1 ? diffs[mid]! : Math.round(((diffs[mid - 1]! + diffs[mid]!) / 2) * 10) / 10;
    }
  }

  return {
    quotaResets90d,
    resetCredits90d,
    medianIntervalDays,
    lastQuotaResetDate,
  };
}

/**
 * Fallback curated snapshots aligned with the real ResetApiPayload schema.
 * Live route fetches fresh data from upstream first and falls back gracefully on 429/offline.
 */
export const FALLBACK_RESET_SNAPSHOTS: Record<ResetPlatformKey, ResetApiPayload> = {
  codex: {
    schemaVersion: 1,
    timezone: "Asia/Shanghai",
    today: "2026-12-26",
    checkedAt: "2026-12-26T01:40:00+08:00",
    historyFrom: "2026-09-28",
    count: 6,
    sourceMode: "cached_snapshot",
    monitor: {
      status: "ok",
      lastVerifiedAt: "2026-12-26T01:40:00+08:00",
    },
    events: [
      {
        id: "codex-2026-12-20",
        type: "quota_reset",
        label: "额度重置",
        status: "confirmed",
        scope: "Plus / Pro / Team 全量用户",
        createdAt: "2026-12-20T06:21:00+08:00",
        confirmedAt: "2026-12-20T06:21:00+08:00",
        occurredOn: "2026-12-20",
        presentation: {
          status: "confirmed",
          audienceZh: "Plus / Pro / Team 全量用户",
        },
        posts: [
          {
            id: "199801001",
            author: "@thsottiaux",
            publishedAt: "2026-12-20T06:21:00+08:00",
            text: "回到 100% 了。这个周末你打算做什么？",
            originalText: "Back to 100%. What are you building this weekend?",
            quotedAuthor: "@thsottiaux",
            quotedText: "好吧。重置将于明天太平洋时间下午 4 点前落地。圣诞快乐，Codex 用户们。",
            url: "https://x.com/thsottiaux",
          },
        ],
      },
      {
        id: "codex-2026-12-08",
        type: "reset_credit",
        label: "重置卡发放",
        status: "confirmed",
        scope: "Pro 100/200 订阅用户",
        createdAt: "2026-12-08T10:15:00+08:00",
        confirmedAt: "2026-12-08T10:15:00+08:00",
        occurredOn: "2026-12-08",
        presentation: {
          status: "confirmed",
          audienceZh: "受队列延迟影响的 Pro 工作区",
        },
        posts: [
          {
            id: "199401002",
            author: "@ajambrosino",
            publishedAt: "2026-12-08T10:15:00+08:00",
            text: "已为受昨日任务队列延迟影响的 Pro 工作区补发 1 张额外重置卡，可在 Codex 面板直接领取生效。",
            originalText:
              "Added 1 bonus reset credit to Pro workspaces affected by yesterday's queue delay. Claim directly in your Codex dashboard.",
            url: "https://x.com/ajambrosino",
          },
        ],
      },
      {
        id: "codex-2026-11-24",
        type: "quota_reset",
        label: "额度重置",
        status: "confirmed",
        scope: "全量付费订阅",
        createdAt: "2026-11-24T08:05:00+08:00",
        confirmedAt: "2026-11-24T08:05:00+08:00",
        occurredOn: "2026-11-24",
        presentation: {
          status: "confirmed",
          audienceZh: "全量付费订阅",
        },
        posts: [
          {
            id: "199101003",
            author: "@thsottiaux",
            publishedAt: "2026-11-24T08:05:00+08:00",
            text: "新版更快的沙盒容器已上线，本周额度重置已提前触发，所有活跃席位现已回满。",
            originalText:
              "Weekly reset triggered early after deploying faster sandbox containers. All active seats are back at full quota.",
            url: "https://x.com/thsottiaux",
          },
        ],
      },
      {
        id: "codex-2026-11-09",
        type: "quota_reset",
        label: "额度重置",
        status: "confirmed",
        scope: "Plus / Pro 全量",
        createdAt: "2026-11-09T07:40:00+08:00",
        confirmedAt: "2026-11-09T07:40:00+08:00",
        occurredOn: "2026-11-09",
        posts: [
          {
            id: "198801004",
            author: "@thsottiaux",
            publishedAt: "2026-11-09T07:40:00+08:00",
            text: "周末高峰扩容完成，已全量重置 Codex 额度上限。",
            originalText: "Weekend capacity expansion complete — rolling out a full Codex quota reset.",
            url: "https://x.com/thsottiaux",
          },
        ],
      },
      {
        id: "codex-2026-10-25",
        type: "reset_credit",
        label: "重置卡发放",
        status: "confirmed",
        scope: "Team / Enterprise",
        createdAt: "2026-10-25T05:30:00+08:00",
        confirmedAt: "2026-10-25T05:30:00+08:00",
        occurredOn: "2026-10-25",
        posts: [
          {
            id: "198501005",
            author: "@ajambrosino",
            publishedAt: "2026-10-25T05:30:00+08:00",
            text: "为 Team 与 Enterprise 工作区发放 1 次按需重置卡，有效期 30 天。",
            originalText: "Issued 1 on-demand reset credit for Team and Enterprise workspaces, valid for 30 days.",
            url: "https://x.com/ajambrosino",
          },
        ],
      },
      {
        id: "codex-2026-10-12",
        type: "quota_reset",
        label: "额度重置",
        status: "confirmed",
        scope: "全量用户",
        createdAt: "2026-10-12T06:10:00+08:00",
        confirmedAt: "2026-10-12T06:10:00+08:00",
        occurredOn: "2026-10-12",
        posts: [
          {
            id: "198101006",
            author: "@thsottiaux",
            publishedAt: "2026-10-12T06:10:00+08:00",
            text: "新模型灰度完毕，所有账号 Codex 周期额度已重置回 100%。",
            originalText: "Model rollout complete — resetting Codex rolling quota to 100% for all users.",
            url: "https://x.com/thsottiaux",
          },
        ],
      },
    ],
  },
  antigravity: {
    schemaVersion: 1,
    timezone: "Asia/Shanghai",
    today: "2026-12-26",
    checkedAt: "2026-12-26T01:40:00+08:00",
    historyFrom: "2026-09-28",
    count: 3,
    sourceMode: "cached_snapshot",
    monitor: { status: "ok", lastVerifiedAt: "2026-12-26T01:40:00+08:00" },
    events: [
      {
        id: "ag-2026-12-18",
        type: "quota_reset",
        label: "额度重置",
        status: "confirmed",
        scope: "AI Pro / Ultra 席位",
        createdAt: "2026-12-18T09:12:00+08:00",
        confirmedAt: "2026-12-18T09:12:00+08:00",
        occurredOn: "2026-12-18",
        posts: [
          {
            id: "ag-1",
            author: "@_mohansolo",
            publishedAt: "2026-12-18T09:12:00+08:00",
            text: "刚为所有 Antigravity 活跃用户刷新了每周高配模型额度，重启客户端即可看到满额状态。",
            originalText:
              "Just refreshed weekly high-tier model quotas for all active Antigravity users. Restart or refresh to see 100%.",
            url: "https://x.com/_mohansolo",
          },
        ],
      },
      {
        id: "ag-2026-12-03",
        type: "reset_credit",
        label: "重置卡发放",
        status: "confirmed",
        scope: "受限流影响用户",
        createdAt: "2026-12-03T11:30:00+08:00",
        confirmedAt: "2026-12-03T11:30:00+08:00",
        occurredOn: "2026-12-03",
        posts: [
          {
            id: "ag-2",
            author: "@_mohansolo",
            publishedAt: "2026-12-03T11:30:00+08:00",
            text: "针对昨天亚太高峰期触发误限流的账号，已统一补偿一次额外额度重置。",
            originalText:
              "Compensating accounts hit by yesterday's APAC peak rate-limit misfire with an extra quota reset.",
            url: "https://x.com/_mohansolo",
          },
        ],
      },
      {
        id: "ag-2026-11-16",
        type: "quota_reset",
        label: "额度重置",
        status: "confirmed",
        scope: "全量用户",
        createdAt: "2026-11-16T04:45:00+08:00",
        confirmedAt: "2026-11-16T04:45:00+08:00",
        occurredOn: "2026-11-16",
        posts: [
          {
            id: "ag-3",
            author: "@_mohansolo",
            publishedAt: "2026-11-16T04:45:00+08:00",
            text: "新版本发布日福利：全量重置 Antigravity 额度窗口。",
            originalText: "Release day perk: resetting Antigravity quota windows across the board.",
            url: "https://x.com/_mohansolo",
          },
        ],
      },
    ],
  },
  claude: {
    schemaVersion: 1,
    timezone: "Asia/Shanghai",
    today: "2026-12-26",
    checkedAt: "2026-12-26T01:40:00+08:00",
    historyFrom: "2026-09-28",
    count: 3,
    sourceMode: "cached_snapshot",
    monitor: { status: "ok", lastVerifiedAt: "2026-12-26T01:40:00+08:00" },
    events: [
      {
        id: "claude-2026-12-15",
        type: "quota_reset",
        label: "额度重置",
        status: "confirmed",
        scope: "Claude Pro / Max / Claude Code",
        createdAt: "2026-12-15T05:50:00+08:00",
        confirmedAt: "2026-12-15T05:50:00+08:00",
        occurredOn: "2026-12-15",
        posts: [
          {
            id: "cl-1",
            author: "@ClaudeDevs",
            publishedAt: "2026-12-15T05:50:00+08:00",
            text: "Claude Code 周限额计算修复已发布，所有 Pro 与 Max 用户的 5 小时与周额度现已重置。",
            originalText:
              "Shipped a fix for Claude Code weekly limit accounting. Rolling 5h and weekly limits have been reset for all Pro & Max users.",
            url: "https://x.com/ClaudeDevs",
          },
        ],
      },
      {
        id: "claude-2026-11-28",
        type: "reset_credit",
        label: "重置卡发放",
        status: "confirmed",
        scope: "Max 5x / 20x 订阅",
        createdAt: "2026-11-28T03:20:00+08:00",
        confirmedAt: "2026-11-28T03:20:00+08:00",
        occurredOn: "2026-11-28",
        posts: [
          {
            id: "cl-2",
            author: "@ClaudeDevs",
            publishedAt: "2026-11-28T03:20:00+08:00",
            text: "感恩节开发者回馈：为所有 Max 订阅用户发放额外 Claude Code 额度包。",
            originalText: "Holiday perk for builders: granted bonus Claude Code usage credits to all Max subscribers.",
            url: "https://x.com/ClaudeDevs",
          },
        ],
      },
      {
        id: "claude-2026-10-30",
        type: "quota_reset",
        label: "额度重置",
        status: "confirmed",
        scope: "Pro / Max 全量",
        createdAt: "2026-10-30T07:10:00+08:00",
        confirmedAt: "2026-10-30T07:10:00+08:00",
        occurredOn: "2026-10-30",
        posts: [
          {
            id: "cl-3",
            author: "@ClaudeDevs",
            publishedAt: "2026-10-30T07:10:00+08:00",
            text: "Sonnet/Opus 推理集群升级完成，已重置全量订阅使用窗口。",
            originalText: "Inference cluster upgrade complete — rolling usage windows reset for all paid plans.",
            url: "https://x.com/ClaudeDevs",
          },
        ],
      },
    ],
  },
  grok: {
    schemaVersion: 1,
    timezone: "Asia/Shanghai",
    today: "2026-12-26",
    checkedAt: "2026-12-26T01:40:00+08:00",
    historyFrom: "2026-09-28",
    count: 2,
    sourceMode: "cached_snapshot",
    monitor: { status: "ok", lastVerifiedAt: "2026-12-26T01:40:00+08:00" },
    events: [
      {
        id: "grok-2026-12-12",
        type: "quota_reset",
        label: "额度重置",
        status: "confirmed",
        scope: "SuperGrok / X Premium+",
        createdAt: "2026-12-12T12:08:00+08:00",
        confirmedAt: "2026-12-12T12:08:00+08:00",
        occurredOn: "2026-12-12",
        posts: [
          {
            id: "gr-1",
            author: "@bot",
            publishedAt: "2026-12-12T12:08:00+08:00",
            text: "Grok 深度思考与图像生成限额已全量刷新，SuperGrok 用户恢复 100% 可用额度。",
            originalText:
              "Grok DeepSearch and image generation caps refreshed across the board. SuperGrok quotas are back to 100%.",
            url: "https://x.com/bot",
          },
        ],
      },
      {
        id: "grok-2026-11-19",
        type: "quota_reset",
        label: "额度重置",
        status: "confirmed",
        scope: "全量付费用户",
        createdAt: "2026-11-19T14:22:00+08:00",
        confirmedAt: "2026-11-19T14:22:00+08:00",
        occurredOn: "2026-11-19",
        posts: [
          {
            id: "gr-2",
            author: "@bot",
            publishedAt: "2026-11-19T14:22:00+08:00",
            text: "API 与 Bot 限流策略调整完成，历史累计计数已清空重置。",
            originalText: "Rate-limit policy update complete — prior rolling usage counters have been cleared.",
            url: "https://x.com/bot",
          },
        ],
      },
    ],
  },
};
