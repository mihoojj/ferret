"use client";

import {
  AlertCircle,
  ArrowLeft,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Github,
  Handshake,
  Loader2,
  ShieldCheck,
  Store,
  Waypoints,
} from "lucide-react";
import { useState } from "react";
import { SiteFooter } from "./SiteFooter";
import { FeedbackWidget } from "./FeedbackWidget";

type PageTab = "submit" | "business";
type MerchantKind = "shop" | "relay";

const SHOP_CATEGORIES = [
  "ChatGPT / Codex",
  "Claude",
  "Gemini / 反重力",
  "Cursor & 编程",
  "Grok",
  "创作与配套",
];

const RELAY_CATEGORIES = [
  "ChatGPT / Codex",
  "Claude",
  "Gemini",
  "Grok",
  "国产模型",
  "视频 / 生图",
];

const BIZ_TYPES = [
  {
    key: "sponsor",
    title: "独立赞助展示位",
    desc: "单品或频道顶部独立标注「赞助」展示位，与自然比价排序严格隔离，绝不干扰自然排名。",
  },
  {
    key: "verified",
    title: "老店认证与售后徽标",
    desc: "完成主体核验与售后履约核查后展示专属认证标记，提升高客单 SKU（如 Pro / Max）转化率。",
  },
  {
    key: "ecosystem",
    title: "发卡平台 / 生态联运",
    desc: "支持链动小铺、16688、异次元、New-API、Sub2API 等系统生态合作与新店快速通道。",
  },
  {
    key: "license",
    title: "AGPL-3.0 商业授权与定制",
    desc: "需要基于雪貂 · Ferret 源码进行闭源私有化部署、白标定制或企业级数据对接时提供商业授权。",
  },
];

interface ValidationResult {
  ok: boolean;
  status?: number;
  url?: string;
  itemCount?: number;
  validCount?: number;
  warnings?: string[];
  error?: string;
}

export function SubmitPageClient({ initialTab = "submit" }: { initialTab?: PageTab }) {
  const [pageTab, setPageTab] = useState<PageTab>(initialTab);
  const [kind, setKind] = useState<MerchantKind>("shop");

  // Onboarding form state
  const [name, setName] = useState("");
  const [siteUrl, setSiteUrl] = useState("");
  const [selectedCats, setSelectedCats] = useState<string[]>(["ChatGPT / Codex"]);
  const [contact, setContact] = useState("");
  const [advantage, setAdvantage] = useState("");
  const [confirmed, setConfirmed] = useState(true);
  const [copiedSubmit, setCopiedSubmit] = useState(false);

  // Business form state
  const [bizChoice, setBizChoice] = useState<string>("sponsor");
  const [bizBrand, setBizBrand] = useState("");
  const [bizContact, setBizContact] = useState("");
  const [bizNote, setBizNote] = useState("");
  const [copiedBiz, setCopiedBiz] = useState(false);

  // Optional developer OpenFeed validator
  const [feedUrl, setFeedUrl] = useState("");
  const [checking, setChecking] = useState(false);
  const [valResult, setValResult] = useState<ValidationResult | null>(null);

  // Feedback modal trigger
  const [feedbackOpen, setFeedbackOpen] = useState(false);

  const catOptions = kind === "shop" ? SHOP_CATEGORIES : RELAY_CATEGORIES;

  const toggleCat = (cat: string) => {
    setSelectedCats((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat],
    );
  };

  const canSubmitOnboarding =
    name.trim().length > 0 &&
    siteUrl.trim().length > 0 &&
    selectedCats.length > 0 &&
    contact.trim().length > 0 &&
    confirmed;

  const buildOnboardingBody = () => {
    const kindLabel = kind === "shop" ? "卡网店铺" : "API 中转站";
    const title = `[收录申请 · ${kindLabel}] ${name.trim()}`;
    const body = [
      `### 接入类型`,
      kindLabel,
      "",
      `### 店铺 / 站点名称`,
      name.trim(),
      "",
      `### 入口网址`,
      siteUrl.trim(),
      "",
      `### 主营品类`,
      selectedCats.join("、"),
      "",
      `### 联系方式（仅审核联系）`,
      contact.trim(),
      "",
      `### 主打商品与价格优势`,
      advantage.trim() || "无补充",
    ].join("\n");
    return { title, body };
  };

  const handleOpenOnboardingIssue = () => {
    if (!canSubmitOnboarding) return;
    const { title, body } = buildOnboardingBody();
    const url =
      `https://github.com/mihoojj/ferret/issues/new?title=${encodeURIComponent(title)}` +
      `&body=${encodeURIComponent(body)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const handleCopyOnboarding = async () => {
    if (!canSubmitOnboarding) return;
    const { body } = buildOnboardingBody();
    try {
      await navigator.clipboard.writeText(body);
      setCopiedSubmit(true);
      setTimeout(() => setCopiedSubmit(false), 2000);
    } catch {
      // ignore
    }
  };

  const buildBizBody = () => {
    const picked = BIZ_TYPES.find((b) => b.key === bizChoice)?.title ?? "商务合作";
    const title = `[商务合作 · ${picked}] ${bizBrand.trim() || "品牌合作咨询"}`;
    const body = [
      `### 合作意向`,
      picked,
      "",
      `### 品牌 / 店铺名称`,
      bizBrand.trim() || "未填写",
      "",
      `### 联系方式`,
      bizContact.trim() || "未填写",
      "",
      `### 合作需求与周期`,
      bizNote.trim() || "未填写",
    ].join("\n");
    return { title, body };
  };

  const handleOpenBizIssue = () => {
    if (!bizBrand.trim() || !bizContact.trim()) return;
    const { title, body } = buildBizBody();
    const url =
      `https://github.com/mihoojj/ferret/issues/new?title=${encodeURIComponent(title)}` +
      `&body=${encodeURIComponent(body)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const handleCopyBiz = async () => {
    if (!bizBrand.trim() || !bizContact.trim()) return;
    const { body } = buildBizBody();
    try {
      await navigator.clipboard.writeText(body);
      setCopiedBiz(true);
      setTimeout(() => setCopiedBiz(false), 2000);
    } catch {
      // ignore
    }
  };

  const runValidate = async () => {
    if (!feedUrl.trim()) return;
    setChecking(true);
    setValResult(null);
    try {
      const res = await fetch("/api/v1/merchants/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: feedUrl.trim() }),
      });
      const json = (await res.json()) as ValidationResult;
      setValResult(json);
    } catch (err) {
      setValResult({ ok: false, error: err instanceof Error ? err.message : String(err) });
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="min-h-screen" style={{ backgroundColor: "var(--bg-canvas)" }}>
      {/* Clean Dedicated Top Bar */}
      <header
        className="sticky top-0 z-30 h-14 border-b backdrop-blur-md"
        style={{
          borderColor: "var(--border-subtle)",
          backgroundColor: "var(--header-bg)",
        }}
      >
        <div className="mx-auto flex h-full max-w-[1160px] items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <a href="/" className="flex items-center gap-2">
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
            <span className="text-[var(--ink-muted)] opacity-40">/</span>
            <span className="text-xs font-medium text-[var(--ink-secondary)]">
              收录与商务合作
            </span>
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

      <main className="mx-auto max-w-[1160px] px-4 py-8 sm:px-6 sm:py-10">
        {/* Hero Title & Mode Switch */}
        <div className="flex flex-col justify-between gap-4 border-b pb-6 sm:flex-row sm:items-end" style={{ borderColor: "var(--border-subtle)" }}>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[var(--ink-primary)]">
              {pageTab === "submit" ? "申请免费收录" : "商务合作与透明赞助"}
            </h1>
            <p className="mt-1.5 text-sm text-[var(--ink-secondary)]">
              {pageTab === "submit"
                ? "自然比价排序 0 抽成、绝不售卖排名；兼容主流发卡平台与公开 API 中转接口，审核通过 24–48h 自动上线。"
                : "清晰隔离商业展示与自然比价，支持独立赞助位、老店认证、生态联运与 AGPL-3.0 商业闭源授权。"}
            </p>
          </div>

          <div
            className="inline-flex shrink-0 rounded-lg border p-0.5"
            style={{
              backgroundColor: "var(--bg-surface-2)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <button
              type="button"
              onClick={() => setPageTab("submit")}
              className="rounded-[6px] px-3.5 py-1.5 text-xs font-semibold transition-colors"
              style={
                pageTab === "submit"
                  ? { backgroundColor: "var(--cta-bg)", color: "var(--cta-ink)" }
                  : { color: "var(--ink-muted)" }
              }
            >
              免费收录申请
            </button>
            <button
              type="button"
              onClick={() => setPageTab("business")}
              className="rounded-[6px] px-3.5 py-1.5 text-xs font-semibold transition-colors"
              style={
                pageTab === "business"
                  ? { backgroundColor: "var(--cta-bg)", color: "var(--cta-ink)" }
                  : { color: "var(--ink-muted)" }
              }
            >
              商务 / 赞助合作
            </button>
          </div>
        </div>

        {pageTab === "submit" ? (
          <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
            {/* Left Main Form */}
            <div className="space-y-8">
              {/* Step 1: Choose Type */}
              <section>
                <div className="mb-3 flex items-center gap-2">
                  <span
                    className="font-mono-num inline-flex h-5 w-5 items-center justify-center rounded-full text-xs font-semibold"
                    style={{
                      backgroundColor: "var(--bg-surface-2)",
                      color: "var(--ink-primary)",
                    }}
                  >
                    1
                  </span>
                  <h2 className="text-[15px] font-semibold text-[var(--ink-primary)]">选择接入类型</h2>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {/* Card 1: Card Shop */}
                  <button
                    type="button"
                    onClick={() => {
                      setKind("shop");
                      setSelectedCats(["ChatGPT / Codex"]);
                    }}
                    className="flex flex-col justify-between rounded-xl border p-4 text-left transition-colors"
                    style={
                      kind === "shop"
                        ? {
                            borderColor: "var(--qt-accent-border)",
                            backgroundColor: "var(--qt-row-best-bg)",
                          }
                        : {
                            borderColor: "var(--border-subtle)",
                            backgroundColor: "var(--bg-surface-1)",
                          }
                    }
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--ink-primary)]">
                          <Store className="h-4 w-4 text-[var(--qt-accent-ink)]" />
                          卡网店铺
                        </span>
                        <span className="font-mono-num qt-tag-safe rounded px-1.5 py-0.5 text-[11px] font-medium">
                          免费 · ¥0
                        </span>
                      </div>
                      <ul className="mt-3 space-y-1.5 text-xs text-[var(--ink-secondary)]">
                        <li>• 任一主流 AI 订阅具备价格或质保优势</li>
                        <li>• 支持自动采集：链动小铺 / 16688 / 异次元 / 独角数卡 / 独立站</li>
                        <li>• 透明展示手续费率、库存与真实质保条款</li>
                      </ul>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-1">
                      {["Plus 直充", "Pro 100/200", "Claude Pro", "Gemini Pro"].map((tag) => (
                        <span
                          key={tag}
                          className="rounded bg-[var(--bg-surface-2)] px-1.5 py-0.5 text-[11px] text-[var(--ink-muted)]"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </button>

                  {/* Card 2: API Relay */}
                  <button
                    type="button"
                    onClick={() => {
                      setKind("relay");
                      setSelectedCats(["ChatGPT / Codex", "Claude"]);
                    }}
                    className="flex flex-col justify-between rounded-xl border p-4 text-left transition-colors"
                    style={
                      kind === "relay"
                        ? {
                            borderColor: "var(--qt-accent-border)",
                            backgroundColor: "var(--qt-row-best-bg)",
                          }
                        : {
                            borderColor: "var(--border-subtle)",
                            backgroundColor: "var(--bg-surface-1)",
                          }
                    }
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--ink-primary)]">
                          <Waypoints className="h-4 w-4 text-[var(--qt-accent-ink)]" />
                          API 中转站
                        </span>
                        <span className="font-mono-num qt-tag-safe rounded px-1.5 py-0.5 text-[11px] font-medium">
                          免费 · ¥0
                        </span>
                      </div>
                      <ul className="mt-3 space-y-1.5 text-xs text-[var(--ink-secondary)]">
                        <li>• 免登录公开定价接口（无暗扣与隐藏倍率）</li>
                        <li>• 兼容 New-API / One-API / Sub2API / 标准定价 JSON</li>
                        <li>• 自动接入 24h 实时探活与分模型综合评分</li>
                      </ul>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-1">
                      {["New-API", "Sub2API", "One-API", "公开 Pricing"].map((tag) => (
                        <span
                          key={tag}
                          className="rounded bg-[var(--bg-surface-2)] px-1.5 py-0.5 text-[11px] text-[var(--ink-muted)]"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </button>
                </div>
              </section>

              {/* Step 2: Shop / Relay Info Form */}
              <section>
                <div className="mb-3 flex items-center gap-2">
                  <span
                    className="font-mono-num inline-flex h-5 w-5 items-center justify-center rounded-full text-xs font-semibold"
                    style={{
                      backgroundColor: "var(--bg-surface-2)",
                      color: "var(--ink-primary)",
                    }}
                  >
                    2
                  </span>
                  <h2 className="text-[15px] font-semibold text-[var(--ink-primary)]">
                    {kind === "shop" ? "填写店铺信息" : "填写中转站信息"}
                  </h2>
                </div>

                <div
                  className="space-y-4 rounded-xl border p-5"
                  style={{
                    borderColor: "var(--border-subtle)",
                    backgroundColor: "var(--bg-surface-1)",
                  }}
                >
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-[var(--ink-secondary)]">
                        {kind === "shop" ? "店铺名称" : "中转站名称"}{" "}
                        <span className="text-[var(--status-danger)]">*</span>
                      </label>
                      <input
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder={kind === "shop" ? "例如：梦泽AI / XX源头铺" : "例如：OpenGate API"}
                        className="h-10 w-full rounded-lg border px-3 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--border-strong)] focus:outline-none"
                        style={{
                          borderColor: "var(--border-subtle)",
                          backgroundColor: "var(--bg-canvas)",
                        }}
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-[var(--ink-secondary)]">
                        {kind === "shop" ? "店铺入口网址" : "API 站点网址"}{" "}
                        <span className="text-[var(--status-danger)]">*</span>
                      </label>
                      <input
                        type="url"
                        value={siteUrl}
                        onChange={(e) => setSiteUrl(e.target.value)}
                        placeholder={
                          kind === "shop"
                            ? "https://pay.ldxp.cn/shop/xxxx 或独立站域名"
                            : "https://api.example.com"
                        }
                        className="font-mono-num h-10 w-full rounded-lg border px-3 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--border-strong)] focus:outline-none"
                        style={{
                          borderColor: "var(--border-subtle)",
                          backgroundColor: "var(--bg-canvas)",
                        }}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-2 block text-xs font-medium text-[var(--ink-secondary)]">
                      经营品类 <span className="text-[var(--status-danger)]">*</span>{" "}
                      <span className="font-normal text-[var(--ink-muted)]">（可多选）</span>
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {catOptions.map((cat) => {
                        const active = selectedCats.includes(cat);
                        return (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => toggleCat(cat)}
                            className="rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors"
                            style={
                              active
                                ? {
                                    borderColor: "var(--qt-accent-border)",
                                    backgroundColor: "var(--qt-accent-soft)",
                                    color: "var(--qt-accent-ink)",
                                  }
                                : {
                                    borderColor: "var(--border-subtle)",
                                    backgroundColor: "var(--bg-canvas)",
                                    color: "var(--ink-secondary)",
                                  }
                            }
                          >
                            {cat}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[var(--ink-secondary)]">
                      联系方式 <span className="text-[var(--status-danger)]">*</span>{" "}
                      <span className="font-normal text-[var(--ink-muted)]">
                        （仅审核沟通，不公开展示）
                      </span>
                    </label>
                    <input
                      type="text"
                      value={contact}
                      onChange={(e) => setContact(e.target.value)}
                      placeholder="Telegram @username / QQ / 微信 / 邮箱，任填一种"
                      className="h-10 w-full rounded-lg border px-3 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--border-strong)] focus:outline-none"
                      style={{
                        borderColor: "var(--border-subtle)",
                        backgroundColor: "var(--bg-canvas)",
                      }}
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[var(--ink-secondary)]">
                      主打商品与价格/质保优势{" "}
                      <span className="font-normal text-[var(--ink-muted)]">（可选）</span>
                    </label>
                    <textarea
                      rows={3}
                      value={advantage}
                      onChange={(e) => setAdvantage(e.target.value)}
                      placeholder={
                        kind === "shop"
                          ? "例如：ChatGPT Plus 菲区卡充 ¥108 带账单、支持自动发货与 30 天订阅质保…"
                          : "例如：1:1 人民币计费、公开 /api/pricing、满血 Claude 官转分组与稳定 Codex 专线…"
                      }
                      className="w-full rounded-lg border px-3 py-2.5 text-sm leading-relaxed text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--border-strong)] focus:outline-none"
                      style={{
                        borderColor: "var(--border-subtle)",
                        backgroundColor: "var(--bg-canvas)",
                      }}
                    />
                  </div>

                  <label className="flex cursor-pointer items-center gap-2 text-xs text-[var(--ink-secondary)]">
                    <input
                      type="checkbox"
                      checked={confirmed}
                      onChange={(e) => setConfirmed(e.target.checked)}
                      className="h-4 w-4 rounded accent-emerald-500"
                    />
                    <span>
                      已确认站点正常运营、明码标价，并知悉雪貂自然排行按实测数据排序、不经手任何交易资金
                    </span>
                  </label>

                  <div className="flex flex-wrap items-center gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={handleOpenOnboardingIssue}
                      disabled={!canSubmitOnboarding}
                      className="cta-primary inline-flex h-10 items-center justify-center gap-1.5 rounded-lg px-5 text-xs font-semibold disabled:opacity-45"
                    >
                      <span>提交免费收录申请</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleCopyOnboarding()}
                      disabled={!canSubmitOnboarding}
                      className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border px-4 text-xs font-medium text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)] disabled:opacity-45"
                      style={{ borderColor: "var(--border-subtle)" }}
                    >
                      {copiedSubmit ? (
                        <Check className="h-3.5 w-3.5 text-[var(--status-ok)]" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>{copiedSubmit ? "已复制申请单" : "复制申请单"}</span>
                    </button>
                  </div>
                </div>
              </section>

              {/* Collapsible Developer OpenFeed Validator */}
              <details
                className="rounded-xl border"
                style={{
                  borderColor: "var(--border-subtle)",
                  backgroundColor: "var(--bg-surface-1)",
                }}
              >
                <summary className="flex list-none items-center justify-between px-5 py-3.5 text-xs font-medium text-[var(--ink-secondary)] select-none hover:text-[var(--ink-primary)]">
                  <span>独立站开发者工具：OpenFeed JSON 在线格式预检（可选）</span>
                  <ChevronDown className="h-4 w-4 text-[var(--ink-muted)]" />
                </summary>
                <div
                  className="space-y-3 border-t px-5 py-4"
                  style={{ borderColor: "var(--border-subtle)" }}
                >
                  <p className="text-xs text-[var(--ink-muted)]">
                    如果你的独立站已暴露标准 OpenFeed JSON，可先在线跑一遍字段校验（不填也不影响上方正常申请）。
                  </p>
                  <div className="flex gap-2">
                    <input
                      type="url"
                      value={feedUrl}
                      onChange={(e) => setFeedUrl(e.target.value)}
                      placeholder="https://your-shop.com/openfeed.json"
                      className="font-mono-num h-9 flex-1 rounded-lg border px-3 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
                      style={{
                        borderColor: "var(--border-subtle)",
                        backgroundColor: "var(--bg-canvas)",
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => void runValidate()}
                      disabled={checking || !feedUrl.trim()}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border px-3.5 text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--border-strong)] disabled:opacity-45"
                      style={{
                        borderColor: "var(--border-subtle)",
                        backgroundColor: "var(--bg-surface-2)",
                      }}
                    >
                      {checking ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                      <span>{checking ? "校验中…" : "在线校验"}</span>
                    </button>
                  </div>

                  {valResult ? (
                    <div
                      className="rounded-lg border p-3 text-xs"
                      style={{
                        borderColor: valResult.ok
                          ? "var(--qt-accent-border)"
                          : "var(--qt-tag-risk-border)",
                        backgroundColor: valResult.ok
                          ? "var(--qt-accent-soft)"
                          : "var(--qt-tag-risk-bg)",
                      }}
                    >
                      <div className="flex items-center gap-1.5 font-medium text-[var(--ink-primary)]">
                        {valResult.ok ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-[var(--status-ok)]" />
                        ) : (
                          <AlertCircle className="h-3.5 w-3.5 text-[var(--status-danger)]" />
                        )}
                        <span>
                          {valResult.ok
                            ? `校验通过：解析到 ${valResult.validCount ?? 0} / ${valResult.itemCount ?? 0} 条有效报价`
                            : `校验未通过：${valResult.error ?? "接口不可达或格式不符"}`}
                        </span>
                      </div>
                    </div>
                  ) : null}
                </div>
              </details>
            </div>

            {/* Right Sidebar: Review Process & Commercial Overview */}
            <aside className="space-y-4">
              <div
                className="rounded-xl border p-5"
                style={{
                  borderColor: "var(--border-subtle)",
                  backgroundColor: "var(--bg-surface-1)",
                }}
              >
                <h3 className="text-sm font-semibold text-[var(--ink-primary)]">审核上线流程</h3>
                <ol className="mt-4 space-y-4 text-xs">
                  <li className="flex gap-3">
                    <span className="font-mono-num flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--bg-surface-2)] text-[11px] font-semibold text-[var(--ink-primary)]">
                      1
                    </span>
                    <div>
                      <div className="font-medium text-[var(--ink-primary)]">提交站点入口</div>
                      <p className="mt-0.5 text-[var(--ink-muted)]">
                        填写店名、网址与主营品类，无需提供后台账号或敏感密钥。
                      </p>
                    </div>
                  </li>
                  <li className="flex gap-3">
                    <span className="font-mono-num flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--bg-surface-2)] text-[11px] font-semibold text-[var(--ink-primary)]">
                      2
                    </span>
                    <div>
                      <div className="font-medium text-[var(--ink-primary)]">自动采集适配（24–48h）</div>
                      <p className="mt-0.5 text-[var(--ink-muted)]">
                        核对页面公开价格、库存、手续费率及质保口径，接入定时同步脚本。
                      </p>
                    </div>
                  </li>
                  <li className="flex gap-3">
                    <span className="font-mono-num flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--bg-surface-2)] text-[11px] font-semibold text-[var(--ink-primary)]">
                      3
                    </span>
                    <div>
                      <div className="font-medium text-[var(--ink-primary)]">上线实时比价</div>
                      <p className="mt-0.5 text-[var(--ink-muted)]">
                        每 6 小时自动刷新价格与库存，用户点击直达你的店铺下单。
                      </p>
                    </div>
                  </li>
                </ol>
              </div>

              <div
                className="rounded-xl border p-5"
                style={{
                  borderColor: "var(--border-subtle)",
                  backgroundColor: "var(--bg-surface-1)",
                }}
              >
                <div className="flex items-center gap-2 text-sm font-semibold text-[var(--ink-primary)]">
                  <ShieldCheck className="h-4 w-4 text-[var(--qt-accent-ink)]" />
                  <span>透明中立原则</span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[var(--ink-muted)]">
                  雪貂 · Ferret 是 100% 开源（AGPL-3.0）的独立比价雷达：自然比价排序 0 抽成、不售卖自然名次；如需品牌曝光、独立赞助位或商业定制，请切换至「商务 / 赞助合作」查看方案。
                </p>
                <button
                  type="button"
                  onClick={() => setPageTab("business")}
                  className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-[var(--qt-accent-ink)] hover:underline"
                >
                  <span>查看商务与赞助合作</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </aside>
          </div>
        ) : (
          /* Tab 2: Business & Sponsorship */
          <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {BIZ_TYPES.map((item) => {
                  const active = bizChoice === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setBizChoice(item.key)}
                      className="rounded-xl border p-4 text-left transition-colors"
                      style={
                        active
                          ? {
                              borderColor: "var(--qt-accent-border)",
                              backgroundColor: "var(--qt-row-best-bg)",
                            }
                          : {
                              borderColor: "var(--border-subtle)",
                              backgroundColor: "var(--bg-surface-1)",
                            }
                      }
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-[var(--ink-primary)]">
                          {item.title}
                        </span>
                        <Handshake className="h-4 w-4 shrink-0 text-[var(--qt-accent-ink)]" />
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-[var(--ink-secondary)]">
                        {item.desc}
                      </p>
                    </button>
                  );
                })}
              </div>

              <div
                className="rounded-xl border p-5 text-xs leading-relaxed text-[var(--ink-muted)]"
                style={{
                  borderColor: "var(--border-subtle)",
                  backgroundColor: "var(--bg-surface-1)",
                }}
              >
                <strong className="text-[13px] font-semibold text-[var(--ink-primary)]">
                  商业披露声明
                </strong>
                <p className="mt-1.5">
                  所有商业赞助位均会清晰标注「赞助」标识，并与下方按真实到手价 / 探活分排序的自然列表完全隔离。赞助商同样受社区避坑举报监督，如发生大规模跑路或虚假宣传将立即下架。
                </p>
              </div>
            </div>

            <div
              className="space-y-4 rounded-xl border p-5"
              style={{
                borderColor: "var(--border-subtle)",
                backgroundColor: "var(--bg-surface-1)",
              }}
            >
              <div>
                <h2 className="text-[15px] font-semibold text-[var(--ink-primary)]">发起商务咨询</h2>
                <p className="mt-1 text-xs text-[var(--ink-muted)]">
                  当前已选：{BIZ_TYPES.find((b) => b.key === bizChoice)?.title}
                </p>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[var(--ink-secondary)]">
                  品牌 / 店铺名称 <span className="text-[var(--status-danger)]">*</span>
                </label>
                <input
                  type="text"
                  value={bizBrand}
                  onChange={(e) => setBizBrand(e.target.value)}
                  placeholder="请输入品牌或平台名称"
                  className="h-9 w-full rounded-lg border px-3 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
                  style={{
                    borderColor: "var(--border-subtle)",
                    backgroundColor: "var(--bg-canvas)",
                  }}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[var(--ink-secondary)]">
                  联系方式 <span className="text-[var(--status-danger)]">*</span>
                </label>
                <input
                  type="text"
                  value={bizContact}
                  onChange={(e) => setBizContact(e.target.value)}
                  placeholder="Telegram / 微信 / 邮箱"
                  className="h-9 w-full rounded-lg border px-3 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
                  style={{
                    borderColor: "var(--border-subtle)",
                    backgroundColor: "var(--bg-canvas)",
                  }}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[var(--ink-secondary)]">
                  合作需求与投放周期（可选）
                </label>
                <textarea
                  rows={3}
                  value={bizNote}
                  onChange={(e) => setBizNote(e.target.value)}
                  placeholder="例如：期望了解 ChatGPT Plus 单品顶部赞助位或商业授权报价…"
                  className="w-full rounded-lg border px-3 py-2 text-xs leading-relaxed text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
                  style={{
                    borderColor: "var(--border-subtle)",
                    backgroundColor: "var(--bg-canvas)",
                  }}
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleOpenBizIssue}
                  disabled={!bizBrand.trim() || !bizContact.trim()}
                  className="cta-primary inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold disabled:opacity-45"
                >
                  <span>发送合作意向</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopyBiz()}
                  disabled={!bizBrand.trim() || !bizContact.trim()}
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border px-3 text-xs text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)] disabled:opacity-45"
                  style={{ borderColor: "var(--border-subtle)" }}
                >
                  {copiedBiz ? (
                    <Check className="h-3.5 w-3.5 text-[var(--status-ok)]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>{copiedBiz ? "已复制" : "复制"}</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </main>

      <SiteFooter onOpenFeedback={() => setFeedbackOpen(true)} />
      <FeedbackWidget
        externalOpen={feedbackOpen}
        onExternalClose={() => setFeedbackOpen(false)}
      />
    </div>
  );
}
