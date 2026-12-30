"use client";

import { useMemo, useState } from "react";
import NumberFlow from "@number-flow/react";
import { ArrowUpRight, Check, ChevronDown, Scale, ShieldAlert } from "lucide-react";
import {
  SKU_QUOTA_REFERENCES,
  isSafeQuote,
  type OfficialRegionOffer,
  type ResetPlatformKey,
  type SkuItem,
  type SubscriptionQuote,
} from "@ferret/core";
import { BrandIcon } from "./BrandIcons";
import { SkuDecisionDeck } from "./SkuDecisionDeck";
import { formatAge } from "@/lib/freshness";
import { buildOutboundUrl } from "@/lib/outbound";

interface QuoteTableProps {
  sku: SkuItem;
  allSkus: SkuItem[];
  regions: OfficialRegionOffer[];
  fxUsdCny: number;
  generatedAt: string;
  now: number | null;
  currency: "CNY" | "USDT";
  onChangeCurrency: (next: "CNY" | "USDT") => void;
  compareIds: string[];
  onToggleCompare: (quote: SubscriptionQuote, skuName: string) => void;
  onSelectSku: (skuId: string) => void;
  onJumpReset: (platform: ResetPlatformKey) => void;
  onOpenRelays: () => void;
}

/** Too cheap to be typical, or from a shop with weak public signals: folded, never ranked first. */
const isSuspectQuote = (q: SubscriptionQuote) =>
  q.isAnomalyLow || Boolean(q.isBait) || q.merchantGrade === "D";

interface MerchantGroup {
  primary: SubscriptionQuote;
  extras: SubscriptionQuote[];
}

/** Group duplicate quotes from the same merchant so one store doesn't spam multiple rows. */
function groupByMerchant(quotes: SubscriptionQuote[]): MerchantGroup[] {
  const groups = new Map<string, MerchantGroup>();
  for (const q of quotes) {
    const key = `${q.merchantId}:${q.merchantName}`;
    const existing = groups.get(key);
    if (existing) existing.extras.push(q);
    else groups.set(key, { primary: q, extras: [] });
  }
  return Array.from(groups.values());
}

export function QuoteTable({
  sku,
  allSkus,
  regions,
  fxUsdCny,
  generatedAt,
  now,
  currency,
  onChangeCurrency,
  compareIds,
  onToggleCompare,
  onSelectSku,
  onJumpReset,
  onOpenRelays,
}: QuoteTableProps) {
  const [onlyInStock, setOnlyInStock] = useState(true);
  const [excludeBait, setExcludeBait] = useState(true);
  const [excludeFirstLogin, setExcludeFirstLogin] = useState(false);
  const [excludePassword, setExcludePassword] = useState(false);
  const [selectedTag, setSelectedTag] = useState<string>("all");
  const [showAllTags, setShowAllTags] = useState(false);
  const [expandedMerchants, setExpandedMerchants] = useState<Record<string, boolean>>({});
  const [showSuspect, setShowSuspect] = useState(false);

  const baseQuotes = useMemo(
    () =>
      sku.quotes.filter((q) => {
        if (onlyInStock && q.stock <= 0) return false;
        if (excludeBait && q.isBait) return false;
        if (excludeFirstLogin && q.firstLoginOnly) return false;
        if (excludePassword && q.requiresPassword) return false;
        return true;
      }),
    [sku.quotes, onlyInStock, excludeBait, excludeFirstLogin, excludePassword],
  );

  // Counted after the filters above, so a tag never promises rows that clicking it won't show
  const availableTags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const q of baseQuotes) {
      for (const t of q.tags) {
        counts.set(t.label, (counts.get(t.label) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [baseQuotes]);

  const visibleTags = showAllTags ? availableTags : availableTags.slice(0, 9);
  const hiddenTagCount = Math.max(0, availableTags.length - 9);

  const filteredQuotes = useMemo(
    () =>
      selectedTag === "all"
        ? baseQuotes
        : baseQuotes.filter((q) => q.tags.some((t) => t.label === selectedTag)),
    [baseQuotes, selectedTag],
  );

  const { suspectGroups, regularGroups, suspectQuotes } = useMemo(() => {
    const suspect = filteredQuotes.filter(isSuspectQuote);
    return {
      suspectQuotes: suspect,
      suspectGroups: groupByMerchant(suspect),
      regularGroups: groupByMerchant(filteredQuotes.filter((q) => !isSuspectQuote(q))),
    };
  }, [filteredQuotes]);

  const toggleMerchantExpand = (key: string) => {
    setExpandedMerchants((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const safeBest = filteredQuotes.find(isSafeQuote);
  const headlineQuote = safeBest ?? filteredQuotes[0];
  const currentMin = headlineQuote
    ? currency === "CNY"
      ? headlineQuote.landedPriceCny
      : headlineQuote.usdtPrice
    : 0;
  const formatKpi = (cny: number) =>
    currency === "CNY" ? `¥${cny.toFixed(0)}` : `$${(cny / fxUsdCny).toFixed(1)}`;
  // Nothing trustworthy to rank: show the suspect rows instead of an empty table
  const suspectOpen = showSuspect || regularGroups.length === 0;
  const suspectMin = Math.min(
    ...suspectQuotes.map((q) => (currency === "CNY" ? q.landedPriceCny : q.usdtPrice)),
  );

  const quotaRef = SKU_QUOTA_REFERENCES[sku.id];

  return (
    <div className="flex min-w-0 flex-col gap-3.5">
      {/* 1. Top SKU KPI Header Card — Ant Design / Geist 14px base scale */}
      <div className="surface-card rounded-xl px-5 py-4.5">
        <div className="mb-3.5 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="flex flex-wrap items-center gap-2 text-[17px] font-semibold text-[var(--ink-primary)]">
              <BrandIcon brand={sku.brand} className="h-[18px] w-[18px] text-[var(--ink-secondary)]" />
              <span>{sku.name}</span>
              {(sku.filteredBaitCount ?? 0) > 0 ? (
                <span
                  className="rounded border px-1.5 py-0.5 font-mono-num text-[11px] font-medium"
                  style={{
                    backgroundColor: "var(--qt-accent-soft)",
                    borderColor: "var(--qt-accent-border)",
                    color: "var(--qt-accent-ink)",
                  }}
                >
                  已滤引流 {sku.filteredBaitCount} 条
                </span>
              ) : null}
            </h1>
            <p className="mt-1 text-[13px] text-[var(--ink-muted)]">{sku.subtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              className="inline-flex rounded-[7px] border p-0.5"
              style={{
                backgroundColor: "var(--bg-surface-2)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <button
                type="button"
                onClick={() => onChangeCurrency("CNY")}
                className="rounded-[5px] px-3 py-1 text-xs font-semibold transition-colors"
                style={
                  currency === "CNY"
                    ? { backgroundColor: "var(--cta-bg)", color: "var(--cta-ink)" }
                    : { color: "var(--ink-muted)" }
                }
              >
                CNY 到手价
              </button>
              <button
                type="button"
                onClick={() => onChangeCurrency("USDT")}
                className="rounded-[5px] px-3 py-1 text-xs font-semibold transition-colors"
                style={
                  currency === "USDT"
                    ? { backgroundColor: "var(--cta-bg)", color: "var(--cta-ink)" }
                    : { color: "var(--ink-muted)" }
                }
              >
                USDT
              </button>
            </div>
          </div>
        </div>

        <div
          className="grid grid-cols-2 gap-4 border-t pt-3.5 sm:grid-cols-3 lg:grid-cols-5"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          <div>
            <div className="text-xs text-[var(--ink-muted)]">
              {safeBest ? "稳妥最低价" : "最低到手价"}
            </div>
            <div
              className="font-mono-num mt-1 text-[21px] leading-tight font-semibold"
              style={{ color: "var(--qt-accent-ink)" }}
            >
              {filteredQuotes.length > 0 ? (
                <>
                  <span>{currency === "CNY" ? "¥" : "$"}</span>
                  <NumberFlow
                    value={currentMin}
                    format={{
                      minimumFractionDigits: currency === "CNY" ? 1 : 2,
                      maximumFractionDigits: currency === "CNY" ? 1 : 2,
                    }}
                  />
                </>
              ) : (
                "—"
              )}
            </div>
          </div>

          <div>
            <div className="text-xs text-[var(--ink-muted)]">市场中位价</div>
            <div className="font-mono-num mt-1 text-[16px] leading-tight font-medium text-[var(--ink-primary)]">
              {formatKpi(sku.medianLandedCny)}
            </div>
          </div>

          <div>
            <div className="text-xs text-[var(--ink-muted)]">最高报价</div>
            <div className="font-mono-num mt-1 text-[16px] leading-tight font-medium text-[var(--ink-primary)]">
              {formatKpi(sku.maxLandedCny)}
            </div>
          </div>

          <div>
            <div className="text-xs text-[var(--ink-muted)]">官方美区 / 最低地区</div>
            <div className="font-mono-num mt-1 text-[15px] leading-tight font-medium text-[var(--ink-primary)]">
              ${sku.officialUsd} · ¥{sku.officialCny.toFixed(0)}
            </div>
            <div className="mt-0.5 text-xs text-[var(--ink-muted)]">{sku.lowRegionNote}</div>
          </div>

          <div>
            <div className="text-xs text-[var(--ink-muted)]">有货报价</div>
            <div className="font-mono-num mt-1 text-[16px] leading-tight font-medium text-[var(--ink-primary)]">
              {sku.inStockCount}{" "}
              <span className="text-xs font-normal text-[var(--ink-muted)]">
                / {sku.quotesCount} 条
              </span>
            </div>
          </div>
        </div>

        {/* Restrained 1-line Official Quota Reference (for key subscription tiers) */}
        {quotaRef || sku.resetPlatformRef ? (
          <div
            className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-xs"
            style={{ borderColor: "var(--border-subtle)" }}
          >
            {quotaRef ? (
              <div className="flex flex-wrap items-center gap-1.5 text-[var(--ink-secondary)]">
                <span className="text-[var(--ink-muted)]">官方额度参考</span>
                {quotaRef.pills.map((pill) => (
                  <span
                    key={pill}
                    className="qt-tag-neutral font-mono-num inline-flex h-[22px] items-center rounded-[5px] px-2 text-xs"
                  >
                    {pill}
                  </span>
                ))}
                <span className="hidden text-[var(--ink-muted)] xl:inline">{quotaRef.note}</span>
              </div>
            ) : null}
            <div className="flex items-center gap-4 font-medium text-[var(--brand-glow)]">
              {sku.resetPlatformRef ? (
                <button
                  type="button"
                  onClick={() => onJumpReset(sku.resetPlatformRef!)}
                  className="py-1 hover:underline"
                >
                  90 天重置日历 ›
                </button>
              ) : null}
              {quotaRef ? (
                <button type="button" onClick={onOpenRelays} className="py-1 hover:underline">
                  对比中转 API ›
                </button>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>

      {/* 3. Quote Table — Rich 26-Tag Taxonomy + Clean Dot-Separated Row Metadata */}
      <div className="quote-table-scope overflow-hidden rounded-xl">
        <div
          className="flex flex-col gap-2.5 border-b px-4 py-3 text-[12.5px] sm:px-5"
          style={{
            borderColor: "var(--qt-border)",
            backgroundColor: "var(--qt-header-bg)",
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-mono-num mr-1.5 text-[13px] font-medium text-[var(--ink-primary)]">
                {filteredQuotes.length} 条报价
              </span>
              <FilterChip active={excludeBait} onClick={() => setExcludeBait((v) => !v)}>
                过滤低价引流
              </FilterChip>
              <FilterChip active={onlyInStock} onClick={() => setOnlyInStock((v) => !v)}>
                只看有货
              </FilterChip>
              <FilterChip active={excludeFirstLogin} onClick={() => setExcludeFirstLogin((v) => !v)}>
                排除仅保首登
              </FilterChip>
              <FilterChip active={excludePassword} onClick={() => setExcludePassword((v) => !v)}>
                排除需交密码
              </FilterChip>
            </div>
          </div>

          {/* Rich attribute tag filter strip (collapsible cleanly like shuita.xyz) */}
          {availableTags.length > 0 ? (
            <div className="no-scrollbar -mx-4 flex items-center gap-1.5 overflow-x-auto px-4 *:shrink-0 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
              <button
                type="button"
                onClick={() => setSelectedTag("all")}
                className="rounded-md border px-2.5 py-1 text-xs transition-colors"
                style={
                  selectedTag === "all"
                    ? {
                        borderColor: "var(--qt-accent-border)",
                        backgroundColor: "var(--qt-accent-soft)",
                        color: "var(--qt-accent-ink)",
                        fontWeight: 500,
                      }
                    : {
                        borderColor: "var(--qt-border)",
                        color: "var(--ink-muted)",
                      }
                }
              >
                全部标签
              </button>

              {visibleTags.map(([label, count]) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => setSelectedTag((cur) => (cur === label ? "all" : label))}
                  className="rounded-md border px-2.5 py-1 text-xs transition-colors hover:text-[var(--ink-primary)]"
                  style={
                    selectedTag === label
                      ? {
                          borderColor: "var(--qt-accent-border)",
                          backgroundColor: "var(--qt-accent-soft)",
                          color: "var(--qt-accent-ink)",
                          fontWeight: 500,
                        }
                      : {
                          borderColor: "var(--qt-border)",
                          backgroundColor: "var(--qt-bg)",
                          color: "var(--ink-secondary)",
                        }
                  }
                >
                  {label} <span className="font-mono-num ml-0.5 text-[11px] opacity-65">{count}</span>
                </button>
              ))}

              {hiddenTagCount > 0 ? (
                <button
                  type="button"
                  onClick={() => setShowAllTags((v) => !v)}
                  className="rounded-md px-2 py-1 text-xs text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                >
                  {showAllTags ? "收起 ▴" : `更多 +${hiddenTagCount}`}
                </button>
              ) : null}
            </div>
          ) : null}
        </div>

        <div
          className="hidden grid-cols-[30px_150px_minmax(0,1fr)_116px_122px_128px] items-center gap-3.5 border-b px-5 py-2.5 text-xs font-medium text-[var(--ink-muted)] lg:grid"
          style={{
            borderColor: "var(--qt-border)",
            backgroundColor: "var(--qt-bg)",
          }}
        >
          <span className="text-center">#</span>
          <span>店铺</span>
          <span>商品原标题与服务条款</span>
          <span>库存 / 核验</span>
          <span className="text-right">{currency === "CNY" ? "真实到手价" : "USDT 折算"}</span>
          <span className="text-right">对比 / 直达</span>
        </div>

        {suspectGroups.length > 0 && regularGroups.length > 0 ? (
          <button
            type="button"
            onClick={() => setShowSuspect((v) => !v)}
            aria-expanded={suspectOpen}
            className="flex min-h-10 w-full items-center gap-2 border-b px-4 py-2 text-left text-[13px] text-[var(--ink-secondary)] transition-colors hover:bg-[var(--qt-row-hover)] sm:px-5"
            style={{ borderColor: "var(--qt-border)" }}
          >
            <ShieldAlert className="h-4 w-4 shrink-0 text-[var(--qt-tag-risk-ink)]" />
            <span className="min-w-0 flex-1">
              {suspectQuotes.length} 条异常低价或信号较弱的报价未计入排名
              <span className="font-mono-num ml-1.5 text-xs text-[var(--ink-muted)]">
                {currency === "CNY" ? "¥" : "$"}
                {suspectMin.toFixed(currency === "CNY" ? 1 : 2)} 起
              </span>
            </span>
            <span className="shrink-0 text-xs">{suspectOpen ? "收起" : "展开查看"}</span>
            <ChevronDown
              className={`h-3.5 w-3.5 shrink-0 transition-transform ${suspectOpen ? "rotate-180" : ""}`}
            />
          </button>
        ) : null}

        {filteredQuotes.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
            <ShieldAlert className="h-5 w-5 text-[var(--ink-muted)]" />
            <p className="text-[13px] text-[var(--ink-secondary)]">
              当前筛选条件下暂无符合报价，点击上方标签重置即可查看全部。
            </p>
          </div>
        ) : (
          <div className="divide-y" style={{ borderColor: "var(--qt-border)" }}>
            {[
              ...(suspectOpen ? suspectGroups.map((g) => ({ ...g, rank: null })) : []),
              ...regularGroups.map((g, i) => ({ ...g, rank: i + 1 })),
            ].map(({ primary: q, extras, rank }) => {
              const isTop = q.id === safeBest?.id;
              const groupKey = `${rank === null ? "suspect" : "ranked"}:${sku.id}:${q.merchantId}:${q.merchantName}`;
              const isExpanded = Boolean(expandedMerchants[groupKey]);
              const extraMin =
                extras.length > 0 ? Math.min(...extras.map((e) => e.landedPriceCny)) : 0;
              const extraMax =
                extras.length > 0 ? Math.max(...extras.map((e) => e.landedPriceCny)) : 0;

              const renderRow = (
                rowQuote: SubscriptionQuote,
                rowRank: number | null,
                highlightTop: boolean,
                isSubRow: boolean,
              ) => {
                const isPinned = compareIds.includes(rowQuote.id);
                const feePct = Number((rowQuote.paymentFeeRate * 100).toFixed(1));
                const displayPrice =
                  currency === "CNY" ? rowQuote.landedPriceCny : rowQuote.usdtPrice;
                const alertTags = rowQuote.tags.filter(
                  (t) => t.tone === "risk" || t.tone === "warn",
                );
                const infoTags = rowQuote.tags.filter(
                  (t) => t.tone === "safe" || t.tone === "neutral",
                );

                return (
                  <div
                    key={rowQuote.id}
                    className={`relative grid grid-cols-1 gap-3 px-4 py-3.5 transition-colors hover:bg-[var(--qt-row-hover)] sm:px-5 lg:grid-cols-[30px_150px_minmax(0,1fr)_116px_122px_128px] lg:items-center ${
                      isSubRow ? "border-t" : ""
                    }`}
                    style={{
                      backgroundColor: highlightTop
                        ? "var(--qt-row-best-bg)"
                        : isSubRow
                          ? "rgba(255,255,255,0.014)"
                          : undefined,
                      borderColor: "var(--qt-border)",
                    }}
                  >
                    {highlightTop ? (
                      <span
                        className="absolute top-0 bottom-0 left-0 w-[2px]"
                        style={{ backgroundColor: "var(--qt-accent)" }}
                      />
                    ) : null}

                    <div className="hidden text-center lg:block">
                      {rowRank !== null ? (
                        <span
                          className="font-mono-num text-[13px] font-medium"
                          style={{
                            color: highlightTop ? "var(--qt-accent-ink)" : "var(--ink-muted)",
                          }}
                        >
                          {rowRank}
                        </span>
                      ) : (
                        <span className="font-mono-num text-[11px] text-[var(--ink-muted)] opacity-50">
                          {isSubRow ? "└" : "–"}
                        </span>
                      )}
                    </div>

                    <div className="min-w-0">
                      {!isSubRow ? (
                        <>
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-sm font-medium text-[var(--ink-primary)]">
                              {rowQuote.merchantName}
                            </span>
                            {rowQuote.dataOrigin === "demo" ? (
                              <span
                                className="shrink-0 rounded px-1.5 py-0.5 text-[11px] text-[var(--ink-muted)]"
                                style={{ backgroundColor: "var(--bg-surface-2)" }}
                                title="暂无实时商家报价，欢迎商家免费提交收录"
                              >
                                待认领
                              </span>
                            ) : null}
                          </div>
                          <div className="font-mono-num mt-0.5 text-xs text-[var(--ink-muted)]">
                            {rowQuote.merchantSales > 0
                              ? `销量 ${
                                  rowQuote.merchantSales >= 10000
                                    ? `${(rowQuote.merchantSales / 10000).toFixed(1)}万`
                                    : rowQuote.merchantSales.toLocaleString()
                                } · `
                              : ""}
                            {rowQuote.merchantPlatform}
                          </div>
                        </>
                      ) : (
                        <div className="text-xs text-[var(--ink-muted)]">同店其余档位</div>
                      )}
                    </div>

                    {/* Clean row title + restrained dot-separated info tags + inline expand trigger */}
                    <div className="min-w-0">
                      <div className="text-sm leading-snug font-normal text-[var(--ink-primary)]">
                        {rowQuote.title}
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                        {alertTags.map((tag) => (
                          <span
                            key={tag.code}
                            className={`inline-flex h-[21px] items-center rounded-[5px] px-2 text-xs font-medium ${
                              tag.tone === "risk" ? "qt-tag-risk" : "qt-tag-warn"
                            }`}
                          >
                            {tag.label}
                          </span>
                        ))}
                        {infoTags.map((tag, i) => (
                          <span key={tag.code} className="inline-flex items-center gap-1.5">
                            {i > 0 ? (
                              <span className="text-[var(--ink-muted)] opacity-45">·</span>
                            ) : null}
                            <span
                              style={{
                                color:
                                  tag.tone === "safe"
                                    ? "var(--qt-tag-safe-ink)"
                                    : "var(--ink-muted)",
                                fontWeight: tag.tone === "safe" ? 500 : 400,
                              }}
                            >
                              {tag.label}
                            </span>
                          </span>
                        ))}

                        {!isSubRow && extras.length > 0 ? (
                          <button
                            type="button"
                            onClick={() => toggleMerchantExpand(groupKey)}
                            className="ml-1 inline-flex items-center gap-0.5 border-l pl-2 text-xs text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink-primary)]"
                            style={{ borderColor: "var(--border-subtle)" }}
                          >
                            <span>
                              {isExpanded
                                ? `收起 ${extras.length} 款同店`
                                : `另有 ${extras.length} 款同店 ¥${extraMin.toFixed(2)}${
                                    extraMax > extraMin ? `–${extraMax.toFixed(2)}` : ""
                                  }`}
                            </span>
                            <ChevronDown
                              className={`h-3.5 w-3.5 transition-transform ${
                                isExpanded ? "rotate-180" : ""
                              }`}
                            />
                          </button>
                        ) : null}
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs lg:block">
                      <div
                        className="font-mono-num inline-flex items-center gap-1.5 text-[13px]"
                        style={{
                          color:
                            rowQuote.stock === 0 || rowQuote.stock < 10
                              ? "var(--qt-stock-low-ink)"
                              : "var(--qt-stock-ink)",
                        }}
                      >
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{
                            backgroundColor:
                              rowQuote.stock === 0
                                ? "var(--qt-stock-dot-out)"
                                : rowQuote.stock < 10
                                  ? "var(--qt-stock-dot-low)"
                                  : "var(--qt-stock-dot-ok)",
                          }}
                        />
                        <span>{rowQuote.stock === 0 ? "暂缺货" : `库存 ${rowQuote.stock}`}</span>
                      </div>
                      <div className="font-mono-num text-xs text-[var(--ink-muted)] lg:mt-0.5">
                        {formatAge(
                          rowQuote.verifiedAt ??
                            new Date(
                              Date.parse(generatedAt) - rowQuote.verifiedMinutesAgo * 60_000,
                            ).toISOString(),
                          now,
                        )}
                      </div>
                    </div>

                    <div className="flex items-baseline justify-between lg:block lg:text-right">
                      <div
                        className="font-mono-num text-base font-semibold"
                        style={{
                          color: highlightTop ? "var(--qt-accent-ink)" : "var(--ink-primary)",
                        }}
                      >
                        <span>{currency === "CNY" ? "¥" : "$"}</span>
                        <NumberFlow
                          value={displayPrice}
                          format={{
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          }}
                        />
                      </div>
                      <div className="font-mono-num mt-0.5 text-xs text-[var(--ink-muted)]">
                        {currency === "CNY"
                          ? feePct > 0
                            ? `标¥${rowQuote.rawPriceCny}+${feePct}%`
                            : `标¥${rowQuote.rawPriceCny} · 0费`
                          : "USDT 折算"}
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => onToggleCompare(rowQuote, sku.name)}
                        title={isPinned ? "移出对比" : "加入对比"}
                        aria-label={isPinned ? "移出对比" : "加入对比"}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[7px] border transition-colors"
                        style={
                          isPinned
                            ? {
                                borderColor: "var(--qt-accent-border)",
                                backgroundColor: "var(--qt-accent-soft)",
                                color: "var(--qt-accent-ink)",
                              }
                            : {
                                borderColor: "var(--qt-border)",
                                backgroundColor: "var(--qt-header-bg)",
                                color: "var(--ink-muted)",
                              }
                        }
                      >
                        <Scale className="h-3.5 w-3.5" />
                      </button>

                      <a
                        href={buildOutboundUrl({
                          type: "quote",
                          id: rowQuote.merchantId,
                          skuId: sku.id,
                          url: rowQuote.merchantUrl,
                        })}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="inline-flex h-8 items-center gap-1 rounded-[7px] border px-3 text-[12.5px] font-medium whitespace-nowrap transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                        style={{
                          borderColor: "var(--qt-border)",
                          backgroundColor: "var(--qt-header-bg)",
                          color: "var(--ink-secondary)",
                        }}
                      >
                        <span>查看商品</span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </a>
                    </div>
                  </div>
                );
              };

              return (
                <div key={groupKey} style={{ borderColor: "var(--qt-border)" }}>
                  {renderRow(q, rank, isTop, false)}
                  {isExpanded ? extras.map((ex) => renderRow(ex, null, false, true)) : null}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 5. Bottom Decision Deck: 30d Chart + Snapshot + Embedded Official Regions + Spec Buying Guide */}
      <SkuDecisionDeck
        sku={sku}
        allSkus={allSkus}
        regions={regions}
        currency={currency}
        fxUsdCny={fxUsdCny}
        onSelectSku={onSelectSku}
      />
    </div>
  );
}

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors"
      style={
        active
          ? {
              borderColor: "var(--qt-accent-border)",
              backgroundColor: "var(--qt-accent-soft)",
              color: "var(--qt-accent-ink)",
            }
          : {
              borderColor: "transparent",
              backgroundColor: "var(--qt-bg)",
              color: "var(--ink-secondary)",
            }
      }
    >
      {active ? <Check className="h-3 w-3" /> : null}
      <span>{children}</span>
    </button>
  );
}
