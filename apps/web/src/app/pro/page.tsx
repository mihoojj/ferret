import type { Metadata } from "next";
import { ArrowUpRight, Bell, Check, Gauge, Radar, ShieldCheck, Sparkles } from "lucide-react";
import { SiteFooter } from "@/components/SiteFooter";
import { SubpageHeader } from "@/components/SubpageHeader";

export const metadata: Metadata = {
  title: "商家 Pro · 高频同步、差价雷达与四方案对比｜雪貂 Ferret",
  description:
    "了解雪貂 Ferret 商家 Pro 权益：PRO 信任标、每小时高频同步、同页双 SKU 不折叠、差价雷达与掉线提醒，以及免费收录/单品置顶/通投赞助全景对比。",
};

const PRO_BENEFITS = [
  {
    icon: Sparkles,
    title: "PRO 专属信任标",
    desc: "报价表、中转站排行榜同步亮出克制的 PRO 标识，同价位下提高买家首屏点击意愿。",
  },
  {
    icon: Gauge,
    title: "每小时高频同步",
    desc: "免费店默认每 6 小时同步；商家 Pro 升级至每小时轻量刷新，降价与补货更快生效。",
  },
  {
    icon: Radar,
    title: "差价雷达月报",
    desc: "自动标注你店铺各 SKU 距自然前 3 名的精确差价（如「降 ¥3 可进前 3」），辅助精准调价。",
  },
  {
    icon: Bell,
    title: "断货与掉线预警",
    desc: "接口连续异常、域名超时或爆款 SKU 库存清零时及时推送提醒，减少白白丢单。",
  },
];

const PLANS_MATRIX = [
  { label: "费用", free: "¥0", pro: "¥69/月 · ¥129/季 · ¥299/年", promote: "¥29–¥339 / 3–14天", sponsor: "按月排期" },
  { label: "接入条件", free: "公开可采 + 正常运营", pro: "已收录店铺 / 邀请开店赠", promote: "已收录或核验店铺", sponsor: "商务审核" },
  { label: "报价位置", free: "自然排名", pro: "自然排名", promote: "自然 #1 之前（最多 3 席）", sponsor: "频道顶部独立区" },
  { label: "页面标识", free: "无", pro: "PRO", promote: "「置顶」", sponsor: "「赞助」" },
  { label: "同页展示上限", free: "同店同款合并", pro: "同页最多 2 件不折叠", promote: "每席独立 1 行", sponsor: "独立卡片位" },
  { label: "同步频率", free: "每 6 小时", pro: "每小时刷新", promote: "随所在店铺", sponsor: "—" },
  { label: "风险提示条款", free: "照常展示", pro: "照常展示（不隐藏）", promote: "照常展示（不隐藏）", sponsor: "照常监督" },
];

export default function ProPage() {
  return (
    <div className="min-h-screen" style={{ backgroundColor: "var(--bg-canvas)" }}>
      <SubpageHeader activePath="/pro" />

      <main className="mx-auto max-w-[1160px] space-y-10 px-4 py-8 sm:px-6 sm:py-10">
        {/* Hero */}
        <section className="flex flex-col justify-between gap-6 border-b pb-8 lg:flex-row lg:items-end" style={{ borderColor: "var(--border-subtle)" }}>
          <div className="max-w-2xl">
            <span className="qt-tag-safe inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium">
              雪貂商家 Pro · 常态经营工具
            </span>
            <h1 className="mt-3 text-2xl font-bold tracking-tight text-[var(--ink-primary)] sm:text-3xl">
              不破坏自然排名的前提下，帮你更快补货、更准调价、更稳获客
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-[var(--ink-secondary)]">
              商家 Pro 专注全店常态同步与经营数据服务；卡网店铺与 API 中转站均可开通，经雪貂邀请新开链动小铺还可直接获赠体验。
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <a
              href="/open-shop"
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border px-4 text-xs font-medium text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
              style={{
                borderColor: "var(--border-subtle)",
                backgroundColor: "var(--bg-surface-1)",
              }}
            >
              <span>开店免费领 Pro</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
            <a
              href="/submit"
              className="cta-primary inline-flex h-10 items-center gap-1.5 rounded-lg px-5 text-xs font-semibold"
            >
              <span>咨询开通商家 Pro</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
          </div>
        </section>

        {/* Pricing Cards */}
        <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {[
            { name: "月卡", price: "¥69", unit: "/ 月", note: "灵活试水，随时可停", highlight: false },
            { name: "季卡", price: "¥129", unit: "/ 季", note: "折合 ¥43/月 · 性价比首选", highlight: true },
            { name: "年卡", price: "¥299", unit: "/ 年", note: "折合 ¥24.9/月 · 专属年标", highlight: false },
          ].map((p) => (
            <div
              key={p.name}
              className="flex flex-col justify-between rounded-xl border p-5"
              style={{
                borderColor: p.highlight ? "var(--qt-accent-border)" : "var(--border-subtle)",
                backgroundColor: p.highlight ? "var(--qt-row-best-bg)" : "var(--bg-surface-1)",
              }}
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-[var(--ink-primary)]">{p.name}</span>
                  {p.highlight ? (
                    <span className="qt-tag-safe rounded px-1.5 py-0.5 text-[11px] font-medium">
                      推荐
                    </span>
                  ) : null}
                </div>
                <div className="font-mono-num mt-3 flex items-baseline gap-1">
                  <span className="text-3xl font-bold text-[var(--ink-primary)]">{p.price}</span>
                  <span className="text-xs text-[var(--ink-muted)]">{p.unit}</span>
                </div>
                <p className="mt-1.5 text-xs text-[var(--ink-secondary)]">{p.note}</p>
              </div>
              <a
                href="/submit"
                className={`mt-5 inline-flex h-9 w-full items-center justify-center rounded-lg text-xs font-semibold transition-colors ${
                  p.highlight
                    ? "cta-primary"
                    : "border border-[var(--border-strong)] bg-[var(--bg-surface-2)] text-[var(--ink-primary)] hover:bg-[var(--bg-surface-3)]"
                }`}
              >
                预约开通 {p.name}
              </a>
            </div>
          ))}
        </section>

        {/* Core Benefits */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {PRO_BENEFITS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-xl border p-5"
                style={{
                  borderColor: "var(--border-subtle)",
                  backgroundColor: "var(--bg-surface-1)",
                }}
              >
                <div className="flex items-center gap-2 text-sm font-semibold text-[var(--ink-primary)]">
                  <Icon className="h-4 w-4 text-[var(--qt-accent-ink)]" />
                  <span>{item.title}</span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[var(--ink-secondary)]">
                  {item.desc}
                </p>
              </div>
            );
          })}
        </section>

        {/* 4-Column Comparison Matrix */}
        <section
          className="overflow-hidden rounded-xl border"
          style={{
            borderColor: "var(--border-subtle)",
            backgroundColor: "var(--bg-surface-1)",
          }}
        >
          <div
            className="border-b px-5 py-4"
            style={{
              borderColor: "var(--border-subtle)",
              backgroundColor: "var(--qt-header-bg)",
            }}
          >
            <h2 className="text-base font-bold text-[var(--ink-primary)]">四类合作方案全景对比</h2>
            <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
              四者独立可叠加；自然排名与风险提示在所有方案中保持绝对中立。
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-left text-xs">
              <thead>
                <tr
                  className="border-b text-[var(--ink-muted)]"
                  style={{ borderColor: "var(--border-subtle)" }}
                >
                  <th className="px-5 py-3 font-medium">对比项</th>
                  <th className="px-4 py-3 font-medium">免费收录</th>
                  <th className="px-4 py-3 font-semibold text-[var(--qt-accent-ink)]">商家 Pro</th>
                  <th className="px-4 py-3 font-medium">单品置顶</th>
                  <th className="px-4 py-3 font-medium">独立赞助位</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: "var(--border-subtle)" }}>
                {PLANS_MATRIX.map((row) => (
                  <tr key={row.label} style={{ borderColor: "var(--border-subtle)" }}>
                    <td className="px-5 py-3 font-medium text-[var(--ink-muted)]">{row.label}</td>
                    <td className="px-4 py-3 text-[var(--ink-secondary)]">{row.free}</td>
                    <td className="px-4 py-3 font-medium text-[var(--ink-primary)]">{row.pro}</td>
                    <td className="px-4 py-3 text-[var(--ink-secondary)]">{row.promote}</td>
                    <td className="px-4 py-3 text-[var(--ink-secondary)]">{row.sponsor}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Neutrality Commitment */}
        <section
          className="flex flex-col justify-between gap-4 rounded-xl border p-5 sm:flex-row sm:items-center"
          style={{
            borderColor: "var(--border-subtle)",
            backgroundColor: "var(--bg-surface-1)",
          }}
        >
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--ink-primary)]">
              <ShieldCheck className="h-4 w-4 text-[var(--qt-accent-ink)]" />
              <span>中立与安全声明</span>
            </div>
            <p className="text-xs text-[var(--ink-muted)]">
              PRO 不代表雪貂对店铺资金作担保；所有商业外链统一标记 rel=&quot;sponsored&quot;，避坑风险标绝不因付费取消。
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2 text-xs text-[var(--qt-accent-ink)]">
            <Check className="h-4 w-4" />
            <a href="/disclosure" className="hover:underline">
              阅读完整商业披露 →
            </a>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
