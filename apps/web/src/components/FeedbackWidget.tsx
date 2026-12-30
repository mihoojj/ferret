"use client";

import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  MessageSquarePlus,
  Send,
  X,
} from "lucide-react";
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

interface InboxResponse {
  ok: boolean;
  receiptId?: string;
  issueNumber?: number | null;
  error?: string;
}

export function FeedbackWidget({
  hideTrigger = false,
  externalOpen,
  onExternalClose,
}: {
  /** Set where the floating pill would cover row actions; open it through externalOpen. */
  hideTrigger?: boolean;
  externalOpen?: boolean;
  onExternalClose?: () => void;
}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = externalOpen !== undefined ? externalOpen || internalOpen : internalOpen;

  const [type, setType] = useState<FeedbackType>("price");
  const [content, setContent] = useState("");
  const [contact, setContact] = useState("");
  const [websiteHp, setWebsiteHp] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<{ receiptId: string; issueNumber?: number | null } | null>(
    null,
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const close = () => {
    setInternalOpen(false);
    onExternalClose?.();
  };

  useEffect(() => {
    if (!externalOpen) return;
    setReceipt(null);
    setErrorMsg(null);
  }, [externalOpen]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const currentType = FEEDBACK_TYPES.find((t) => t.key === type) ?? FEEDBACK_TYPES[0];

  const handleSubmit = async () => {
    if (!content.trim() || submitting) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/v1/inbox", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "feedback",
          feedbackType: currentType.label,
          content: content.trim(),
          contact: contact.trim(),
          pageUrl: typeof window !== "undefined" ? window.location.href : "",
          websiteHp,
        }),
      });
      const json = (await res.json()) as InboxResponse;
      if (!res.ok || !json.ok) {
        setErrorMsg(json.error || "提交失败，请稍后重试。");
        return;
      }
      setReceipt({ receiptId: json.receiptId || "FR-OK", issueNumber: json.issueNumber });
      setContent("");
      setContact("");
    } catch {
      setErrorMsg("网络异常，请检查网络或点右侧复制。");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopy = async () => {
    const pageUrl =
      typeof window !== "undefined" ? window.location.href : "https://ferretai.top";
    const text = `【${currentType.label}】\n页面：${pageUrl}\n内容：${content.trim()}\n联系：${contact.trim() || "未留"}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <>
      {/* Subtle bottom-right floating feedback pill */}
      {hideTrigger ? null : (
        <div className="fixed right-5 bottom-5 z-40">
          <button
            type="button"
            onClick={() => {
              setReceipt(null);
              setErrorMsg(null);
              setInternalOpen(true);
            }}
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
      )}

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
                  无需登录，站内直接提交，我们会尽快核查处理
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

            {receipt ? (
              <div className="space-y-4 p-6 text-center">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-emerald-500/10 text-[var(--qt-accent-ink)]">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <div>
                  <div className="text-base font-semibold text-[var(--ink-primary)]">
                    已收到你的反馈
                  </div>
                  <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                    回执编号{" "}
                    <span className="font-mono-num font-semibold text-[var(--ink-primary)]">
                      {receipt.receiptId}
                    </span>
                    {receipt.issueNumber ? `（工单 #${receipt.issueNumber}）` : ""}
                    ，感谢你一起把雪貂做得更准。
                  </p>
                </div>
                <div className="flex justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setReceipt(null)}
                    className="rounded-lg border px-4 py-2 text-xs text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                    style={{ borderColor: "var(--border-subtle)" }}
                  >
                    再提一条
                  </button>
                  <button
                    type="button"
                    onClick={close}
                    className="cta-primary rounded-lg px-5 py-2 text-xs font-semibold"
                  >
                    完成
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4 p-5">
                {/* Honeypot */}
                <input
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={websiteHp}
                  onChange={(e) => setWebsiteHp(e.target.value)}
                  className="hidden"
                  aria-hidden="true"
                />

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

                {errorMsg ? (
                  <div
                    className="flex items-start gap-2 rounded-lg border px-3 py-2 text-xs text-[var(--status-danger)]"
                    style={{
                      borderColor: "var(--qt-tag-risk-border)",
                      backgroundColor: "var(--qt-tag-risk-bg)",
                    }}
                  >
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{errorMsg}</span>
                  </div>
                ) : null}

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => void handleSubmit()}
                    disabled={!content.trim() || submitting}
                    className="cta-primary inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold disabled:opacity-45"
                  >
                    {submitting ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Send className="h-3.5 w-3.5" />
                    )}
                    <span>{submitting ? "提交中…" : "直接提交反馈"}</span>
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
            )}
          </div>
        </div>
      ) : null}
    </>
  );
}
