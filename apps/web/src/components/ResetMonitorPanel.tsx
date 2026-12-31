"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowUpRight, ChevronLeft, ChevronRight, RefreshCw } from "lucide-react";
import {
  FALLBACK_RESET_SNAPSHOTS,
  RESET_PLATFORMS,
  computeResetStats,
  formatMonthDayZh,
  formatPostTimeZh,
  getAuthorProfile,
  getEventDateKey,
  getEventStatusLabel,
  getPlatformMeta,
  isPendingReset,
  isResetCreditEvent,
  type ResetApiPayload,
  type ResetEvent,
  type ResetPlatformKey,
  type ResetPlatformMeta,
  type ResetPost,
} from "@ferret/core";
import { BrandIcon } from "./BrandIcons";

interface ResetMonitorPanelProps {
  initialPlatform?: ResetPlatformKey;
}

const WEEKDAYS = ["一", "二", "三", "四", "五", "六", "日"];

function parseYearMonth(dateKey: string): { year: number; month: number } {
  const m = dateKey.match(/^(\d{4})-(\d{2})/);
  if (m) return { year: Number(m[1]), month: Number(m[2]) - 1 };
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() };
}

function toDateKey(year: number, monthIndex: number, day: number): string {
  const mm = String(monthIndex + 1).padStart(2, "0");
  const dd = String(day).padStart(2, "0");
  return `${year}-${mm}-${dd}`;
}

export function ResetMonitorPanel({ initialPlatform = "codex" }: ResetMonitorPanelProps) {
  const [platform, setPlatform] = useState<ResetPlatformKey>(initialPlatform);
  const [payloads, setPayloads] = useState<Partial<Record<ResetPlatformKey, ResetApiPayload>>>({});
  const [loading, setLoading] = useState(false);

  const data = payloads[platform];

  useEffect(() => {
    setPlatform(initialPlatform);
  }, [initialPlatform]);

  const loadPlatform = async (key: ResetPlatformKey) => {
    setLoading(true);
    let fresh: ResetApiPayload | null = null;
    try {
      const res = await fetch(`/api/v1/resets/${key}`, { signal: AbortSignal.timeout(10_000) });
      const json = res.ok ? ((await res.json()) as ResetApiPayload) : null;
      if (Array.isArray(json?.events)) fresh = json;
    } catch {
      // Falls through to whatever is still available below
    }
    // The bundled snapshot is outdated, so it is a last resort and never shown while loading
    setPayloads((prev) => ({ ...prev, [key]: fresh ?? prev[key] ?? FALLBACK_RESET_SNAPSHOTS[key] }));
    setLoading(false);
  };

  useEffect(() => {
    void loadPlatform(platform);
  }, [platform]);

  return (
    <div className="space-y-4">
      {/* Platform selector row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {RESET_PLATFORMS.map((p) => {
            const active = p.key === platform;
            return (
              <button
                key={p.key}
                type="button"
                onClick={() => setPlatform(p.key)}
                className="inline-flex h-8 items-center gap-2 rounded-full border px-3.5 text-xs font-medium transition-colors"
                style={
                  active
                    ? {
                        borderColor: "var(--brand-border)",
                        backgroundColor: "var(--brand-tint)",
                        color: "var(--ink-primary)",
                      }
                    : {
                        borderColor: "var(--border-subtle)",
                        backgroundColor: "var(--bg-surface-1)",
                        color: "var(--ink-secondary)",
                      }
                }
              >
                <BrandIcon brand={p.brand} className="h-3.5 w-3.5" />
                <span>{p.name}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => void loadPlatform(platform)}
          className="inline-flex h-8 items-center gap-1.5 rounded-full border px-3.5 text-xs text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
          style={{
            borderColor: "var(--border-subtle)",
            backgroundColor: "var(--bg-surface-1)",
          }}
        >
          <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} />
          <span>{data?.sourceMode === "live" ? "实时同步中" : "刷新数据"}</span>
        </button>
      </div>

      {data ? (
        <ResetDashboard key={platform} data={data} meta={getPlatformMeta(platform)} />
      ) : (
        <ResetSkeleton />
      )}
    </div>
  );
}

/** Roughly the dashboard's blocks, so little moves when the records arrive. */
function ResetSkeleton() {
  return (
    <div role="status" className="space-y-4">
      <div className="surface-card flex h-[488px] items-center justify-center rounded-2xl text-[13px] text-[var(--ink-muted)] lg:h-[288px]">
        <span className="animate-pulse">正在加载最新的重置记录…</span>
      </div>
      <div className="surface-card h-[143px] rounded-2xl sm:h-[71px]" />
      {/* The gap is where the calendar heading goes */}
      <div className="surface-card mt-[95px] h-[995px] rounded-2xl lg:h-[522px]" />
    </div>
  );
}

function ResetDashboard({ data, meta }: { data: ResetApiPayload; meta: ResetPlatformMeta }) {
  // Index events by YYYY-MM-DD
  const eventsByDate = useMemo(() => {
    const map = new Map<string, ResetEvent[]>();
    for (const ev of data.events) {
      const dk = getEventDateKey(ev);
      if (!dk) continue;
      const arr = map.get(dk) ?? [];
      arr.push(ev);
      map.set(dk, arr);
    }
    return map;
  }, [data.events]);

  const stats = useMemo(
    () => computeResetStats(data.events, data.today),
    [data.events, data.today],
  );

  // The feed is not in date order, so pick by date instead of taking the first event
  const pendingEvent = data.events.find(isPendingReset) ?? null;
  const lastResetEvent =
    data.events.find(
      (ev) =>
        !isPendingReset(ev) &&
        !isResetCreditEvent(ev) &&
        getEventDateKey(ev) === stats.lastQuotaResetDate,
    ) ?? null;
  const headlineEvent = pendingEvent ?? lastResetEvent ?? data.events[0] ?? null;
  const latestDateKey =
    (pendingEvent && getEventDateKey(pendingEvent)) ||
    Array.from(eventsByDate.keys()).sort().at(-1) ||
    data.today;

  const initialYm = parseYearMonth(latestDateKey);
  const [viewYear, setViewYear] = useState(initialYm.year);
  const [viewMonth, setViewMonth] = useState(initialYm.month);
  const [selectedDateKey, setSelectedDateKey] = useState(latestDateKey);

  // Build Monday-first monthly calendar grid
  const calendarDays = useMemo(() => {
    const firstOfMonth = new Date(viewYear, viewMonth, 1);
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const startOffset = (firstOfMonth.getDay() + 6) % 7; // Mon=0..Sun=6
    const prevMonthDays = new Date(viewYear, viewMonth, 0).getDate();

    const cells: Array<{
      dateKey: string;
      day: number;
      inCurrentMonth: boolean;
      events: ResetEvent[];
    }> = [];

    for (let i = startOffset - 1; i >= 0; i -= 1) {
      const d = prevMonthDays - i;
      const prevDate = new Date(viewYear, viewMonth - 1, d);
      const dk = toDateKey(prevDate.getFullYear(), prevDate.getMonth(), d);
      cells.push({ dateKey: dk, day: d, inCurrentMonth: false, events: eventsByDate.get(dk) ?? [] });
    }

    for (let d = 1; d <= daysInMonth; d += 1) {
      const dk = toDateKey(viewYear, viewMonth, d);
      cells.push({ dateKey: dk, day: d, inCurrentMonth: true, events: eventsByDate.get(dk) ?? [] });
    }

    const totalNeeded = Math.ceil(cells.length / 7) * 7;
    let nextDay = 1;
    while (cells.length < totalNeeded) {
      const nextDate = new Date(viewYear, viewMonth + 1, nextDay);
      const dk = toDateKey(nextDate.getFullYear(), nextDate.getMonth(), nextDay);
      cells.push({
        dateKey: dk,
        day: nextDay,
        inCurrentMonth: false,
        events: eventsByDate.get(dk) ?? [],
      });
      nextDay += 1;
    }
    return cells;
  }, [viewYear, viewMonth, eventsByDate]);

  const monthResetCount = useMemo(() => {
    const prefix = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}`;
    return data.events.filter(
      (ev) => !isPendingReset(ev) && getEventDateKey(ev).startsWith(prefix),
    ).length;
  }, [data.events, viewYear, viewMonth]);

  const selectedEvents = eventsByDate.get(selectedDateKey) ?? [];
  const primarySelectedEvent = selectedEvents[0] ?? null;
  const selectedWording = primarySelectedEvent && getStageWording(primarySelectedEvent);

  const stepMonth = (delta: number) => {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  const jumpToToday = () => {
    const ym = parseYearMonth(data.today);
    setViewYear(ym.year);
    setViewMonth(ym.month);
    setSelectedDateKey(data.today);
  };

  const headlineScope =
    headlineEvent?.presentation?.audienceZh || headlineEvent?.scope || `未说明适用范围 · ${meta.name}`;

  return (
    <div className="space-y-4">
      {/* Section 1: Exact Image #3 Top 2-Column Hero Card (Left Summary + Right Latest Official X Post) */}
      <div className="surface-card grid grid-cols-1 gap-6 rounded-2xl p-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)] lg:items-center lg:p-6">
        <div className="space-y-2.5">
          <div className="inline-flex items-center gap-2 text-xs text-[var(--ink-secondary)]">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: pendingEvent ? "var(--status-warn)" : "var(--status-ok)" }}
            />
            <span>{pendingEvent ? "有新的待生效预告" : "暂无新的待生效预告"}</span>
          </div>

          <h2 className="text-lg font-semibold tracking-tight text-[var(--ink-primary)] sm:text-[21px]">
            {pendingEvent
              ? `${isResetCreditEvent(pendingEvent) ? "重置卡发放" : "额度重置"}预告：${
                  pendingEvent.estimate?.label ||
                  pendingEvent.schedule?.label ||
                  formatMonthDayZh(getEventDateKey(pendingEvent))
                }`
              : `上一次额度重置：${formatMonthDayZh(stats.lastQuotaResetDate)}${
                  lastResetEvent?.status === "confirmed" ? "确认" : ""
                }`}
          </h2>

          <p className="text-xs text-[var(--ink-secondary)]">适用范围：{headlineScope}</p>

          <p className="max-w-xl text-xs leading-relaxed text-[var(--ink-muted)]">
            {pendingEvent
              ? `尚未确认生效。时间为预计，可能变动，以原帖为准。上一次额度重置：${formatMonthDayZh(stats.lastQuotaResetDate)}。`
              : `确认时间不代表精确到账时间。不预测尚未宣布的下一次重置。${meta.accountsLabel} 宣布后，这里会第一时间更新预计时间与原帖。`}
          </p>
        </div>

        <div>
          {headlineEvent ? (
            <OfficialXPostCard
              post={headlineEvent.posts?.[0]}
              fallbackAuthor={`@${meta.handles[0]}`}
              fallbackText={headlineEvent.title || headlineEvent.label}
              fallbackUrl={headlineEvent.url || meta.sourceUrl}
              fallbackTime={headlineEvent.confirmedAt || headlineEvent.createdAt}
              statusBadge={getEventStatusLabel(headlineEvent)}
            />
          ) : null}
        </div>
      </div>

      {/* Section 2: Exact Image #3 Unified 4-Column Horizontal Stats Strip */}
      <div>
        <div
          className="surface-card grid grid-cols-2 divide-y divide-[var(--border-subtle)] rounded-2xl sm:grid-cols-4 sm:divide-x sm:divide-y-0"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          <StatCell label="近 90 天额度重置" value={`${stats.quotaResets90d} 次`} />
          <StatCell label="近 90 天发重置卡" value={`${stats.resetCredits90d} 次`} />
          <StatCell
            label="通常间隔"
            value={stats.medianIntervalDays !== null ? `${stats.medianIntervalDays} 天` : "—"}
          />
          <StatCell label="上次额度重置" value={formatMonthDayZh(stats.lastQuotaResetDate)} />
        </div>
        <p className="mt-2 px-1 text-[11.5px] text-[var(--ink-muted)]">推算记录也计入统计。</p>
      </div>

      {/* Section 3: Exact Image #3 Interactive Monthly Calendar (Left) + Selected Date Detail Panel (Right) */}
      <div className="pt-1">
        <div className="mb-3">
          <h3 className="text-sm font-semibold text-[var(--ink-primary)]">重置日历</h3>
          <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
            点日期查看当天的重置、发卡和原帖
          </p>
        </div>

        <div
          className="surface-card grid grid-cols-1 divide-y divide-[var(--border-subtle)] overflow-hidden rounded-2xl lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:divide-x lg:divide-y-0"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          {/* Left: Real Monthly Calendar Grid */}
          <div className="p-4 sm:p-5">
            <div className="mb-4 flex items-center justify-between gap-2">
              <div>
                <div className="text-sm font-semibold text-[var(--ink-primary)]">
                  {viewYear}年 {viewMonth + 1}月
                </div>
                <div className="mt-0.5 text-xs text-[var(--ink-muted)]">
                  本月记录 {monthResetCount} 次
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={jumpToToday}
                  className="rounded-full px-2.5 py-1 text-xs text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-surface-2)] hover:text-[var(--ink-primary)]"
                >
                  今天
                </button>
                <button
                  type="button"
                  onClick={() => stepMonth(-1)}
                  aria-label="上个月"
                  className="flex h-7 w-7 items-center justify-center rounded-full text-[var(--ink-secondary)] hover:bg-[var(--bg-surface-2)] hover:text-[var(--ink-primary)]"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => stepMonth(1)}
                  aria-label="下个月"
                  className="flex h-7 w-7 items-center justify-center rounded-full text-[var(--ink-secondary)] hover:bg-[var(--bg-surface-2)] hover:text-[var(--ink-primary)]"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="mb-2 grid grid-cols-7 text-center text-xs text-[var(--ink-muted)]">
              {WEEKDAYS.map((w) => (
                <div key={w} className="py-1">
                  {w}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {calendarDays.map((cell) => {
                const isSelected = cell.dateKey === selectedDateKey;
                const isToday = cell.dateKey === data.today;
                const hasEvents = cell.events.length > 0;
                const isCreditOnly =
                  hasEvents && cell.events.every((ev) => isResetCreditEvent(ev));
                const isPendingOnly = hasEvents && cell.events.every(isPendingReset);

                return (
                  <button
                    key={cell.dateKey}
                    type="button"
                    onClick={() => setSelectedDateKey(cell.dateKey)}
                    className="flex h-[70px] flex-col items-center justify-start rounded-lg border px-1 pt-2 text-center transition-colors sm:h-[74px]"
                    style={{
                      borderColor: isSelected
                        ? "var(--ink-primary)"
                        : hasEvents
                          ? isCreditOnly
                            ? "rgba(245, 158, 11, 0.28)"
                            : "rgba(16, 185, 129, 0.28)"
                          : "var(--border-subtle)",
                      borderStyle: isPendingOnly ? "dashed" : "solid",
                      backgroundColor: hasEvents
                        ? isCreditOnly
                          ? "rgba(245, 158, 11, 0.08)"
                          : "rgba(16, 185, 129, 0.09)"
                        : cell.inCurrentMonth
                          ? "var(--bg-surface-2)"
                          : "transparent",
                      opacity: cell.inCurrentMonth ? 1 : 0.4,
                    }}
                  >
                    <span
                      className="font-mono-num relative text-xs font-medium"
                      style={{
                        color: isSelected
                          ? "var(--ink-primary)"
                          : cell.inCurrentMonth
                            ? "var(--ink-secondary)"
                            : "var(--ink-muted)",
                      }}
                    >
                      {cell.day}
                      {isToday ? (
                        <span
                          className="ml-0.5 inline-block h-1 w-1 rounded-full align-top"
                          style={{ backgroundColor: "var(--status-ok)" }}
                        />
                      ) : null}
                    </span>

                    {hasEvents ? (
                      <span
                        className="mt-2 rounded px-1.5 py-0.5 text-[10px] font-medium whitespace-nowrap"
                        style={
                          isCreditOnly
                            ? {
                                backgroundColor: "rgba(245, 158, 11, 0.16)",
                                color: "#fbbf24",
                              }
                            : {
                                backgroundColor: "rgba(16, 185, 129, 0.16)",
                                color: "#34d399",
                              }
                        }
                      >
                        {isPendingOnly ? "预告" : isCreditOnly ? "重置卡" : "额度重置"}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Selected Date Detail & Official X Post Panel */}
          <div className="flex flex-col justify-between p-4 sm:p-5">
            <div>
              <div
                className="flex items-baseline justify-between border-b pb-3"
                style={{ borderColor: "var(--border-subtle)" }}
              >
                <span className="text-base font-bold text-[var(--ink-primary)]">
                  {formatMonthDayZh(selectedDateKey)}
                </span>
                <span className="font-mono-num text-xs text-[var(--ink-muted)]">
                  {selectedDateKey.slice(0, 4)}
                </span>
              </div>

              {primarySelectedEvent ? (
                <div className="mt-4 space-y-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5 text-xs">
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: selectedWording?.color }}
                      />
                      <span style={{ color: selectedWording?.color }}>
                        {getAuthorProfile(
                          primarySelectedEvent.posts?.[0]?.author || `@${meta.handles[0]}`,
                        ).displayName}{" "}
                        {selectedWording?.verb}
                      </span>
                    </div>

                    <h4 className="text-[15px] font-bold text-[var(--ink-primary)]">
                      {meta.name} {primarySelectedEvent.label}
                    </h4>

                    <p className="font-mono-num text-[11.5px] text-[var(--ink-muted)]">
                      {selectedWording?.post}{" "}
                      {formatPostTimeZh(
                        primarySelectedEvent.posts?.[0]?.publishedAt ||
                          primarySelectedEvent.confirmedAt ||
                          primarySelectedEvent.createdAt,
                      )}
                      （发帖时间，非精确到账时间）
                    </p>
                    <p className="text-[11.5px] text-[var(--ink-muted)]">
                      适用范围：
                      {primarySelectedEvent.presentation?.audienceZh ||
                        primarySelectedEvent.scope ||
                        `未说明适用范围 · ${meta.name}`}
                    </p>
                  </div>

                  {primarySelectedEvent.posts && primarySelectedEvent.posts.length > 0 ? (
                    <OfficialXPostCard
                      post={primarySelectedEvent.posts[0]}
                      fallbackAuthor={`@${meta.handles[0]}`}
                      fallbackText={primarySelectedEvent.title || primarySelectedEvent.label}
                      fallbackUrl={primarySelectedEvent.url || meta.sourceUrl}
                      fallbackTime={primarySelectedEvent.confirmedAt || primarySelectedEvent.createdAt}
                      statusBadge={selectedWording?.badge ?? ""}
                    />
                  ) : (
                    <ReceiptVerifiedCard
                      title={primarySelectedEvent.title || `${meta.name} ${primarySelectedEvent.label}`}
                      scope={
                        primarySelectedEvent.presentation?.audienceZh ||
                        primarySelectedEvent.scope ||
                        `部分账户已核实到账 · ${meta.name}`
                      }
                      timeLabel={formatPostTimeZh(
                        primarySelectedEvent.updatedAt || primarySelectedEvent.createdAt,
                      )}
                      sourceUrl={primarySelectedEvent.url || meta.sourceUrl}
                    />
                  )}

                  {/* Additional posts/events on the same day */}
                  {((primarySelectedEvent.posts?.length ?? 0) > 1 || selectedEvents.length > 1) ? (
                    <details
                      className="group rounded-xl border px-3.5 py-2.5 text-xs"
                      style={{
                        borderColor: "var(--border-subtle)",
                        backgroundColor: "var(--bg-surface-2)",
                      }}
                    >
                      <summary className="flex cursor-pointer list-none items-center gap-1.5 text-[var(--ink-secondary)] select-none hover:text-[var(--ink-primary)]">
                        <ChevronRight className="h-3.5 w-3.5 transition-transform group-open:rotate-90" />
                        <span>
                          另有{" "}
                          {(primarySelectedEvent.posts?.length ?? 1) -
                            1 +
                            (selectedEvents.length - 1)}{" "}
                          条相关原帖
                        </span>
                      </summary>
                      <div className="mt-3 space-y-2.5">
                        {primarySelectedEvent.posts?.slice(1).map((p) => (
                          <OfficialXPostCard
                            key={p.id}
                            post={p}
                            fallbackAuthor={`@${meta.handles[0]}`}
                            fallbackText={p.text}
                            fallbackUrl={p.url}
                            fallbackTime={p.publishedAt}
                            statusBadge="相关原帖"
                          />
                        ))}
                        {selectedEvents.slice(1).map((extraEv) => (
                          <OfficialXPostCard
                            key={extraEv.id}
                            post={extraEv.posts?.[0]}
                            fallbackAuthor={`@${meta.handles[0]}`}
                            fallbackText={extraEv.title || extraEv.label}
                            fallbackUrl={extraEv.url || meta.sourceUrl}
                            fallbackTime={extraEv.createdAt}
                            statusBadge={extraEv.label}
                          />
                        ))}
                      </div>
                    </details>
                  ) : null}
                </div>
              ) : (
                <div className="flex flex-col items-start gap-3 py-10 text-xs text-[var(--ink-muted)]">
                  <p>当天（{formatMonthDayZh(selectedDateKey)}）暂无官方重置或发卡记录。</p>
                  {latestDateKey && latestDateKey !== selectedDateKey ? (
                    <button
                      type="button"
                      onClick={() => {
                        const ym = parseYearMonth(latestDateKey);
                        setViewYear(ym.year);
                        setViewMonth(ym.month);
                        setSelectedDateKey(latestDateKey);
                      }}
                      className="rounded-full border px-3.5 py-1.5 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--border-strong)]"
                      style={{
                        borderColor: "var(--border-subtle)",
                        backgroundColor: "var(--bg-surface-2)",
                      }}
                    >
                      跳至最近一次重置（{formatMonthDayZh(latestDateKey)}）
                    </button>
                  ) : null}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Only call a reset confirmed when the feed does. */
function getStageWording(ev: ResetEvent) {
  if (isPendingReset(ev)) {
    return { verb: "已预告", post: "预告帖", badge: "等待生效", color: "var(--status-warn)" };
  }
  if (ev.status === "confirmed") {
    return { verb: "已确认", post: "确认帖", badge: "确认完成", color: "var(--status-ok)" };
  }
  return { verb: "已公布", post: "官方帖", badge: "尚无完成确认", color: "var(--status-warn)" };
}

function StatCell({ label, value }: { label: string; value: string }) {
  return (
    <div className="px-4 py-3 sm:px-5">
      <div className="text-[11.5px] text-[var(--ink-muted)]">{label}</div>
      <div className="font-mono-num mt-1 text-base font-semibold text-[var(--ink-primary)]">
        {value}
      </div>
    </div>
  );
}

function ReceiptVerifiedCard({
  title,
  scope,
  timeLabel,
  sourceUrl,
}: {
  title: string;
  scope: string;
  timeLabel: string;
  sourceUrl: string;
}) {
  return (
    <div
      className="rounded-xl border p-4"
      style={{
        borderColor: "var(--border-subtle)",
        backgroundColor: "var(--bg-surface-2)",
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 text-[13px] font-semibold text-[var(--ink-primary)]">
          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: "var(--status-ok)" }} />
          <span>账户回执核实</span>
        </span>
        <span
          className="rounded-full px-2.5 py-0.5 text-[11px] font-medium"
          style={{
            backgroundColor: "var(--bg-surface-3)",
            color: "var(--ink-secondary)",
          }}
        >
          无官方 X 预告帖
        </span>
      </div>
      <p className="mt-3 text-sm font-medium text-[var(--ink-primary)]">{title}</p>
      <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-secondary)]">{scope}</p>
      <div className="mt-3.5 flex items-center justify-between text-xs">
        <span className="font-mono-num text-[var(--ink-muted)]">{timeLabel}</span>
        <a
          href={sourceUrl}
          target="_blank"
          rel="noreferrer noopener"
          className="inline-flex items-center gap-1 font-medium text-[var(--brand-glow)] hover:opacity-80"
        >
          <span>查看来源</span>
          <ArrowUpRight className="h-3.5 w-3.5" />
        </a>
      </div>
    </div>
  );
}

function OfficialXPostCard({
  post,
  fallbackAuthor,
  fallbackText,
  fallbackUrl,
  fallbackTime,
  statusBadge,
}: {
  post?: ResetPost;
  fallbackAuthor: string;
  fallbackText: string;
  fallbackUrl: string;
  fallbackTime: string;
  statusBadge: string;
}) {
  const authorHandle = post?.author || fallbackAuthor;
  const profile = getAuthorProfile(authorHandle);
  const timeLabel = formatPostTimeZh(post?.publishedAt || fallbackTime);
  const postUrl = post?.url || fallbackUrl;

  // Prefer fullText / fullOriginalText and upstream context[] quote for exact 1:1 bilingual alignment
  const mainZh = post?.fullText || post?.text || fallbackText;
  const mainEn = post?.fullOriginalText || post?.originalText || "";
  const ctxQuote = post?.context?.find((c) => c.text || c.originalText);
  const quoteAuthor = ctxQuote?.author
    ? `@${ctxQuote.author.replace(/^@/, "")}`
    : post?.quotedAuthor || "";
  const quoteZh = ctxQuote?.text || post?.quotedText || "";
  const quoteEn = ctxQuote?.originalText || "";

  return (
    <div
      className="rounded-xl border p-4 sm:p-5"
      style={{
        borderColor: "var(--border-subtle)",
        backgroundColor: "var(--bg-surface-2)",
      }}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <img
            src={profile.avatarPath}
            alt={`${profile.displayName} (@${profile.handle})`}
            width={38}
            height={38}
            onError={(e) => {
              const img = e.currentTarget;
              if (img.dataset.fallbackApplied) return;
              img.dataset.fallbackApplied = "1";
              img.src = profile.fallbackAvatarUrl;
            }}
            className="h-[38px] w-[38px] shrink-0 rounded-full object-cover ring-1 ring-white/15"
          />
          <div className="min-w-0 leading-tight">
            <div className="truncate text-[13px] font-semibold text-[var(--ink-primary)]">
              {profile.displayName}
            </div>
            <div className="font-mono-num mt-0.5 text-[11.5px] text-[var(--ink-muted)]">
              @{profile.handle}
            </div>
          </div>
        </div>

        <span
          className="shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-medium"
          style={{
            backgroundColor: "var(--bg-surface-3)",
            color: "var(--ink-secondary)",
          }}
        >
          {statusBadge}
        </span>
      </div>

      <p className="mt-3 text-[14px] leading-relaxed font-medium text-[var(--ink-primary)]">
        {mainZh}
      </p>

      {quoteZh ? (
        <div
          className="mt-2.5 border-l-2 py-0.5 pl-3 text-xs leading-relaxed text-[var(--ink-secondary)]"
          style={{ borderColor: "var(--border-strong)" }}
        >
          {quoteAuthor ? (
            <div className="text-[11px] text-[var(--ink-muted)]">引用 {quoteAuthor}</div>
          ) : null}
          <p className="mt-0.5">{quoteZh}</p>
        </div>
      ) : null}

      <div className="mt-3 flex items-center justify-between text-xs">
        <span className="font-mono-num text-[var(--ink-muted)]">{timeLabel}</span>
        <a
          href={postUrl}
          target="_blank"
          rel="noreferrer noopener"
          className="inline-flex items-center gap-1 font-medium text-[var(--brand-glow)] transition-opacity hover:opacity-80"
        >
          <span>在 X 查看</span>
          <ArrowUpRight className="h-3.5 w-3.5" />
        </a>
      </div>

      {mainEn ? (
        <details
          className="group mt-3.5 border-t pt-2.5"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          <summary className="flex cursor-pointer list-none items-center gap-1 text-xs text-[var(--ink-muted)] select-none hover:text-[var(--ink-primary)]">
            <ChevronRight className="h-3.5 w-3.5 transition-transform group-open:rotate-90" />
            <span>英文原文</span>
          </summary>
          <div
            className="mt-2.5 rounded-lg border px-3.5 py-3"
            style={{
              borderColor: "var(--border-subtle)",
              backgroundColor: "color-mix(in srgb, var(--bg-canvas) 45%, transparent)",
            }}
          >
            <p className="text-[13px] leading-[1.6] text-[var(--ink-secondary)]">{mainEn}</p>
            {quoteEn ? (
              <div
                className="mt-2.5 border-l-2 py-0.5 pl-3 text-xs leading-relaxed text-[var(--ink-muted)]"
                style={{ borderColor: "var(--border-subtle)" }}
              >
                {quoteAuthor ? <div className="text-[11px]">引用 {quoteAuthor}</div> : null}
                <p className="mt-0.5 text-[var(--ink-secondary)]">{quoteEn}</p>
              </div>
            ) : null}
          </div>
        </details>
      ) : null}
    </div>
  );
}
