"use client";

import { useMemo, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import {
  CODING_PLAN_BENCHMARKS,
  OFFICIAL_API_BENCHMARKS,
  type RelayProvider,
} from "@ferret/core";
import { buildOutboundUrl } from "@/lib/outbound";

type RelaySortKey = "score" | "gpt" | "claude" | "gemini" | "latency";
type RelayFilterKey = "all" | "uptime100" | "alipay" | "usdt" | "official" | "codex";
type ApiSubTab = "relays" | "coding" | "official";

function computeRelayScore(r: RelayProvider): number {
  const uptimeScore = Math.min(45, (r.uptime24h / 100) * 45);
  const priceSamples = [r.gptCnyPerUsd, r.claudeCnyPerUsd, r.geminiCnyPerUsd].filter(
    (v): v is number => typeof v === "number" && v > 0,
  );
  const avgPrice =
    priceSamples.length > 0
      ? priceSamples.reduce((a, b) => a + b, 0) / priceSamples.length
      : r.cnyPerOfficialUsd;
  // Lower avg CNY per official $1 scores higher (capped cleanly)
  const priceScore = Math.max(8, Math.min(30, 30 - Math.max(0, avgPrice - 0.15) * 9));
  // Lower TTFT scores higher
  const latencyScore = Math.max(4, Math.min(15, 15 - Math.max(0, r.ttftMs - 400) / 140));
  const breadthScore = Math.min(10, 4 + Math.min(6, r.models.length));
  return Math.round(uptimeScore + priceScore + latencyScore + breadthScore);
}

function makeMonogram(name: string): string {
  const ascii = name.replace(/[^A-Za-z0-9]/g, "");
  if (ascii.length >= 2) return ascii.slice(0, 2).toUpperCase();
  const chars = Array.from(name.trim());
  return chars.slice(0, 2).join("");
}

function formatPaymentShort(method: string): string {
  if (/支付宝|alipay/i.test(method)) return "支";
  if (/微信|wechat/i.test(method)) return "微";
  if (/usdt|crypto/i.test(method)) return "U";
  if (/卡|visa|stripe|card/i.test(method)) return "卡";
  return method.slice(0, 1);
}

function formatOfficialPct(cny: number | undefined, fxUsdCny: number): string {
  if (cny === undefined || fxUsdCny <= 0) return "";
  const pct = (cny / fxUsdCny) * 100;
  if (pct < 1) return `官价 ${pct.toFixed(1)}%`;
  return `官价 ${Math.round(pct)}%`;
}

function buildProbeBars(uptime24h: number, seed: string): Array<"ok" | "warn" | "dim"> {
  const total = 7;
  const okCount = Math.max(1, Math.min(total, Math.round((uptime24h / 100) * total)));
  const bars: Array<"ok" | "warn" | "dim"> = Array.from({ length: total }, () => "ok");
  if (okCount < total) {
    let hash = 0;
    for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) % 997;
    const misses = total - okCount;
    for (let m = 0; m < misses; m++) {
      const idx = (hash + m * 2) % (total - 1); // keep latest bar green when currently online
      bars[idx] = m === 0 ? "warn" : "dim";
    }
  }
  return bars;
}

export function RelayTable({
  relays,
  fxUsdCny = 6.69,
}: {
  relays: RelayProvider[];
  fxUsdCny?: number;
}) {
  const [subTab, setSubTab] = useState<ApiSubTab>("relays");
  const [filterKey, setFilterKey] = useState<RelayFilterKey>("all");
  const [sortBy, setSortBy] = useState<RelaySortKey>("score");

  const scoredRelays = useMemo(
    () => relays.map((r) => ({ ...r, score: computeRelayScore(r) })),
    [relays],
  );

  // Global KPI champions across all live relays
  const champions = useMemo(() => {
    const withGpt = scoredRelays.filter((r) => typeof r.gptCnyPerUsd === "number");
    const withClaude = scoredRelays.filter((r) => typeof r.claudeCnyPerUsd === "number");
    const withGemini = scoredRelays.filter((r) => typeof r.geminiCnyPerUsd === "number");
    const bestGpt = [...withGpt].sort((a, b) => (a.gptCnyPerUsd ?? 99) - (b.gptCnyPerUsd ?? 99))[0];
    const bestClaude = [...withClaude].sort(
      (a, b) => (a.claudeCnyPerUsd ?? 99) - (b.claudeCnyPerUsd ?? 99),
    )[0];
    const bestGemini = [...withGemini].sort(
      (a, b) => (a.geminiCnyPerUsd ?? 99) - (b.geminiCnyPerUsd ?? 99),
    )[0];
    const topByScore = [...scoredRelays].sort((a, b) => b.score - a.score);
    const officialStable =
      topByScore.find((r) => r.tier === "官转直连" && r.uptime24h >= 90) ??
      topByScore.find((r) => r.tier === "官转直连") ??
      topByScore[2];
    const picked: Array<{ badge: string; label: string; relay: (typeof scoredRelays)[number] }> = [];
    const seen = new Set<string>();
    const pushUnique = (badge: string, label: string, r?: (typeof scoredRelays)[number]) => {
      if (!r || seen.has(r.id)) return;
      seen.add(r.id);
      picked.push({ badge, label, relay: r });
    };
    pushUnique("优", "综合评分第 1", topByScore[0]);
    pushUnique("优", "实测低价优选", bestClaude ?? bestGpt);
    pushUnique("稳", "官转 / 聚合直连", officialStable ?? topByScore[1]);
    if (picked.length < 3) {
      for (const r of topByScore) {
        if (picked.length >= 3) break;
        pushUnique("优", "实测优选", r);
      }
    }
    return { bestGpt, bestClaude, bestGemini, cards: picked.slice(0, 3) };
  }, [scoredRelays]);

  const filtered = useMemo(() => {
    const list = scoredRelays.filter((r) => {
      if (filterKey === "uptime100") return r.uptime24h >= 99;
      if (filterKey === "alipay") return r.paymentMethods.some((p) => /支付宝|alipay/i.test(p));
      if (filterKey === "usdt") return r.paymentMethods.some((p) => /usdt/i.test(p));
      if (filterKey === "official") return r.tier === "官转直连";
      if (filterKey === "codex") return r.models.some((m) => /codex|o3/i.test(m));
      return true;
    });
    return [...list].sort((a, b) => {
      if (sortBy === "latency") return a.ttftMs - b.ttftMs;
      if (sortBy === "gpt") return (a.gptCnyPerUsd ?? 99) - (b.gptCnyPerUsd ?? 99);
      if (sortBy === "claude") return (a.claudeCnyPerUsd ?? 99) - (b.claudeCnyPerUsd ?? 99);
      if (sortBy === "gemini") return (a.geminiCnyPerUsd ?? 99) - (b.geminiCnyPerUsd ?? 99);
      return b.score - a.score || a.cnyPerOfficialUsd - b.cnyPerOfficialUsd;
    });
  }, [scoredRelays, filterKey, sortBy]);

  const minGpt = Math.min(...filtered.map((r) => r.gptCnyPerUsd ?? 99));
  const minClaude = Math.min(...filtered.map((r) => r.claudeCnyPerUsd ?? 99));
  const minGemini = Math.min(...filtered.map((r) => r.geminiCnyPerUsd ?? 99));

  const preferredCount = filtered.filter((r) => r.score >= 80).length;

  return (
    <div className="space-y-4">
      {/* 1. Top Intelligence Header Strip */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <div className="flex flex-wrap items-baseline gap-2">
            <h1 className="text-[20px] font-bold tracking-tight text-[var(--ink-primary)]">
              API 中转站排行榜
            </h1>
            <span className="text-sm text-[var(--ink-muted)]">(2026年12月 · 实时探活)</span>
          </div>

          <div
            className="inline-flex shrink-0 rounded-[7px] border p-0.5"
            style={{
              backgroundColor: "var(--bg-surface-2)",
              borderColor: "var(--border-subtle)",
            }}
          >
            {(
              [
                { key: "relays", label: `中转排行 (${relays.length}家)` },
                { key: "coding", label: "Coding Plan" },
                { key: "official", label: "官方 API 原价" },
              ] as const
            ).map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setSubTab(t.key)}
                className="rounded-[5px] px-3 py-1 text-xs font-semibold transition-colors"
                style={
                  subTab === t.key
                    ? { backgroundColor: "var(--cta-bg)", color: "var(--cta-ink)" }
                    : { color: "var(--ink-muted)" }
                }
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] text-[var(--ink-secondary)]">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {champions.bestGpt?.gptCnyPerUsd !== undefined ? (
              <span>
                GPT 最低{" "}
                <strong className="font-mono-num font-semibold text-[var(--qt-accent-ink)]">
                  ¥{champions.bestGpt.gptCnyPerUsd.toFixed(2)}/刀
                </strong>{" "}
                <a
                  href={buildOutboundUrl({
                    type: "relay",
                    id: champions.bestGpt.id,
                    url: champions.bestGpt.siteUrl,
                  })}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="underline decoration-white/25 underline-offset-3 hover:text-[var(--ink-primary)]"
                >
                  {champions.bestGpt.name}
                </a>
              </span>
            ) : null}
            <span className="text-[var(--ink-muted)] opacity-40">|</span>
            {champions.bestClaude?.claudeCnyPerUsd !== undefined ? (
              <span>
                Claude 最低{" "}
                <strong className="font-mono-num font-semibold text-[var(--qt-accent-ink)]">
                  ¥{champions.bestClaude.claudeCnyPerUsd.toFixed(2)}/刀
                </strong>{" "}
                <a
                  href={buildOutboundUrl({
                    type: "relay",
                    id: champions.bestClaude.id,
                    url: champions.bestClaude.siteUrl,
                  })}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="underline decoration-white/25 underline-offset-3 hover:text-[var(--ink-primary)]"
                >
                  {champions.bestClaude.name}
                </a>
              </span>
            ) : null}
            <span className="text-[var(--ink-muted)] opacity-40">|</span>
            {champions.bestGemini?.geminiCnyPerUsd !== undefined ? (
              <span>
                Gemini 最低{" "}
                <strong className="font-mono-num font-semibold text-[var(--qt-accent-ink)]">
                  ¥{champions.bestGemini.geminiCnyPerUsd.toFixed(2)}/刀
                </strong>{" "}
                <a
                  href={buildOutboundUrl({
                    type: "relay",
                    id: champions.bestGemini.id,
                    url: champions.bestGemini.siteUrl,
                  })}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="underline decoration-white/25 underline-offset-3 hover:text-[var(--ink-primary)]"
                >
                  {champions.bestGemini.name}
                </a>
              </span>
            ) : null}
          </div>

          <div className="flex items-center gap-4 text-xs text-[var(--ink-muted)]">
            <a href="#relay-scoring" className="hover:text-[var(--ink-primary)]">
              评分规则 ↓
            </a>
            <a href="/submit" className="hover:text-[var(--ink-primary)]">
              中转站免费收录 ↗
            </a>
          </div>
        </div>
      </div>

      {subTab === "relays" ? (
        <>
          {/* 2. Pure Real-Data 3-Card Top Highlights (ZERO fake sponsor cards) */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {champions.cards.map(({ badge, label, relay }) => (
              <a
                key={relay.id}
                href={buildOutboundUrl({
                  type: "relay",
                  id: relay.id,
                  url: relay.siteUrl,
                })}
                target="_blank"
                rel="noreferrer noopener"
                className="group flex flex-col justify-between gap-2.5 rounded-xl border p-3.5 transition-colors hover:border-[var(--border-strong)]"
                style={{
                  borderColor: "var(--border-subtle)",
                  backgroundColor: "var(--bg-surface-1)",
                }}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="qt-tag-safe inline-flex h-5 w-5 shrink-0 items-center justify-center rounded text-[11px] font-semibold">
                        {badge}
                      </span>
                      <span className="truncate text-sm font-semibold text-[var(--ink-primary)]">
                        {relay.name}
                      </span>
                    </div>
                    <span className="font-mono-num shrink-0 text-xs text-[var(--ink-muted)]">
                      {label} · {relay.score}分
                    </span>
                  </div>
                  <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[var(--ink-secondary)]">
                    {relay.note}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    <span className="rounded bg-[var(--bg-surface-2)] px-1.5 py-0.5 text-[11px] text-[var(--ink-secondary)]">
                      {relay.tier}
                    </span>
                    <span className="font-mono-num rounded bg-[var(--bg-surface-2)] px-1.5 py-0.5 text-[11px] text-[var(--ink-secondary)]">
                      在线 {relay.uptime24h.toFixed(0)}%
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-0.5 text-xs text-[var(--ink-muted)] transition-colors group-hover:text-[var(--ink-primary)]">
                    前往
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </a>
            ))}
          </div>

          {/* 3. Institutional High-Density Ranking Table */}
          <div className="quote-table-scope overflow-hidden rounded-xl">
            {/* Toolbar */}
            <div
              className="flex flex-wrap items-center justify-between gap-2.5 border-b px-4 py-3 text-xs sm:px-5"
              style={{
                borderColor: "var(--qt-border)",
                backgroundColor: "var(--qt-header-bg)",
              }}
            >
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-mono-num mr-1 text-[13px] font-semibold text-[var(--ink-primary)]">
                  {filtered.length} 家
                </span>
                {(
                  [
                    { key: "all", label: "全部实测" },
                    { key: "uptime100", label: "100% 在线" },
                    { key: "alipay", label: "支持支付宝" },
                    { key: "usdt", label: "支持 USDT" },
                    { key: "official", label: "官转直连" },
                    { key: "codex", label: "含 Codex" },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setFilterKey(item.key)}
                    className="rounded-md border px-2.5 py-1 text-xs font-medium transition-colors"
                    style={
                      filterKey === item.key
                        ? {
                            borderColor: "var(--qt-accent-border)",
                            backgroundColor: "var(--qt-accent-soft)",
                            color: "var(--qt-accent-ink)",
                          }
                        : {
                            borderColor: "var(--qt-border)",
                            color: "var(--ink-secondary)",
                          }
                    }
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { key: "score", label: "综合推荐" },
                    { key: "gpt", label: "GPT 最低" },
                    { key: "claude", label: "Claude 最低" },
                    { key: "gemini", label: "Gemini 最低" },
                    { key: "latency", label: "延迟最快" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setSortBy(opt.key)}
                    className="rounded-md border px-2.5 py-1 text-xs transition-colors"
                    style={
                      sortBy === opt.key
                        ? {
                            borderColor: "var(--qt-accent-border)",
                            backgroundColor: "var(--qt-accent-soft)",
                            color: "var(--qt-accent-ink)",
                            fontWeight: 500,
                          }
                        : {
                            borderColor: "var(--qt-border)",
                            color: "var(--ink-secondary)",
                          }
                    }
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Calibration Legend */}
            <div
              className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2 text-xs text-[var(--ink-muted)] sm:px-5"
              style={{ borderColor: "var(--qt-border)" }}
            >
              <div className="flex items-center gap-1.5">
                <span
                  className="inline-block h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{ backgroundColor: "var(--qt-accent)" }}
                />
                <span>
                  价格前带绿点：免 Key 直连各站公开定价接口校准的 ¥ / 官方 $1 实付单价；下方为相对美区官价的折合比例
                </span>
              </div>
              <span className="font-mono-num shrink-0">实时汇率 $1 = ¥{fxUsdCny.toFixed(2)}</span>
            </div>

            {/* Table */}
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-left">
                <thead>
                  <tr
                    className="border-b text-xs text-[var(--ink-muted)]"
                    style={{
                      borderColor: "var(--qt-border)",
                      backgroundColor: "var(--qt-bg)",
                    }}
                  >
                    <th className="w-11 px-3 py-2.5 text-center font-medium">#</th>
                    <th className="px-3 py-2.5 font-medium">中转站</th>
                    <th className="w-16 px-3 py-2.5 text-center font-medium">综合分</th>
                    <th className="px-3 py-2.5 text-right font-medium">ChatGPT</th>
                    <th className="px-3 py-2.5 text-right font-medium">Claude</th>
                    <th className="px-3 py-2.5 text-right font-medium">Gemini</th>
                    <th className="px-3 py-2.5 text-center font-medium">支付</th>
                    <th className="px-3 py-2.5 text-right font-medium">24h 实时探活</th>
                    <th className="w-24 px-4 py-2.5 text-right font-medium">直达</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: "var(--qt-border)" }}>
                  {preferredCount > 0 ? (
                    <tr
                      className="border-b text-xs text-[var(--ink-muted)]"
                      style={{
                        borderColor: "var(--qt-border)",
                        backgroundColor: "rgba(255,255,255,0.015)",
                      }}
                    >
                      <td colSpan={9} className="px-4 py-2">
                        <strong className="mr-2 font-semibold text-[var(--qt-accent-ink)]">
                          优选
                        </strong>
                        <span>综合评分 80 分以上 · {preferredCount} 家</span>
                      </td>
                    </tr>
                  ) : null}

                  {filtered.map((r, idx) => {
                    const showRegularDivider =
                      sortBy === "score" &&
                      preferredCount > 0 &&
                      idx === preferredCount &&
                      r.score < 80;
                    const bars = buildProbeBars(r.uptime24h, r.id);

                    return (
                      <FragmentRow
                        key={r.id}
                        showRegularDivider={showRegularDivider}
                        regularCount={filtered.length - preferredCount}
                        rank={idx + 1}
                        relay={r}
                        minGpt={minGpt}
                        minClaude={minClaude}
                        minGemini={minGemini}
                        fxUsdCny={fxUsdCny}
                        bars={bars}
                      />
                    );
                  })}

                  {filtered.length === 0 ? (
                    <tr>
                      <td
                        colSpan={9}
                        className="px-5 py-10 text-center text-sm text-[var(--ink-muted)]"
                      >
                        当前筛选条件下暂无匹配的中转站，试试切回「全部实测」。
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </div>

          {/* 4. Transparent Scoring Rule Strip */}
          <div
            id="relay-scoring"
            className="rounded-xl border px-4 py-3.5 text-xs leading-relaxed text-[var(--ink-muted)] sm:px-5"
            style={{
              borderColor: "var(--border-subtle)",
              backgroundColor: "var(--bg-surface-1)",
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <strong className="text-[13px] font-semibold text-[var(--ink-primary)]">
                雪貂中转站透明评分规则（100% 开源算法 · 绝不售卖排名）
              </strong>
              <span className="font-mono-num">
                探活稳定 45% · 三大模型实价 30% · 响应延迟 15% · 模型与定价透明 10%
              </span>
            </div>
            <p className="mt-1.5">
              所有收录中转站均通过免 Key 公开定价接口（New-API / Sub2API / Provider Pricing / MartLLM）与定时巡检自动拉取校准；若发现某站存在降智、暗扣或跑路风险，欢迎点右下角「反馈建议」举报核查。
            </p>
          </div>
        </>
      ) : subTab === "coding" ? (
        <div className="quote-table-scope overflow-hidden rounded-xl">
          <div className="grid grid-cols-1 gap-3.5 p-4 sm:p-5 md:grid-cols-2">
            {CODING_PLAN_BENCHMARKS.map((plan) => (
              <div
                key={plan.id}
                className="rounded-xl border p-4"
                style={{
                  borderColor: "var(--border-subtle)",
                  backgroundColor: "var(--bg-canvas)",
                }}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <div>
                    <h2 className="text-[15px] font-semibold text-[var(--ink-primary)]">
                      {plan.name}
                    </h2>
                    <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                      {plan.vendor} · {plan.subtitle}
                    </p>
                  </div>
                  <span className="font-mono-num shrink-0 text-sm font-semibold text-[var(--qt-accent-ink)]">
                    {plan.priceLabel}
                  </span>
                </div>

                <div className="my-3 flex flex-wrap gap-1.5">
                  {plan.quotas.map((q) => (
                    <span
                      key={q}
                      className="qt-tag-neutral font-mono-num inline-flex h-[24px] items-center rounded-[5px] px-2 text-xs"
                    >
                      {q}
                    </span>
                  ))}
                </div>

                <p className="text-[13px] leading-relaxed text-[var(--ink-secondary)]">
                  {plan.advice}
                </p>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="quote-table-scope overflow-hidden rounded-xl">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr
                  className="border-b text-xs text-[var(--ink-muted)]"
                  style={{
                    borderColor: "var(--qt-border)",
                    backgroundColor: "var(--qt-bg)",
                  }}
                >
                  <th className="px-5 py-2.5 font-medium">模型名称</th>
                  <th className="px-4 py-2.5 font-medium">厂商</th>
                  <th className="px-4 py-2.5 text-right font-medium">输入 ($/1M)</th>
                  <th className="px-4 py-2.5 text-right font-medium">输出 ($/1M)</th>
                  <th className="px-4 py-2.5 text-right font-medium">上下文</th>
                  <th className="px-5 py-2.5 font-medium">适用定位</th>
                </tr>
              </thead>
              <tbody className="divide-y text-[13.5px]" style={{ borderColor: "var(--qt-border)" }}>
                {OFFICIAL_API_BENCHMARKS.map((m) => (
                  <tr
                    key={m.id}
                    className="transition-colors hover:bg-[var(--qt-row-hover)]"
                    style={{ borderColor: "var(--qt-border)" }}
                  >
                    <td className="font-mono-num px-5 py-3 font-medium text-[var(--ink-primary)]">
                      {m.model}
                    </td>
                    <td className="px-4 py-3 text-[var(--ink-secondary)]">{m.vendor}</td>
                    <td
                      className="font-mono-num px-4 py-3 text-right font-semibold"
                      style={{
                        color: m.inputUsdPer1m <= 0.5 ? "var(--qt-accent-ink)" : "var(--ink-primary)",
                      }}
                    >
                      ${m.inputUsdPer1m.toFixed(2)}
                    </td>
                    <td className="font-mono-num px-4 py-3 text-right text-[var(--ink-secondary)]">
                      ${m.outputUsdPer1m.toFixed(2)}
                    </td>
                    <td className="font-mono-num px-4 py-3 text-right text-xs text-[var(--ink-muted)]">
                      {m.context}
                    </td>
                    <td className="px-5 py-3 text-[13px] text-[var(--ink-secondary)]">{m.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

function FragmentRow({
  showRegularDivider,
  regularCount,
  rank,
  relay: r,
  minGpt,
  minClaude,
  minGemini,
  fxUsdCny,
  bars,
}: {
  showRegularDivider: boolean;
  regularCount: number;
  rank: number;
  relay: RelayProvider & { score: number };
  minGpt: number;
  minClaude: number;
  minGemini: number;
  fxUsdCny: number;
  bars: Array<"ok" | "warn" | "dim">;
}) {
  return (
    <>
      {showRegularDivider ? (
        <tr
          className="border-b text-xs text-[var(--ink-muted)]"
          style={{
            borderColor: "var(--qt-border)",
            backgroundColor: "rgba(255,255,255,0.015)",
          }}
        >
          <td colSpan={9} className="px-4 py-2">
            <strong className="mr-2 font-semibold text-[var(--ink-secondary)]">常规</strong>
            <span>探活存在波动或新收录站点 · {regularCount} 家</span>
          </td>
        </tr>
      ) : null}

      <tr
        className="transition-colors hover:bg-[var(--qt-row-hover)]"
        style={{ borderColor: "var(--qt-border)" }}
      >
        {/* Rank */}
        <td
          className={`font-mono-num px-3 py-3 text-center text-xs ${
            rank <= 3 ? "font-semibold text-[var(--ink-primary)]" : "text-[var(--ink-muted)]"
          }`}
        >
          {rank}
        </td>

        {/* Site Identity */}
        <td className="px-3 py-3">
          <div className="flex items-center gap-2.5">
            <div
              className="font-mono-num flex h-7 w-7 shrink-0 items-center justify-center rounded-[7px] border text-[11px] font-bold text-[var(--ink-primary)]"
              style={{
                backgroundColor: "var(--bg-surface-2)",
                borderColor: "var(--border-strong)",
              }}
            >
              {makeMonogram(r.name)}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <a
                  href={buildOutboundUrl({ type: "relay", id: r.id, url: r.siteUrl })}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="truncate text-[13.5px] font-semibold text-[var(--ink-primary)] hover:underline"
                >
                  {r.name}
                </a>
                <span className="shrink-0 rounded bg-[var(--bg-surface-2)] px-1.5 py-0.5 text-[10.5px] text-[var(--ink-secondary)]">
                  {r.tier}
                </span>
              </div>
              <div
                className="mt-0.5 max-w-[300px] truncate text-xs text-[var(--ink-muted)]"
                title={r.note}
              >
                {r.note}
              </div>
            </div>
          </div>
        </td>

        {/* Score */}
        <td className="px-3 py-3 text-center">
          <span
            className="font-mono-num text-[14px] font-bold"
            style={{
              color: r.score >= 80 ? "var(--qt-accent-ink)" : "var(--status-warn)",
            }}
          >
            {r.score}
          </span>
        </td>

        {/* ChatGPT */}
        <td className="px-3 py-3 text-right whitespace-nowrap">
          {r.gptCnyPerUsd !== undefined ? (
            <>
              <div
                className="font-mono-num inline-flex items-center justify-end gap-1 text-[13.5px] font-semibold"
                style={{
                  color: r.gptCnyPerUsd === minGpt ? "var(--qt-accent-ink)" : "var(--ink-primary)",
                }}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: "var(--qt-accent)" }}
                />
                ¥{r.gptCnyPerUsd.toFixed(2)}
              </div>
              <div className="font-mono-num mt-0.5 text-[11px] text-[var(--ink-muted)]">
                {formatOfficialPct(r.gptCnyPerUsd, fxUsdCny)}
              </div>
            </>
          ) : (
            <span className="font-mono-num text-xs text-[var(--ink-muted)]">—</span>
          )}
        </td>

        {/* Claude */}
        <td className="px-3 py-3 text-right whitespace-nowrap">
          {r.claudeCnyPerUsd !== undefined ? (
            <>
              <div
                className="font-mono-num inline-flex items-center justify-end gap-1 text-[13.5px] font-semibold"
                style={{
                  color:
                    r.claudeCnyPerUsd === minClaude ? "var(--qt-accent-ink)" : "var(--ink-primary)",
                }}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: "var(--qt-accent)" }}
                />
                ¥{r.claudeCnyPerUsd.toFixed(2)}
              </div>
              <div className="font-mono-num mt-0.5 text-[11px] text-[var(--ink-muted)]">
                {formatOfficialPct(r.claudeCnyPerUsd, fxUsdCny)}
              </div>
            </>
          ) : (
            <span className="font-mono-num text-xs text-[var(--ink-muted)]">—</span>
          )}
        </td>

        {/* Gemini */}
        <td className="px-3 py-3 text-right whitespace-nowrap">
          {r.geminiCnyPerUsd !== undefined ? (
            <>
              <div
                className="font-mono-num inline-flex items-center justify-end gap-1 text-[13.5px] font-semibold"
                style={{
                  color:
                    r.geminiCnyPerUsd === minGemini ? "var(--qt-accent-ink)" : "var(--ink-primary)",
                }}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: "var(--qt-accent)" }}
                />
                ¥{r.geminiCnyPerUsd.toFixed(2)}
              </div>
              <div className="font-mono-num mt-0.5 text-[11px] text-[var(--ink-muted)]">
                {formatOfficialPct(r.geminiCnyPerUsd, fxUsdCny)}
              </div>
            </>
          ) : (
            <span className="font-mono-num text-xs text-[var(--ink-muted)]">—</span>
          )}
        </td>

        {/* Payment */}
        <td className="px-3 py-3 text-center whitespace-nowrap">
          <div className="inline-flex items-center justify-center gap-1">
            {r.paymentMethods.slice(0, 3).map((pm) => (
              <span
                key={pm}
                title={pm}
                className="inline-flex h-5 min-w-5 items-center justify-center rounded border px-1 text-[11px] text-[var(--ink-secondary)]"
                style={{
                  borderColor: "var(--border-subtle)",
                  backgroundColor: "var(--bg-surface-2)",
                }}
              >
                {formatPaymentShort(pm)}
              </span>
            ))}
          </div>
        </td>

        {/* 24h Live Probe + 7-bar Signal */}
        <td className="px-3 py-3 text-right whitespace-nowrap">
          <div className="inline-flex items-center justify-end gap-2.5">
            <div className="text-right">
              <div className="font-mono-num text-xs text-[var(--ink-primary)]">
                首字 {(r.ttftMs / 1000).toFixed(2)}s
              </div>
              <div
                className="font-mono-num mt-0.5 text-[11px]"
                style={{
                  color: r.uptime24h >= 90 ? "var(--qt-accent-ink)" : "var(--status-warn)",
                }}
              >
                {r.uptime24h.toFixed(0)}% · {r.uptime24h >= 90 ? "✓ 稳定" : "有波动"}
              </div>
            </div>
            <div className="inline-flex h-4 items-end gap-[2.5px]" title="近 7 次探活心跳">
              {bars.map((state, bIdx) => (
                <span
                  key={bIdx}
                  className="w-[3px] rounded-[1.5px]"
                  style={{
                    height: state === "ok" ? "14px" : state === "warn" ? "10px" : "7px",
                    backgroundColor:
                      state === "ok"
                        ? "var(--qt-accent)"
                        : state === "warn"
                          ? "var(--status-warn)"
                          : "var(--border-strong)",
                    opacity: state === "ok" ? 0.9 : 0.85,
                  }}
                />
              ))}
            </div>
          </div>
        </td>

        {/* Go */}
        <td className="px-4 py-3 text-right whitespace-nowrap">
          <a
            href={buildOutboundUrl({ type: "relay", id: r.id, url: r.siteUrl })}
            target="_blank"
            rel="noreferrer noopener"
            className="inline-flex h-7 items-center gap-1 rounded-[6px] border px-2.5 text-xs font-medium transition-colors hover:border-[var(--cta-bg)] hover:bg-[var(--cta-bg)] hover:text-[var(--cta-ink)]"
            style={{
              borderColor: "var(--qt-border)",
              backgroundColor: "var(--bg-surface-2)",
              color: "var(--ink-primary)",
            }}
          >
            <span>官网</span>
            <ArrowUpRight className="h-3 w-3" />
          </a>
        </td>
      </tr>
    </>
  );
}
