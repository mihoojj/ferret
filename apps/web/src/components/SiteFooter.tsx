"use client";

import { Github, MessageSquarePlus, UserPlus } from "lucide-react";

const COMMUNITY_LINKS = {
  qqGroup: "https://qm.qq.com/q/RVecCuY2UE",
  tgChannel: "https://t.me/+tn07Jw57VBI2ZTNl",
  tgGroup: "https://t.me/+vXClGrOblQQ2MzY1",
  github: "https://github.com/mihoojj/ferret",
};

function QqIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M12.003 2C7.42 2 5.38 5.25 5.38 9.25c0 .7.07 1.38.2 2.02-.95.88-1.83 2.28-1.94 3.55-.1.97.33 1.48.94 1.36.4-.08.8-.42 1.18-.93.36 1.07.98 2 1.82 2.71-.64.26-1.35.75-1.35 1.4 0 .88 1.24 1.38 2.86 1.38 1.17 0 2.13-.32 2.52-.8.13.01.26.02.39.02.13 0 .26-.01.39-.02.39.48 1.35.8 2.52.8 1.62 0 2.86-.5 2.86-1.38 0-.65-.71-1.14-1.35-1.4.84-.71 1.46-1.64 1.82-2.71.38.51.78.85 1.18.93.61.12 1.04-.39.94-1.36-.11-1.27-.99-2.67-1.94-3.55.13-.64.2-1.32.2-2.02C18.625 5.25 16.585 2 12.003 2z" />
    </svg>
  );
}

function TelegramIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm4.64 6.8c-.15 1.58-.8 5.42-1.13 7.19-.14.75-.42 1-.68 1.03-.58.05-1.02-.38-1.58-.75-.88-.58-1.38-.94-2.23-1.5-.99-.65-.35-1.01.22-1.59.15-.15 2.71-2.48 2.76-2.69a.2.2 0 0 0-.05-.18c-.06-.05-.14-.03-.21-.02-.09.02-1.49.95-4.22 2.79-.4.27-.76.41-1.08.4-.36-.01-1.04-.2-1.55-.37-.63-.2-1.12-.31-1.08-.66.02-.18.27-.36.74-.55 2.92-1.27 4.86-2.11 5.83-2.51 2.78-1.16 3.35-1.36 3.73-1.36.08 0 .27.02.39.12.1.08.13.19.14.27-.01.06.01.24 0 .38z" />
    </svg>
  );
}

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
              自然比价排序 0 抽成、绝不售卖排名；兼容 Dujiao-Next / 公开目录 / Schema.org / New-API / Sub2API 自动同步。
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
            <a href="/disclosure" className="transition-colors hover:text-[var(--ink-primary)]">
              商业披露
            </a>
            <a
              href={COMMUNITY_LINKS.tgChannel}
              target="_blank"
              rel="noreferrer noopener"
              className="transition-colors hover:text-[var(--ink-primary)]"
            >
              TG 播报频道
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
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className="font-mono-num text-xs text-[var(--ink-muted)]">
              © 2026 雪貂 · Ferret · AGPL-3.0
            </span>

            {/* Sleek Circular Community Icons: QQ · Telegram · GitHub · Feedback · Submit */}
            <div className="flex items-center gap-2">
              <a
                href={COMMUNITY_LINKS.qqGroup}
                target="_blank"
                rel="noreferrer noopener"
                title="加入 QQ 交流群"
                aria-label="加入 QQ 交流群"
                className="flex h-8 w-8 items-center justify-center rounded-full border text-[#38BDF8] transition-colors hover:border-[#38BDF8]/50 hover:bg-[#38BDF8]/10"
                style={{
                  borderColor: "var(--border-subtle)",
                  backgroundColor: "var(--bg-surface-2)",
                }}
              >
                <QqIcon className="h-4 w-4" />
              </a>

              <a
                href={COMMUNITY_LINKS.tgGroup}
                target="_blank"
                rel="noreferrer noopener"
                title="加入 Telegram 交流群"
                aria-label="加入 Telegram 交流群"
                className="flex h-8 w-8 items-center justify-center rounded-full border text-[#29B6F6] transition-colors hover:border-[#29B6F6]/50 hover:bg-[#29B6F6]/10"
                style={{
                  borderColor: "var(--border-subtle)",
                  backgroundColor: "var(--bg-surface-2)",
                }}
              >
                <TelegramIcon className="h-4 w-4" />
              </a>

              <a
                href={COMMUNITY_LINKS.github}
                target="_blank"
                rel="noreferrer noopener"
                title="GitHub 开源仓库"
                aria-label="GitHub 开源仓库"
                className="flex h-8 w-8 items-center justify-center rounded-full border text-[var(--ink-primary)] transition-colors hover:border-[var(--border-strong)]"
                style={{
                  borderColor: "var(--border-subtle)",
                  backgroundColor: "var(--bg-surface-2)",
                }}
              >
                <Github className="h-4 w-4" />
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
