"use client";

import {
  AlertCircle,
  ArrowUpRight,
  Calculator,
  CheckCircle2,
  Loader2,
  Pin,
  Send,
  ShieldCheck,
} from "lucide-react";
import { useMemo, useState } from "react";
import { FeedbackWidget } from "./FeedbackWidget";
import { SiteFooter } from "./SiteFooter";
import { SubpageHeader } from "./SubpageHeader";

type TierKey = "super" | "hot" | "regular";
type DurationDays = 3 | 7 | 14;

interface TierPlan {
  key: TierKey;
  name: string;
  subtitle: string;
  prices: Record<DurationDays, { early: number; list: number }>;
  skus: Array<{ id: string; label: string; samplePrice: number }>;
}

const TIERS: TierPlan[] = [
  {
    key: "super",
    name: "超级热门",
    subtitle: "流量最密、高意向买家集中",
    prices: {
      3: { early: 39, list: 99 },
      7: { early: 69, list: 189 },
      14: { early: 119, list: 339 },
    },
    skus: [
      { id: "chatgpt-plus", label: "ChatGPT Plus 月付直充", samplePrice: 122 },
      { id: "chatgpt-plus-account", label: "ChatGPT Plus 成品号", samplePrice: 82 },
      { id: "gemini-ai-pro", label: "Gemini AI Pro", samplePrice: 128 },
    ],
  },
  {
    key: "hot",
    name: "热门品类",
    subtitle: "刚需高频、毛利空间稳健",
    prices: {
      3: { early: 19.9, list: 59 },
      7: { early: 39, list: 109 },
      14: { early: 69, list: 189 },
    },
    skus: [
      { id: "claude-pro", label: "Claude Pro 月付直充", samplePrice: 148 },
      { id: "chatgpt-pro-100", label: "ChatGPT Pro 100 刀档", samplePrice: 688 },
      { id: "chatgpt-pro", label: "ChatGPT Pro 200 刀档", samplePrice: 1080 },
      { id: "cursor-pro", label: "Cursor Pro 个人订阅", samplePrice: 128 },
      { id: "antigravity-pro", label: "Antigravity Pro 成品号", samplePrice: 138 },
      { id: "claude-max-5x", label: "Claude Max 5x", samplePrice: 780 },
    ],
  },
  {
    key: "regular",
    name: "常规品类",
    subtitle: "竞争温和、极低预算试投首屏",
    prices: {
      3: { early: 9.9, list: 29 },
      7: { early: 19.9, list: 59 },
      14: { early: 35, list: 99 },
    },
    skus: [
      { id: "supergrok", label: "SuperGrok 个人订阅", samplePrice: 178 },
      { id: "chatgpt-team", label: "ChatGPT Team 席位", samplePrice: 168 },
      { id: "windsurf-pro", label: "Windsurf Pro", samplePrice: 98 },
      { id: "overseas-email", label: "海外老邮箱 / 配套", samplePrice: 18 },
    ],
  },
];

export function PromotePageClient() {
  const [tierKey, setTierKey] = useState<TierKey>("hot");
  const [selectedSkuLabel, setSelectedSkuLabel] = useState("Claude Pro 月付直充");
  const [duration, setDuration] = useState<DurationDays>(7);

  // Interactive ROI Calculator state (100% transparent user-controlled inputs)
  const [marginPerOrder, setMarginPerOrder] = useState(25);
  const [convRatePct, setConvRatePct] = useState(10);
  const [estDailyClicks, setEstDailyClicks] = useState(60);

  // Live preview & order form state
  const [shopName, setShopName] = useState("示例源头铺");
  const [customTitle, setCustomTitle] = useState("官方直充 · 支持原号续费 · 30天订阅质保带账单");
  const [tag1, setTag1] = useState("充自己号");
  const [tag2, setTag2] = useState("质保30天");
  const [displayPrice, setDisplayPrice] = useState("128");
  const [shopUrl, setShopUrl] = useState("");
  const [contact, setContact] = useState("");
  const [websiteHp, setWebsiteHp] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<{ receiptId: string; issueNumber?: number | null } | null>(
    null,
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedbackOpen, setFeedbackOpen] = useState(false);

  const activeTier = TIERS.find((t) => t.key === tierKey) ?? TIERS[1]!;
  const currentPrice = activeTier.prices[duration].early;
  const dailyCost = currentPrice / duration;

  const roi = useMemo(() => {
    const totalClicks = estDailyClicks * duration;
    const estOrders = totalClicks * (convRatePct / 100);
    const grossProfit = estOrders * marginPerOrder;
    const netProfit = grossProfit - currentPrice;
    const roiMultiple = currentPrice > 0 ? grossProfit / currentPrice : 0;
    const breakEvenDailyOrders = marginPerOrder > 0 ? dailyCost / marginPerOrder : 0;
    const cpc = totalClicks > 0 ? currentPrice / totalClicks : 0;
    return {
      totalClicks,
      estOrders,
      grossProfit,
      netProfit,
      roiMultiple,
      breakEvenDailyOrders,
      cpc,
    };
  }, [estDailyClicks, duration, convRatePct, marginPerOrder, currentPrice, dailyCost]);

  const pickSku = (tier: TierKey, label: string, samplePrice: number) => {
    setTierKey(tier);
    setSelectedSkuLabel(label);
    setDisplayPrice(String(samplePrice));
    const el = document.getElementById("lock-slot");
    el?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleLockSlot = async () => {
    if (!shopName.trim() || !shopUrl.trim() || !contact.trim() || submitting) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/v1/inbox", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "business",
          bizType: `单品置顶 · ${activeTier.name} (${duration}天 ¥${currentPrice})`,
          bizBrand: shopName.trim(),
          bizContact: contact.trim(),
          bizNote: [
            `投放品类：${selectedSkuLabel}`,
            `店铺网址：${shopUrl.trim()}`,
            `投放周期：${duration} 天（首发特惠 ¥${currentPrice}）`,
            `自定义展示标题：${customTitle.trim()}`,
            `自定义卖点标签：${[tag1.trim(), tag2.trim()].filter(Boolean).join(" / ") || "无"}`,
            `展示参考价：¥${displayPrice.trim() || "按同步实时价"}`,
          ].join("\n"),
          websiteHp,
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        receiptId?: string;
        issueNumber?: number | null;
        error?: string;
      };
      if (!res.ok || !json.ok) {
        setErrorMsg(json.error || "提交失败，请稍后重试。");
        return;
      }
      setReceipt({ receiptId: json.receiptId || "FR-PROMOTE", issueNumber: json.issueNumber });
    } catch {
      setErrorMsg("网络异常，请稍后重试。");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen" style={{ backgroundColor: "var(--bg-canvas)" }}>
      <SubpageHeader activePath="/promote" />

      <main className="mx-auto max-w-[1160px] space-y-10 px-4 py-8 sm:px-6 sm:py-10">
        <input
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={websiteHp}
          onChange={(e) => setWebsiteHp(e.target.value)}
          className="hidden"
          aria-hidden="true"
        />

        {/* Hero */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_420px] lg:items-center">
          <div>
            <span className="qt-tag-safe inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium">
              <Pin className="h-3 w-3" />
              单品置顶 · 每品类限量 3 席
            </span>
            <h1 className="mt-3 text-2xl font-bold tracking-tight text-[var(--ink-primary)] sm:text-3xl">
              不靠血拼最低价，直接占领高意向买家的首屏前 3 位
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-[var(--ink-secondary)]">
              展示在指定 SKU 报价表自然 #1 之前，按天固定计费、0 交易抽佣。支持自定义卖点标题与 2 条核心标签，守住合理毛利也能稳定获客。
            </p>

            <div className="mt-5 grid grid-cols-3 gap-3">
              {[
                { k: "新站早鸟价", v: "¥9.9 起", s: "3 天低门槛试投" },
                { k: "每页上限", v: "仅 3 席", s: "优质老店可申免测" },
                { k: "点击归因", v: "实测可查", s: "独立 /go 导流计数" },
              ].map((m) => (
                <div
                  key={m.k}
                  className="rounded-xl border px-3.5 py-3"
                  style={{
                    borderColor: "var(--border-subtle)",
                    backgroundColor: "var(--bg-surface-1)",
                  }}
                >
                  <div className="text-[11px] text-[var(--ink-muted)]">{m.k}</div>
                  <div className="font-mono-num mt-0.5 text-base font-bold text-[var(--ink-primary)]">
                    {m.v}
                  </div>
                  <div className="mt-0.5 text-[11px] text-[var(--ink-muted)]">{m.s}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Live visual mockup of a pinned row vs organic row */}
          <div
            className="overflow-hidden rounded-xl border"
            style={{
              borderColor: "var(--border-strong)",
              backgroundColor: "var(--bg-surface-1)",
            }}
          >
            <div
              className="flex items-center justify-between border-b px-4 py-2.5 text-xs text-[var(--ink-muted)]"
              style={{
                borderColor: "var(--border-subtle)",
                backgroundColor: "var(--qt-header-bg)",
              }}
            >
              <span>实景示意 · {selectedSkuLabel} 报价表头</span>
              <span>到手价</span>
            </div>

            <div className="divide-y" style={{ borderColor: "var(--border-subtle)" }}>
              {/* Pinned sample row */}
              <div
                className="relative flex items-center justify-between gap-3 px-4 py-3"
                style={{ backgroundColor: "var(--qt-row-best-bg)" }}
              >
                <span
                  className="absolute top-0 bottom-0 left-0 w-[2px]"
                  style={{ backgroundColor: "var(--qt-accent)" }}
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="qt-tag-safe rounded px-1.5 py-0.5 text-[10px] font-semibold">
                      置顶
                    </span>
                    <span className="truncate text-sm font-semibold text-[var(--ink-primary)]">
                      {shopName || "你的店铺名"}
                    </span>
                  </div>
                  <div className="mt-1 truncate text-xs text-[var(--ink-secondary)]">
                    {customTitle || "官方直充 · 支持原号续费 · 30天质保"}
                  </div>
                  <div className="mt-1 flex items-center gap-1.5 text-[11px] text-[var(--ink-muted)]">
                    {[tag1, tag2].filter(Boolean).map((t, i) => (
                      <span key={i}>
                        {i > 0 ? "· " : ""}
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="font-mono-num shrink-0 text-right">
                  <div className="text-base font-bold text-[var(--qt-accent-ink)]">
                    ¥{displayPrice || "128"}
                  </div>
                  <div className="text-[10px] text-[var(--ink-muted)]">独立置顶位</div>
                </div>
              </div>

              {/* Organic divider */}
              <div
                className="px-4 py-1.5 text-[11px] text-[var(--ink-muted)]"
                style={{ backgroundColor: "var(--bg-canvas)" }}
              >
                下方为自然排名 · 严格按真实到手价客观排序
              </div>

              {/* Organic placeholder rows */}
              {[
                { rank: "#1", store: "自然排序第 1 店", price: "¥114.2" },
                { rank: "#2", store: "自然排序第 2 店", price: "¥115.3" },
              ].map((row) => (
                <div
                  key={row.rank}
                  className="flex items-center justify-between px-4 py-2.5 text-xs text-[var(--ink-muted)] opacity-75"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono-num">{row.rank}</span>
                    <span>{row.store}</span>
                  </div>
                  <span className="font-mono-num">{row.price}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 1. Three-Tier Transparent Pricing Table */}
        <section>
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-[var(--ink-primary)]">
                三档透明价目（首发早鸟价）
              </h2>
              <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                点击任意品类名，自动带入下方预览与锁席表单；所有置顶位均严格标注「置顶」并附加 rel=&quot;sponsored&quot;。
              </p>
            </div>
            <a href="/pro" className="text-xs font-medium text-[var(--qt-accent-ink)] hover:underline">
              对比「商家 Pro」与全部方案 →
            </a>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {TIERS.map((tier) => {
              const active = tier.key === tierKey;
              return (
                <div
                  key={tier.key}
                  className="flex flex-col justify-between rounded-xl border p-5"
                  style={{
                    borderColor: active ? "var(--qt-accent-border)" : "var(--border-subtle)",
                    backgroundColor: "var(--bg-surface-1)",
                  }}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <h3 className="text-base font-semibold text-[var(--ink-primary)]">
                        {tier.name}
                      </h3>
                      {active ? (
                        <span className="qt-tag-safe rounded px-1.5 py-0.5 text-[11px] font-medium">
                          当前选中
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 text-xs text-[var(--ink-muted)]">{tier.subtitle}</p>

                    <div className="mt-4 space-y-2">
                      {([3, 7, 14] as const).map((d) => {
                        const p = tier.prices[d];
                        return (
                          <button
                            key={d}
                            type="button"
                            onClick={() => {
                              setTierKey(tier.key);
                              setDuration(d);
                              if (!tier.skus.some((s) => s.label === selectedSkuLabel)) {
                                setSelectedSkuLabel(tier.skus[0]!.label);
                                setDisplayPrice(String(tier.skus[0]!.samplePrice));
                              }
                            }}
                            className="flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left transition-colors hover:border-[var(--border-strong)]"
                            style={
                              active && duration === d
                                ? {
                                    borderColor: "var(--qt-accent-border)",
                                    backgroundColor: "var(--qt-accent-soft)",
                                  }
                                : {
                                    borderColor: "var(--border-subtle)",
                                    backgroundColor: "var(--bg-canvas)",
                                  }
                            }
                          >
                            <span className="text-xs font-medium text-[var(--ink-primary)]">
                              {d} 天
                            </span>
                            <div className="font-mono-num flex items-baseline gap-2">
                              <span className="text-sm font-bold text-[var(--ink-primary)]">
                                ¥{p.early}
                              </span>
                              <span className="text-[11px] text-[var(--ink-muted)] line-through">
                                ¥{p.list}
                              </span>
                              <span className="text-[11px] text-[var(--ink-muted)]">
                                ¥{(p.early / d).toFixed(1)}/天
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="mt-4 border-t pt-3.5" style={{ borderColor: "var(--border-subtle)" }}>
                    <div className="mb-2 text-[11px] text-[var(--ink-muted)]">
                      点选本档品类带入下方预览：
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {tier.skus.map((sku) => (
                        <button
                          key={sku.id}
                          type="button"
                          onClick={() => pickSku(tier.key, sku.label, sku.samplePrice)}
                          className="rounded-md border px-2 py-1 text-[11px] text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                          style={{
                            borderColor:
                              selectedSkuLabel === sku.label
                                ? "var(--qt-accent-border)"
                                : "var(--border-subtle)",
                            backgroundColor:
                              selectedSkuLabel === sku.label
                                ? "var(--qt-accent-soft)"
                                : "var(--bg-surface-2)",
                          }}
                        >
                          {sku.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* 2. Honest Interactive ROI Break-Even Calculator */}
        <section
          className="rounded-xl border p-5 sm:p-6"
          style={{
            borderColor: "var(--border-subtle)",
            backgroundColor: "var(--bg-surface-1)",
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Calculator className="h-4 w-4 text-[var(--qt-accent-ink)]" />
              <h2 className="text-base font-bold text-[var(--ink-primary)]">
                透明回本测算器（按你的真实毛利与转化率自算）
              </h2>
            </div>
            <span className="font-mono-num text-xs text-[var(--ink-muted)]">
              当前测算基准：{activeTier.name} · {duration} 天 ¥{currentPrice}（¥{dailyCost.toFixed(1)}/天）
            </span>
          </div>
          <p className="mt-1 text-xs text-[var(--ink-muted)]">
            雪貂不编造虚构导流数字——拖动下方滑块代入你店铺自己的客单毛利与转化率，直接看每天出几单即可回本。
          </p>

          <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
            <div className="space-y-4">
              <div>
                <div className="mb-1.5 flex justify-between text-xs">
                  <span className="text-[var(--ink-secondary)]">你的单笔毛利</span>
                  <strong className="font-mono-num text-[var(--ink-primary)]">
                    ¥{marginPerOrder} / 单
                  </strong>
                </div>
                <input
                  type="range"
                  min={5}
                  max={120}
                  step={5}
                  value={marginPerOrder}
                  onChange={(e) => setMarginPerOrder(Number(e.target.value))}
                  className="w-full accent-emerald-500"
                />
              </div>

              <div>
                <div className="mb-1.5 flex justify-between text-xs">
                  <span className="text-[var(--ink-secondary)]">预估进店成交率</span>
                  <strong className="font-mono-num text-[var(--ink-primary)]">
                    {convRatePct}%
                  </strong>
                </div>
                <input
                  type="range"
                  min={2}
                  max={30}
                  step={1}
                  value={convRatePct}
                  onChange={(e) => setConvRatePct(Number(e.target.value))}
                  className="w-full accent-emerald-500"
                />
              </div>

              <div>
                <div className="mb-1.5 flex justify-between text-xs">
                  <span className="text-[var(--ink-secondary)]">假设日均进店点击（依品类与时段浮动）</span>
                  <strong className="font-mono-num text-[var(--ink-primary)]">
                    {estDailyClicks} 次 / 天
                  </strong>
                </div>
                <input
                  type="range"
                  min={10}
                  max={300}
                  step={10}
                  value={estDailyClicks}
                  onChange={(e) => setEstDailyClicks(Number(e.target.value))}
                  className="w-full accent-emerald-500"
                />
              </div>
            </div>

            <div
              className="grid grid-cols-2 gap-3 rounded-xl border p-4"
              style={{
                borderColor: "var(--border-subtle)",
                backgroundColor: "var(--bg-canvas)",
              }}
            >
              <div>
                <div className="text-[11px] text-[var(--ink-muted)]">回本所需日出单</div>
                <div className="font-mono-num mt-1 text-xl font-bold text-[var(--qt-accent-ink)]">
                  {roi.breakEvenDailyOrders.toFixed(1)} 单/天
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[var(--ink-muted)]">折合单次点击</div>
                <div className="font-mono-num mt-1 text-xl font-bold text-[var(--ink-primary)]">
                  ¥{roi.cpc.toFixed(2)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[var(--ink-muted)]">
                  {duration} 天估算毛利回报
                </div>
                <div className="font-mono-num mt-1 text-lg font-bold text-[var(--ink-primary)]">
                  {roi.roiMultiple.toFixed(1)}×
                </div>
                <div className="font-mono-num text-[11px] text-[var(--ink-muted)]">
                  约 {Math.round(roi.estOrders)} 单
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[var(--ink-muted)]">扣广告费净毛利</div>
                <div
                  className="font-mono-num mt-1 text-lg font-bold"
                  style={{
                    color: roi.netProfit >= 0 ? "var(--qt-accent-ink)" : "var(--status-warn)",
                  }}
                >
                  {roi.netProfit >= 0 ? `+¥${Math.round(roi.netProfit)}` : `-¥${Math.abs(Math.round(roi.netProfit))}`}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. Self-Serve Lock Slot & Live Preview Editor */}
        <section
          id="lock-slot"
          className="grid grid-cols-1 gap-6 rounded-xl border p-5 sm:p-6 lg:grid-cols-[minmax(0,1fr)_320px]"
          style={{
            borderColor: "var(--border-subtle)",
            backgroundColor: "var(--bg-surface-1)",
          }}
        >
          <div className="space-y-4">
            <div>
              <h2 className="text-base font-bold text-[var(--ink-primary)]">
                自助预约锁席（免登录直提）
              </h2>
              <p className="mt-1 text-xs text-[var(--ink-muted)]">
                修改下方店名、标题和标签时，顶部「实景示意」会同步实时预览效果；提交后直接进入私密商务工单，核对空席与收款后上线。
              </p>
            </div>

            {receipt ? (
              <div
                className="rounded-xl border p-5"
                style={{
                  borderColor: "var(--qt-accent-border)",
                  backgroundColor: "var(--qt-row-best-bg)",
                }}
              >
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[var(--qt-accent-ink)]" />
                  <div className="space-y-1.5">
                    <div className="text-sm font-semibold text-[var(--ink-primary)]">
                      置顶预约已提交
                    </div>
                    <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                      预约编号{" "}
                      <strong className="font-mono-num text-[var(--ink-primary)]">
                        {receipt.receiptId}
                      </strong>
                      {receipt.issueNumber ? `（工单 #${receipt.issueNumber}）` : ""}
                      ，我们会按你留下的联系方式核对排期与实时链接，确认后即可上线。
                    </p>
                    <button
                      type="button"
                      onClick={() => setReceipt(null)}
                      className="mt-2 rounded-lg border px-3 py-1.5 text-xs text-[var(--ink-primary)]"
                      style={{
                        borderColor: "var(--border-subtle)",
                        backgroundColor: "var(--bg-surface-1)",
                      }}
                    >
                      再预约一个品类
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-3.5">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs text-[var(--ink-secondary)]">
                      店铺名称 <span className="text-[var(--status-danger)]">*</span>
                    </label>
                    <input
                      type="text"
                      value={shopName}
                      onChange={(e) => setShopName(e.target.value)}
                      className="h-9 w-full rounded-lg border px-3 text-xs text-[var(--ink-primary)] focus:outline-none"
                      style={{
                        borderColor: "var(--border-subtle)",
                        backgroundColor: "var(--bg-canvas)",
                      }}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-[var(--ink-secondary)]">
                      店铺商品网址 <span className="text-[var(--status-danger)]">*</span>
                    </label>
                    <input
                      type="url"
                      value={shopUrl}
                      onChange={(e) => setShopUrl(e.target.value)}
                      placeholder="https://your-shop.com/item/..."
                      className="font-mono-num h-9 w-full rounded-lg border px-3 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
                      style={{
                        borderColor: "var(--border-subtle)",
                        backgroundColor: "var(--bg-canvas)",
                      }}
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs text-[var(--ink-secondary)]">
                    自定义卖点标题（实时预览）
                  </label>
                  <input
                    type="text"
                    value={customTitle}
                    onChange={(e) => setCustomTitle(e.target.value)}
                    className="h-9 w-full rounded-lg border px-3 text-xs text-[var(--ink-primary)] focus:outline-none"
                    style={{
                      borderColor: "var(--border-subtle)",
                      backgroundColor: "var(--bg-canvas)",
                    }}
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs text-[var(--ink-secondary)]">
                      卖点标签 1
                    </label>
                    <input
                      type="text"
                      value={tag1}
                      onChange={(e) => setTag1(e.target.value)}
                      className="h-9 w-full rounded-lg border px-3 text-xs text-[var(--ink-primary)] focus:outline-none"
                      style={{
                        borderColor: "var(--border-subtle)",
                        backgroundColor: "var(--bg-canvas)",
                      }}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-[var(--ink-secondary)]">
                      卖点标签 2
                    </label>
                    <input
                      type="text"
                      value={tag2}
                      onChange={(e) => setTag2(e.target.value)}
                      className="h-9 w-full rounded-lg border px-3 text-xs text-[var(--ink-primary)] focus:outline-none"
                      style={{
                        borderColor: "var(--border-subtle)",
                        backgroundColor: "var(--bg-canvas)",
                      }}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-[var(--ink-secondary)]">
                      展示参考价（¥）
                    </label>
                    <input
                      type="text"
                      value={displayPrice}
                      onChange={(e) => setDisplayPrice(e.target.value)}
                      className="font-mono-num h-9 w-full rounded-lg border px-3 text-xs text-[var(--ink-primary)] focus:outline-none"
                      style={{
                        borderColor: "var(--border-subtle)",
                        backgroundColor: "var(--bg-canvas)",
                      }}
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs text-[var(--ink-secondary)]">
                    联系方式（Telegram / 微信 / QQ / 邮箱，私密保存）{" "}
                    <span className="text-[var(--status-danger)]">*</span>
                  </label>
                  <input
                    type="text"
                    value={contact}
                    onChange={(e) => setContact(e.target.value)}
                    placeholder="用于核对空席、付款方式与上线通知"
                    className="h-9 w-full rounded-lg border px-3 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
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

                <button
                  type="button"
                  onClick={() => void handleLockSlot()}
                  disabled={!shopName.trim() || !shopUrl.trim() || !contact.trim() || submitting}
                  className="cta-primary inline-flex h-10 items-center justify-center gap-1.5 rounded-lg px-5 text-xs font-semibold disabled:opacity-45"
                >
                  {submitting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                  <span>
                    {submitting ? "提交中…" : `预约锁席 · ${selectedSkuLabel}（¥${currentPrice}）`}
                  </span>
                </button>
              </div>
            )}
          </div>

          {/* Right Summary Card */}
          <aside
            className="flex flex-col justify-between rounded-xl border p-4"
            style={{
              borderColor: "var(--border-subtle)",
              backgroundColor: "var(--bg-canvas)",
            }}
          >
            <div>
              <div className="text-xs font-semibold text-[var(--ink-primary)]">投放摘要</div>
              <dl className="mt-3 space-y-2.5 text-xs">
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--ink-muted)]">选定品类</dt>
                  <dd className="text-right font-medium text-[var(--ink-primary)]">
                    {selectedSkuLabel}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--ink-muted)]">热度档位</dt>
                  <dd className="text-[var(--ink-secondary)]">{activeTier.name}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--ink-muted)]">投放周期</dt>
                  <dd className="font-mono-num text-[var(--ink-primary)]">{duration} 天</dd>
                </div>
                <div
                  className="flex justify-between gap-2 border-t pt-2.5"
                  style={{ borderColor: "var(--border-subtle)" }}
                >
                  <dt className="text-[var(--ink-muted)]">首发特惠价</dt>
                  <dd className="font-mono-num text-base font-bold text-[var(--qt-accent-ink)]">
                    ¥{currentPrice}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="mt-5 space-y-2 border-t pt-4 text-[11px] leading-relaxed text-[var(--ink-muted)]" style={{ borderColor: "var(--border-subtle)" }}>
              <div className="flex items-center gap-1.5 font-medium text-[var(--ink-secondary)]">
                <ShieldCheck className="h-3.5 w-3.5 text-[var(--qt-accent-ink)]" />
                <span>透明底线承诺</span>
              </div>
              <p>
                置顶位不改写自然排名，也不隐藏「仅保首登」「需交密码」等风险提示；若店铺断货或跑路将立即下线。
              </p>
              <a
                href="/disclosure"
                className="inline-flex items-center gap-0.5 text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              >
                查看完整商业披露
                <ArrowUpRight className="h-3 w-3" />
              </a>
            </div>
          </aside>
        </section>
      </main>

      <SiteFooter onOpenFeedback={() => setFeedbackOpen(true)} />
      <FeedbackWidget
        externalOpen={feedbackOpen}
        onExternalClose={() => setFeedbackOpen(false)}
      />
    </div>
  );
}
