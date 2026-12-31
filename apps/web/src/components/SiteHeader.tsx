"use client";

import { useEffect, useState } from "react";
import {
  Activity,
  Github,
  Globe,
  MessageSquarePlus,
  Moon,
  Search,
  Server,
  Sun,
} from "lucide-react";
import type { BrandId } from "@ferret/core";
import { BrandIcon } from "./BrandIcons";

export type TopChannelKey =
  | "gpt"
  | "claude"
  | "gemini"
  | "coding"
  | "grok"
  | "infra"
  | "relays"
  | "regions"
  | "resets";

interface SiteHeaderProps {
  theme: "dark" | "light";
  activeChannel: TopChannelKey;
  onSelectChannel: (ch: TopChannelKey) => void;
  onToggleTheme: () => void;
  onOpenSearch: () => void;
  onOpenFeedback: () => void;
  merchantCount: number;
  syncedAgo: string;
}

const BRAND_TABS: Array<{ key: TopChannelKey; slug: string; label: string; brand: BrandId }> = [
  { key: "gpt", slug: "openai", label: "GPT / Codex", brand: "openai" },
  { key: "claude", slug: "claude", label: "Claude", brand: "claude" },
  { key: "gemini", slug: "gemini", label: "Gemini / 反重力", brand: "gemini" },
  { key: "coding", slug: "coding", label: "Cursor & 编程", brand: "cursor" },
  { key: "grok", slug: "grok", label: "Grok", brand: "grok" },
  { key: "infra", slug: "tools", label: "创作与配套", brand: "infra" },
];

export function SiteHeader({
  theme,
  activeChannel,
  onSelectChannel,
  onToggleTheme,
  onOpenSearch,
  onOpenFeedback,
  merchantCount,
  syncedAgo,
}: SiteHeaderProps) {
  const [shortcut, setShortcut] = useState("Ctrl K");
  useEffect(() => {
    if (/Mac|iPhone|iPad/.test(navigator.platform)) setShortcut("⌘K");
  }, []);

  return (
    <div className="sticky top-0 z-40">
      {/* Row 1: 58px Brand & Utility Bar */}
      <header
        className="h-[58px] backdrop-blur-md"
        style={{
          backgroundColor: "var(--header-bg)",
        }}
      >
        <div className="mx-auto flex h-full max-w-[1560px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-4">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                onSelectChannel("gpt");
              }}
              className="flex shrink-0 items-center gap-2.5"
            >
              <img
                src="/logo.jpg"
                alt="雪貂 Ferret Logo"
                width={28}
                height={28}
                className="h-7 w-7 rounded-[7px] object-cover ring-1 ring-white/10"
              />
              <span className="text-[15px] font-semibold text-[var(--ink-primary)]">雪貂</span>
              <span className="-ml-1 hidden text-[13px] font-medium text-[var(--ink-muted)] min-[380px]:inline">
                Ferret
              </span>
            </a>

            <div className="hidden items-center gap-2 text-xs text-[var(--ink-muted)] md:inline-flex">
              <span
                className="pulse-ok h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: "var(--status-ok)" }}
              />
              <span>
                <strong className="font-mono-num font-medium text-[var(--ink-secondary)]">
                  {merchantCount}
                </strong>{" "}
                家店铺 ·{" "}
                <strong className="font-mono-num font-medium text-[var(--ink-secondary)]">
                  {syncedAgo}
                </strong>{" "}
                同步
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={onOpenSearch}
              className="flex h-8.5 w-8.5 items-center justify-center gap-2 rounded-full border text-[13px] transition-colors hover:border-[var(--border-strong)] sm:w-auto sm:min-w-[228px] sm:justify-between sm:px-3.5"
              style={{
                borderColor: "var(--border-subtle)",
                backgroundColor: "var(--bg-surface-2)",
                color: "var(--ink-muted)",
              }}
              aria-label="快速搜索"
            >
              <span className="flex items-center gap-2">
                <Search className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                <span className="hidden sm:inline">搜订阅、中转、重置...</span>
              </span>
              <kbd
                className="hidden rounded border px-1.5 py-0.5 font-mono-num text-[11px] sm:inline-block"
                style={{
                  borderColor: "var(--border-subtle)",
                  backgroundColor: "var(--bg-surface-3)",
                  color: "var(--ink-secondary)",
                }}
              >
                {shortcut}
              </kbd>
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              className="flex h-8.5 w-8.5 items-center justify-center rounded-full border transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
              style={{
                borderColor: "var(--border-subtle)",
                backgroundColor: "var(--bg-surface-2)",
                color: "var(--ink-secondary)",
              }}
              title={theme === "dark" ? "切换浅色模式" : "切换午夜深色"}
              aria-label="切换主题"
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={onOpenFeedback}
              className="hidden h-8.5 w-8.5 items-center justify-center rounded-full border transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)] sm:flex"
              style={{
                borderColor: "var(--border-subtle)",
                backgroundColor: "var(--bg-surface-2)",
                color: "var(--ink-secondary)",
              }}
              title="反馈建议"
              aria-label="反馈建议"
            >
              <MessageSquarePlus className="h-4 w-4" />
            </button>

            <a
              href="https://github.com/mihoojj/ferret"
              target="_blank"
              rel="noreferrer noopener"
              title="在 GitHub 查看源码"
              aria-label="在 GitHub 查看源码"
              className="flex h-8.5 w-8.5 items-center justify-center rounded-full border transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
              style={{
                borderColor: "var(--border-subtle)",
                backgroundColor: "var(--bg-surface-2)",
                color: "var(--ink-secondary)",
              }}
            >
              <Github className="h-4 w-4" />
            </a>

            <a
              href="/submit"
              className="cta-primary inline-flex h-8.5 items-center rounded-full px-4 text-[13px] font-semibold"
            >
              申请收录
            </a>
          </div>
        </div>
      </header>

      {/* Row 2: 44px Brand & Channel Subnav Bar */}
      <nav
        aria-label="商品与工具频道"
        className="h-11 border-b backdrop-blur-md"
        style={{
          borderColor: "var(--border-subtle)",
          backgroundColor: "var(--subnav-bg)",
        }}
      >
        <div className="no-scrollbar mx-auto flex h-full max-w-[1560px] items-center gap-1 overflow-x-auto px-4 sm:px-6 lg:px-8">
          {BRAND_TABS.map((tab) => (
            <SubnavTab
              key={tab.key}
              href={`/radar/${tab.slug}`}
              active={activeChannel === tab.key}
              onClick={() => onSelectChannel(tab.key)}
            >
              <BrandIcon brand={tab.brand} className="h-3.5 w-3.5 shrink-0" />
              <span>{tab.label}</span>
            </SubnavTab>
          ))}

          <span
            className="mx-1.5 h-4 w-px shrink-0"
            style={{ backgroundColor: "var(--border-subtle)" }}
          />

          <SubnavTab
            href="/relays"
            active={activeChannel === "relays"}
            onClick={() => onSelectChannel("relays")}
          >
            <Server className="h-3.5 w-3.5 shrink-0" />
            <span>API 中转站</span>
          </SubnavTab>

          <SubnavTab
            href="/regions"
            active={activeChannel === "regions"}
            onClick={() => onSelectChannel("regions")}
          >
            <Globe className="h-3.5 w-3.5 shrink-0" />
            <span>官方低价区</span>
          </SubnavTab>

          <SubnavTab
            href="/resets"
            active={activeChannel === "resets"}
            onClick={() => onSelectChannel("resets")}
          >
            <Activity className="h-3.5 w-3.5 shrink-0" />
            <span>重置监控</span>
            <span
              className="pulse-ok h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: "var(--status-ok)" }}
            />
          </SubnavTab>
        </div>
      </nav>
    </div>
  );
}

function SubnavTab({
  href,
  active,
  onClick,
  children,
}: {
  href: string;
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <a
      href={href}
      onClick={(e) => {
        e.preventDefault();
        onClick();
      }}
      className="relative inline-flex h-full shrink-0 items-center gap-1.5 px-3 text-[13px] whitespace-nowrap transition-colors"
      style={{
        color: active ? "var(--ink-primary)" : "var(--ink-secondary)",
        fontWeight: active ? 600 : 500,
      }}
    >
      {children}
      {active ? (
        <span
          className="absolute right-2.5 bottom-0 left-2.5 h-[2px] rounded-t"
          style={{ backgroundColor: "var(--brand-primary)" }}
        />
      ) : null}
    </a>
  );
}
