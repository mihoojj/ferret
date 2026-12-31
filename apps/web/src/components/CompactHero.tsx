"use client";

import type { CatalogSummarySlice } from "@ferret/core";
import { BrandIcon } from "./BrandIcons";
import { formatCny } from "@/lib/price";

interface CompactHeroProps {
  marquee: CatalogSummarySlice["marquee"];
  skus: CatalogSummarySlice["skus"];
  onSelectSku: (skuId: string) => void;
}

/** Below this the saving is not worth calling out in a strip people only glance at. */
const NOTABLE_SAVING_PCT = 30;

export function CompactHero({ marquee, skus, onSelectSku }: CompactHeroProps) {
  const officialBySku = new Map(skus.map((s) => [s.id, s.officialCny]));
  const items = marquee
    .filter((item) => item.minPriceCny > 0)
    .map((item) => {
      const official = officialBySku.get(item.targetSkuId) ?? 0;
      const savingPct = official > 0 ? Math.round((1 - item.minPriceCny / official) * 100) : 0;
      return { ...item, savingPct };
    });

  return (
    <>
      <section id="top" className="f-hero">
        <div className="mx-auto max-w-[820px] px-4 text-center sm:px-6">
          <h1 className="text-[20px] leading-snug font-semibold text-balance text-[var(--ink-primary)] sm:text-[26px]">
            看清全网 AI 真实到手价，选对不踩坑
          </h1>
          <p className="mt-1.5 text-[13px] leading-relaxed text-balance text-[var(--ink-secondary)]">
            计入支付手续费 · 对照全球官方低价区 · 标注质保与交付方式
          </p>
        </div>
      </section>

      {items.length > 0 ? (
        <div aria-label="热门商品最低价" className="marquee-viewport mt-2.5 overflow-hidden">
          <div className="marquee-track">
            {/* The second copy only exists to make the loop seamless */}
            {[...items, ...items].map((item, idx) => (
              <button
                key={`${item.id}-${idx}`}
                type="button"
                onClick={() => onSelectSku(item.targetSkuId)}
                aria-hidden={idx >= items.length || undefined}
                tabIndex={idx >= items.length ? -1 : undefined}
                className="inline-flex h-8 shrink-0 items-center gap-2 rounded-full px-3.5 text-[13px] whitespace-nowrap text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-surface-3)] hover:text-[var(--ink-primary)]"
              >
                <BrandIcon brand={item.brand} className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
                <span className="font-num text-[var(--ink-muted)]">
                  {formatCny(item.minPriceCny)} 起
                </span>
                {item.savingPct >= NOTABLE_SAVING_PCT ? (
                  <span className="font-num text-xs text-[var(--qt-accent-ink)]">
                    低 {item.savingPct}%
                  </span>
                ) : null}
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </>
  );
}
