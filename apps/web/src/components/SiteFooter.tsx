"use client";

export function SiteFooter({ onOpenSubmit }: { onOpenSubmit: () => void }) {
  return (
    <footer
      className="relative mt-12 overflow-hidden border-t"
      style={{
        borderColor: "var(--border-subtle)",
        backgroundColor: "var(--bg-canvas)",
      }}
    >
      <div className="mx-auto max-w-[1560px] px-4 pt-8 pb-6 sm:px-6 lg:px-8">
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
              优质发卡站 / API 中转站免费收录 · 广告赞助合作
            </div>
            <p className="mt-1 text-xs text-[var(--ink-muted)]">
              自然比价排序 0 抽成、绝不售卖排名；同时开放单品顶部独立赞助位与品牌认证合作。
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href="https://github.com/mihoojj/ferret/issues/new?template=merchant-onboarding.yml"
              target="_blank"
              rel="noreferrer noopener"
              className="inline-flex h-8.5 items-center rounded-[7px] border px-3.5 text-xs font-medium text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
              style={{
                borderColor: "var(--border-subtle)",
                backgroundColor: "var(--bg-surface-2)",
              }}
            >
              商务 / 赞助合作
            </a>
            <button
              type="button"
              onClick={onOpenSubmit}
              className="cta-primary inline-flex h-8.5 items-center rounded-[7px] px-3.5 text-xs font-semibold"
            >
              商家免费收录
            </button>
          </div>
        </div>

        {/* Ultra-Clean Single-Row Footer (zero machine endpoints or essay fluff) */}
        <div
          className="mt-6 flex flex-col justify-between gap-3 border-t pt-5 text-xs text-[var(--ink-muted)] sm:flex-row sm:items-center"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <span className="inline-flex items-center gap-2 text-[var(--ink-primary)]">
              <img
                src="/logo.jpg"
                alt="雪貂 Ferret"
                width={20}
                height={20}
                className="h-5 w-5 rounded-[5px] object-cover ring-1 ring-white/10"
              />
              <strong className="font-semibold">雪貂 · Ferret</strong>
            </span>
            <button
              type="button"
              onClick={onOpenSubmit}
              className="transition-colors hover:text-[var(--ink-primary)]"
            >
              申请收录
            </button>
            <a
              href="https://github.com/mihoojj/ferret/issues/new?template=pitfall-report.yml"
              target="_blank"
              rel="noreferrer noopener"
              className="transition-colors hover:text-[var(--ink-primary)]"
            >
              避坑举报
            </a>
            <a
              href="https://github.com/mihoojj/ferret/tree/main/packages/mcp"
              target="_blank"
              rel="noreferrer noopener"
              className="transition-colors hover:text-[var(--ink-primary)]"
            >
              开发者 MCP
            </a>
            <a
              href="https://github.com/mihoojj/ferret"
              target="_blank"
              rel="noreferrer noopener"
              className="transition-colors hover:text-[var(--ink-primary)]"
            >
              GitHub (AGPL-3.0)
            </a>
          </div>

          <div className="font-mono-num text-xs text-[var(--ink-muted)]">
            © 2026 雪貂 · Ferret · 仅作公开行情聚合参考，不经手交易资金
          </div>
        </div>
      </div>

      {/* Subtle signature cropped watermark */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none overflow-hidden text-center leading-none"
        style={{ height: "64px" }}
      >
        <span
          className="inline-block font-bold tracking-[0.18em] uppercase"
          style={{
            fontSize: "clamp(64px, 11vw, 132px)",
            color: "var(--watermark-ink)",
            transform: "translateY(8%)",
          }}
        >
          FERRET
        </span>
      </div>
    </footer>
  );
}
