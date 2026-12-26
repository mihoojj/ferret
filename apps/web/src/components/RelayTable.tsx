"use client";

import { useMemo, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import {
  CODING_PLAN_BENCHMARKS,
  OFFICIAL_API_BENCHMARKS,
  type PitfallTone,
  type RelayProvider,
} from "@ferret/core";

const TONE_CLASS: Record<PitfallTone, string> = {
  safe: "qt-tag-safe",
  warn: "qt-tag-warn",
  risk: "qt-tag-risk",
  neutral: "qt-tag-neutral",
};

type RelaySortKey = "price" | "gpt" | "claude" | "gemini" | "latency" | "uptime";
type ApiSubTab = "relays" | "coding" | "official";

export function RelayTable({ relays }: { relays: RelayProvider[] }) {
  const [subTab, setSubTab] = useState<ApiSubTab>("relays");
  const [tierFilter, setTierFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<RelaySortKey>("price");

  const filtered = useMemo(() => {
    const list = relays.filter((r) => tierFilter === "all" || r.tier === tierFilter);
    return [...list].sort((a, b) => {
      if (sortBy === "latency") return a.ttftMs - b.ttftMs;
      if (sortBy === "uptime") return b.uptime24h - a.uptime24h;
      if (sortBy === "gpt") return (a.gptCnyPerUsd ?? 99) - (b.gptCnyPerUsd ?? 99);
      if (sortBy === "claude") return (a.claudeCnyPerUsd ?? 99) - (b.claudeCnyPerUsd ?? 99);
      if (sortBy === "gemini") return (a.geminiCnyPerUsd ?? 99) - (b.geminiCnyPerUsd ?? 99);
      return a.cnyPerOfficialUsd - b.cnyPerOfficialUsd;
    });
  }, [relays, tierFilter, sortBy]);

  const minGpt = Math.min(...filtered.map((r) => r.gptCnyPerUsd ?? 99));
  const minClaude = Math.min(...filtered.map((r) => r.claudeCnyPerUsd ?? 99));
  const minGemini = Math.min(...filtered.map((r) => r.geminiCnyPerUsd ?? 99));

  return (
    <div className="quote-table-scope overflow-hidden rounded-xl">
      {/* Header + 3-Segment Sub-Tab Switcher */}
      <div
        className="flex flex-col justify-between gap-3 border-b px-4 py-4 sm:px-5 lg:flex-row lg:items-center"
        style={{
          borderColor: "var(--qt-border)",
          backgroundColor: "var(--qt-header-bg)",
        }}
      >
        <div>
          <h1 className="text-[17px] font-semibold text-[var(--ink-primary)]">
            {subTab === "relays"
              ? "API 中转站分模型实测（GPT / Claude / Gemini 真实 ¥ / 官方 $1）"
              : subTab === "coding"
                ? "AI 编程订阅套餐额度对比（Coding Plan）"
                : "主流大模型官方 API 原价基准（美元 / 百万 Token）"}
          </h1>
          <p className="mt-1 text-[13px] text-[var(--ink-muted)]">
            {subTab === "relays"
              ? "免 Key 直连各站公开定价与探活接口，按真实汇率 × 分组倍率拆算三大模型系最低实付单价。"
              : subTab === "coding"
                ? "按 5 小时 / 周 / 月真实窗口额度折算，帮你一秒判断买官方订阅还是买中转 API 更划算。"
                : "各大模型厂商直接结算的官方基准价，用来对照评估中转站实际折扣幅度。"}
          </p>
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
              { key: "relays", label: `中转实测 (${relays.length}家)` },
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

      {subTab === "relays" ? (
        <>
          <div
            className="flex flex-wrap items-center justify-between gap-2.5 border-b px-4 py-2.5 text-xs sm:px-5"
            style={{ borderColor: "var(--qt-border)" }}
          >
            <div className="flex flex-wrap items-center gap-1.5">
              {(["all", "官转直连", "高并发专线", "混合渠道"] as const).map((tier) => (
                <button
                  key={tier}
                  type="button"
                  onClick={() => setTierFilter(tier)}
                  className="rounded-md border px-2.5 py-1 text-xs font-medium transition-colors"
                  style={
                    tierFilter === tier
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
                  {tier === "all" ? `全部线路 (${relays.length})` : tier}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-[var(--ink-muted)]">排序：</span>
              {(
                [
                  { key: "price", label: "综合 ¥/$1" },
                  { key: "gpt", label: "GPT 最便宜" },
                  { key: "claude", label: "Claude 最便宜" },
                  { key: "gemini", label: "Gemini 最便宜" },
                  { key: "latency", label: "TTFT 最快" },
                  { key: "uptime", label: "24h 最稳" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setSortBy(opt.key)}
                  className="rounded-md border px-2.5 py-1 transition-colors"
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

          <div
            className="hidden grid-cols-[172px_minmax(0,1fr)_86px_86px_86px_112px_88px] items-center gap-3 border-b px-5 py-2.5 text-xs font-medium text-[var(--ink-muted)] lg:grid"
            style={{
              borderColor: "var(--qt-border)",
              backgroundColor: "var(--qt-bg)",
            }}
          >
            <span>中转站 / 线路</span>
            <span>实测主力模型与备注</span>
            <span className="text-right">GPT ¥/$1</span>
            <span className="text-right">Claude ¥/$1</span>
            <span className="text-right">Gemini ¥/$1</span>
            <span className="text-right">探活 / 延迟</span>
            <span className="text-right">直达</span>
          </div>

          <div className="divide-y" style={{ borderColor: "var(--qt-border)" }}>
            {filtered.map((r, idx) => {
              const isBest = idx === 0;
              return (
                <div
                  key={r.id}
                  className="relative grid grid-cols-1 gap-3 px-4 py-3.5 transition-colors hover:bg-[var(--qt-row-hover)] sm:px-5 lg:grid-cols-[172px_minmax(0,1fr)_86px_86px_86px_112px_88px] lg:items-center"
                  style={{
                    backgroundColor: isBest ? "var(--qt-row-best-bg)" : undefined,
                    borderColor: "var(--qt-border)",
                  }}
                >
                  {isBest ? (
                    <span
                      className="absolute top-0 bottom-0 left-0 w-[2px]"
                      style={{ backgroundColor: "var(--qt-accent)" }}
                    />
                  ) : null}

                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-[var(--ink-primary)]">
                      {r.name}
                    </div>
                    <div className="mt-1 flex items-center gap-1.5">
                      <span className="qt-tag-neutral inline-flex h-[20px] items-center rounded-[5px] px-1.5 text-xs">
                        {r.tier}
                      </span>
                      <span className="font-mono-num text-xs text-[var(--ink-muted)]">
                        {r.officialRatioLabel}
                      </span>
                    </div>
                  </div>

                  <div className="min-w-0">
                    <div className="flex flex-wrap gap-1.5">
                      {r.models.map((m) => (
                        <span
                          key={m}
                          className="rounded border px-2 py-0.5 font-mono-num text-xs"
                          style={{
                            borderColor: "var(--qt-border)",
                            color: "var(--ink-primary)",
                          }}
                        >
                          {m}
                        </span>
                      ))}
                    </div>
                    <p className="mt-1.5 text-[13px] text-[var(--ink-secondary)]">{r.note}</p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {r.tags.map((t) => (
                        <span
                          key={t.code}
                          className={`inline-flex h-[22px] items-center rounded-[5px] px-2 text-xs font-medium ${TONE_CLASS[t.tone]}`}
                        >
                          {t.label}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between lg:block lg:text-right">
                    <span className="text-xs text-[var(--ink-muted)] lg:hidden">GPT ¥/$1</span>
                    <span
                      className="font-mono-num text-[15px] font-semibold"
                      style={{
                        color:
                          r.gptCnyPerUsd !== undefined && r.gptCnyPerUsd === minGpt
                            ? "var(--qt-accent-ink)"
                            : "var(--ink-primary)",
                      }}
                    >
                      {r.gptCnyPerUsd !== undefined ? `¥${r.gptCnyPerUsd.toFixed(2)}` : "—"}
                    </span>
                  </div>

                  <div className="flex items-center justify-between lg:block lg:text-right">
                    <span className="text-xs text-[var(--ink-muted)] lg:hidden">Claude ¥/$1</span>
                    <span
                      className="font-mono-num text-[15px] font-semibold"
                      style={{
                        color:
                          r.claudeCnyPerUsd !== undefined && r.claudeCnyPerUsd === minClaude
                            ? "var(--qt-accent-ink)"
                            : "var(--ink-primary)",
                      }}
                    >
                      {r.claudeCnyPerUsd !== undefined ? `¥${r.claudeCnyPerUsd.toFixed(2)}` : "—"}
                    </span>
                  </div>

                  <div className="flex items-center justify-between lg:block lg:text-right">
                    <span className="text-xs text-[var(--ink-muted)] lg:hidden">Gemini ¥/$1</span>
                    <span
                      className="font-mono-num text-[15px] font-semibold"
                      style={{
                        color:
                          r.geminiCnyPerUsd !== undefined && r.geminiCnyPerUsd === minGemini
                            ? "var(--qt-accent-ink)"
                            : "var(--ink-primary)",
                      }}
                    >
                      {r.geminiCnyPerUsd !== undefined ? `¥${r.geminiCnyPerUsd.toFixed(2)}` : "—"}
                    </span>
                  </div>

                  <div className="flex items-center justify-between lg:block lg:text-right">
                    <span className="text-xs text-[var(--ink-muted)] lg:hidden">在线 / 延迟</span>
                    <div className="font-mono-num text-[13px] font-medium text-[var(--ink-primary)]">
                      {r.uptime24h.toFixed(1)}%
                    </div>
                    <div className="font-mono-num text-xs text-[var(--ink-muted)]">
                      {r.ttftMs} ms
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <a
                      href={r.siteUrl}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="inline-flex h-8 items-center gap-1 rounded-[7px] border px-3 text-[12.5px] font-medium transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                      style={{
                        borderColor: "var(--qt-border)",
                        backgroundColor: "var(--qt-header-bg)",
                        color: "var(--ink-secondary)",
                      }}
                    >
                      <span>访问</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      ) : subTab === "coding" ? (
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
      ) : (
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
      )}
    </div>
  );
}
