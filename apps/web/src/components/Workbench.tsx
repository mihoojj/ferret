"use client";

import { useEffect, useMemo, useState } from "react";
import type {
  CatalogSummarySlice,
  MerchantDirectorySlice,
  OfficialRegionOffer,
  RelayProvider,
  ResetPlatformKey,
  SkuItem,
  SubscriptionQuote,
} from "@ferret/core";
import { CatalogOverview, type PrimaryViewMode } from "./CatalogOverview";
import { CommandSearch } from "./CommandSearch";
import { CompactHero } from "./CompactHero";
import { CompareDrawer, type PinnedCompareItem } from "./CompareDrawer";
import { FeedbackWidget } from "./FeedbackWidget";
import { OfficialRegions } from "./OfficialRegions";
import { QuoteTable } from "./QuoteTable";
import { RelayTable } from "./RelayTable";
import { ResetMonitorPanel } from "./ResetMonitorPanel";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader, type TopChannelKey } from "./SiteHeader";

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

interface WorkbenchProps {
  summary: CatalogSummarySlice;
  skus: SkuItem[];
  merchants: MerchantDirectorySlice;
  relays: RelayProvider[];
  regions: OfficialRegionOffer[];
  initialChannel?: TopChannelKey;
  initialSkuId?: string;
  initialViewMode?: PrimaryViewMode;
  initialBrandFilter?: string;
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
  if (ch === "relays") return "/relays";
  if (ch === "regions") return "/regions";
  if (ch === "resets") return "/resets";
  return `/radar/${CHANNEL_TO_RADAR_SLUG[ch]}`;
}

export function Workbench({
  summary,
  skus,
  merchants,
  relays,
  regions,
  initialChannel = "gpt",
  initialSkuId,
  initialViewMode,
  initialBrandFilter,
}: WorkbenchProps) {
  const defaultSku =
    (initialSkuId ? skus.find((s) => s.id === initialSkuId) : undefined) ??
    (isBrandChannel(initialChannel)
      ? skus.find((s) => s.categoryGroup === initialChannel)
      : undefined) ??
    skus[0]!;

  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [channel, setChannel] = useState<TopChannelKey>(initialChannel);
  const [viewMode, setViewMode] = useState<PrimaryViewMode>(
    initialViewMode ?? (initialSkuId ? "detail" : "catalog"),
  );
  const [brandFilter, setBrandFilter] = useState<string>(
    initialBrandFilter ?? (initialSkuId ? (isBrandChannel(initialChannel) ? initialChannel : "all") : "all"),
  );
  const [activeSkuId, setActiveSkuId] = useState<string>(defaultSku.id);
  const [resetPlatform, setResetPlatform] = useState<ResetPlatformKey>("codex");
  const [currency, setCurrency] = useState<"CNY" | "USDT">("CNY");
  const [compareItems, setCompareItems] = useState<PinnedCompareItem[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);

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
          setBrandFilter(ch);
          setViewMode("catalog");
          const first = skus.find((s) => s.categoryGroup === ch);
          if (first) setActiveSkuId(first.id);
        }
      } else if (p.startsWith("/price/")) {
        const id = p.slice(7);
        const found = skus.find((s) => s.id === id);
        if (found) {
          const ch = found.categoryGroup === "creative" ? "infra" : found.categoryGroup;
          setChannel(ch);
          setBrandFilter(ch);
          setActiveSkuId(found.id);
          setViewMode("detail");
        }
      } else {
        setChannel("gpt");
        setBrandFilter("all");
        setViewMode("catalog");
        if (skus[0]) setActiveSkuId(skus[0].id);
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
      setBrandFilter(next);
      if (viewMode === "merchants") setViewMode("catalog");
      const firstMatch = skus.find((s) => s.categoryGroup === next);
      if (firstMatch) setActiveSkuId(firstMatch.id);
    }
    pushPath(channelToPath(next));
  };

  const handleSelectSku = (skuId: string) => {
    const target = skus.find((s) => s.id === skuId);
    if (target) {
      const ch = target.categoryGroup === "creative" ? "infra" : target.categoryGroup;
      setChannel(ch);
      setBrandFilter(ch);
      setActiveSkuId(target.id);
      setViewMode("detail");
      pushPath(`/price/${target.id}`);
    }
  };

  const handleChangeBrandFilter = (next: string) => {
    setBrandFilter(next);
    if (next === "all") {
      setChannel("gpt");
      pushPath("/");
    } else if (isBrandChannel(next as TopChannelKey)) {
      const ch = next as "gpt" | "claude" | "gemini" | "coding" | "grok" | "infra";
      setChannel(ch);
      const firstMatch = skus.find((s) => s.categoryGroup === ch);
      if (firstMatch) setActiveSkuId(firstMatch.id);
      pushPath(channelToPath(ch));
    }
  };

  const channelSkus = useMemo(() => {
    if (!isBrandChannel(channel)) return [];
    return skus.filter((s) => s.categoryGroup === channel);
  }, [skus, channel]);

  const groupedChannelSkus = useMemo(() => {
    const groups = new Map<string, SkuItem[]>();
    for (const item of channelSkus) {
      const arr = groups.get(item.subGroup) ?? [];
      arr.push(item);
      groups.set(item.subGroup, arr);
    }
    return Array.from(groups.entries());
  }, [channelSkus]);

  const activeSku = useMemo(
    () => channelSkus.find((s) => s.id === activeSkuId) ?? channelSkus[0] ?? skus[0]!,
    [channelSkus, activeSkuId, skus],
  );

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
        merchantCount={summary.merchantCount}
        verifiedMinutesAgo={summary.verifiedMinutesAgo}
      />

      <CompactHero
        marquee={summary.marquee}
        onSelectMarqueeSku={jumpToSku}
        onOpenResets={() => jumpToReset("codex")}
      />

      {/* Exact v3 Full-Width Workspace (1560px) — Option 1: 3-View Radar (Catalog Default / Detail / Merchants) */}
      <main id="workbench" className="mx-auto w-full max-w-[1560px] flex-1 px-4 pt-5 pb-10 sm:px-6 lg:px-8">
        {isBrandChannel(channel) ? (
          <div className="flex flex-col gap-4">
            <CatalogOverview
              summary={summary}
              skus={skus}
              merchants={merchants}
              viewMode={viewMode}
              onChangeViewMode={(next) => {
                setViewMode(next);
                if (next === "catalog" && brandFilter === "all") pushPath("/");
              }}
              brandFilter={brandFilter}
              onChangeBrandFilter={handleChangeBrandFilter}
              onSelectSku={jumpToSku}
              activeSkuName={activeSku.shortName}
              activeSkuQuotesCount={activeSku.quotesCount}
            />

            {viewMode === "detail" ? (
              <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[232px_minmax(0,1fr)]">
                {/* Left Sticky SKU Tree with SEO-crawlable <a> links + instant client switch */}
                <aside
                  aria-label="当前品牌规格列表"
                  className="no-scrollbar rounded-xl border px-2.5 py-3 lg:sticky lg:top-[106px] lg:max-h-[calc(100vh-124px)] lg:overflow-y-auto"
                  style={{
                    backgroundColor: "var(--bg-surface-1)",
                    borderColor: "var(--border-subtle)",
                  }}
                >
                  <div
                    className="mb-2 flex items-center justify-between border-b px-2.5 pb-2 text-xs font-medium text-[var(--ink-muted)]"
                    style={{ borderColor: "var(--border-subtle)" }}
                  >
                    <span>
                      {CHANNEL_SIDEBAR_TITLE[channel]} · {channelSkus.length}
                    </span>
                    <span>底价</span>
                  </div>

                  <div className="space-y-1.5">
                    {groupedChannelSkus.map(([subGroup, items]) => (
                      <div key={subGroup}>
                        <div className="px-2.5 pt-2 pb-1 text-[11px] font-semibold tracking-wider text-[var(--ink-muted)]">
                          {subGroup}
                        </div>
                        <div className="flex flex-col gap-0.5">
                          {items.map((item) => {
                            const selected = item.id === activeSku.id;
                            return (
                              <a
                                key={item.id}
                                href={`/price/${item.id}`}
                                onClick={(e) => {
                                  e.preventDefault();
                                  handleSelectSku(item.id);
                                }}
                                className="relative flex w-full items-center justify-between gap-2 overflow-hidden rounded-[7px] border px-2.5 py-2 text-left text-[13.5px] transition-colors"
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
                                  {item.minLandedCny > 0 ? `¥${item.minLandedCny.toFixed(1)}` : "—"}
                                </span>
                              </a>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </aside>

                {/* Right Quote Pane + Bottom Decision Deck */}
                <QuoteTable
                  sku={activeSku}
                  allSkus={skus}
                  regions={regions}
                  fxUsdCny={summary.fxUsdCny}
                  currency={currency}
                  onChangeCurrency={setCurrency}
                  compareIds={compareIds}
                  onToggleCompare={handleToggleCompare}
                  onSelectSku={jumpToSku}
                  onJumpReset={jumpToReset}
                  onOpenRelays={() => handleSelectChannel("relays")}
                  onBackToCatalog={() => {
                    setViewMode("catalog");
                    if (brandFilter === "all") pushPath("/");
                  }}
                />
              </div>
            ) : null}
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
        offsetUp={compareItems.length > 0 && !drawerOpen}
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
