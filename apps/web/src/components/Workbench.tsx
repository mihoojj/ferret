"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import type {
  CatalogSummarySlice,
  OfficialRegionOffer,
  RelayProvider,
  ResetPlatformKey,
  SkuItem,
  SkuSummary,
  SubscriptionQuote,
} from "@ferret/core";
import { CommandSearch } from "./CommandSearch";
import { CompactHero } from "./CompactHero";
import { CompareDrawer, type PinnedCompareItem } from "./CompareDrawer";
import { FeedbackWidget } from "./FeedbackWidget";
import { FerretToTop } from "./FerretToTop";
import { OfficialRegions } from "./OfficialRegions";
import { QuoteTable } from "./QuoteTable";
import { RelayTable } from "./RelayTable";
import { ResetMonitorPanel } from "./ResetMonitorPanel";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader, type TopChannelKey } from "./SiteHeader";
import { formatAge, useNow } from "@/lib/freshness";
import { formatCny } from "@/lib/price";
import { useSkuQuotes } from "@/lib/use-sku-quotes";

const CHANNEL_SIDEBAR_TITLE: Record<
  "gpt" | "claude" | "gemini" | "coding" | "grok" | "infra",
  string
> = {
  gpt: "GPT / Codex",
  claude: "Claude 规格",
  gemini: "Gemini / 反重力",
  coding: "编程与搜索",
  grok: "Grok 规格",
  infra: "创作与配套",
};

/** Long enough to skip rows the pointer only passes over on its way down the list. */
const HOVER_PREFETCH_MS = 100;

export interface WorkbenchData {
  summary: Omit<CatalogSummarySlice, "skus">;
  skus: SkuSummary[];
  /** The SKU the page opens on, with quotes. Null on pages that show no quote table. */
  initialSku: SkuItem | null;
  relays: RelayProvider[];
  regions: OfficialRegionOffer[];
}

interface WorkbenchProps extends WorkbenchData {
  initialChannel?: TopChannelKey;
  initialSkuId?: string;
}

function isBrandChannel(
  ch: TopChannelKey,
): ch is "gpt" | "claude" | "gemini" | "coding" | "grok" | "infra" {
  return (
    ch === "gpt" ||
    ch === "claude" ||
    ch === "gemini" ||
    ch === "coding" ||
    ch === "grok" ||
    ch === "infra"
  );
}

const CHANNEL_TO_RADAR_SLUG: Record<
  "gpt" | "claude" | "gemini" | "coding" | "grok" | "infra",
  string
> = {
  gpt: "openai",
  claude: "claude",
  gemini: "gemini",
  coding: "coding",
  grok: "grok",
  infra: "tools",
};

const RADAR_SLUG_TO_CHANNEL: Record<string, TopChannelKey> = {
  openai: "gpt",
  claude: "claude",
  gemini: "gemini",
  coding: "coding",
  grok: "grok",
  tools: "infra",
};

function channelToPath(ch: TopChannelKey): string {
  if (ch === "gpt") return "/";
  if (ch === "relays") return "/relays";
  if (ch === "regions") return "/regions";
  if (ch === "resets") return "/resets";
  return `/radar/${CHANNEL_TO_RADAR_SLUG[ch]}`;
}

export function Workbench({
  summary,
  skus,
  initialSku,
  relays,
  regions,
  initialChannel = "gpt",
  initialSkuId,
}: WorkbenchProps) {
  const defaultSku =
    (initialSkuId ? skus.find((s) => s.id === initialSkuId) : undefined) ??
    (isBrandChannel(initialChannel)
      ? skus.find((s) => s.categoryGroup === initialChannel)
      : undefined) ??
    skus[0]!;

  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [channel, setChannel] = useState<TopChannelKey>(initialChannel);
  const [activeSkuId, setActiveSkuId] = useState<string>(defaultSku.id);
  const [resetPlatform, setResetPlatform] = useState<ResetPlatformKey>("codex");
  const [currency, setCurrency] = useState<"CNY" | "USDT">("CNY");
  const [compareItems, setCompareItems] = useState<PinnedCompareItem[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [skuListOpen, setSkuListOpen] = useState(false);
  const now = useNow();
  // Decided by the landing page, not the live path: hiding it on a SKU click would shift the list under the cursor
  const startedAtHome = initialChannel === "gpt" && !initialSkuId;

  const pushPath = (nextPath: string) => {
    if (typeof window !== "undefined" && window.location.pathname !== nextPath) {
      window.history.pushState(null, "", nextPath);
    }
  };

  useEffect(() => {
    const saved = window.localStorage.getItem("ferret_theme");
    if (saved === "light" || saved === "dark") {
      setTheme(saved);
      document.documentElement.setAttribute("data-theme", saved);
    }
  }, []);

  useEffect(() => {
    const onPopState = () => {
      const p = window.location.pathname;
      if (p === "/relays") {
        setChannel("relays");
      } else if (p === "/regions") {
        setChannel("regions");
      } else if (p === "/resets") {
        setChannel("resets");
      } else if (p.startsWith("/radar/")) {
        const slug = p.slice(7);
        const ch = RADAR_SLUG_TO_CHANNEL[slug];
        if (ch && isBrandChannel(ch)) {
          setChannel(ch);
          const first = skus.find((s) => s.categoryGroup === ch);
          if (first) setActiveSkuId(first.id);
        }
      } else if (p.startsWith("/price/")) {
        const id = p.slice(7);
        const found = skus.find((s) => s.id === id);
        if (found) {
          const ch = found.categoryGroup === "creative" ? "infra" : found.categoryGroup;
          setChannel(ch);
          setActiveSkuId(found.id);
        }
      } else {
        setChannel("gpt");
        const first = skus.find((s) => s.categoryGroup === "gpt") ?? skus[0];
        if (first) setActiveSkuId(first.id);
      }
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [skus]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const toggleTheme = () => {
    setTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      window.localStorage.setItem("ferret_theme", next);
      return next;
    });
  };

  const handleSelectChannel = (next: TopChannelKey) => {
    setChannel(next);
    if (isBrandChannel(next)) {
      const firstMatch = skus.find((s) => s.categoryGroup === next);
      if (firstMatch) setActiveSkuId(firstMatch.id);
    }
    pushPath(channelToPath(next));
  };

  const handleSelectSku = (skuId: string) => {
    const target = skus.find((s) => s.id === skuId);
    setSkuListOpen(false);
    if (target) {
      const ch = target.categoryGroup === "creative" ? "infra" : target.categoryGroup;
      setChannel(ch);
      setActiveSkuId(target.id);
      pushPath(`/price/${target.id}`);
    }
  };

  const activeBrandChannel: "gpt" | "claude" | "gemini" | "coding" | "grok" | "infra" =
    isBrandChannel(channel) ? channel : "gpt";

  const channelSkus = useMemo(() => {
    if (!isBrandChannel(channel)) return [];
    return skus.filter((s) => (s.categoryGroup === "creative" ? "infra" : s.categoryGroup) === channel);
  }, [skus, channel]);

  const groupedChannelSkus = useMemo(() => {
    const groups = new Map<string, SkuSummary[]>();
    for (const item of channelSkus) {
      const arr = groups.get(item.subGroup) ?? [];
      arr.push(item);
      groups.set(item.subGroup, arr);
    }
    return Array.from(groups.entries());
  }, [channelSkus]);

  const activeMeta = useMemo(
    () => channelSkus.find((s) => s.id === activeSkuId) ?? channelSkus[0] ?? skus[0]!,
    [channelSkus, activeSkuId, skus],
  );
  const {
    activeSku,
    state: skuState,
    load: loadSku,
  } = useSkuQuotes(initialSku, isBrandChannel(channel) ? activeMeta.id : null);
  const shownSku = useMemo<SkuItem>(
    () => activeSku ?? { ...activeMeta, quotes: [] },
    [activeSku, activeMeta],
  );

  const hoverTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const prefetchSoon = (skuId: string) => {
    clearTimeout(hoverTimer.current);
    hoverTimer.current = setTimeout(() => void loadSku(skuId), HOVER_PREFETCH_MS);
  };

  const compareIds = useMemo(() => compareItems.map((i) => i.quote.id), [compareItems]);

  const handleToggleCompare = (quote: SubscriptionQuote, skuName: string) => {
    setCompareItems((prev) => {
      const exists = prev.some((p) => p.quote.id === quote.id);
      if (exists) return prev.filter((p) => p.quote.id !== quote.id);
      if (prev.length >= 3) return [...prev.slice(1), { skuName, quote }];
      return [...prev, { skuName, quote }];
    });
  };

  const jumpToSku = (skuId: string) => {
    handleSelectSku(skuId);
    const el = document.getElementById("workbench");
    el?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const jumpToReset = (plat: ResetPlatformKey) => {
    setResetPlatform(plat);
    setChannel("resets");
    pushPath("/resets");
    const el = document.getElementById("workbench");
    el?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader
        theme={theme}
        activeChannel={channel}
        onSelectChannel={handleSelectChannel}
        onToggleTheme={toggleTheme}
        onOpenSearch={() => setSearchOpen(true)}
        onOpenFeedback={() => setFeedbackOpen(true)}
        merchantCount={summary.merchantCount}
        syncedAgo={formatAge(summary.generatedAt, now)}
      />

      {startedAtHome && channel === "gpt" ? (
        <CompactHero marquee={summary.marquee} skus={skus} onSelectSku={jumpToSku} />
      ) : null}

      {/* Exact v3 Full-Width Product Workbench (1560px) */}
      <main id="workbench" className="mx-auto w-full max-w-[1560px] flex-1 px-4 pt-5 pb-10 sm:px-6 lg:px-8">
        {isBrandChannel(channel) ? (
          <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[232px_minmax(0,1fr)]">
            {/* Left Sticky SKU Tree with SEO-crawlable <a> links + instant client switch */}
            <aside
              aria-label="当前品牌规格列表"
              className="no-scrollbar rounded-2xl border p-1.5 lg:sticky lg:px-2.5 lg:py-3 lg:top-[106px] lg:max-h-[calc(100vh-124px)] lg:overflow-y-auto"
              style={{
                backgroundColor: "var(--bg-surface-1)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <button
                type="button"
                onClick={() => setSkuListOpen((v) => !v)}
                aria-expanded={skuListOpen}
                aria-controls="sku-list"
                className="flex min-h-11 w-full items-center gap-2 px-2.5 text-left text-sm lg:hidden"
              >
                <span className="min-w-0 flex-1 truncate font-medium text-[var(--ink-primary)]">
                  {activeMeta.shortName}
                </span>
                <span className="shrink-0 text-xs text-[var(--ink-secondary)]">
                  切换规格 · {channelSkus.length}
                </span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-[var(--ink-muted)] transition-transform ${
                    skuListOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              <div id="sku-list" className={`${skuListOpen ? "" : "hidden"} lg:block`}>
                <div
                  className="mb-2 flex items-center justify-between border-b px-2.5 pb-2 text-xs font-medium text-[var(--ink-muted)]"
                  style={{ borderColor: "var(--border-subtle)" }}
                >
                  <span>
                    {CHANNEL_SIDEBAR_TITLE[activeBrandChannel]} · {channelSkus.length}
                  </span>
                  <span>最低价</span>
                </div>

                <div className="space-y-1.5">
                  {groupedChannelSkus.map(([subGroup, items]) => (
                    <div key={subGroup}>
                      <div className="px-2.5 pt-2 pb-1 text-[11px] font-semibold tracking-wider text-[var(--ink-muted)]">
                        {subGroup}
                      </div>
                      <div className="flex flex-col gap-0.5">
                        {items.map((item) => {
                          const selected = item.id === activeMeta.id;
                          return (
                            <a
                              key={item.id}
                              href={`/price/${item.id}`}
                              onClick={(e) => {
                                e.preventDefault();
                                handleSelectSku(item.id);
                              }}
                              onMouseEnter={() => prefetchSoon(item.id)}
                              onMouseLeave={() => clearTimeout(hoverTimer.current)}
                              className="relative flex w-full items-center justify-between gap-2 overflow-hidden rounded-lg border px-2.5 py-2 text-left text-[13.5px] transition-colors"
                              style={
                                selected
                                  ? {
                                      backgroundColor: "var(--bg-surface-2)",
                                      borderColor: "var(--border-subtle)",
                                      color: "var(--ink-primary)",
                                      fontWeight: 500,
                                    }
                                  : {
                                      backgroundColor: "transparent",
                                      borderColor: "transparent",
                                      color: "var(--ink-secondary)",
                                    }
                              }
                            >
                              {selected ? (
                                <span
                                  className="absolute top-1.5 bottom-1.5 left-0 w-[2px] rounded-r"
                                  style={{ backgroundColor: "var(--brand-primary)" }}
                                />
                              ) : null}
                              <span className="truncate">{item.shortName}</span>
                              <span
                                className="font-mono-num shrink-0 text-xs"
                                style={{
                                  color: selected ? "var(--brand-glow)" : "var(--ink-muted)",
                                }}
                              >
                                {item.quotesCount === 0
                                  ? "—"
                                  : item.inStockCount === 0
                                    ? "缺货"
                                    : formatCny(item.minLandedCny)}
                              </span>
                            </a>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </aside>

            {/* Right Quote Pane + Bottom Decision Deck */}
            <QuoteTable
              sku={shownSku}
              loadState={skuState}
              onRetry={() => void loadSku(activeMeta.id)}
              allSkus={skus}
              regions={regions}
              fxUsdCny={summary.fxUsdCny}
              generatedAt={summary.generatedAt}
              now={now}
              currency={currency}
              onChangeCurrency={setCurrency}
              compareIds={compareIds}
              onToggleCompare={handleToggleCompare}
              onSelectSku={jumpToSku}
              onJumpReset={jumpToReset}
              onOpenRelays={() => handleSelectChannel("relays")}
            />
          </div>
        ) : null}

        {channel === "relays" ? (
          <RelayTable relays={relays} fxUsdCny={summary.fxUsdCny} />
        ) : null}
        {channel === "regions" ? (
          <OfficialRegions regions={regions} skus={skus} onSelectSku={jumpToSku} />
        ) : null}
        {channel === "resets" ? <ResetMonitorPanel initialPlatform={resetPlatform} /> : null}
      </main>

      <SiteFooter onOpenFeedback={() => setFeedbackOpen(true)} />

      <FerretToTop />

      <CompareDrawer
        items={compareItems}
        open={drawerOpen}
        onOpen={() => setDrawerOpen(true)}
        onClose={() => setDrawerOpen(false)}
        onRemove={(quoteId) =>
          setCompareItems((prev) => prev.filter((item) => item.quote.id !== quoteId))
        }
        onClear={() => {
          setCompareItems([]);
          setDrawerOpen(false);
        }}
      />

      <FeedbackWidget
        hideTrigger
        externalOpen={feedbackOpen}
        onExternalClose={() => setFeedbackOpen(false)}
      />

      <CommandSearch
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        skus={skus}
        relays={relays}
        onPickSku={jumpToSku}
        onOpenRelays={() => handleSelectChannel("relays")}
        onOpenResets={() => jumpToReset("codex")}
      />
    </div>
  );
}
