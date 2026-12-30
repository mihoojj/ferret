"use client";

import type { MarqueeProduct } from "@ferret/core";
import { BrandIcon } from "./BrandIcons";

interface CompactHeroProps {
  marquee: MarqueeProduct[];
  onSelectMarqueeSku: (skuId: string) => void;
}

export function CompactHero({ marquee, onSelectMarqueeSku }: CompactHeroProps) {
  const doubled = [...marquee, ...marquee];

  return (
    <>
      <section id="top" className="f-radar-banner">
        <div className="mx-auto max-w-[820px] px-4 text-center sm:px-6">
          <h1 className="text-lg leading-snug font-semibold text-balance text-[var(--ink-primary)] sm:text-[22px]">
            看清全网 AI 真实到手价，选对不踩坑
          </h1>
          <p className="mt-1 text-[13px] leading-relaxed text-balance text-[var(--ink-secondary)]">
            计入支付手续费 · 对照全球官方低价区 · 标注质保与交付方式
          </p>
        </div>
      </section>

      {/* Single-Row Borderless Scrolling Product Marquee (48px, pauses on hover) */}
      <div
        aria-label="热门 AI 商品滚动直达"
        className="hidden h-12 items-center overflow-hidden border-y sm:flex"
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
