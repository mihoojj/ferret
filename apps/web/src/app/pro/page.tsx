import type { Metadata } from "next";
import { ArrowUpRight, Bell, Check, Gauge, Radar, ShieldCheck, Sparkles } from "lucide-react";
import { SiteFooter } from "@/components/SiteFooter";
import { SubpageHeader } from "@/components/SubpageHeader";

export const metadata: Metadata = {
  title: "商家 Pro · 高频同步、差价雷达与四方案对比｜雪貂 Ferret",
  description:
    "雪貂 Ferret 商家 Pro 早鸟内测方案：PRO 信任标、每小时高频同步、同页多档不折叠、差价雷达与掉线提醒，含实景界面预览与四方案透明对比。",
};

const PLANS_MATRIX = [
  { label: "费用（冷启动早鸟）", free: "¥0", pro: "¥19/月 · ¥49/季 · ¥149/年", promote: "¥9.9–¥119 / 3–14天", sponsor: "按月排期" },
  { label: "接入条件", free: "公开可采 + 正常运营", pro: "已收录店铺（内测可申免费体验）", promote: "已收录或核验店铺", sponsor: "商务审核" },
  { label: "报价位置", free: "自然排名", pro: "自然排名", promote: "自然 #1 之前（最多 3 席）", sponsor: "频道顶部独立区" },
  { label: "页面标识", free: "无", pro: "PRO", promote: "「置顶」", sponsor: "「赞助」" },
  { label: "同页展示上限", free: "同店同款自动折叠", pro: "同页最多 2 件独立展开", promote: "每席独立 1 行", sponsor: "独立卡片位" },
  { label: "同步频率", free: "每 6 小时", pro: "每小时轻量刷新", promote: "随所在店铺", sponsor: "—" },
  { label: "风险提示条款", free: "照常展示", pro: "照常展示（绝不隐藏）", promote: "照常展示（绝不隐藏）", sponsor: "照常监督" },
];

export default function ProPage() {
  return (
    <div className="min-h-screen" style={{ backgroundColor: "var(--bg-canvas)" }}>
      <SubpageHeader activePath="/pro" />

      <main className="mx-auto max-w-[1160px] space-y-10 px-4 py-8 sm:px-6 sm:py-10">
        {/* Hero */}
        <section
          className="flex flex-col justify-between gap-6 border-b pb-8 lg:flex-row lg:items-end"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          <div className="max-w-2xl">
            <span className="qt-tag-safe inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium">
              雪貂商家 Pro · 冷启动早鸟特惠（内测期首批源头店可申免费体验）
            </span>
            <h1 className="mt-3 text-2xl font-bold tracking-tight text-[var(--ink-primary)] sm:text-3xl">
              不破坏自然排名的前提下，帮你更快补货、更准调价、更稳获客
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-[var(--ink-secondary)]">
              雪貂目前处于冷启动增长期，我们把商家 Pro 门槛压到一顿快餐钱（¥19/月早鸟价），让认真做一手货源的卡网店和中转站低成本用上高频同步、差价雷达与断货预警。
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <a
              href="/promote"
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border px-4 text-xs font-medium text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
              style={{
                borderColor: "var(--border-subtle)",
                backgroundColor: "var(--bg-surface-1)",
              }}
            >
              <span>看单品置顶（¥9.9起）</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
            <a
              href="/submit"
              className="cta-primary inline-flex h-10 items-center gap-1.5 rounded-lg px-5 text-xs font-semibold"
            >
              <span>申请早鸟 / 内测免费体验</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
          </div>
        </section>

        {/* Realistic Early-Bird Pricing Cards */}
        <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {[
            { name: "早鸟月卡", price: "¥19", list: "¥49", unit: "/ 月", note: "一杯奶茶钱试水，随时可停", highlight: false },
            { name: "早鸟季卡", price: "¥49", list: "¥129", unit: "/ 季", note: "折合 ¥16.3/月 · 性价比首选", highlight: true },
            { name: "早鸟年卡", price: "¥149", list: "¥299", unit: "/ 年", note: "折合 ¥12.4/月 · 锁死早鸟价 + 专属年标", highlight: false },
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
                      最划算
                    </span>
                  ) : null}
                </div>
                <div className="font-mono-num mt-3 flex items-baseline gap-2">
                  <span className="text-3xl font-bold text-[var(--ink-primary)]">{p.price}</span>
                  <span className="text-xs text-[var(--ink-muted)] line-through">{p.list}</span>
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
                申请开通 {p.name}
              </a>
            </div>
          ))}
        </section>

        {/* Visual Showcase Cards — Real UI Mockups so Merchants Immediately See Value */}
        <section className="space-y-4">
          <div>
            <h2 className="text-lg font-bold text-[var(--ink-primary)]">
              商家 Pro 实景效果预览
            </h2>
            <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
              不是空话，直接看开通后你的店铺在比价表、差价雷达与预警通知里的真实呈现。
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {/* Mockup 1: PRO badge & uncollapsed dual rows */}
            <div
              className="flex flex-col justify-between rounded-xl border p-4"
              style={{
                borderColor: "var(--border-subtle)",
                backgroundColor: "var(--bg-surface-1)",
              }}
            >
              <div>
                <div className="flex items-center gap-2 text-sm font-semibold text-[var(--ink-primary)]">
                  <Sparkles className="h-4 w-4 text-[var(--qt-accent-ink)]" />
                  <span>1. PRO 信任标 + 同页双款直出</span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-muted)]">
                  免费店同 SKU 多款商品会被折叠进下拉框；Pro 店可同时直出 2 款主力档位，并带克制 PRO 标提高点击率。
                </p>
              </div>

              <div
                className="mt-4 divide-y overflow-hidden rounded-lg border text-xs"
                style={{
                  borderColor: "var(--border-subtle)",
                  backgroundColor: "var(--bg-canvas)",
                }}
              >
                <div className="flex items-center justify-between px-3 py-2.5">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-[var(--ink-primary)]">你的店铺</span>
                      <span className="font-mono-num rounded border border-amber-500/30 bg-amber-500/10 px-1 py-0.2 text-[10px] font-semibold text-amber-400">
                        PRO
                      </span>
                    </div>
                    <div className="mt-0.5 truncate text-[11px] text-[var(--ink-muted)]">
                      Plus 菲区卡充 · 质保30天
                    </div>
                  </div>
                  <span className="font-mono-num font-semibold text-[var(--qt-accent-ink)]">
                    ¥114.20
                  </span>
                </div>
                <div className="flex items-center justify-between px-3 py-2.5">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-[var(--ink-primary)]">你的店铺</span>
                      <span className="font-mono-num rounded border border-amber-500/30 bg-amber-500/10 px-1 py-0.2 text-[10px] font-semibold text-amber-400">
                        PRO
                      </span>
                    </div>
                    <div className="mt-0.5 truncate text-[11px] text-[var(--ink-muted)]">
                      Plus iOS 礼品卡直充 · 带账单
                    </div>
                  </div>
                  <span className="font-mono-num font-semibold text-[var(--ink-primary)]">
                    ¥119.50
                  </span>
                </div>
              </div>
            </div>

            {/* Mockup 2: Price-Gap Radar */}
            <div
              className="flex flex-col justify-between rounded-xl border p-4"
              style={{
                borderColor: "var(--border-subtle)",
                backgroundColor: "var(--bg-surface-1)",
              }}
            >
              <div>
                <div className="flex items-center gap-2 text-sm font-semibold text-[var(--ink-primary)]">
                  <Radar className="h-4 w-4 text-[var(--qt-accent-ink)]" />
                  <span>2. 差价雷达：降几块进前 3</span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-muted)]">
                  自动算出你每款在售商品距离自然前 3 名的精确差价，不用天天手动翻同行改价。
                </p>
              </div>

              <div
                className="mt-4 space-y-2 rounded-lg border p-3 text-xs"
                style={{
                  borderColor: "var(--border-subtle)",
                  backgroundColor: "var(--bg-canvas)",
                }}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-medium text-[var(--ink-primary)]">ChatGPT Plus 直充</div>
                    <div className="text-[11px] text-[var(--ink-muted)]">当前第 5 名 / 25 家</div>
                  </div>
                  <span className="font-mono-num qt-tag-safe rounded px-2 py-0.5 text-[11px] font-medium">
                    降 ¥2.40 进前 3
                  </span>
                </div>
                <div
                  className="flex items-center justify-between border-t pt-2"
                  style={{ borderColor: "var(--border-subtle)" }}
                >
                  <div>
                    <div className="font-medium text-[var(--ink-primary)]">Claude Pro 直充</div>
                    <div className="text-[11px] text-[var(--ink-muted)]">当前第 4 名 / 14 家</div>
                  </div>
                  <span className="font-mono-num qt-tag-safe rounded px-2 py-0.5 text-[11px] font-medium">
                    降 ¥1.20 进前 3
                  </span>
                </div>
              </div>
            </div>

            {/* Mockup 3: Hourly Sync + Downtime Alerts */}
            <div
              className="flex flex-col justify-between rounded-xl border p-4"
              style={{
                borderColor: "var(--border-subtle)",
                backgroundColor: "var(--bg-surface-1)",
              }}
            >
              <div>
                <div className="flex items-center gap-2 text-sm font-semibold text-[var(--ink-primary)]">
                  <Bell className="h-4 w-4 text-[var(--qt-accent-ink)]" />
                  <span>3. 每小时同步 + 断货/掉线预警</span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-muted)]">
                  补货降价最快 1 小时内生效，爆款断货或店铺接口超时第一时间通知你止损。
                </p>
              </div>

              <div
                className="mt-4 space-y-2 rounded-lg border p-3 text-xs"
                style={{
                  borderColor: "var(--border-subtle)",
                  backgroundColor: "var(--bg-canvas)",
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 font-medium text-amber-400">
                      <Gauge className="h-3.5 w-3.5" />
                      <span>爆款库存偏低预警</span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
                      「ChatGPT Plus 菲区」库存仅剩 2 件
                    </div>
                  </div>
                  <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">14:20</span>
                </div>
                <div
                  className="flex items-start justify-between gap-2 border-t pt-2"
                  style={{ borderColor: "var(--border-subtle)" }}
                >
                  <div>
                    <div className="font-medium text-[var(--qt-accent-ink)]">补货已自动恢复展示</div>
                    <div className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
                      新价 ¥115.00 已同步并升至第 2 名
                    </div>
                  </div>
                  <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">15:01</span>
                </div>
              </div>
            </div>
          </div>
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
