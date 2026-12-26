"use client";

import { ArrowUpRight, Check, Copy, MessageSquarePlus, X } from "lucide-react";
import { useEffect, useState } from "react";

type FeedbackType = "price" | "sku" | "pitfall" | "feature";

const FEEDBACK_TYPES: Array<{ key: FeedbackType; label: string; placeholder: string }> = [
  {
    key: "price",
    label: "价格不对 / 报错",
    placeholder: "例如：某店铺的 ChatGPT Plus 实际标价已变、缺货或商品归类错误…",
  },
  {
    key: "sku",
    label: "补充新商品",
    placeholder: "例如：希望增加某个 AI 订阅规格、发卡店铺或 API 中转站…",
  },
  {
    key: "pitfall",
    label: "商家避坑举报",
    placeholder: "请简述遇到的售后/封号/暗扣问题与店铺名称，核实后会加注风险提醒…",
  },
  {
    key: "feature",
    label: "功能建议",
    placeholder: "有任何界面、筛选、比价维度或数据口径上的改进想法都可以直接写…",
  },
];

export function FeedbackWidget({
  offsetUp = false,
  externalOpen,
  onExternalClose,
}: {
  offsetUp?: boolean;
  externalOpen?: boolean;
  onExternalClose?: () => void;
}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = externalOpen !== undefined ? externalOpen || internalOpen : internalOpen;

  const close = () => {
    setInternalOpen(false);
    onExternalClose?.();
  };

  const [type, setType] = useState<FeedbackType>("price");
  const [content, setContent] = useState("");
  const [contact, setContact] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const currentType = FEEDBACK_TYPES.find((t) => t.key === type) ?? FEEDBACK_TYPES[0];

  const buildPayload = () => {
    const pageUrl = typeof window !== "undefined" ? window.location.href : "https://ferret-nine.vercel.app";
    const title = `[${currentType.label}] ${content.trim().slice(0, 42) || "站点反馈建议"}`;
    const body = [
      `### 反馈类型`,
      currentType.label,
      "",
      `### 页面路径`,
      pageUrl,
      "",
      `### 详细说明`,
      content.trim() || "（未填写）",
      "",
      `### 联系方式（可选）`,
      contact.trim() || "未留",
    ].join("\n");
    return { title, body };
  };

  const handleSubmitGithub = () => {
    const { title, body } = buildPayload();
    const url =
      `https://github.com/mihoojj/ferret/issues/new?title=${encodeURIComponent(title)}` +
      `&body=${encodeURIComponent(body)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const handleCopy = async () => {
    const { body } = buildPayload();
    try {
      await navigator.clipboard.writeText(body);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <>
      {/* Subtle bottom-right floating feedback pill */}
      <div
        className={`fixed right-5 z-40 transition-all duration-200 ${
          offsetUp ? "bottom-[66px]" : "bottom-5"
        }`}
      >
        <button
          type="button"
          onClick={() => setInternalOpen(true)}
          className="inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium text-[var(--ink-secondary)] shadow-lg backdrop-blur-md transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
          style={{
            borderColor: "var(--border-subtle)",
            backgroundColor: "color-mix(in srgb, var(--bg-surface-1) 92%, transparent)",
            boxShadow: "var(--shadow-float)",
          }}
        >
          <MessageSquarePlus className="h-3.5 w-3.5 text-[var(--ink-muted)]" />
          <span>反馈建议</span>
        </button>
      </div>

      {/* Centered Clean Feedback Modal */}
      {open ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
          onClick={close}
        >
          <div
            className="w-full max-w-md overflow-hidden rounded-2xl border shadow-2xl"
            style={{
              borderColor: "var(--border-strong)",
              backgroundColor: "var(--bg-surface-1)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="flex items-center justify-between border-b px-5 py-4"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              <div>
                <h3 className="text-[15px] font-semibold text-[var(--ink-primary)]">反馈与建议</h3>
                <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                  纠错、补录商品或功能建议，我们会第一时间处理
                </p>
              </div>
              <button
                type="button"
                onClick={close}
                className="flex h-8 w-8 items-center justify-center rounded-lg border text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                style={{ borderColor: "var(--border-subtle)" }}
                aria-label="关闭反馈弹窗"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 p-5">
              <div>
                <label className="mb-2 block text-xs font-medium text-[var(--ink-secondary)]">
                  反馈类型
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {FEEDBACK_TYPES.map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setType(item.key)}
                      className="rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors"
                      style={
                        type === item.key
                          ? {
                              borderColor: "var(--qt-accent-border)",
                              backgroundColor: "var(--qt-accent-soft)",
                              color: "var(--qt-accent-ink)",
                            }
                          : {
                              borderColor: "var(--border-subtle)",
                              backgroundColor: "var(--bg-canvas)",
                              color: "var(--ink-secondary)",
                            }
                      }
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[var(--ink-secondary)]">
                  具体内容 <span className="text-[var(--status-danger)]">*</span>
                </label>
                <textarea
                  rows={4}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder={currentType.placeholder}
                  className="w-full rounded-lg border px-3 py-2.5 text-xs leading-relaxed text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--border-strong)] focus:outline-none"
                  style={{
                    borderColor: "var(--border-subtle)",
                    backgroundColor: "var(--bg-canvas)",
                  }}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[var(--ink-secondary)]">
                  联系方式（可选）
                </label>
                <input
                  type="text"
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                  placeholder="Telegram / QQ / 邮箱（如需回复进度）"
                  className="h-9 w-full rounded-lg border px-3 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--border-strong)] focus:outline-none"
                  style={{
                    borderColor: "var(--border-subtle)",
                    backgroundColor: "var(--bg-canvas)",
                  }}
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleSubmitGithub}
                  disabled={!content.trim()}
                  className="cta-primary inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold disabled:opacity-45"
                >
                  <span>提交反馈（GitHub）</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopy()}
                  disabled={!content.trim()}
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border px-3 text-xs text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)] disabled:opacity-45"
                  style={{ borderColor: "var(--border-subtle)" }}
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5 text-[var(--status-ok)]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>{copied ? "已复制" : "复制"}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
