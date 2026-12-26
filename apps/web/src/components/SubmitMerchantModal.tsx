"use client";

import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Loader2,
  Play,
  X,
} from "lucide-react";
import { useState } from "react";
import type { PitfallTone } from "@ferret/core";

const SAMPLE_FEED = `{
  "schemaVersion": 1,
  "merchant": {
    "id": "your-shop-slug",
    "name": "你的店铺名称",
    "siteUrl": "https://your-shop.example.com",
    "platform": "OpenFeed",
    "paymentFeeRate": 0.02
  },
  "updatedAt": "2026-12-26T00:00:00Z",
  "items": [
    {
      "skuId": "chatgpt-plus",
      "title": "ChatGPT Plus 正规卡密直充 · 免交密码 · 满月全保",
      "priceCny": 92,
      "stock": 25,
      "buyUrl": "https://your-shop.example.com/item/chatgpt-plus"
    }
  ]
}`;

const TONE_CLASS: Record<PitfallTone, string> = {
  safe: "qt-tag-safe",
  warn: "qt-tag-warn",
  risk: "qt-tag-risk",
  neutral: "qt-tag-neutral",
};

interface ValidationItemPreview {
  skuId: string;
  skuName: string | null;
  knownSku: boolean;
  title: string;
  rawPriceCny: number;
  paymentFeeRate: number;
  landedPriceCny: number;
  usdtPrice: number;
  stock: number;
  warrantyLabel: string;
  tags: Array<{ code: string; label: string; tone: PitfallTone }>;
}

interface ValidationReport {
  ok: boolean;
  errors: string[];
  warnings: string[];
  merchant?: {
    id: string;
    name: string;
    siteUrl: string;
    platform: string;
    paymentFeeRate: number;
  };
  items: ValidationItemPreview[];
}

export function SubmitMerchantModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<"validate" | "spec">("validate");
  const [inputMode, setInputMode] = useState<"url" | "json">("url");
  const [feedUrl, setFeedUrl] = useState("");
  const [jsonText, setJsonText] = useState(SAMPLE_FEED);
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState<ValidationReport | null>(null);
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const copyFeed = async () => {
    try {
      await navigator.clipboard.writeText(SAMPLE_FEED);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const runValidate = async () => {
    setLoading(true);
    setReport(null);
    try {
      const res = await fetch("/api/v1/merchants/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          inputMode === "url"
            ? { mode: "url", feedUrl }
            : { mode: "json", payload: jsonText },
        ),
      });
      const data = (await res.json()) as ValidationReport;
      setReport(data);
    } catch {
      setReport({
        ok: false,
        errors: ["校验接口请求失败，请检查本地服务是否运行"],
        warnings: [],
        items: [],
      });
    } finally {
      setLoading(false);
    }
  };

  const buildGitHubIssueUrl = () => {
    const merchantName = report?.merchant?.name || "新商家收录申请";
    const siteUrl = report?.merchant?.siteUrl || "";
    const feePct = Math.round((report?.merchant?.paymentFeeRate ?? 0) * 100);
    const title = `[商家收录] ${merchantName}`;
    const bodyLines = [
      `### 店铺基本信息`,
      `- 店铺名称：${merchantName}`,
      `- 店铺链接：${siteUrl || "（请补充）"}`,
      `- 接入协议：${report?.merchant?.platform || "OpenFeed"}`,
      `- Feed 地址：${feedUrl || "（请补充公开 JSON URL）"}`,
      `- 支付手续费率：${feePct}%`,
      ``,
      `### 已通过 Ferret 在线校验的商品（${report?.items.length ?? 0} 条）`,
      ...(report?.items.slice(0, 8).map(
        (it) =>
          `- \`${it.skuId}\` | 到手价 ¥${it.landedPriceCny.toFixed(1)}（标价 ¥${it.rawPriceCny}）| 库存 ${it.stock} | 标签：${it.tags.map((t) => t.label).join(" / ") || "无"}`,
      ) ?? ["- 待补充"]),
    ];
    const params = new URLSearchParams({
      template: "merchant-onboarding.yml",
      title,
      body: bodyLines.join("\n"),
    });
    return `https://github.com/mihoojj/ferret/issues/new?${params.toString()}`;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 px-4 py-6 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border shadow-2xl"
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
            <h3 className="text-[15px] font-semibold text-[var(--ink-primary)]">
              商家免费收录（OpenFeed 校验 · 零抽成）
            </h3>
            <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
              无竞价排名。在线通过 Zod 协议与避坑标签预检后，可直接提交 GitHub Issue / PR 自动入库。
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--ink-muted)] hover:bg-[var(--bg-surface-2)] hover:text-[var(--ink-primary)]"
            aria-label="关闭弹窗"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div
          className="flex items-center gap-2 border-b px-5 py-2.5 text-xs"
          style={{
            borderColor: "var(--border-subtle)",
            backgroundColor: "var(--bg-canvas)",
          }}
        >
          <button
            type="button"
            onClick={() => setTab("validate")}
            className="rounded-md px-3 py-1.5 font-medium transition-colors"
            style={
              tab === "validate"
                ? {
                    backgroundColor: "var(--bg-surface-2)",
                    color: "var(--ink-primary)",
                  }
                : { color: "var(--ink-muted)" }
            }
          >
            在线校验并提交
          </button>
          <button
            type="button"
            onClick={() => setTab("spec")}
            className="rounded-md px-3 py-1.5 font-medium transition-colors"
            style={
              tab === "spec"
                ? {
                    backgroundColor: "var(--bg-surface-2)",
                    color: "var(--ink-primary)",
                  }
                : { color: "var(--ink-muted)" }
            }
          >
            OpenFeed 协议规范
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {tab === "validate" ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div
                  className="inline-flex rounded-[7px] border p-0.5 text-xs"
                  style={{
                    borderColor: "var(--border-subtle)",
                    backgroundColor: "var(--bg-canvas)",
                  }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setInputMode("url");
                      setReport(null);
                    }}
                    className="rounded-[5px] px-2.5 py-1 font-medium transition-colors"
                    style={
                      inputMode === "url"
                        ? { backgroundColor: "var(--bg-surface-2)", color: "var(--ink-primary)" }
                        : { color: "var(--ink-muted)" }
                    }
                  >
                    Feed URL 拉取
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setInputMode("json");
                      setReport(null);
                    }}
                    className="rounded-[5px] px-2.5 py-1 font-medium transition-colors"
                    style={
                      inputMode === "json"
                        ? { backgroundColor: "var(--bg-surface-2)", color: "var(--ink-primary)" }
                        : { color: "var(--ink-muted)" }
                    }
                  >
                    粘贴 JSON 试跑
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => void runValidate()}
                  disabled={loading}
                  className="cta-primary inline-flex h-8 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold disabled:opacity-60"
                >
                  {loading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Play className="h-3 w-3" />
                  )}
                  <span>{loading ? "校验中..." : "立即校验"}</span>
                </button>
              </div>

              {inputMode === "url" ? (
                <div>
                  <label className="mb-1.5 block text-xs text-[var(--ink-secondary)]">
                    公开 OpenFeed JSON 地址（仅允许公网 HTTPS/HTTP，自动屏蔽内网 SSRF）
                  </label>
                  <input
                    type="url"
                    value={feedUrl}
                    onChange={(e) => setFeedUrl(e.target.value)}
                    placeholder="https://your-shop.example.com/ferret-feed.json"
                    className="h-9 w-full rounded-lg border px-3 font-mono-num text-xs text-[var(--ink-primary)] outline-none placeholder:text-[var(--ink-muted)] focus:border-[var(--border-strong)]"
                    style={{
                      borderColor: "var(--border-subtle)",
                      backgroundColor: "var(--bg-canvas)",
                    }}
                  />
                </div>
              ) : (
                <div>
                  <label className="mb-1.5 block text-xs text-[var(--ink-secondary)]">
                    粘贴你的 OpenFeed JSON 内容（已预填标准样例，可直接点击「立即校验」体验）
                  </label>
                  <textarea
                    value={jsonText}
                    onChange={(e) => setJsonText(e.target.value)}
                    rows={9}
                    spellCheck={false}
                    className="w-full rounded-xl border p-3 font-mono-num text-xs leading-relaxed text-[var(--ink-primary)] outline-none focus:border-[var(--border-strong)]"
                    style={{
                      borderColor: "var(--border-subtle)",
                      backgroundColor: "var(--bg-canvas)",
                    }}
                  />
                </div>
              )}

              {/* Validation Result */}
              {report ? (
                <div
                  className="rounded-xl border p-4"
                  style={{
                    borderColor: report.ok ? "var(--qt-accent-border)" : "var(--border-strong)",
                    backgroundColor: "var(--bg-canvas)",
                  }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-medium">
                      {report.ok ? (
                        <>
                          <CheckCircle2
                            className="h-4 w-4"
                            style={{ color: "var(--qt-accent-ink)" }}
                          />
                          <span style={{ color: "var(--qt-accent-ink)" }}>
                            校验通过 · {report.merchant?.name}（共 {report.items.length} 条商品）
                          </span>
                        </>
                      ) : (
                        <>
                          <AlertCircle
                            className="h-4 w-4"
                            style={{ color: "var(--status-danger)" }}
                          />
                          <span style={{ color: "var(--status-danger)" }}>
                            校验未通过（{report.errors.length} 项错误）
                          </span>
                        </>
                      )}
                    </div>

                    {report.ok ? (
                      <a
                        href={buildGitHubIssueUrl()}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="cta-primary inline-flex h-7 items-center gap-1 rounded-md px-3 text-xs font-semibold"
                      >
                        <span>生成 GitHub 收录 Issue</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    ) : null}
                  </div>

                  {report.errors.length > 0 ? (
                    <ul className="mt-2.5 space-y-1 text-xs text-[var(--status-danger)]">
                      {report.errors.map((err, i) => (
                        <li key={i} className="font-mono-num">
                          • {err}
                        </li>
                      ))}
                    </ul>
                  ) : null}

                  {report.warnings.length > 0 ? (
                    <ul className="mt-2 space-y-1 text-xs text-[var(--status-warn)]">
                      {report.warnings.map((w, i) => (
                        <li key={i}>• {w}</li>
                      ))}
                    </ul>
                  ) : null}

                  {report.ok && report.items.length > 0 ? (
                    <div
                      className="mt-3 divide-y rounded-lg border"
                      style={{ borderColor: "var(--border-subtle)" }}
                    >
                      {report.items.map((item, idx) => (
                        <div
                          key={`${item.skuId}-${idx}`}
                          className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-xs"
                          style={{ borderColor: "var(--border-subtle)" }}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="font-mono-num text-[var(--ink-muted)]">
                                {item.skuId}
                              </span>
                              <span className="truncate font-medium text-[var(--ink-primary)]">
                                {item.title}
                              </span>
                            </div>
                            <div className="mt-1.5 flex flex-wrap gap-1.5">
                              {item.tags.map((tag) => (
                                <span
                                  key={tag.code}
                                  className={`inline-flex h-[20px] items-center rounded px-1.5 text-xs font-medium ${TONE_CLASS[tag.tone]}`}
                                >
                                  {tag.label}
                                </span>
                              ))}
                            </div>
                          </div>
                          <div className="text-right font-mono-num">
                            <div className="text-sm font-semibold text-[var(--ink-primary)]">
                              ¥{item.landedPriceCny.toFixed(1)}
                            </div>
                            <div className="text-[var(--ink-muted)]">
                              标¥{item.rawPriceCny} · 库存 {item.stock}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : (
            <div>
              <div className="mb-2 flex items-center justify-between text-xs text-[var(--ink-secondary)]">
                <span>OpenFeed JSON 协议样例（Zod v1 强校验）</span>
                <button
                  type="button"
                  onClick={() => void copyFeed()}
                  className="inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs hover:border-[var(--border-strong)]"
                  style={{ borderColor: "var(--border-subtle)" }}
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5 text-[var(--status-ok)]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>{copied ? "已复制" : "复制样例"}</span>
                </button>
              </div>

              <pre
                className="max-h-72 overflow-auto rounded-xl border p-3.5 font-mono-num text-xs leading-relaxed text-[var(--ink-secondary)]"
                style={{
                  borderColor: "var(--border-subtle)",
                  backgroundColor: "var(--bg-canvas)",
                }}
              >
                {SAMPLE_FEED}
              </pre>

              <p className="mt-3 text-xs leading-relaxed text-[var(--ink-muted)]">
                开发者也可直接向仓库的{" "}
                <code className="font-mono-num text-[var(--ink-secondary)]">
                  registry/merchants.json
                </code>{" "}
                提交 Pull Request，GitHub Actions 会自动运行{" "}
                <code className="font-mono-num text-[var(--ink-secondary)]">
                  pnpm registry:validate
                </code>{" "}
                校验协议与链接安全性。恶意虚标低价或隐瞒「仅保首登」将被自动标红提示。
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
