"use client";

import { Github, MessageSquarePlus, UserPlus } from "lucide-react";

export function SiteFooter({ onOpenFeedback }: { onOpenFeedback?: () => void }) {
  return (
    <footer
      className="relative mt-12 overflow-hidden border-t"
      style={{
        borderColor: "var(--border-subtle)",
        backgroundColor: "var(--bg-canvas-deep)",
      }}
    >
      <div className="mx-auto max-w-[1560px] px-4 pt-8 pb-4 sm:px-6 lg:px-8">
        {/* Clean Business & Merchant Onboarding Strip */}
        <div
          className="flex flex-col justify-between gap-4 rounded-xl border px-5 py-4 lg:flex-row lg:items-center"
          style={{
            borderColor: "var(--border-subtle)",
            backgroundColor: "var(--bg-surface-1)",
          }}
        >
          <div>
            <div className="text-[15px] font-semibold text-[var(--ink-primary)]">
              优质发卡站 / API 中转站免费收录 · 商务合作
            </div>
            <p className="mt-1 text-xs text-[var(--ink-muted)]">
              自然比价排序 0 抽成、绝不售卖排名；兼容链动小铺 / 16688 / 异次元 / New-API / Sub2API 自动同步。
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href="/promote"
              className="inline-flex h-8.5 items-center rounded-[7px] border px-3.5 text-xs font-medium text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
              style={{
                borderColor: "var(--border-subtle)",
                backgroundColor: "var(--bg-surface-2)",
              }}
            >
              单品置顶
            </a>
            <a
              href="/pro"
              className="inline-flex h-8.5 items-center rounded-[7px] border px-3.5 text-xs font-medium text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
              style={{
                borderColor: "var(--border-subtle)",
                backgroundColor: "var(--bg-surface-2)",
              }}
            >
              商家 Pro
            </a>
            <a
              href="/submit"
              className="cta-primary inline-flex h-8.5 items-center rounded-[7px] px-3.5 text-xs font-semibold"
            >
              商家免费收录
            </a>
          </div>
        </div>

        {/* Ultra-Clean Single-Row Footer + Circular Community Icons */}
        <div
          className="mt-6 flex flex-col justify-between gap-4 border-t pt-5 text-xs text-[var(--ink-muted)] sm:flex-row sm:items-center"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <a href="/" className="inline-flex items-center gap-2 text-[var(--ink-primary)]">
              <img
                src="/logo.jpg"
                alt="雪貂 Ferret"
                width={20}
                height={20}
                className="h-5 w-5 rounded-[5px] object-cover ring-1 ring-white/10"
              />
              <strong className="font-semibold">雪貂 · Ferret</strong>
            </a>
            <a href="/submit" className="transition-colors hover:text-[var(--ink-primary)]">
              申请收录
            </a>
            <a href="/promote" className="transition-colors hover:text-[var(--ink-primary)]">
              单品置顶
            </a>
            <a href="/pro" className="transition-colors hover:text-[var(--ink-primary)]">
              商家 Pro
            </a>
            <a href="/open-shop" className="transition-colors hover:text-[var(--ink-primary)]">
              开店指南
            </a>
            <a href="/disclosure" className="transition-colors hover:text-[var(--ink-primary)]">
              商业披露
            </a>
            {onOpenFeedback ? (
              <button
                type="button"
                onClick={onOpenFeedback}
                className="transition-colors hover:text-[var(--ink-primary)]"
              >
                反馈建议
              </button>
            ) : null}
            <a
              href="https://github.com/mihoojj/ferret"
              target="_blank"
              rel="noreferrer noopener"
              className="transition-colors hover:text-[var(--ink-primary)]"
            >
              GitHub (AGPL-3.0)
            </a>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className="font-mono-num text-xs text-[var(--ink-muted)]">
              © 2026 雪貂 · Ferret · 仅作公开行情聚合参考
            </span>

            {/* Sleek Circular Community & Action Icon Buttons */}
            <div className="flex items-center gap-2">
              <a
                href="https://github.com/mihoojj/ferret"
                target="_blank"
                rel="noreferrer noopener"
                title="GitHub 开源仓库"
                aria-label="GitHub 开源仓库"
                className="flex h-8 w-8 items-center justify-center rounded-full border text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                style={{
                  borderColor: "var(--border-subtle)",
                  backgroundColor: "var(--bg-surface-2)",
                }}
              >
                <Github className="h-3.5 w-3.5" />
              </a>

              {onOpenFeedback ? (
                <button
                  type="button"
                  onClick={onOpenFeedback}
                  title="反馈建议与纠错"
                  aria-label="反馈建议与纠错"
                  className="flex h-8 w-8 items-center justify-center rounded-full border text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                  style={{
                    borderColor: "var(--border-subtle)",
                    backgroundColor: "var(--bg-surface-2)",
                  }}
                >
                  <MessageSquarePlus className="h-3.5 w-3.5" />
                </button>
              ) : null}

              <a
                href="/submit"
                title="申请收录 / 商家入驻"
                aria-label="申请收录 / 商家入驻"
                className="flex h-8 w-8 items-center justify-center rounded-full border text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                style={{
                  borderColor: "var(--border-subtle)",
                  backgroundColor: "var(--bg-surface-2)",
                }}
              >
                <UserPlus className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Restored Signature Monumental Half-Cropped FERRET Watermark */}
      <div className="pointer-events-none overflow-hidden pt-2 select-none" aria-hidden="true">
        <div
          className="ferret-watermark mx-auto max-w-[1560px] px-4 text-center font-extrabold tracking-[0.08em] uppercase"
          style={{
            fontSize: "clamp(4.5rem, 15vw, 13rem)",
            lineHeight: 0.74,
            transform: "translateY(20%)",
          }}
        >
          FERRET
        </div>
      </div>
    </footer>
  );
}
