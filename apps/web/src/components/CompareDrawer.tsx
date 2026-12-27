"use client";

import { ArrowUpRight, Check, Copy, Plus, Scale, Trash2, X } from "lucide-react";
import { useEffect, useState } from "react";
import type { SubscriptionQuote } from "@ferret/core";
import { buildOutboundUrl } from "@/lib/outbound";

export interface PinnedCompareItem {
  skuName: string;
  quote: SubscriptionQuote;
}

interface CompareDrawerProps {
  items: PinnedCompareItem[];
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  onRemove: (quoteId: string) => void;
  onClear: () => void;
}

function formatSales(n: number): string {
  if (n >= 10000) return `${(n / 10000).toFixed(1)}w`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return String(n);
}

export function CompareDrawer({
  items,
  open,
  onOpen,
  onClose,
  onRemove,
  onClear,
}: CompareDrawerProps) {
  const [copiedAiBrief, setCopiedAiBrief] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (items.length === 0) return null;

  const minLanded = Math.min(...items.map((i) => i.quote.landedPriceCny));
  const canAddMore = items.length < 3;

  const copyForAiAdvisor = async () => {
    const lines = [
      "请帮我从以下 AI 订阅报价中选出最稳妥且性价比最高的方案（重点权衡到手价、质保条款、是否需交密码和异常低价风险）：",
      "",
      ...items.map(
        ({ skuName, quote }, idx) =>
          `${idx + 1}. **${quote.merchantName}**（${skuName}）\n` +
          `   - 真实到手价：¥${quote.landedPriceCny.toFixed(1)}（标价 ¥${quote.rawPriceCny} + 手续费 ${Math.round(quote.paymentFeeRate * 100)}%，约 $${quote.usdtPrice.toFixed(2)} USDT）\n` +
          `   - 商品标题：${quote.title}\n` +
          `   - 质保：${quote.warrantyLabel}｜需交密码：${quote.requiresPassword ? "是" : "否"}｜库存：${quote.stock}｜标签：${quote.tags.map((t) => t.label).join("、") || "无"}`,
      ),
      "",
      "请直接给出推荐排序（1~3名）和每家的核心避坑点。",
    ];
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopiedAiBrief(true);
      setTimeout(() => setCopiedAiBrief(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <>
      {/* Subtle bottom-right floating dock */}
      {!open ? (
        <div className="fixed right-5 bottom-5 z-40">
          <div
            className="flex items-center gap-2.5 rounded-full border py-1.5 pr-1.5 pl-3.5 shadow-xl backdrop-blur-md"
            style={{
              borderColor: "var(--border-strong)",
              backgroundColor: "color-mix(in srgb, var(--bg-surface-2) 94%, transparent)",
              boxShadow: "var(--shadow-float)",
            }}
          >
            <Scale className="h-3.5 w-3.5 shrink-0 text-[var(--brand-glow)]" />
            <div className="flex items-center gap-2 text-xs">
              <span className="font-mono-num font-medium text-[var(--ink-primary)]">
                已选 {items.length}/3
              </span>
              <span className="hidden text-[var(--ink-muted)] sm:inline">
                低至 <strong className="font-mono-num font-semibold text-[var(--qt-accent-ink)]">¥{minLanded.toFixed(1)}</strong>
              </span>
            </div>
            <button
              type="button"
              onClick={onClear}
              className="rounded-full px-2 py-1 text-xs text-[var(--ink-muted)] transition-colors hover:text-[var(--ink-primary)]"
            >
              清空
            </button>
            <button
              type="button"
              onClick={onOpen}
              className="cta-primary rounded-full px-3.5 py-1.5 text-xs font-semibold"
            >
              开始对比
            </button>
          </div>
        </div>
      ) : null}

      {/* Centered Comparison Matrix Modal */}
      {open ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
          onClick={onClose}
        >
          <div
            className="flex max-h-[86vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border shadow-2xl"
            style={{
              borderColor: "var(--border-strong)",
              backgroundColor: "var(--bg-surface-1)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div
              className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3.5"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              <div className="flex items-center gap-2.5">
                <Scale className="h-4 w-4 text-[var(--brand-glow)]" />
                <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
                  报价横向对比
                </h3>
                <span className="font-mono-num rounded bg-[var(--bg-surface-2)] px-1.5 py-0.5 text-xs text-[var(--ink-muted)]">
                  {items.length} / 3
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void copyForAiAdvisor()}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-xs text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                  style={{ borderColor: "var(--border-subtle)" }}
                >
                  {copiedAiBrief ? (
                    <Check className="h-3.5 w-3.5 text-[var(--status-ok)]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>{copiedAiBrief ? "已复制对比表" : "复制给 AI 帮选"}</span>
                </button>
                <button
                  type="button"
                  onClick={onClear}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-xs text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                  style={{ borderColor: "var(--border-subtle)" }}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>清空</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                  style={{ borderColor: "var(--border-subtle)" }}
                  aria-label="关闭对比"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Matrix Table Body */}
            <div className="overflow-x-auto overflow-y-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr
                    className="border-b"
                    style={{
                      borderColor: "var(--border-subtle)",
                      backgroundColor: "var(--qt-header-bg)",
                    }}
                  >
                    <th className="w-24 px-4 py-3.5 text-xs font-medium whitespace-nowrap text-[var(--ink-muted)]">
                      对比项
                    </th>
                    {items.map(({ skuName, quote }) => {
                      const isLowest = items.length > 1 && quote.landedPriceCny === minLanded;
                      return (
                        <th
                          key={quote.id}
                          className="min-w-[180px] border-l px-4 py-3.5 align-top font-normal"
                          style={{ borderColor: "var(--border-subtle)" }}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="truncate text-sm font-semibold text-[var(--ink-primary)]">
                                  {quote.merchantName}
                                </span>
                                {isLowest ? (
                                  <span className="qt-tag-safe shrink-0 rounded px-1.5 py-0.5 text-[11px] font-medium">
                                    最低价
                                  </span>
                                ) : null}
                              </div>
                              <div className="mt-0.5 truncate text-xs text-[var(--ink-muted)]">
                                {skuName}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => onRemove(quote.id)}
                              className="shrink-0 rounded p-1 text-[var(--ink-muted)] transition-colors hover:bg-[var(--bg-surface-2)] hover:text-[var(--ink-primary)]"
                              aria-label="移出对比"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </th>
                      );
                    })}
                    {canAddMore ? (
                      <th
                        className="min-w-[180px] border-l px-5 py-3.5 align-middle font-normal"
                        style={{ borderColor: "var(--border-subtle)" }}
                      >
                        <button
                          type="button"
                          onClick={onClose}
                          className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed py-2.5 text-xs text-[var(--ink-muted)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                          style={{ borderColor: "var(--border-subtle)" }}
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>再选 {3 - items.length} 家报价对比</span>
                        </button>
                      </th>
                    ) : null}
                  </tr>
                </thead>

                <tbody className="divide-y" style={{ borderColor: "var(--border-subtle)" }}>
                  {/* Landed Price */}
                  <tr style={{ borderColor: "var(--border-subtle)" }}>
                    <td className="px-5 py-4 text-xs font-medium whitespace-nowrap text-[var(--ink-muted)]">
                      真实到手价
                    </td>
                    {items.map(({ quote }) => {
                      const diff = quote.landedPriceCny - minLanded;
                      const isLowest = quote.landedPriceCny === minLanded;
                      return (
                        <td
                          key={quote.id}
                          className="border-l px-5 py-4 align-top"
                          style={{
                            borderColor: "var(--border-subtle)",
                            backgroundColor: isLowest && items.length > 1 ? "var(--qt-row-best-bg)" : undefined,
                          }}
                        >
                          <div className="flex items-baseline gap-2">
                            <span
                              className="font-mono-num text-2xl font-bold tracking-tight"
                              style={{
                                color: isLowest ? "var(--qt-accent-ink)" : "var(--ink-primary)",
                              }}
                            >
                              ¥{quote.landedPriceCny.toFixed(2)}
                            </span>
                            {items.length > 1 ? (
                              diff > 0.05 ? (
                                <span className="font-mono-num text-xs text-[var(--ink-muted)]">
                                  +¥{diff.toFixed(2)}
                                </span>
                              ) : (
                                <span className="text-xs font-medium text-[var(--qt-accent-ink)]">
                                  最划算
                                </span>
                              )
                            ) : null}
                          </div>
                          <div className="font-mono-num mt-1 text-xs text-[var(--ink-muted)]">
                            标价 ¥{quote.rawPriceCny} · 费率 {Number((quote.paymentFeeRate * 100).toFixed(1))}% · ${quote.usdtPrice.toFixed(2)}
                          </div>
                        </td>
                      );
                    })}
                    {canAddMore ? (
                      <td
                        className="border-l px-5 py-4 text-xs text-[var(--ink-muted)]"
                        style={{ borderColor: "var(--border-subtle)" }}
                      >
                        —
                      </td>
                    ) : null}
                  </tr>

                  {/* Product Title */}
                  <tr style={{ borderColor: "var(--border-subtle)" }}>
                    <td className="px-5 py-3.5 text-xs font-medium whitespace-nowrap text-[var(--ink-muted)]">
                      商品描述
                    </td>
                    {items.map(({ quote }) => (
                      <td
                        key={quote.id}
                        className="border-l px-5 py-3.5 align-top text-xs leading-relaxed text-[var(--ink-secondary)]"
                        style={{ borderColor: "var(--border-subtle)" }}
                      >
                        <div className="line-clamp-2" title={quote.title}>
                          {quote.title}
                        </div>
                      </td>
                    ))}
                    {canAddMore ? (
                      <td
                        className="border-l px-5 py-3.5 text-xs text-[var(--ink-muted)]"
                        style={{ borderColor: "var(--border-subtle)" }}
                      >
                        —
                      </td>
                    ) : null}
                  </tr>

                  {/* Tags / Region & Channel */}
                  <tr style={{ borderColor: "var(--border-subtle)" }}>
                    <td className="px-5 py-3.5 text-xs font-medium whitespace-nowrap text-[var(--ink-muted)]">
                      货源标签
                    </td>
                    {items.map(({ quote }) => (
                      <td
                        key={quote.id}
                        className="border-l px-5 py-3.5 align-top text-xs"
                        style={{ borderColor: "var(--border-subtle)" }}
                      >
                        {quote.tags.length > 0 ? (
                          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
                            {quote.tags
                              .filter((t) => t.tone === "risk" || t.tone === "warn")
                              .map((tag) => (
                                <span
                                  key={tag.code}
                                  className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${
                                    tag.tone === "risk" ? "qt-tag-risk" : "qt-tag-warn"
                                  }`}
                                >
                                  {tag.label}
                                </span>
                              ))}
                            {quote.tags
                              .filter((t) => t.tone !== "risk" && t.tone !== "warn")
                              .map((tag, idx) => (
                                <span key={tag.code} className="text-[var(--ink-secondary)]">
                                  {idx > 0 ? (
                                    <span className="mr-1.5 text-[var(--ink-muted)] opacity-50">·</span>
                                  ) : null}
                                  {tag.label}
                                </span>
                              ))}
                          </div>
                        ) : (
                          <span className="text-[var(--ink-muted)]">—</span>
                        )}
                      </td>
                    ))}
                    {canAddMore ? (
                      <td
                        className="border-l px-5 py-3.5 text-xs text-[var(--ink-muted)]"
                        style={{ borderColor: "var(--border-subtle)" }}
                      >
                        —
                      </td>
                    ) : null}
                  </tr>

                  {/* Warranty */}
                  <tr style={{ borderColor: "var(--border-subtle)" }}>
                    <td className="px-5 py-3.5 text-xs font-medium whitespace-nowrap text-[var(--ink-muted)]">
                      质保政策
                    </td>
                    {items.map(({ quote }) => (
                      <td
                        key={quote.id}
                        className="border-l px-5 py-3.5 align-top text-xs font-medium"
                        style={{
                          borderColor: "var(--border-subtle)",
                          color: quote.firstLoginOnly ? "var(--status-warn)" : "var(--qt-accent-ink)",
                        }}
                      >
                        {quote.warrantyLabel}
                      </td>
                    ))}
                    {canAddMore ? (
                      <td
                        className="border-l px-5 py-3.5 text-xs text-[var(--ink-muted)]"
                        style={{ borderColor: "var(--border-subtle)" }}
                      >
                        —
                      </td>
                    ) : null}
                  </tr>

                  {/* Security & Risk */}
                  <tr style={{ borderColor: "var(--border-subtle)" }}>
                    <td className="px-5 py-3.5 text-xs font-medium whitespace-nowrap text-[var(--ink-muted)]">
                      安全与风控
                    </td>
                    {items.map(({ quote }) => (
                      <td
                        key={quote.id}
                        className="border-l px-5 py-3.5 align-top text-xs"
                        style={{ borderColor: "var(--border-subtle)" }}
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            style={{
                              color: quote.requiresPassword ? "var(--status-warn)" : "var(--ink-primary)",
                            }}
                          >
                            {quote.requiresPassword ? "需交密码" : "免交密码"}
                          </span>
                          <span className="text-[var(--ink-muted)] opacity-50">·</span>
                          <span
                            style={{
                              color: quote.isAnomalyLow ? "var(--status-danger)" : "var(--qt-accent-ink)",
                            }}
                          >
                            {quote.isAnomalyLow ? "异常低价预警" : "价格区间正常"}
                          </span>
                        </div>
                      </td>
                    ))}
                    {canAddMore ? (
                      <td
                        className="border-l px-5 py-3.5 text-xs text-[var(--ink-muted)]"
                        style={{ borderColor: "var(--border-subtle)" }}
                      >
                        —
                      </td>
                    ) : null}
                  </tr>

                  {/* Stock & Store Info */}
                  <tr style={{ borderColor: "var(--border-subtle)" }}>
                    <td className="px-5 py-3.5 text-xs font-medium whitespace-nowrap text-[var(--ink-muted)]">
                      库存与渠道
                    </td>
                    {items.map(({ quote }) => (
                      <td
                        key={quote.id}
                        className="border-l px-5 py-3.5 align-top text-xs text-[var(--ink-secondary)]"
                        style={{ borderColor: "var(--border-subtle)" }}
                      >
                        <span className="font-mono-num text-[var(--ink-primary)]">
                          库存 {quote.stock}
                        </span>
                        <span className="mx-1.5 text-[var(--ink-muted)] opacity-50">·</span>
                        <span>{quote.merchantPlatform}</span>
                        {quote.merchantSales > 0 ? (
                          <>
                            <span className="mx-1.5 text-[var(--ink-muted)] opacity-50">·</span>
                            <span className="font-mono-num">
                              月销 {formatSales(quote.merchantSales)}
                            </span>
                          </>
                        ) : null}
                      </td>
                    ))}
                    {canAddMore ? (
                      <td
                        className="border-l px-5 py-3.5 text-xs text-[var(--ink-muted)]"
                        style={{ borderColor: "var(--border-subtle)" }}
                      >
                        —
                      </td>
                    ) : null}
                  </tr>

                  {/* CTA Row */}
                  <tr style={{ borderColor: "var(--border-subtle)" }}>
                    <td className="px-5 py-4 text-xs font-medium whitespace-nowrap text-[var(--ink-muted)]">
                      直达链接
                    </td>
                    {items.map(({ quote }) => {
                      const isPrimary = quote.landedPriceCny === minLanded;
                      return (
                        <td
                          key={quote.id}
                          className="border-l px-5 py-4 align-middle"
                          style={{ borderColor: "var(--border-subtle)" }}
                        >
                          <a
                            href={buildOutboundUrl({
                              type: "quote",
                              id: quote.merchantId,
                              skuId: quote.skuId,
                              url: quote.merchantUrl,
                            })}
                            target="_blank"
                            rel="noreferrer noopener"
                            className={`inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors ${
                              isPrimary
                                ? "cta-primary"
                                : "border border-[var(--border-strong)] bg-[var(--bg-surface-2)] text-[var(--ink-primary)] hover:bg-[var(--bg-surface-3)]"
                            }`}
                          >
                            <span>前往店铺核验</span>
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </a>
                        </td>
                      );
                    })}
                    {canAddMore ? (
                      <td
                        className="border-l px-5 py-4 align-middle"
                        style={{ borderColor: "var(--border-subtle)" }}
                      >
                        <button
                          type="button"
                          onClick={onClose}
                          className="inline-flex h-9 w-full items-center justify-center gap-1 rounded-lg border border-dashed text-xs text-[var(--ink-muted)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                          style={{ borderColor: "var(--border-subtle)" }}
                        >
                          <span>继续挑选</span>
                        </button>
                      </td>
                    ) : null}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
