import { ArrowLeft, Github } from "lucide-react";

const SUB_NAV = [
  { href: "/submit", label: "申请收录" },
  { href: "/promote", label: "单品置顶" },
  { href: "/pro", label: "商家 Pro" },
  { href: "/open-shop", label: "开店指南" },
  { href: "/disclosure", label: "商业披露" },
];

export function SubpageHeader({ activePath }: { activePath: string }) {
  return (
    <header
      className="sticky top-0 z-30 border-b backdrop-blur-md"
      style={{
        borderColor: "var(--border-subtle)",
        backgroundColor: "var(--header-bg)",
      }}
    >
      <div className="mx-auto flex h-14 max-w-[1160px] items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-5">
          <a href="/" className="flex shrink-0 items-center gap-2">
            <img
              src="/logo.jpg"
              alt="雪貂 Ferret"
              width={26}
              height={26}
              className="h-[26px] w-[26px] rounded-[6px] object-cover ring-1 ring-white/10"
            />
            <span className="text-[15px] font-semibold text-[var(--ink-primary)]">
              雪貂 <span className="font-normal text-[var(--ink-muted)]">Ferret</span>
            </span>
          </a>

          <nav className="hidden items-center gap-1 md:flex" aria-label="商家与合作导航">
            {SUB_NAV.map((item) => {
              const active = item.href === activePath;
              return (
                <a
                  key={item.href}
                  href={item.href}
                  className="rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors"
                  style={
                    active
                      ? {
                          backgroundColor: "var(--bg-surface-2)",
                          color: "var(--ink-primary)",
                        }
                      : { color: "var(--ink-muted)" }
                  }
                >
                  {item.label}
                </a>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          <a
            href="/"
            className="inline-flex h-8 items-center gap-1.5 rounded-[7px] border px-3 text-xs font-medium text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
            style={{ borderColor: "var(--border-subtle)" }}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>返回比价首页</span>
          </a>
          <a
            href="https://github.com/mihoojj/ferret"
            target="_blank"
            rel="noreferrer noopener"
            className="hidden h-8 items-center gap-1.5 rounded-[7px] border px-3 text-xs font-medium text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)] sm:inline-flex"
            style={{ borderColor: "var(--border-subtle)" }}
          >
            <Github className="h-3.5 w-3.5" />
            <span>GitHub</span>
          </a>
        </div>
      </div>
    </header>
  );
}
