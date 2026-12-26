"use client";

import { ArrowUpRight, Check, Copy, Scale, Trash2, X } from "lucide-react";
import { useState } from "react";
import type { SubscriptionQuote } from "@ferret/core";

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

export function CompareDrawer({
  items,
  open,
  onOpen,
  onClose,
  onRemove,
  onClear,
}: CompareDrawerProps) {
  const [copiedAiBrief, setCopiedAiBrief] = useState(false);

  if (items.length === 0) return null;

  const minLanded = Math.min(...items.map((i) => i.quote.landedPriceCny));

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
      {/* Subtle bottom-right floating pill (non-intrusive) */}
      {!open ? (
        <div className="fixed right-5 bottom-5 z-40">
          <div
            className="flex items-center gap-2 rounded-full border py-1.5 pr-2 pl-3.5 shadow-xl backdrop-blur-md"
            style={{
              borderColor: "var(--border-strong)",
              backgroundColor: "color-mix(in srgb, var(--bg-surface-2) 94%, transparent)",
              boxShadow: "var(--shadow-float)",
            }}
          >
            <Scale className="h-3.5 w-3.5 text-[var(--brand-glow)]" />
            <span className="font-mono-num text-xs font-medium text-[var(--ink-primary)]">
              对比 {items.length}/3
            </span>
            <button
              type="button"
              onClick={onClear}
              className="rounded-full px-2 py-0.5 text-[11px] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
            >
              清空
            </button>
            <button
              type="button"
              onClick={onOpen}
              className="cta-primary rounded-full px-3 py-1 text-xs font-semibold"
            >
              打开抽屉
            </button>
          </div>
        </div>
      ) : null}

      {/* Right slide-over PK drawer */}
      {open ? (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-xs">
          <div
            className="flex h-full w-full max-w-2xl flex-col border-l shadow-2xl"
            style={{
              borderColor: "var(--border-subtle)",
              backgroundColor: "var(--bg-canvas)",
            }}
          >
            <div
              className="flex items-center justify-between border-b px-5 py-4"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              <div className="flex items-center gap-2">
                <Scale className="h-4 w-4 text-[var(--brand-glow)]" />
                <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
                  横向比价 PK 抽屉（已选 {items.length}/3）
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void copyForAiAdvisor()}
                  className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                  style={{ borderColor: "var(--border-subtle)" }}
                >
                  {copiedAiBrief ? (
                    <Check className="h-3 w-3 text-[var(--status-ok)]" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                  <span>{copiedAiBrief ? "已复制提示词" : "复制给 AI 导购"}</span>
                </button>
                <button
                  type="button"
                  onClick={onClear}
                  className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                  style={{ borderColor: "var(--border-subtle)" }}
                >
                  <Trash2 className="h-3 w-3" />
                  清空
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                  style={{ borderColor: "var(--border-subtle)" }}
                  aria-label="关闭抽屉"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {items.map(({ skuName, quote }) => {
                  const isLowest = quote.landedPriceCny === minLanded;
                  return (
                    <div
                      key={quote.id}
                      className="surface-card flex flex-col justify-between rounded-xl p-4"
                      style={isLowest ? { borderColor: "var(--border-strong)" } : undefined}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-[11px] text-[var(--ink-muted)]">{skuName}</div>
                            <div className="text-sm font-semibold text-[var(--ink-primary)]">
                              {quote.merchantName}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onRemove(quote.id)}
                            className="text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                            aria-label="移出对比"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <div className="mt-3 border-y py-3" style={{ borderColor: "var(--border-subtle)" }}>
                          <div className="text-[11px] text-[var(--ink-muted)]">真实到手价</div>
                          <div className="mt-0.5 font-mono-num text-2xl font-bold text-[var(--ink-primary)]">
                            ¥{quote.landedPriceCny.toFixed(1)}
                          </div>
                          <div className="font-mono-num text-[11px] text-[var(--ink-muted)]">
                            标价 ¥{quote.rawPriceCny} · 手续费 {Math.round(quote.paymentFeeRate * 100)}% · ${quote.usdtPrice.toFixed(2)} USDT
                          </div>
                        </div>

                        <dl className="mt-3 space-y-2 text-xs">
                          <div className="flex justify-between">
                            <dt className="text-[var(--ink-muted)]">质保政策</dt>
                            <dd
                              className="font-medium"
                              style={{
                                color: quote.firstLoginOnly ? "var(--status-warn)" : "var(--status-ok)",
                              }}
                            >
                              {quote.warrantyLabel}
                            </dd>
                          </div>
                          <div className="flex justify-between">
                            <dt className="text-[var(--ink-muted)]">账号密码</dt>
                            <dd
                              style={{
                                color: quote.requiresPassword ? "var(--status-warn)" : "var(--ink-primary)",
                              }}
                            >
                              {quote.requiresPassword ? "需交密码" : "免交密码"}
                            </dd>
                          </div>
                          <div className="flex justify-between">
                            <dt className="text-[var(--ink-muted)]">当前库存</dt>
                            <dd className="font-mono-num text-[var(--ink-primary)]">{quote.stock}</dd>
                          </div>
                          <div className="flex justify-between">
                            <dt className="text-[var(--ink-muted)]">异常低价</dt>
                            <dd
                              style={{
                                color: quote.isAnomalyLow ? "var(--status-danger)" : "var(--status-ok)",
                              }}
                            >
                              {quote.isAnomalyLow ? "高风险预警" : "价格正常"}
                            </dd>
                          </div>
                        </dl>
                      </div>

                      <a
                        href={quote.merchantUrl}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="cta-primary mt-4 inline-flex h-8 w-full items-center justify-center gap-1 rounded-lg text-xs font-semibold"
                      >
                        <span>前往店铺核验</span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </a>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
