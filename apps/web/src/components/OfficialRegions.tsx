"use client";

import { useMemo, useState } from "react";
import { Check } from "lucide-react";
import { SKU_TO_OFFICIAL_PRODUCT, type OfficialRegionOffer, type SkuSummary } from "@ferret/core";
import { BrandIcon } from "./BrandIcons";
import { formatCny } from "@/lib/price";

interface OfficialRegionsProps {
  regions: OfficialRegionOffer[];
  skus?: SkuSummary[];
  onSelectSku?: (skuId: string) => void;
}

export function OfficialRegions({ regions, skus = [], onSelectSku }: OfficialRegionsProps) {
  const [viewMode, setViewMode] = useState<"summary" | "all">("summary");
  const [productFilter, setProductFilter] = useState<string>("all");
  const [onlyGiftCardFriendly, setOnlyGiftCardFriendly] = useState(false);

  const products = useMemo(
    () => Array.from(new Set(regions.map((r) => r.productName))),
    [regions],
  );

  const skuByOfficialProduct = useMemo(() => {
    const map = new Map<string, SkuSummary>();
    for (const [skuId, prodName] of Object.entries(SKU_TO_OFFICIAL_PRODUCT)) {
      if (map.has(prodName)) continue;
      const found = skus.find((s) => s.id === skuId);
      if (found) map.set(prodName, found);
    }
    return map;
  }, [skus]);

  const summaryRows = useMemo(() => {
    const grouped = new Map<string, OfficialRegionOffer[]>();
    for (const r of regions) {
      const list = grouped.get(r.productName) ?? [];
      list.push(r);
      grouped.set(r.productName, list);
    }
    return Array.from(grouped.entries()).map(([productName, items]) => {
      const sorted = [...items].sort((a, b) => a.cnyPrice - b.cnyPrice);
      const lowest = sorted[0]!;
      const us = items.find((i) => i.regionCode === "US") ?? sorted[sorted.length - 1]!;
      const matchedSku = skuByOfficialProduct.get(productName);
      return { productName, lowest, us, count: items.length, matchedSku };
    });
  }, [regions, skuByOfficialProduct]);

  const filteredAll = useMemo(
    () =>
      regions
        .filter((r) => productFilter === "all" || r.productName === productFilter)
        .filter((r) => !onlyGiftCardFriendly || !r.requiresLocalCard)
        .sort((a, b) => a.diffPercent - b.diffPercent),
    [regions, productFilter, onlyGiftCardFriendly],
  );

  return (
    <div className="space-y-3.5">
      <div className="surface-card rounded-2xl px-5 py-4.5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-[17px] font-semibold text-[var(--ink-primary)]">
                全球官方低价区实时汇率对照（2026 核验）
              </h1>
              <span className="qt-tag-safe inline-flex h-[22px] items-center rounded-[5px] px-2 font-mono-num text-xs font-medium">
                {summaryRows.length} 档标准套餐 · 已清洗过期老价
              </span>
            </div>
            <p className="mt-1 text-[13px] text-[var(--ink-muted)]">
              全部基于 2026 核验后的厂商官方原币价与当日实时汇率折算（土区 Plus/Claude 均已按 ₺999.99 更新），直接对照卡网最低价。
            </p>
          </div>

          <div
            className="inline-flex rounded-full border p-0.5"
            style={{
              backgroundColor: "var(--bg-surface-2)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <button
              type="button"
              onClick={() => setViewMode("summary")}
              className="rounded-full px-3 py-1 text-xs font-medium transition-colors"
              style={
                viewMode === "summary"
                  ? { backgroundColor: "var(--cta-bg)", color: "var(--cta-ink)" }
                  : { color: "var(--ink-muted)" }
              }
            >
              标准套餐 vs 卡网
            </button>
            <button
              type="button"
              onClick={() => setViewMode("all")}
              className="rounded-full px-3 py-1 text-xs font-medium transition-colors"
              style={
                viewMode === "all"
                  ? { backgroundColor: "var(--cta-bg)", color: "var(--cta-ink)" }
                  : { color: "var(--ink-muted)" }
              }
            >
              全部地区明细 ({regions.length})
            </button>
          </div>
        </div>

        {viewMode === "all" ? (
          <div
            className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t pt-3.5 text-xs"
            style={{ borderColor: "var(--border-subtle)" }}
          >
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setProductFilter("all")}
                className="rounded-full border px-3 py-1 text-xs font-medium transition-colors"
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
                  className="rounded-full border px-3 py-1 text-xs font-medium transition-colors hover:text-[var(--ink-primary)]"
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

            <button
              type="button"
              onClick={() => setOnlyGiftCardFriendly((v) => !v)}
              className="inline-flex h-7 items-center gap-1 rounded-full border px-3 text-xs font-medium transition-colors"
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
              {onlyGiftCardFriendly ? <Check className="h-3 w-3" /> : null}
              <span>仅看礼品卡友好</span>
            </button>
          </div>
        ) : null}
      </div>

      {viewMode === "summary" ? (
        <div className="quote-table-scope overflow-hidden rounded-2xl">
          <div
            className="hidden grid-cols-[190px_210px_130px_130px_136px_minmax(0,1fr)] items-center gap-3 border-b px-5 py-2.5 text-xs font-medium text-[var(--ink-muted)] lg:grid"
            style={{
              borderColor: "var(--qt-border)",
              backgroundColor: "var(--qt-header-bg)",
            }}
          >
            <span>标准订阅套餐</span>
            <span>2026 最低官方地区</span>
            <span className="text-right">最低地区折合</span>
            <span className="text-right">美区基准价</span>
            <span className="text-right">本站卡网底价</span>
            <span className="text-right">决策建议</span>
          </div>

          <div className="divide-y" style={{ borderColor: "var(--qt-border)" }}>
            {summaryRows.map((row) => {
              const cardMin = row.matchedSku?.minLandedCny;
              const officialBetter = cardMin !== undefined && row.lowest.cnyPrice + 2 < cardMin;
              const cardBetter = cardMin !== undefined && cardMin + 2 < row.lowest.cnyPrice;

              return (
                <div
                  key={row.productName}
                  className="grid grid-cols-1 gap-2.5 px-4 py-3.5 transition-colors hover:bg-[var(--qt-row-hover)] sm:px-5 lg:grid-cols-[190px_210px_130px_130px_136px_minmax(0,1fr)] lg:items-center"
                  style={{ borderColor: "var(--qt-border)" }}
                >
                  <div className="flex items-center gap-2.5">
                    <BrandIcon
                      brand={row.lowest.brand}
                      className="h-4 w-4 shrink-0 text-[var(--ink-secondary)]"
                    />
                    <div>
                      <div className="text-sm font-medium text-[var(--ink-primary)]">
                        {row.productName}
                      </div>
                      <div className="text-xs text-[var(--ink-muted)]">
                        覆盖 {row.count} 个官方地区
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className="text-[13px] text-[var(--ink-primary)]">
                      {row.lowest.regionName}
                    </div>
                    <div className="font-mono-num text-xs text-[var(--ink-muted)]">
                      {row.lowest.localCurrency} {row.lowest.localPrice.toLocaleString()}
                      {row.lowest.diffPercent < 0
                        ? ` · 省 ${Math.abs(row.lowest.diffPercent)}%`
                        : " · 美区即最低"}
                    </div>
                  </div>

                  <div className="font-mono-num text-base font-semibold text-[var(--qt-accent-ink)] lg:text-right">
                    ¥{row.lowest.cnyPrice.toFixed(1)}
                  </div>

                  <div className="font-mono-num text-[13px] text-[var(--ink-secondary)] lg:text-right">
                    ${row.us.localPrice} ≈ ¥{row.us.cnyPrice.toFixed(1)}
                  </div>

                  <div className="font-mono-num text-[14px] font-medium text-[var(--ink-primary)] lg:text-right">
                    {row.matchedSku && onSelectSku ? (
                      <button
                        type="button"
                        onClick={() => onSelectSku(row.matchedSku!.id)}
                        className="hover:underline"
                      >
                        {formatCny(row.matchedSku.minLandedCny)} ›
                      </button>
                    ) : cardMin !== undefined ? (
                      `¥${cardMin.toFixed(1)}`
                    ) : (
                      "—"
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-start gap-2 lg:justify-end">
                    {officialBetter ? (
                      <span className="qt-tag-safe inline-flex h-[22px] items-center rounded-[5px] px-2 text-xs font-medium">
                        有卡自充省 ¥{(cardMin! - row.lowest.cnyPrice).toFixed(0)}
                      </span>
                    ) : cardBetter ? (
                      <span className="qt-tag-safe inline-flex h-[22px] items-center rounded-[5px] px-2 text-xs font-medium">
                        卡网更省 ¥{(row.lowest.cnyPrice - cardMin!).toFixed(0)}
                      </span>
                    ) : (
                      <span className="qt-tag-neutral inline-flex h-[22px] items-center rounded-[5px] px-2 text-xs">
                        无海外卡直接走卡网
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="quote-table-scope overflow-hidden rounded-2xl">
          <div
            className="hidden grid-cols-[230px_136px_136px_118px_minmax(0,1fr)] items-center gap-3.5 border-b px-5 py-2.5 text-xs font-medium text-[var(--ink-muted)] md:grid"
            style={{
              borderColor: "var(--qt-border)",
              backgroundColor: "var(--qt-header-bg)",
            }}
          >
            <span>AI 订阅 / 地区渠道</span>
            <span>当地官方原价</span>
            <span>实时折合人民币</span>
            <span>较美区差价</span>
            <span>支付渠道与风控建议</span>
          </div>

          <div className="divide-y" style={{ borderColor: "var(--qt-border)" }}>
            {filteredAll.map((item, idx) => (
              <div
                key={item.id}
                className="grid grid-cols-1 gap-2.5 px-4 py-3.5 transition-colors hover:bg-[var(--qt-row-hover)] sm:px-5 md:grid-cols-[230px_136px_136px_118px_minmax(0,1fr)] md:items-center"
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
      )}
    </div>
  );
}
