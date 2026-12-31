"use client";

import { useEffect, useMemo, useState } from "react";
import NumberFlow from "@number-flow/react";
import { ArrowUpRight, Check, ChevronDown, Scale, ShieldAlert, SlidersHorizontal } from "lucide-react";
import {
  SKU_QUOTA_REFERENCES,
  type OfficialRegionOffer,
  type ResetPlatformKey,
  type SkuItem,
  type SkuSummary,
  type SubscriptionQuote,
} from "@ferret/core";
import { BrandIcon } from "./BrandIcons";
import { PriceSpread } from "./PriceSpread";
import { SkuDecisionDeck } from "./SkuDecisionDeck";
import { formatAge } from "@/lib/freshness";
import { buildOutboundUrl } from "@/lib/outbound";
import { formatCny } from "@/lib/price";
import type { SkuLoadState } from "@/lib/use-sku-quotes";

interface QuoteTableProps {
  /** Has no quotes until loadState is "ready"; the summary fields are always filled in. */
  sku: SkuItem;
  loadState: SkuLoadState;
  onRetry: () => void;
  allSkus: SkuSummary[];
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

const INITIAL_MERCHANTS = 20;
/** Tags most buyers decide on, kept outside the filter panel when the SKU has them. */
const QUICK_TAGS = ["质保30天", "充自己号"];
/** Rows only show their own check time once it lags the page-wide sync by this much. */
const STALE_AFTER_MS = 6 * 60 * 60_000;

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
  loadState,
  onRetry,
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
  const [excludeBait, setExcludeBait] = useState(false);
  const [excludeFirstLogin, setExcludeFirstLogin] = useState(false);
  const [excludePassword, setExcludePassword] = useState(false);
  const [pickedTag, setPickedTag] = useState<string | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [revealed, setRevealed] = useState<{ quoteId: string } | null>(null);
  const [fullListSkuId, setFullListSkuId] = useState<string | null>(null);
  const [expandedMerchants, setExpandedMerchants] = useState<Record<string, boolean>>({});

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

  // A tag picked on another SKU may not exist here; ignore it rather than show an empty table
  const selectedTag = availableTags.some(([label]) => label === pickedTag) ? pickedTag : null;
  const toggleTag = (label: string) => setPickedTag(selectedTag === label ? null : label);
  const quickTags = availableTags.filter(([label]) => QUICK_TAGS.includes(label));
  const panelTags = availableTags.filter(([label]) => !QUICK_TAGS.includes(label));
  const panelActiveCount =
    [excludeBait, excludeFirstLogin, excludePassword].filter(Boolean).length +
    (panelTags.some(([label]) => label === selectedTag) ? 1 : 0);

  const filteredQuotes = useMemo(
    () =>
      selectedTag === null
        ? baseQuotes
        : baseQuotes.filter((q) => q.tags.some((t) => t.label === selectedTag)),
    [baseQuotes, selectedTag],
  );

  const groupedMerchants = useMemo(() => groupByMerchant(filteredQuotes), [filteredQuotes]);

  const showFullList = fullListSkuId === sku.id;
  const visibleMerchants = showFullList
    ? groupedMerchants
    : groupedMerchants.slice(0, INITIAL_MERCHANTS);
  const hiddenMerchantCount = groupedMerchants.length - INITIAL_MERCHANTS;

  const toggleMerchantExpand = (key: string) => {
    setExpandedMerchants((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const headlineQuote = filteredQuotes[0];
  // The summary already knows the lowest price, so it can show before the quotes arrive
  const headlineCny =
    headlineQuote?.landedPriceCny ??
    (loadState !== "ready" && sku.inStockCount > 0 ? sku.minLandedCny : 0);
  const currentMin =
    currency === "CNY" ? headlineCny : (headlineQuote?.usdtPrice ?? headlineCny / fxUsdCny);
  const formatKpi = (cny: number) => {
    if (currency === "USDT") return `$${(cny / fxUsdCny).toFixed(1)}`;
    return cny < 10 ? formatCny(cny) : `¥${cny.toFixed(0)}`;
  };
  const spreadPoints = useMemo(
    () =>
      sku.quotes
        .filter((q) => q.stock > 0)
        .map((q) => ({ id: q.id, price: q.landedPriceCny, merchantName: q.merchantName })),
    [sku.quotes],
  );
  const matchingIds = useMemo(() => new Set(filteredQuotes.map((q) => q.id)), [filteredQuotes]);

  // Unfold whatever hides the quote first; the effect below scrolls once its row exists
  const revealQuote = (quoteId: string) => {
    const index = groupedMerchants.findIndex(
      (g) => g.primary.id === quoteId || g.extras.some((e) => e.id === quoteId),
    );
    const group = groupedMerchants[index];
    if (!group) return;
    if (index >= INITIAL_MERCHANTS) setFullListSkuId(sku.id);
    if (group.primary.id !== quoteId) {
      const { merchantId, merchantName } = group.primary;
      setExpandedMerchants((prev) => ({
        ...prev,
        [`${sku.id}:${merchantId}:${merchantName}`]: true,
      }));
    }
    setRevealed({ quoteId });
  };
  useEffect(() => {
    if (!revealed) return;
    document
      .getElementById(`quote-${revealed.quoteId}`)
      ?.scrollIntoView({ block: "center" });
    const timer = setTimeout(() => setRevealed(null), 1800);
    return () => clearTimeout(timer);
  }, [revealed]);
  const vsOfficialPct =
    headlineCny > 0 && sku.officialCny > 0
      ? Math.round((1 - headlineCny / sku.officialCny) * 100)
      : 0;

  const quotaRef = SKU_QUOTA_REFERENCES[sku.id];

  return (
    <div className="flex min-w-0 flex-col gap-3.5">
      {/* 1. Top SKU KPI Header Card — Ant Design / Geist 14px base scale */}
      <div className="surface-card rounded-2xl px-4 py-4 sm:px-6">
        <div className="mb-3.5 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="flex flex-wrap items-center gap-2 text-[19px] font-semibold text-[var(--ink-primary)]">
              <BrandIcon brand={sku.brand} className="h-[18px] w-[18px] text-[var(--ink-secondary)]" />
              <span>{sku.name}</span>
              {(sku.filteredBaitCount ?? 0) > 0 ? (
                <span
                  className="rounded border px-1.5 py-0.5 font-num text-[11px] font-medium"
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
              className="inline-flex rounded-full border p-0.5"
              style={{
                backgroundColor: "var(--bg-surface-2)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <button
                type="button"
                onClick={() => onChangeCurrency("CNY")}
                className="rounded-full px-3 py-1 text-xs font-medium transition-colors"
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
                className="rounded-full px-3 py-1 text-xs font-medium transition-colors"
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

        <div className="grid items-end gap-x-10 gap-y-4 lg:grid-cols-[auto_minmax(0,1fr)]">
          <div>
            <div className="text-[13px] text-[var(--ink-secondary)]">最低到手价</div>
            <div
              className="font-num -my-1 text-[44px] leading-none font-semibold tracking-[-0.03em]"
              style={{ color: "var(--qt-accent-ink)" }}
            >
              {headlineCny > 0 ? (
                <>
                  <span className="mr-0.5 text-[26px] font-medium">
                    {currency === "CNY" ? "¥" : "$"}
                  </span>
                  <NumberFlow
                    value={currentMin}
                    format={{
                      minimumFractionDigits: currency === "CNY" && currentMin >= 1 ? 1 : 2,
                      maximumFractionDigits: currency === "CNY" && currentMin >= 1 ? 1 : 2,
                    }}
                  />
                </>
              ) : (
                "—"
              )}
            </div>
            <div className="flex flex-wrap gap-x-3 text-[13px] text-[var(--ink-secondary)]">
              {vsOfficialPct > 0 ? (
                <span>
                  比官方美区低{" "}
                  <span className="font-num font-semibold text-[var(--ink-primary)]">
                    {vsOfficialPct}%
                  </span>
                </span>
              ) : vsOfficialPct < 0 ? (
                <span className="text-[var(--status-warn)]">
                  比官方美区贵 {Math.abs(vsOfficialPct)}%
                </span>
              ) : headlineCny > 0 && sku.officialCny > 0 ? (
                <span>与官方美区接近</span>
              ) : null}
              {sku.lowRegionNote ? (
                <span className="text-[var(--ink-muted)]">{sku.lowRegionNote}</span>
              ) : null}
            </div>
          </div>

          {loadState === "ready" ? (
            <PriceSpread
              points={spreadPoints}
              matchingIds={matchingIds}
              medianCny={sku.medianLandedCny}
              officialCny={sku.officialCny}
              format={formatKpi}
              onPick={revealQuote}
            />
          ) : sku.inStockCount >= 3 ? (
            // Same height as the axis, so the list below does not jump when it appears
            <div className="h-[76px]" />
          ) : null}
        </div>

        {/* Restrained 1-line Official Quota Reference (for key subscription tiers) */}
        {quotaRef || sku.resetPlatformRef ? (
          <div
            className="mt-3.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t pt-3 text-[13px]"
            style={{ borderColor: "var(--border-subtle)" }}
          >
            {quotaRef ? (
              <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[var(--ink-secondary)]">
                <span className="text-[var(--ink-muted)]">官方额度参考</span>
                {quotaRef.pills.map((pill) => (
                  <span key={pill} className="font-num">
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
      <div className="quote-table-scope overflow-hidden rounded-2xl">
        <div className="flex flex-col gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex flex-wrap items-center gap-1.5">
            <h2 className="mr-auto text-[15px] font-semibold text-[var(--ink-primary)]">
              <span className="font-num">
                {loadState === "ready" ? filteredQuotes.length : sku.quotesCount}
              </span>{" "}
              条报价
              {loadState === "ready" && filteredQuotes.length < sku.quotesCount ? (
                <span className="font-num ml-2 text-[13px] font-normal text-[var(--ink-muted)]">
                  共 {sku.quotesCount} 条
                </span>
              ) : null}
            </h2>
            <div className="order-last flex w-full flex-wrap gap-1.5 sm:order-none sm:w-auto">
              <FilterChip active={onlyInStock} onClick={() => setOnlyInStock((v) => !v)}>
                只看有货
              </FilterChip>
              {quickTags.map(([label]) => (
                <FilterChip
                  key={label}
                  active={selectedTag === label}
                  onClick={() => toggleTag(label)}
                >
                  {label.replace(/(\d+)/, " $1 ")}
                </FilterChip>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setFiltersOpen((v) => !v)}
              aria-expanded={filtersOpen}
              aria-controls="quote-filters"
              className="inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-surface-2)] hover:text-[var(--ink-primary)]"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>筛选</span>
              {panelActiveCount > 0 ? (
                <span className="font-num text-[var(--qt-accent-ink)]">{panelActiveCount}</span>
              ) : null}
            </button>
          </div>

          {filtersOpen ? (
            <div
              id="quote-filters"
              className="flex flex-wrap gap-1.5 border-t pt-3"
              style={{ borderColor: "var(--qt-border)" }}
            >
              <FilterChip active={excludeBait} onClick={() => setExcludeBait((v) => !v)}>
                过滤低价引流
              </FilterChip>
              <FilterChip active={excludeFirstLogin} onClick={() => setExcludeFirstLogin((v) => !v)}>
                排除仅保首登
              </FilterChip>
              <FilterChip active={excludePassword} onClick={() => setExcludePassword((v) => !v)}>
                排除需交密码
              </FilterChip>
              {panelTags.map(([label, count]) => (
                <FilterChip
                  key={label}
                  active={selectedTag === label}
                  onClick={() => toggleTag(label)}
                >
                  {label} <span className="font-num opacity-60">{count}</span>
                </FilterChip>
              ))}
            </div>
          ) : null}
        </div>

        <div
          className="hidden grid-cols-[30px_160px_minmax(0,1fr)_96px_122px_128px] items-center gap-3.5 border-b px-6 pb-2.5 text-xs text-[var(--ink-muted)] lg:grid"
          style={{ borderColor: "var(--qt-border)" }}
        >
          <span className="text-center">#</span>
          <span>店铺</span>
          <span>商品原标题与服务条款</span>
          <span>库存</span>
          <span className="text-right">{currency === "CNY" ? "真实到手价" : "USDT 折算"}</span>
          <span className="text-right">对比 / 直达</span>
        </div>

        {loadState === "loading" ? (
          <QuoteSkeleton />
        ) : loadState === "failed" ? (
          <div className="flex flex-col items-center justify-center gap-3 px-6 py-12 text-center">
            <p className="text-[13px] text-[var(--ink-secondary)]">报价没有加载出来，请检查网络后重试。</p>
            <button
              type="button"
              onClick={onRetry}
              className="cta-primary h-9 rounded-full px-4 text-[13px] font-medium"
            >
              重新加载
            </button>
          </div>
        ) : filteredQuotes.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
            <ShieldAlert className="h-5 w-5 text-[var(--ink-muted)]" />
            <p className="text-[13px] text-[var(--ink-secondary)]">
              当前筛选条件下没有报价，取消上方的筛选即可查看全部。
            </p>
          </div>
        ) : (
          <div className="divide-y" style={{ borderColor: "var(--qt-border)" }}>
            {visibleMerchants.map(({ primary: q, extras }, index) => {
              const isTop = index === 0;
              const groupKey = `${sku.id}:${q.merchantId}:${q.merchantName}`;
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
                const verifiedAt =
                  rowQuote.verifiedAt ??
                  new Date(
                    Date.parse(generatedAt) - rowQuote.verifiedMinutesAgo * 60_000,
                  ).toISOString();
                const isStale =
                  Date.parse(generatedAt) - Date.parse(verifiedAt) > STALE_AFTER_MS;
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
                    id={`quote-${rowQuote.id}`}
                    className={`group relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 px-4 py-3 transition-colors hover:bg-[var(--qt-row-hover)] sm:px-6 lg:gap-3.5 lg:py-3.5 lg:grid-cols-[30px_160px_minmax(0,1fr)_96px_122px_128px] ${
                      isSubRow ? "border-t" : ""
                    } ${revealed?.quoteId === rowQuote.id ? "row-reveal" : ""}`}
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
                          className="font-num text-[13px] font-medium"
                          style={{
                            color: highlightTop ? "var(--qt-accent-ink)" : "var(--ink-muted)",
                          }}
                        >
                          {rowRank}
                        </span>
                      ) : (
                        <span className="font-num text-[11px] text-[var(--ink-muted)] opacity-50">
                          └
                        </span>
                      )}
                    </div>

                    <div className="order-1 min-w-0 lg:order-none">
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
                          <div className="font-num mt-0.5 hidden truncate text-xs text-[var(--ink-muted)] lg:block">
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
                    <div className="contents lg:block lg:min-w-0">
                      <div className="order-3 col-span-2 line-clamp-2 text-sm leading-snug text-[var(--ink-primary)] lg:line-clamp-none">
                        {rowQuote.title}
                      </div>
                      <div className="order-4 flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1 text-xs lg:mt-1.5 lg:order-none">
                        <span className="lg:hidden">
                          <StockLabel stock={rowQuote.stock} />
                        </span>
                        {isStale ? (
                          <span className="font-num text-[var(--status-warn)] lg:hidden">
                            {formatAge(verifiedAt, now)}核验
                          </span>
                        ) : null}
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
                        {infoTags.map((tag) => (
                          <span
                            key={tag.code}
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
                        ))}

                        {!isSubRow && extras.length > 0 ? (
                          <button
                            type="button"
                            onClick={() => toggleMerchantExpand(groupKey)}
                            className="inline-flex items-center gap-0.5 py-0.5 text-xs text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink-primary)]"
                          >
                            <span>
                              {isExpanded
                                ? `收起 ${extras.length} 款同店`
                                : `另有 ${extras.length} 款同店`}
                              {!isExpanded ? (
                                <span className="font-num hidden lg:inline">
                                  {" "}
                                  ¥{extraMin.toFixed(2)}
                                  {extraMax > extraMin ? `–${extraMax.toFixed(2)}` : ""}
                                </span>
                              ) : null}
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

                    <div className="hidden text-[13px] lg:block">
                      <StockLabel stock={rowQuote.stock} />
                      {isStale ? (
                        <div className="font-num mt-0.5 text-xs text-[var(--status-warn)]">
                          {formatAge(verifiedAt, now)}核验
                        </div>
                      ) : null}
                    </div>

                    <div className="order-2 text-right lg:order-none">
                      <div
                        className="font-num text-[19px] leading-tight font-semibold"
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
                      <div className="font-num mt-0.5 hidden text-xs text-[var(--ink-muted)] lg:block">
                        {currency === "CNY"
                          ? feePct > 0
                            ? `标¥${rowQuote.rawPriceCny}+${feePct}%`
                            : `标¥${rowQuote.rawPriceCny} · 0费`
                          : "USDT 折算"}
                      </div>
                    </div>

                    <div className="order-5 flex items-center justify-end gap-1 self-end lg:order-none lg:self-auto">
                      <button
                        type="button"
                        onClick={() => onToggleCompare(rowQuote, sku.name)}
                        title={isPinned ? "移出对比" : "加入对比"}
                        aria-label={isPinned ? "移出对比" : "加入对比"}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-transparent transition-colors hover:bg-[var(--bg-surface-3)] hover:text-[var(--ink-primary)] lg:h-8 lg:w-8"
                        style={
                          isPinned
                            ? {
                                borderColor: "var(--qt-accent-border)",
                                backgroundColor: "var(--qt-accent-soft)",
                                color: "var(--qt-accent-ink)",
                              }
                            : { color: "var(--ink-muted)" }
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
                        className={`inline-flex h-9 items-center gap-1 rounded-full px-3.5 text-[13px] font-medium whitespace-nowrap transition-colors lg:h-8 ${
                          highlightTop
                            ? "cta-primary"
                            : "bg-[var(--bg-surface-2)] text-[var(--ink-primary)] group-hover:bg-[var(--bg-surface-3)]"
                        }`}
                      >
                        <span>
                          查看<span className="hidden lg:inline">商品</span>
                        </span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </a>
                    </div>
                  </div>
                );
              };

              return (
                <div key={groupKey} style={{ borderColor: "var(--qt-border)" }}>
                  {renderRow(q, index + 1, isTop, false)}
                  {isExpanded ? extras.map((ex) => renderRow(ex, null, false, true)) : null}
                </div>
              );
            })}
            {hiddenMerchantCount > 0 ? (
              <button
                type="button"
                onClick={() => setFullListSkuId(showFullList ? null : sku.id)}
                className="flex h-13 w-full items-center justify-center gap-1.5 border-t text-[13px] font-medium text-[var(--ink-secondary)] transition-colors hover:bg-[var(--qt-row-hover)] hover:text-[var(--ink-primary)]"
                style={{ borderColor: "var(--qt-border)" }}
              >
                <span>
                  {showFullList
                    ? `收起，只看前 ${INITIAL_MERCHANTS} 家`
                    : `展开其余 ${hiddenMerchantCount} 家店铺`}
                </span>
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform ${showFullList ? "rotate-180" : ""}`}
                />
              </button>
            ) : null}
          </div>
        )}
      </div>

      {/* 5. Bottom Decision Deck: 30d Chart + Snapshot + Embedded Official Regions + Spec Buying Guide */}
      {loadState === "ready" ? (
        <SkuDecisionDeck
          sku={sku}
          allSkus={allSkus}
          regions={regions}
          currency={currency}
          fxUsdCny={fxUsdCny}
          onSelectSku={onSelectSku}
        />
      ) : null}
    </div>
  );
}

/** Row-height placeholders, so the page keeps its length while quotes load. */
function QuoteSkeleton() {
  return (
    <div role="status" aria-label="正在加载报价" className="divide-y">
      {Array.from({ length: 8 }, (_, i) => (
        <div
          key={i}
          className="flex h-[118px] animate-pulse items-center gap-6 px-4 sm:px-6 lg:h-[74px]"
          style={{ borderColor: "var(--qt-border)" }}
        >
          <span className="h-3.5 w-24 rounded bg-[var(--bg-surface-3)] lg:w-32" />
          <span className="h-3.5 flex-1 rounded bg-[var(--bg-surface-2)]" />
          <span className="h-3.5 w-16 rounded bg-[var(--bg-surface-3)]" />
        </div>
      ))}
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
      aria-pressed={active}
      className="inline-flex h-8 items-center gap-1 rounded-full border px-3 text-[13px] transition-colors hover:border-[var(--border-strong)]"
      style={
        active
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
      {active ? <Check className="h-3 w-3" /> : null}
      <span>{children}</span>
    </button>
  );
}

/** Text stays neutral; only the dot carries the stock state. */
function StockLabel({ stock }: { stock: number }) {
  return (
    <span
      className="font-num inline-flex items-center gap-1.5 whitespace-nowrap"
      style={{ color: stock < 10 ? "var(--qt-stock-low-ink)" : "var(--qt-stock-ink)" }}
    >
      <span
        className="h-1.5 w-1.5 rounded-full"
        style={{
          backgroundColor:
            stock <= 0
              ? "var(--qt-stock-dot-out)"
              : stock < 10
                ? "var(--qt-stock-dot-low)"
                : "var(--qt-stock-dot-ok)",
        }}
      />
      {stock <= 0 ? "暂缺货" : `库存 ${stock}`}
    </span>
  );
}
