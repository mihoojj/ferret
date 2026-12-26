"use client";

import { useMemo, useState } from "react";
import NumberFlow from "@number-flow/react";
import { ArrowUpRight, Check, Scale, ShieldAlert } from "lucide-react";
import {
  SKU_QUOTA_REFERENCES,
  type OfficialRegionOffer,
  type ResetPlatformKey,
  type SkuItem,
  type SubscriptionQuote,
} from "@ferret/core";
import { BrandIcon } from "./BrandIcons";
import { SkuDecisionDeck } from "./SkuDecisionDeck";

interface QuoteTableProps {
  sku: SkuItem;
  allSkus: SkuItem[];
  regions: OfficialRegionOffer[];
  fxUsdCny: number;
  currency: "CNY" | "USDT";
  onChangeCurrency: (next: "CNY" | "USDT") => void;
  compareIds: string[];
  onToggleCompare: (quote: SubscriptionQuote, skuName: string) => void;
  onSelectSku: (skuId: string) => void;
  onJumpReset: (platform: ResetPlatformKey) => void;
  onOpenRelays: () => void;
  onOpenSubmit: () => void;
}

const RESET_BANNER_COPY: Record<ResetPlatformKey, string> = {
  codex: "OpenAI Codex 近 90 天已记录多次官方额度重置与重置卡发放",
  claude: "Anthropic Claude 官方 Pro / Max / Claude Code 额度重置实时追踪中",
  antigravity: "Google Antigravity 官方账号每周配额刷新与补偿动态追踪中",
  grok: "xAI Grok Bot / SuperGrok 限额刷新动态实时追踪中",
};

export function QuoteTable({
  sku,
  allSkus,
  regions,
  fxUsdCny,
  currency,
  onChangeCurrency,
  compareIds,
  onToggleCompare,
  onSelectSku,
  onJumpReset,
  onOpenRelays,
  onOpenSubmit,
}: QuoteTableProps) {
  const [onlyInStock, setOnlyInStock] = useState(true);
  const [excludeFirstLogin, setExcludeFirstLogin] = useState(false);
  const [excludePassword, setExcludePassword] = useState(false);
  const [selectedTag, setSelectedTag] = useState<string>("all");
  const [showAllTags, setShowAllTags] = useState(false);

  const availableTags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const q of sku.quotes) {
      for (const t of q.tags) {
        counts.set(t.label, (counts.get(t.label) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [sku]);

  const visibleTags = showAllTags ? availableTags : availableTags.slice(0, 9);
  const hiddenTagCount = Math.max(0, availableTags.length - 9);

  const filteredQuotes = useMemo(() => {
    return sku.quotes.filter((q) => {
      if (onlyInStock && q.stock <= 0) return false;
      if (excludeFirstLogin && q.firstLoginOnly) return false;
      if (excludePassword && q.requiresPassword) return false;
      if (selectedTag !== "all" && !q.tags.some((t) => t.label === selectedTag)) return false;
      return true;
    });
  }, [sku.quotes, onlyInStock, excludeFirstLogin, excludePassword, selectedTag]);

  const currentMin =
    filteredQuotes.length > 0
      ? currency === "CNY"
        ? filteredQuotes[0]!.landedPriceCny
        : filteredQuotes[0]!.usdtPrice
      : 0;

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
            <div className="text-xs text-[var(--ink-muted)]">最低到手价</div>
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
              ¥{sku.medianLandedCny.toFixed(0)}
            </div>
          </div>

          <div>
            <div className="text-xs text-[var(--ink-muted)]">最高报价</div>
            <div className="font-mono-num mt-1 text-[16px] leading-tight font-medium text-[var(--ink-primary)]">
              ¥{sku.maxLandedCny.toFixed(0)}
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
        {quotaRef ? (
          <div
            className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-xs"
            style={{ borderColor: "var(--border-subtle)" }}
          >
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
            <button
              type="button"
              onClick={onOpenRelays}
              className="text-xs font-medium hover:underline"
              style={{ color: "var(--brand-glow)" }}
            >
              对比中转 API ›
            </button>
          </div>
        ) : null}
      </div>

      {/* 2. Contextual Reset Monitor Strip */}
      {sku.resetPlatformRef ? (
        <div
          className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border px-4 py-2.5 text-[13px]"
          style={{
            backgroundColor: "var(--bg-surface-1)",
            borderColor: "var(--border-subtle)",
            color: "var(--ink-secondary)",
          }}
        >
          <span className="flex items-center gap-2">
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: "var(--status-ok)" }}
            />
            <span>
              <strong className="font-medium text-[var(--ink-primary)]">重置动态：</strong>
              {RESET_BANNER_COPY[sku.resetPlatformRef]}
            </span>
          </span>
          <button
            type="button"
            onClick={() => onJumpReset(sku.resetPlatformRef!)}
            className="text-[12.5px] font-medium hover:underline"
            style={{ color: "var(--brand-glow)" }}
          >
            查看 90 天重置日历 ›
          </button>
        </div>
      ) : null}

      {/* 3. Isolated Sponsor Slot */}
      <div
        className="overflow-hidden rounded-[11px] border"
        style={{
          backgroundColor: "var(--bg-surface-1)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div
          className="flex items-center justify-between border-b px-4 py-1.5 text-xs text-[var(--ink-muted)]"
          style={{
            backgroundColor: "var(--bg-surface-2)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <span>赞助位 · 商业化预留（与下方自然排序严格隔离）</span>
          <button
            type="button"
            onClick={onOpenSubmit}
            className="hover:text-[var(--ink-primary)]"
          >
            自助投放 ↗
          </button>
        </div>
        <div className="grid grid-cols-[24px_124px_minmax(0,1fr)_auto_auto] items-center gap-3 px-4 py-2.5 text-[13px]">
          <span
            className="inline-flex h-6 w-6 items-center justify-center rounded text-[11px] font-semibold"
            style={{
              backgroundColor: "var(--brand-tint)",
              color: "var(--brand-glow)",
            }}
          >
            荐
          </span>
          <span className="truncate font-medium text-[var(--ink-primary)]">南山家宽 ISP</span>
          <span className="hidden truncate text-[12.5px] text-[var(--ink-secondary)] md:block">
            真实住宅独享纯净节点 · AI 不降智不封号 · 适合主力订阅环境
          </span>
          <span className="font-mono-num text-right text-[13.5px] font-semibold text-[var(--ink-primary)]">
            ¥88.0<span className="text-[11px] font-normal text-[var(--ink-muted)]"> / 月</span>
          </span>
          <button
            type="button"
            onClick={onOpenSubmit}
            className="h-7 rounded-[6px] border px-2.5 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--border-strong)]"
            style={{
              backgroundColor: "var(--bg-surface-2)",
              borderColor: "var(--border-subtle)",
            }}
          >
            了解详情 ↗
          </button>
        </div>
      </div>

      {/* 4. Quote Table — Rich 26-Tag Taxonomy + Clean Dot-Separated Row Metadata */}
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
            <div className="flex flex-wrap items-center gap-1.5">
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

        {filteredQuotes.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
            <ShieldAlert className="h-5 w-5 text-[var(--ink-muted)]" />
            <p className="text-[13px] text-[var(--ink-secondary)]">
              当前筛选条件下暂无符合报价，点击上方标签重置即可查看全部。
            </p>
          </div>
        ) : (
          <div className="divide-y" style={{ borderColor: "var(--qt-border)" }}>
            {filteredQuotes.map((q, index) => {
              const isTop = index === 0;
              const isPinned = compareIds.includes(q.id);
              const feePct = Math.round(q.paymentFeeRate * 100);
              const displayPrice = currency === "CNY" ? q.landedPriceCny : q.usdtPrice;

              const alertTags = q.tags.filter((t) => t.tone === "risk" || t.tone === "warn");
              const infoTags = q.tags.filter((t) => t.tone === "safe" || t.tone === "neutral");

              return (
                <div
                  key={q.id}
                  className="relative grid grid-cols-1 gap-3 px-4 py-3.5 transition-colors hover:bg-[var(--qt-row-hover)] sm:px-5 lg:grid-cols-[30px_150px_minmax(0,1fr)_116px_122px_128px] lg:items-center"
                  style={{
                    backgroundColor: isTop ? "var(--qt-row-best-bg)" : undefined,
                    borderColor: "var(--qt-border)",
                  }}
                >
                  {isTop ? (
                    <span
                      className="absolute top-0 bottom-0 left-0 w-[2px]"
                      style={{ backgroundColor: "var(--qt-accent)" }}
                    />
                  ) : null}

                  <div className="hidden text-center lg:block">
                    <span
                      className="font-mono-num text-[13px] font-medium"
                      style={{ color: isTop ? "var(--qt-accent-ink)" : "var(--ink-muted)" }}
                    >
                      {index + 1}
                    </span>
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-sm font-medium text-[var(--ink-primary)]">
                        {q.merchantName}
                      </span>
                      {q.dataOrigin === "demo" ? (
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
                      {q.merchantSales > 0
                        ? `销量 ${
                            q.merchantSales >= 10000
                              ? `${(q.merchantSales / 10000).toFixed(1)}万`
                              : q.merchantSales.toLocaleString()
                          } · `
                        : ""}
                      {q.merchantPlatform}
                    </div>
                  </div>

                  {/* Clean row title + restrained dot-separated info tags + highlighted risk badges */}
                  <div className="min-w-0">
                    <div className="text-sm leading-snug font-normal text-[var(--ink-primary)]">
                      {q.title}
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
                          {i > 0 ? <span className="text-[var(--ink-muted)] opacity-45">·</span> : null}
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
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs lg:block">
                    <div
                      className="font-mono-num inline-flex items-center gap-1.5 text-[13px]"
                      style={{
                        color:
                          q.stock === 0 || q.stock < 10
                            ? "var(--qt-stock-low-ink)"
                            : "var(--qt-stock-ink)",
                      }}
                    >
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{
                          backgroundColor:
                            q.stock === 0
                              ? "var(--qt-stock-dot-out)"
                              : q.stock < 10
                                ? "var(--qt-stock-dot-low)"
                                : "var(--qt-stock-dot-ok)",
                        }}
                      />
                      <span>{q.stock === 0 ? "暂缺货" : `库存 ${q.stock}`}</span>
                    </div>
                    <div className="font-mono-num text-xs text-[var(--ink-muted)] lg:mt-0.5">
                      {q.verifiedMinutesAgo} 分钟前
                    </div>
                  </div>

                  <div className="flex items-baseline justify-between lg:block lg:text-right">
                    <div
                      className="font-mono-num text-base font-semibold"
                      style={{
                        color: isTop ? "var(--qt-accent-ink)" : "var(--ink-primary)",
                      }}
                    >
                      <span>{currency === "CNY" ? "¥" : "$"}</span>
                      <NumberFlow
                        value={displayPrice}
                        format={{
                          minimumFractionDigits: currency === "CNY" ? 1 : 2,
                          maximumFractionDigits: currency === "CNY" ? 1 : 2,
                        }}
                      />
                    </div>
                    <div className="font-mono-num mt-0.5 text-xs text-[var(--ink-muted)]">
                      {currency === "CNY"
                        ? feePct > 0
                          ? `标¥${q.rawPriceCny}+${feePct}%`
                          : `标¥${q.rawPriceCny} · 0费`
                        : "USDT 折算"}
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => onToggleCompare(q, sku.name)}
                      title={isPinned ? "移出右侧 PK 抽屉" : "加入右侧 PK 抽屉"}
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
                      href={q.merchantUrl}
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
