"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowRight, ArrowUpRight, Heart, Search, ShieldCheck, Store } from "lucide-react";
import type {
  CatalogSummarySlice,
  MerchantDirectoryEntry,
  MerchantDirectorySlice,
  MerchantGrade,
  SkuForm,
  SkuItem,
} from "@ferret/core";
import { BrandIcon } from "./BrandIcons";
import { buildOutboundUrl } from "@/lib/outbound";

export type PrimaryViewMode = "catalog" | "detail" | "merchants";

interface CatalogOverviewProps {
  summary: CatalogSummarySlice;
  skus: SkuItem[];
  merchants: MerchantDirectorySlice;
  viewMode: PrimaryViewMode;
  onChangeViewMode: (next: PrimaryViewMode) => void;
  brandFilter: string; // "all" | "gpt" | "claude" | "gemini" | "coding" | "grok" | "infra"
  onChangeBrandFilter: (next: string) => void;
  onSelectSku: (skuId: string) => void;
  activeSkuName?: string;
  activeSkuQuotesCount?: number;
}

const BRAND_PILLS: Array<{ key: string; label: string }> = [
  { key: "all", label: "全部平台" },
  { key: "gpt", label: "ChatGPT / Codex" },
  { key: "claude", label: "Claude" },
  { key: "gemini", label: "Gemini / 反重力" },
  { key: "coding", label: "Cursor & 编程" },
  { key: "grok", label: "Grok" },
  { key: "infra", label: "创作与配套" },
];

const FORM_PILLS: Array<{ key: "all" | SkuForm; label: string }> = [
  { key: "all", label: "全部形态" },
  { key: "direct", label: "直充·订阅" },
  { key: "account", label: "独享成品号" },
  { key: "shared", label: "共享·拼车" },
  { key: "cdk", label: "CDK·点数" },
  { key: "tool", label: "邮箱·配套" },
];

const FORM_LABEL: Record<SkuForm, string> = {
  direct: "直充",
  account: "成品号",
  shared: "拼车",
  cdk: "CDK",
  tool: "配套",
};

export function GradeBadge({ grade }: { grade?: MerchantGrade }) {
  if (!grade) return null;
  const style =
    grade === "A"
      ? {
          backgroundColor: "var(--qt-tag-safe-bg)",
          color: "var(--qt-tag-safe-ink)",
          borderColor: "var(--qt-tag-safe-border)",
        }
      : grade === "B"
        ? {
            backgroundColor: "rgba(255,255,255,0.08)",
            color: "var(--ink-primary)",
            borderColor: "var(--border-strong)",
          }
        : grade === "C"
          ? {
              backgroundColor: "var(--qt-tag-neutral-bg)",
              color: "var(--ink-secondary)",
              borderColor: "var(--border-subtle)",
            }
          : {
              backgroundColor: "var(--qt-tag-warn-bg)",
              color: "var(--qt-tag-warn-ink)",
              borderColor: "var(--qt-tag-warn-border)",
            };

  return (
    <span
      className="inline-flex h-[18px] min-w-[20px] shrink-0 items-center justify-center rounded border px-1 font-mono-num text-[10.5px] font-bold"
      style={style}
      title={`${grade} 级店铺（按公开商品数、在线率与引流占比自动计算，非担保）`}
    >
      {grade}
    </span>
  );
}

export function CatalogOverview({
  summary,
  skus,
  merchants,
  viewMode,
  onChangeViewMode,
  brandFilter,
  onChangeBrandFilter,
  onSelectSku,
  activeSkuQuotesCount = 0,
}: CatalogOverviewProps) {
  const [formFilter, setFormFilter] = useState<"all" | SkuForm>("all");
  const [gradeFilter, setGradeFilter] = useState<"all" | MerchantGrade>("all");
  const [filterBait, setFilterBait] = useState(true);
  const [onlyInStock, setOnlyInStock] = useState(true);
  const [hideGradeD, setHideGradeD] = useState(true);
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [favoriteShops, setFavoriteShops] = useState<string[]>([]);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("ferret_fav_shops");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setFavoriteShops(parsed.map(String));
      }
    } catch {
      // ignore
    }
  }, []);

  const toggleFavorite = (merchantId: string) => {
    setFavoriteShops((prev) => {
      const next = prev.includes(merchantId)
        ? prev.filter((id) => id !== merchantId)
        : [...prev, merchantId];
      try {
        window.localStorage.setItem("ferret_fav_shops", JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredSkus = useMemo(() => {
    return skus
      .filter((s) => {
        if (brandFilter !== "all") {
          const group = s.categoryGroup === "creative" ? "infra" : s.categoryGroup;
          if (group !== brandFilter) return false;
        }
        const form = s.form ?? "direct";
        if (formFilter !== "all" && form !== formFilter) return false;
        if (onlyInStock && s.inStockCount <= 0) return false;
        if (hideGradeD && s.lowestMerchantGrade === "D" && s.inStockCount <= 0) return false;
        if (normalizedQuery) {
          const hay = `${s.name} ${s.shortName} ${s.subtitle} ${s.brandName} ${s.lowestMerchantName || ""} ${s.lowestQuoteTitle || ""}`.toLowerCase();
          if (!hay.includes(normalizedQuery)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        // In-stock live SKUs with more channels rise cleanly to the top
        if (a.inStockCount > 0 !== b.inStockCount > 0) return b.inStockCount - a.inStockCount;
        return b.inStockCount - a.inStockCount || b.quotesCount - a.quotesCount;
      });
  }, [skus, brandFilter, formFilter, onlyInStock, hideGradeD, normalizedQuery]);

  const filteredMerchants = useMemo(() => {
    return merchants.items.filter((m) => {
      if (gradeFilter !== "all" && m.grade !== gradeFilter) return false;
      if (onlyFavorites && !favoriteShops.includes(m.id)) return false;
      if (normalizedQuery) {
        const hay = `${m.name} ${m.platform} ${m.categories.join(" ")} ${m.note || ""}`.toLowerCase();
        if (!hay.includes(normalizedQuery)) return false;
      }
      return true;
    });
  }, [merchants.items, gradeFilter, onlyFavorites, favoriteShops, normalizedQuery]);

  const totalQuotes = summary.totalQuotesCount ?? skus.reduce((acc, s) => acc + s.quotesCount, 0);
  const totalBait =
    summary.filteredBaitTotal ?? skus.reduce((acc, s) => acc + (s.filteredBaitCount ?? 0), 0);
  const liveSkuCount = skus.filter((s) => s.quotesCount > 0).length;

  return (
    <div className="flex flex-col gap-3.5">
      {/* Top Telemetry + 3-View Mode Bar */}
      <div
        className="rounded-xl border px-4 py-3.5 sm:px-5"
        style={{
          backgroundColor: "var(--bg-surface-1)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3" style={{ borderColor: "var(--border-subtle)" }}>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium text-[var(--ink-primary)]">
              <span className="pulse-ok h-1.5 w-1.5 rounded-full" style={{ backgroundColor: "var(--status-ok)" }} />
              实时直连货源雷达
            </span>
            <span className="text-[var(--ink-muted)]">
              直连真店 <strong className="font-mono-num text-[14px] text-[var(--ink-primary)]">{merchants.totalMerchants}</strong> 家
            </span>
            <span className="text-[var(--ink-muted)]">
              实时报价 <strong className="font-mono-num text-[14px] text-[var(--ink-primary)]">{totalQuotes.toLocaleString()}</strong> 条
            </span>
            <span className="text-[var(--ink-muted)]">
              在售品类 <strong className="font-mono-num text-[14px] text-[var(--ink-primary)]">{liveSkuCount}</strong>/{skus.length} 款
            </span>
            <span className="text-[var(--ink-muted)]">
              已滤引流 <strong className="font-mono-num text-[14px]" style={{ color: "var(--brand-glow)" }}>{totalBait}</strong> 条
            </span>
          </div>
          <span className="text-[11.5px] text-[var(--ink-muted)]">
            0 虚拟种子 · 全网直连每 6 小时自动同步
          </span>
        </div>

        {/* View Switcher + Instant Search */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5">
          <div
            className="inline-flex rounded-[9px] border p-1"
            style={{
              backgroundColor: "var(--bg-canvas)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <button
              type="button"
              onClick={() => onChangeViewMode("catalog")}
              className="inline-flex items-center gap-1.5 rounded-[6px] px-3 py-1.5 text-[13px] transition-colors"
              style={
                viewMode === "catalog"
                  ? {
                      backgroundColor: "var(--bg-surface-3)",
                      color: "var(--ink-primary)",
                      fontWeight: 600,
                    }
                  : { color: "var(--ink-secondary)" }
              }
            >
              <span>标准商品总表</span>
              <span
                className="rounded px-1.5 py-0.5 font-mono-num text-[11px]"
                style={
                  viewMode === "catalog"
                    ? { backgroundColor: "var(--qt-accent-soft)", color: "var(--qt-accent-ink)" }
                    : { backgroundColor: "var(--bg-surface-2)", color: "var(--ink-muted)" }
                }
              >
                {liveSkuCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onChangeViewMode("detail")}
              className="inline-flex items-center gap-1.5 rounded-[6px] px-3 py-1.5 text-[13px] transition-colors"
              style={
                viewMode === "detail"
                  ? {
                      backgroundColor: "var(--bg-surface-3)",
                      color: "var(--ink-primary)",
                      fontWeight: 600,
                    }
                  : { color: "var(--ink-secondary)" }
              }
            >
              <span>单品比价明细</span>
              {activeSkuQuotesCount > 0 ? (
                <span
                  className="rounded px-1.5 py-0.5 font-mono-num text-[11px]"
                  style={
                    viewMode === "detail"
                      ? { backgroundColor: "var(--qt-accent-soft)", color: "var(--qt-accent-ink)" }
                      : { backgroundColor: "var(--bg-surface-2)", color: "var(--ink-muted)" }
                  }
                >
                  {activeSkuQuotesCount}
                </span>
              ) : null}
            </button>

            <button
              type="button"
              onClick={() => onChangeViewMode("merchants")}
              className="inline-flex items-center gap-1.5 rounded-[6px] px-3 py-1.5 text-[13px] transition-colors"
              style={
                viewMode === "merchants"
                  ? {
                      backgroundColor: "var(--bg-surface-3)",
                      color: "var(--ink-primary)",
                      fontWeight: 600,
                    }
                  : { color: "var(--ink-secondary)" }
              }
            >
              <Store className="h-3.5 w-3.5" />
              <span>卡网店铺黄页</span>
              <span
                className="rounded px-1.5 py-0.5 font-mono-num text-[11px]"
                style={
                  viewMode === "merchants"
                    ? { backgroundColor: "var(--qt-accent-soft)", color: "var(--qt-accent-ink)" }
                    : { backgroundColor: "var(--bg-surface-2)", color: "var(--ink-muted)" }
                }
              >
                {merchants.totalMerchants}
              </span>
            </button>
          </div>

          {viewMode !== "detail" ? (
            <div
              className="flex min-w-[230px] flex-1 items-center gap-2 rounded-lg border px-3 py-1.5 sm:max-w-[300px]"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <Search className="h-3.5 w-3.5 shrink-0 text-[var(--ink-muted)]" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  viewMode === "catalog"
                    ? "搜品类、形态或店铺名（如 Pro / CDK）..."
                    : "搜店铺名、平台或主营品类..."
                }
                className="w-full bg-transparent text-[13px] text-[var(--ink-primary)] outline-none placeholder:text-[var(--ink-muted)]"
              />
            </div>
          ) : null}
        </div>
      </div>

      {/* VIEW 1: Standard Catalog Overview Table */}
      {viewMode === "catalog" ? (
        <>
          <div
            className="flex flex-col gap-2.5 rounded-xl border px-4 py-3"
            style={{
              backgroundColor: "var(--bg-surface-1)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="min-w-[56px] text-xs text-[var(--ink-muted)]">平台分类</span>
              {BRAND_PILLS.map((p) => {
                const active = brandFilter === p.key;
                return (
                  <button
                    key={p.key}
                    type="button"
                    onClick={() => onChangeBrandFilter(p.key)}
                    className="rounded-md border px-2.5 py-1 text-xs transition-colors"
                    style={
                      active
                        ? {
                            backgroundColor: "var(--bg-surface-2)",
                            borderColor: "var(--border-strong)",
                            color: "var(--ink-primary)",
                            fontWeight: 600,
                          }
                        : {
                            backgroundColor: "transparent",
                            borderColor: "transparent",
                            color: "var(--ink-secondary)",
                          }
                    }
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="min-w-[56px] text-xs text-[var(--ink-muted)]">商品形态</span>
              {FORM_PILLS.map((p) => {
                const active = formFilter === p.key;
                return (
                  <button
                    key={p.key}
                    type="button"
                    onClick={() => setFormFilter(p.key)}
                    className="rounded-md border px-2.5 py-1 text-xs transition-colors"
                    style={
                      active
                        ? {
                            backgroundColor: "var(--bg-surface-2)",
                            borderColor: "var(--border-strong)",
                            color: "var(--ink-primary)",
                            fontWeight: 600,
                          }
                        : {
                            backgroundColor: "transparent",
                            borderColor: "transparent",
                            color: "var(--ink-secondary)",
                          }
                    }
                  >
                    {p.label}
                  </button>
                );
              })}

              <span className="mx-1 hidden h-3.5 w-px sm:inline-block" style={{ backgroundColor: "var(--border-subtle)" }} />

              <TogglePill
                active={filterBait}
                onClick={() => setFilterBait((v) => !v)}
                label="过滤低价引流"
              />
              <TogglePill
                active={onlyInStock}
                onClick={() => setOnlyInStock((v) => !v)}
                label="只看有货"
              />
              <TogglePill
                active={hideGradeD}
                onClick={() => setHideGradeD((v) => !v)}
                label="隐藏 D 级店"
              />
            </div>
          </div>

          <div
            className="overflow-x-auto rounded-xl border"
            style={{
              backgroundColor: "var(--qt-bg)",
              borderColor: "var(--qt-border)",
            }}
          >
            <table className="w-full min-w-[820px] border-collapse text-left">
              <thead>
                <tr
                  className="border-b text-xs font-medium text-[var(--ink-muted)]"
                  style={{
                    backgroundColor: "var(--qt-header-bg)",
                    borderColor: "var(--qt-border)",
                  }}
                >
                  <th className="px-4 py-2.5">标准商品 ({filteredSkus.length})</th>
                  <th className="px-3 py-2.5">平台 / 形态</th>
                  <th className="px-3 py-2.5">全网最低</th>
                  <th className="px-3 py-2.5">质保最低</th>
                  <th className="px-3 py-2.5">库存 / 引流</th>
                  <th className="px-3 py-2.5">最低渠道店铺</th>
                  <th className="px-4 py-2.5 text-right">操作</th>
                </tr>
              </thead>
              <tbody>
                {filteredSkus.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-sm text-[var(--ink-muted)]">
                      当前筛选条件下暂无在售商品，可尝试关闭「只看有货」或切换平台分类。
                    </td>
                  </tr>
                ) : (
                  filteredSkus.map((sku) => {
                    const form = sku.form ?? "direct";
                    const shownMin = filterBait
                      ? sku.minLandedCny
                      : sku.minRawLandedCny || sku.minLandedCny;
                    const showRawWarn =
                      !filterBait &&
                      sku.minRawLandedCny &&
                      sku.minRawLandedCny > 0 &&
                      sku.minRawLandedCny < sku.minLandedCny;
                    const discount =
                      sku.officialCny > 0 && shownMin > 0
                        ? Math.round((1 - shownMin / sku.officialCny) * 100)
                        : 0;

                    return (
                      <tr
                        key={sku.id}
                        className="border-b transition-colors hover:bg-[var(--qt-row-hover)] last:border-b-0"
                        style={{ borderColor: "var(--qt-border)" }}
                      >
                        <td className="px-4 py-3">
                          <a
                            href={`/price/${sku.id}`}
                            onClick={(e) => {
                              e.preventDefault();
                              onSelectSku(sku.id);
                            }}
                            className="group block"
                          >
                            <div className="flex items-center gap-2 text-[14px] font-semibold text-[var(--ink-primary)] group-hover:text-[var(--brand-glow)]">
                              <BrandIcon
                                brand={sku.brand}
                                className="h-4 w-4 shrink-0 text-[var(--ink-secondary)]"
                              />
                              <span>{sku.name}</span>
                            </div>
                            <p className="mt-0.5 line-clamp-1 max-w-[320px] text-xs text-[var(--ink-muted)]">
                              {sku.subtitle}
                            </p>
                          </a>
                        </td>

                        <td className="px-3 py-3 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <span
                              className="rounded px-1.5 py-0.5 text-[11px]"
                              style={{
                                backgroundColor: "var(--qt-tag-neutral-bg)",
                                color: "var(--qt-tag-neutral-ink)",
                              }}
                            >
                              {sku.brandName}
                            </span>
                            <span
                              className="rounded border px-1.5 py-0.5 text-[11px]"
                              style={
                                form === "direct"
                                  ? {
                                      backgroundColor: "var(--qt-tag-safe-bg)",
                                      color: "var(--qt-tag-safe-ink)",
                                      borderColor: "var(--qt-tag-safe-border)",
                                    }
                                  : {
                                      backgroundColor: "var(--bg-surface-2)",
                                      color: "var(--ink-secondary)",
                                      borderColor: "var(--border-subtle)",
                                    }
                              }
                            >
                              {FORM_LABEL[form]}
                            </span>
                          </div>
                        </td>

                        <td className="px-3 py-3 whitespace-nowrap">
                          {shownMin > 0 ? (
                            <>
                              <div
                                className="font-mono-num text-[15px] font-bold"
                                style={{
                                  color: showRawWarn ? "var(--qt-tag-warn-ink)" : "var(--ink-primary)",
                                }}
                              >
                                ¥{shownMin.toFixed(2)}
                              </div>
                              <div className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
                                {showRawWarn
                                  ? "含未过滤引流价"
                                  : discount > 5 && discount < 85
                                    ? `较官价省 ${discount}%`
                                    : sku.officialCny > 0
                                      ? `官价 ¥${sku.officialCny}`
                                      : sku.billingCycle}
                              </div>
                            </>
                          ) : (
                            <span className="text-xs text-[var(--ink-muted)]">暂无现货</span>
                          )}
                        </td>

                        <td className="px-3 py-3 whitespace-nowrap">
                          {sku.minSafeLandedCny > 0 ? (
                            <>
                              <div
                                className="inline-flex items-center gap-1 font-mono-num text-[15px] font-bold"
                                style={{ color: "var(--qt-accent-ink)" }}
                              >
                                <ShieldCheck className="h-3.5 w-3.5" />
                                <span>¥{sku.minSafeLandedCny.toFixed(2)}</span>
                              </div>
                              <div className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
                                质保稳妥底价
                              </div>
                            </>
                          ) : (
                            <span className="text-xs text-[var(--ink-muted)]">—</span>
                          )}
                        </td>

                        <td className="px-3 py-3 whitespace-nowrap">
                          <div className="text-xs">
                            <span
                              className="font-mono-num font-medium"
                              style={{
                                color:
                                  sku.inStockCount > 0 ? "var(--qt-accent-ink)" : "var(--ink-muted)",
                              }}
                            >
                              有货 {sku.inStockCount}
                            </span>
                            {(sku.outOfStockCount ?? 0) > 0 ? (
                              <span className="font-mono-num text-[var(--ink-muted)]">
                                {" "}
                                / 缺 {sku.outOfStockCount}
                              </span>
                            ) : null}
                          </div>
                          <div className="mt-0.5 font-mono-num text-[11px] text-[var(--ink-muted)]">
                            {(sku.filteredBaitCount ?? 0) > 0
                              ? `已滤引流 ${sku.filteredBaitCount} 条`
                              : `共 ${sku.quotesCount} 条报价`}
                          </div>
                        </td>

                        <td className="px-3 py-3">
                          {sku.lowestMerchantName ? (
                            <div className="max-w-[230px]">
                              <div className="flex items-center gap-1.5 text-[12.5px] font-medium text-[var(--ink-primary)]">
                                <GradeBadge grade={sku.lowestMerchantGrade} />
                                <span className="truncate">{sku.lowestMerchantName}</span>
                              </div>
                              <div className="mt-0.5 truncate text-[11px] text-[var(--ink-muted)]">
                                {sku.lowestQuoteTitle}
                              </div>
                            </div>
                          ) : (
                            <span className="text-xs text-[var(--ink-muted)]">欢迎商家免费入驻</span>
                          )}
                        </td>

                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <a
                            href={`/price/${sku.id}`}
                            onClick={(e) => {
                              e.preventDefault();
                              onSelectSku(sku.id);
                            }}
                            className="cta-primary inline-flex h-8 items-center gap-1 rounded-[7px] px-3 text-xs font-semibold"
                          >
                            <span>比价</span>
                            <ArrowRight className="h-3.5 w-3.5" />
                          </a>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </>
      ) : null}

      {/* VIEW 3: Merchant Directory with A/B/C/D Automatic Grading */}
      {viewMode === "merchants" ? (
        <>
          <div
            className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border px-4 py-3"
            style={{
              backgroundColor: "var(--bg-surface-1)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-xs text-[var(--ink-muted)]">店铺分级</span>
              {(
                [
                  ["all", `全部 (${merchants.totalMerchants})`],
                  ["A", `A 级 · 货源丰富 (${merchants.gradeCounts.A})`],
                  ["B", `B 级 · 稳定在售 (${merchants.gradeCounts.B})`],
                  ["C", `C 级 · 常规小店 (${merchants.gradeCounts.C})`],
                  ["D", `D 级 · 少货/待核验 (${merchants.gradeCounts.D})`],
                ] as const
              ).map(([key, label]) => {
                const active = gradeFilter === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setGradeFilter(key)}
                    className="rounded-md border px-2.5 py-1 text-xs transition-colors"
                    style={
                      active
                        ? {
                            backgroundColor: "var(--bg-surface-2)",
                            borderColor: "var(--border-strong)",
                            color: "var(--ink-primary)",
                            fontWeight: 600,
                          }
                        : {
                            backgroundColor: "transparent",
                            borderColor: "transparent",
                            color: "var(--ink-secondary)",
                          }
                    }
                  >
                    {label}
                  </button>
                );
              })}

              <TogglePill
                active={onlyFavorites}
                onClick={() => setOnlyFavorites((v) => !v)}
                label={`我的收藏 (${favoriteShops.length})`}
              />
            </div>

            <span className="text-[11.5px] text-[var(--ink-muted)]">
              分级依据公开在售品类数、库存率与引流占比自动计算，不售卖等级；D 级不入最低价榜
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {filteredMerchants.map((m) => (
              <MerchantCard
                key={m.id}
                merchant={m}
                liked={favoriteShops.includes(m.id)}
                onToggleLike={() => toggleFavorite(m.id)}
              />
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}

function TogglePill({
  active,
  onClick,
  label,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs transition-colors"
      style={
        active
          ? {
              backgroundColor: "var(--qt-accent-soft)",
              borderColor: "var(--qt-accent-border)",
              color: "var(--qt-accent-ink)",
              fontWeight: 500,
            }
          : {
              backgroundColor: "var(--bg-surface-2)",
              borderColor: "var(--border-subtle)",
              color: "var(--ink-secondary)",
            }
      }
    >
      <span>{active ? "✓" : "○"}</span>
      <span>{label}</span>
    </button>
  );
}

function MerchantCard({
  merchant,
  liked,
  onToggleLike,
}: {
  merchant: MerchantDirectoryEntry;
  liked: boolean;
  onToggleLike: () => void;
}) {
  const visitHref = buildOutboundUrl({
    type: "quote",
    id: merchant.id,
    url: merchant.siteUrl,
  });

  return (
    <div
      className="flex flex-col justify-between gap-3 rounded-xl border p-4 transition-colors hover:border-[var(--border-strong)]"
      style={{
        backgroundColor: "var(--bg-surface-1)",
        borderColor: "var(--border-subtle)",
      }}
    >
      <div>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <GradeBadge grade={merchant.grade} />
              <h3 className="truncate text-[14.5px] font-semibold text-[var(--ink-primary)]">
                {merchant.name}
              </h3>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-[11.5px] text-[var(--ink-muted)]">
              <span>{merchant.platform}</span>
              <span>·</span>
              <span className="font-mono-num">
                费率 {merchant.paymentFeeRate > 0 ? `${(merchant.paymentFeeRate * 100).toFixed(1).replace(/\.0$/, "")}%` : "0%"}
              </span>
              <span>·</span>
              <span className="font-mono-num">综合分 {merchant.score}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleLike}
            aria-label={liked ? "取消收藏" : "收藏店铺"}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border transition-colors"
            style={
              liked
                ? {
                    borderColor: "var(--qt-tag-risk-border)",
                    backgroundColor: "var(--qt-tag-risk-bg)",
                    color: "var(--qt-tag-risk-ink)",
                  }
                : {
                    borderColor: "var(--border-subtle)",
                    backgroundColor: "var(--bg-surface-2)",
                    color: "var(--ink-muted)",
                  }
            }
          >
            <Heart className="h-3.5 w-3.5" fill={liked ? "currentColor" : "none"} />
          </button>
        </div>

        {merchant.note ? (
          <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[var(--ink-muted)]">
            {merchant.note}
          </p>
        ) : null}

        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--ink-secondary)]">
          <span>
            覆盖 <strong className="font-mono-num text-[var(--ink-primary)]">{merchant.skusCount}</strong> 品类
          </span>
          <span>
            有货 <strong className="font-mono-num text-[var(--ink-primary)]">{merchant.inStockCount}</strong>/{merchant.quotesCount} 条
          </span>
          {merchant.minPriceCny > 0 ? (
            <span>
              低至 <strong className="font-mono-num" style={{ color: "var(--qt-accent-ink)" }}>¥{merchant.minPriceCny.toFixed(1)}</strong>
            </span>
          ) : null}
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 border-t pt-3" style={{ borderColor: "var(--border-subtle)" }}>
        <div className="flex flex-wrap gap-1">
          {merchant.categories.slice(0, 4).map((cat) => (
            <span
              key={cat}
              className="rounded px-1.5 py-0.5 text-[11px]"
              style={{
                backgroundColor: "var(--qt-tag-neutral-bg)",
                color: "var(--qt-tag-neutral-ink)",
              }}
            >
              {cat}
            </span>
          ))}
        </div>

        <a
          href={visitHref}
          target="_blank"
          rel="noreferrer noopener"
          className="inline-flex shrink-0 items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--border-strong)]"
          style={{
            backgroundColor: "var(--bg-surface-2)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <span>直达店铺</span>
          <ArrowUpRight className="h-3.5 w-3.5" />
        </a>
      </div>
    </div>
  );
}
