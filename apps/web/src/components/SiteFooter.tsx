"use client";

import { Check, Copy, Terminal } from "lucide-react";
import { useState } from "react";

const MCP_CMD = "claude mcp add ferret -- npx -y ferret-price-mcp";

export function SiteFooter({ onOpenSubmit }: { onOpenSubmit: () => void }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(MCP_CMD);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <footer
      className="mt-14 border-t"
      style={{
        borderColor: "var(--border-subtle)",
        backgroundColor: "var(--bg-canvas-deep)",
      }}
    >
      <div className="mx-auto max-w-[1560px] px-4 pt-10 sm:px-6 lg:px-8">
        {/* Layer 1: Action bar (MCP one-liner + merchant onboarding) */}
        <div
          className="surface-card flex flex-col justify-between gap-4 rounded-2xl p-5 lg:flex-row lg:items-center"
          style={{ borderColor: "var(--border-strong)" }}
        >
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--ink-primary)]">
              <Terminal className="h-4 w-4 text-[var(--brand-glow)]" />
              <span>免 Key 一行命令接入 AI Agent（MCP 协议）</span>
            </div>
            <p className="mt-1 text-[13px] text-[var(--ink-secondary)]">
              在 Claude Code、Cursor 或 Codex 中直接提问“今天买 ChatGPT Plus / Claude Max 哪家最稳最划算”。
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 font-mono-num text-xs text-[var(--ink-primary)] transition-colors hover:border-[var(--border-strong)]"
              style={{
                borderColor: "var(--border-subtle)",
                backgroundColor: "var(--bg-canvas)",
              }}
            >
              <span className="truncate max-w-[260px] sm:max-w-none">{MCP_CMD}</span>
              {copied ? (
                <Check className="h-3.5 w-3.5 shrink-0 text-[var(--status-ok)]" />
              ) : (
                <Copy className="h-3.5 w-3.5 shrink-0 text-[var(--ink-muted)]" />
              )}
            </button>

            <a
              href="/llms.txt"
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-9 items-center rounded-lg border px-3 text-[13px] font-medium text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              /llms.txt
            </a>

            <button
              type="button"
              onClick={onOpenSubmit}
              className="cta-primary inline-flex h-9 items-center rounded-lg px-3.5 text-[13px] font-semibold"
            >
              商家免费收录
            </button>
          </div>
        </div>

        {/* Layer 2: 4-column directory */}
        <div className="mt-10 grid grid-cols-2 gap-8 pb-10 text-[13px] sm:grid-cols-4">
          <div>
            <h4 className="font-semibold text-[var(--ink-primary)]">比价频道</h4>
            <ul className="mt-3 space-y-2 text-[var(--ink-secondary)]">
              <li><a href="#workbench" className="hover:text-[var(--ink-primary)]">AI 订阅发卡比价</a></li>
              <li><a href="#workbench" className="hover:text-[var(--ink-primary)]">API 中转站实测</a></li>
              <li><a href="#workbench" className="hover:text-[var(--ink-primary)]">官方低价区汇率对照</a></li>
              <li><a href="#workbench" className="hover:text-[var(--ink-primary)]">官方额度重置监控</a></li>
            </ul>
          </div>

          <div>
            <h4 className="font-semibold text-[var(--ink-primary)]">开发者与开放数据</h4>
            <ul className="mt-3 space-y-2 text-[var(--ink-secondary)]">
              <li><a href="/api/v1/slices/summary.json" target="_blank" rel="noreferrer" className="hover:text-[var(--ink-primary)]">静态切片 summary.json</a></li>
              <li><a href="/api/v1/slices/relays.json" target="_blank" rel="noreferrer" className="hover:text-[var(--ink-primary)]">中转探活 relays.json</a></li>
              <li><a href="/api/v1/resets/codex" target="_blank" rel="noreferrer" className="hover:text-[var(--ink-primary)]">重置监控 API</a></li>
              <li><a href="/llms.txt" target="_blank" rel="noreferrer" className="hover:text-[var(--ink-primary)]">Agent 索引 /llms.txt</a></li>
            </ul>
          </div>

          <div>
            <h4 className="font-semibold text-[var(--ink-primary)]">避坑透明口径</h4>
            <ul className="mt-3 space-y-2 text-[var(--ink-secondary)]">
              <li>真实到手价 = 标价 × (1 + 手续费率)</li>
              <li>自动标出「仅保首登 / 需交密码」</li>
              <li>低于中位价 28% 自动触发异常预警</li>
              <li>中转统一按「¥ / 官方 $1 用量」折算</li>
            </ul>
          </div>

          <div>
            <h4 className="font-semibold text-[var(--ink-primary)]">开源社区</h4>
            <ul className="mt-3 space-y-2 text-[var(--ink-secondary)]">
              <li>MIT License · 100% 原创开源</li>
              <li>单容器 Docker + SQLite 零依赖自托管</li>
              <li>支持 Vercel / Cloudflare 静态边缘加速</li>
              <li>欢迎提交 OpenFeed 商家收录 PR</li>
            </ul>
          </div>
        </div>

        {/* Layer 3: Brand status strip */}
        <div
          className="flex flex-col justify-between gap-3 border-t py-5 text-xs sm:flex-row sm:items-center"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          <div className="flex flex-wrap items-center gap-3">
            <img
              src="/logo.jpg"
              alt="雪貂 Ferret"
              width={22}
              height={22}
              className="h-[22px] w-[22px] rounded-[5px] object-cover"
            />
            <span className="font-medium text-[var(--ink-primary)]">雪貂 · Ferret</span>
            <span className="inline-flex items-center gap-1.5 text-[var(--ink-secondary)]">
              <span
                className="pulse-ok h-2 w-2 rounded-full"
                style={{ backgroundColor: "var(--status-ok)" }}
              />
              <span>全部静态切片与探活节点运行正常</span>
            </span>
          </div>

          <div className="flex items-center gap-4 font-mono-num text-[11px] text-[var(--ink-muted)]">
            <span>MIT License</span>
            <a href="/api/v1/health" target="_blank" rel="noreferrer" className="hover:text-[var(--ink-primary)]">
              /api/v1/health
            </a>
            <a href="/llms.txt" target="_blank" rel="noreferrer" className="hover:text-[var(--ink-primary)]">
              /llms.txt
            </a>
          </div>
        </div>
      </div>

      {/* Layer 4: Cropped monumental FERRET watermark */}
      <div className="overflow-hidden pt-1 select-none" aria-hidden="true">
        <div
          className="mx-auto max-w-[1560px] px-4 text-center font-extrabold tracking-[0.06em]"
          style={{
            fontSize: "clamp(4.5rem, 15vw, 13rem)",
            lineHeight: 0.78,
            color: "var(--watermark-ink)",
            transform: "translateY(14%)",
          }}
        >
          FERRET
        </div>
      </div>
    </footer>
  );
}
