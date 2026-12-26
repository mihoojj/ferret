"use client";

import type { MarqueeProduct } from "@ferret/core";
import { BrandIcon } from "./BrandIcons";

interface CompactHeroProps {
  marquee: MarqueeProduct[];
  onSelectMarqueeSku: (skuId: string) => void;
  onOpenResets: () => void;
}

export function CompactHero({
  marquee,
  onSelectMarqueeSku,
  onOpenResets,
}: CompactHeroProps) {
  const doubled = [...marquee, ...marquee];

  return (
    <>
      {/* Exact v3 Compact Midnight Radar Banner (~165px, centered, zero unrelated tech boxes) */}
      <section id="top" className="f-radar-banner">
        <div className="f-hero-vignette pointer-events-none absolute inset-0 hidden overflow-hidden lg:block" aria-hidden="true">
          <div
            className="f-ghost-l absolute top-[18px] left-[max(20px,3vw)] w-[214px] rounded-xl border px-3.5 py-2.5"
            style={{
              backgroundColor: "var(--ghost-bg)",
              borderColor: "var(--border-subtle)",
              opacity: "var(--ghost-opacity)",
            }}
          >
            <div className="mb-1.5 flex items-center justify-between text-[10px] text-[var(--ink-secondary)]">
              <span>中转探活 · TTFT</span>
              <span className="font-mono-num" style={{ color: "var(--status-ok)" }}>
                182ms
              </span>
            </div>
            <svg viewBox="0 0 184 44" width="184" height="44" className="block">
              <circle cx="10" cy="30" r="2.2" fill="var(--status-ok)" />
              <circle cx="24" cy="22" r="2" fill="var(--ink-muted)" />
              <circle cx="38" cy="33" r="2.2" fill="var(--status-ok)" />
              <circle cx="52" cy="16" r="2" fill="var(--status-ok)" />
              <circle cx="66" cy="28" r="2.2" fill="var(--ink-muted)" />
              <circle cx="80" cy="20" r="2" fill="var(--status-ok)" />
              <circle cx="94" cy="13" r="2.2" fill="var(--status-ok)" />
              <circle cx="108" cy="34" r="2" fill="var(--status-warn)" />
              <circle cx="122" cy="21" r="2.2" fill="var(--status-ok)" />
              <circle cx="136" cy="27" r="2" fill="var(--ink-muted)" />
              <circle cx="150" cy="14" r="2.2" fill="var(--status-ok)" />
              <circle cx="164" cy="24" r="2" fill="var(--status-ok)" />
              <circle cx="176" cy="16" r="2.2" fill="var(--ink-muted)" />
            </svg>
          </div>

          <div
            className="f-ghost-r absolute top-[14px] right-[max(20px,3vw)] w-[204px] rounded-xl border px-3.5 py-2.5"
            style={{
              backgroundColor: "var(--ghost-bg)",
              borderColor: "var(--border-subtle)",
              opacity: "var(--ghost-opacity)",
            }}
          >
            <div className="mb-1 flex items-center justify-between text-[10px] text-[var(--ink-secondary)]">
              <span>ChatGPT Plus 直充</span>
              <span style={{ color: "var(--status-ok)" }}>有货</span>
            </div>
            <div
              className="font-mono-num text-2xl leading-none font-bold"
              style={{ color: "var(--brand-glow)" }}
            >
              ¥92.7
            </div>
            <svg viewBox="0 0 176 30" width="176" height="30" className="mt-1 block">
              <path
                d="M0,22 L24,18 L48,23 L72,15 L96,17 L120,10 L148,13 L176,6"
                fill="none"
                stroke="var(--brand-glow)"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </svg>
          </div>
        </div>

        <div className="relative z-10 mx-auto max-w-[820px] px-4 text-center sm:px-6">
          <h1 className="text-[clamp(1.5rem,2.2vw,1.875rem)] leading-[1.3] font-semibold tracking-[0.01em] text-[var(--ink-primary)]">
            看清全网 AI 真实到手价，选对不踩坑
          </h1>
          <p className="mt-2.5 mb-4 text-sm leading-relaxed text-[var(--ink-secondary)]">
            计入支付手续费的真实到手价 · 同步对照全球官方低价区 · 透明标注质保与交付方式
          </p>
          <button
            type="button"
            onClick={onOpenResets}
            className="inline-flex flex-wrap items-center justify-center gap-2 rounded-full border px-4 py-1.5 text-[12.5px] transition-colors hover:bg-[var(--bg-surface-2)]"
            style={{
              backgroundColor: "var(--bg-surface-1)",
              borderColor: "var(--border-subtle)",
              color: "var(--ink-secondary)",
            }}
          >
            <span
              className="pulse-ok h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: "var(--status-ok)" }}
            />
            <span>
              重置监控：<strong className="font-medium text-[var(--ink-primary)]">Codex</strong>{" "}
              官方重置已跟踪 ·{" "}
              <strong className="font-medium text-[var(--ink-primary)]">Antigravity</strong> 正常 ·{" "}
              <strong className="font-medium text-[var(--ink-primary)]">Claude</strong> 正常
            </span>
            <span className="font-medium" style={{ color: "var(--brand-glow)" }}>
              查看重置日历 ›
            </span>
          </button>
        </div>
      </section>

      {/* Single-Row Borderless Scrolling Product Marquee (48px, pauses on hover) */}
      <div
        aria-label="热门 AI 商品滚动直达"
        className="flex h-12 items-center overflow-hidden border-y"
        style={{
          backgroundColor: "var(--bg-canvas-deep)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div className="marquee-viewport marquee-mask w-full overflow-hidden">
          <div className="marquee-track">
            {doubled.map((item, idx) => (
              <button
                key={`${item.id}-${idx}`}
                type="button"
                onClick={() => onSelectMarqueeSku(item.targetSkuId)}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-transparent px-3 py-1 text-[13px] font-medium whitespace-nowrap text-[var(--ink-muted)] transition-colors hover:border-[var(--border-subtle)] hover:bg-[var(--bg-surface-2)] hover:text-[var(--ink-primary)]"
              >
                <BrandIcon brand={item.brand} className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
                <span className="font-mono-num text-xs font-medium text-[var(--ink-secondary)]">
                  ¥{item.minPriceCny.toFixed(1)} 起
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
