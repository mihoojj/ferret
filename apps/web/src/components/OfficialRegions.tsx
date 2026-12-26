"use client";

import { useMemo, useState } from "react";
import { Check } from "lucide-react";
import type { OfficialRegionOffer } from "@ferret/core";
import { BrandIcon } from "./BrandIcons";

export function OfficialRegions({ regions }: { regions: OfficialRegionOffer[] }) {
  const [productFilter, setProductFilter] = useState<string>("all");
  const [onlyGiftCardFriendly, setOnlyGiftCardFriendly] = useState(false);

  const products = useMemo(
    () => Array.from(new Set(regions.map((r) => r.productName))),
    [regions],
  );

  const filtered = useMemo(
    () =>
      regions
        .filter((r) => productFilter === "all" || r.productName === productFilter)
        .filter((r) => !onlyGiftCardFriendly || !r.requiresLocalCard)
        .sort((a, b) => a.diffPercent - b.diffPercent),
    [regions, productFilter, onlyGiftCardFriendly],
  );

  return (
    <div className="space-y-3.5">
      <div className="surface-card rounded-xl px-5 py-4.5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-[17px] font-semibold text-[var(--ink-primary)]">
                全球官方低价区实时汇率对照
              </h2>
              <span className="qt-tag-safe inline-flex h-[22px] items-center rounded-[5px] px-2 font-mono-num text-xs font-medium">
                {regions.length} 条官方原币定价 · 实时汇率自动折算
              </span>
            </div>
            <p className="mt-1 text-[13px] text-[var(--ink-muted)]">
              全部源自各大厂商公开区域定价表并按实时汇率换算人民币。有海外卡或礼品卡优先对照低价区自充，无卡再对照订阅频道满月质保价。
            </p>
          </div>

          <button
            type="button"
            onClick={() => setOnlyGiftCardFriendly((v) => !v)}
            className="inline-flex h-8 items-center gap-1.5 rounded-[7px] border px-3 text-xs font-medium transition-colors"
            style={
              onlyGiftCardFriendly
                ? {
                    borderColor: "var(--qt-accent-border)",
                    backgroundColor: "var(--qt-accent-soft)",
                    color: "var(--qt-accent-ink)",
                  }
                : {
                    borderColor: "var(--border-subtle)",
                    backgroundColor: "var(--bg-surface-2)",
                    color: "var(--ink-secondary)",
                  }
            }
          >
            {onlyGiftCardFriendly ? <Check className="h-3.5 w-3.5" /> : null}
            <span>仅看礼品卡友好</span>
          </button>
        </div>

        <div
          className="mt-3.5 flex flex-wrap gap-1.5 border-t pt-3.5 text-xs"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          <button
            type="button"
            onClick={() => setProductFilter("all")}
            className="rounded-md border px-2.5 py-1 text-xs font-medium transition-colors"
            style={
              productFilter === "all"
                ? {
                    borderColor: "var(--qt-accent-border)",
                    backgroundColor: "var(--qt-accent-soft)",
                    color: "var(--qt-accent-ink)",
                  }
                : {
                    borderColor: "var(--border-subtle)",
                    color: "var(--ink-secondary)",
                  }
            }
          >
            全部服务 ({regions.length})
          </button>
          {products.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setProductFilter(p)}
              className="rounded-md border px-2.5 py-1 text-xs font-medium transition-colors hover:text-[var(--ink-primary)]"
              style={
                productFilter === p
                  ? {
                      borderColor: "var(--qt-accent-border)",
                      backgroundColor: "var(--qt-accent-soft)",
                      color: "var(--qt-accent-ink)",
                    }
                  : {
                      borderColor: "var(--border-subtle)",
                      color: "var(--ink-secondary)",
                    }
              }
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      <div className="quote-table-scope overflow-hidden rounded-xl">
        <div
          className="hidden grid-cols-[220px_136px_136px_118px_minmax(0,1fr)] items-center gap-3.5 border-b px-5 py-2.5 text-xs font-medium text-[var(--ink-muted)] md:grid"
          style={{
            borderColor: "var(--qt-border)",
            backgroundColor: "var(--qt-header-bg)",
          }}
        >
          <span>AI 订阅 / 地区</span>
          <span>当地官方原价</span>
          <span>实时折合人民币</span>
          <span>较美区差价</span>
          <span>支付渠道与风控建议</span>
        </div>

        <div className="divide-y" style={{ borderColor: "var(--qt-border)" }}>
          {filtered.map((item, idx) => (
            <div
              key={item.id}
              className="grid grid-cols-1 gap-2.5 px-4 py-3.5 transition-colors hover:bg-[var(--qt-row-hover)] sm:px-5 md:grid-cols-[220px_136px_136px_118px_minmax(0,1fr)] md:items-center"
              style={{
                backgroundColor: idx === 0 && item.diffPercent < 0 ? "var(--qt-row-best-bg)" : undefined,
                borderColor: "var(--qt-border)",
              }}
            >
              <div className="flex items-center gap-2.5">
                <BrandIcon brand={item.brand} className="h-4 w-4 shrink-0 text-[var(--ink-secondary)]" />
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium text-[var(--ink-primary)]">
                    {item.productName}
                  </div>
                  <div className="mt-0.5 text-xs text-[var(--ink-muted)]">
                    {item.regionName} ({item.regionCode})
                  </div>
                </div>
              </div>

              <div className="font-mono-num text-[13px] text-[var(--ink-secondary)]">
                {item.localCurrency} {item.localPrice.toLocaleString()}
              </div>

              <div
                className="font-mono-num text-base font-semibold"
                style={{
                  color: item.diffPercent <= -15 ? "var(--qt-accent-ink)" : "var(--ink-primary)",
                }}
              >
                ¥{item.cnyPrice.toFixed(1)}
              </div>

              <div
                className="font-mono-num text-[13px] font-medium"
                style={{
                  color:
                    item.diffPercent < 0
                      ? "var(--qt-tag-safe-ink)"
                      : item.diffPercent > 0
                        ? "var(--qt-tag-risk-ink)"
                        : "var(--ink-muted)",
                }}
              >
                {item.diffPercent === 0
                  ? "美区基准"
                  : item.diffPercent < 0
                    ? `省 ${Math.abs(item.diffPercent)}%`
                    : `贵 +${item.diffPercent}%`}
              </div>

              <div className="flex flex-wrap items-center gap-2 text-[13px] text-[var(--ink-secondary)]">
                <span>{item.paymentNote}</span>
                {item.requiresLocalCard ? (
                  <span className="qt-tag-warn inline-flex h-[22px] items-center rounded-[5px] px-2 text-xs font-medium">
                    需本地卡/风控严
                  </span>
                ) : (
                  <span className="qt-tag-safe inline-flex h-[22px] items-center rounded-[5px] px-2 text-xs font-medium">
                    礼品卡友好
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
