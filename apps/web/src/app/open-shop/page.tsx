import type { Metadata } from "next";
import { ArrowUpRight, Info, Rocket, Store } from "lucide-react";
import { SiteFooter } from "@/components/SiteFooter";
import { SubpageHeader } from "@/components/SubpageHeader";
import { buildOutboundUrl } from "@/lib/outbound";

export const metadata: Metadata = {
  title: "发卡开店与供货指南 · 2026 主流平台费率与快速收录｜雪貂 Ferret",
  description:
    "2026 AI 订阅发卡平台选型对比（链动小铺、16688、Dujiao-Next 独立站、云猫寄售）：开店门槛、通道费率、T+1 结算与雪貂快速收录通道。",
};

const PLATFORMS = [
  {
    id: "ldxp",
    name: "链动小铺",
    tag: "新手上手最快",
    threshold: "0 开店费 · 个人实名",
    deposit: "¥100",
    fee: "2.5% – 3.0%（可买家承担）",
    payment: "支付宝、微信",
    settlement: "T+1 次日结算",
    fit: "免搭服务器与支付接口，适合想快速铺货上手的个人与小团队",
    hasPartnerLink: true,
  },
  {
    id: "16688",
    name: "16688 发卡（鲸软寄售）",
    tag: "多级分销",
    threshold: "平台寄售入驻",
    deposit: "按档展示",
    fee: "按签约渠道",
    payment: "支付宝、微信",
    settlement: "T+1",
    fit: "适合多平台同步铺货、对接寄售货源的成熟卖家",
    hasPartnerLink: true,
  },
  {
    id: "dujiao",
    name: "Dujiao-Next 开源独立站",
    tag: "零平台抽成 · 推荐老店",
    threshold: "自备 VPS + 域名",
    deposit: "¥0",
    fee: "仅支付通道费（0.38%–2%）",
    payment: "支付宝、微信、USDT",
    settlement: "实时直达自己账户",
    fit: "拥有稳定一手货源、天然暴露公开 JSON API，雪貂可直接秒级接入",
    hasPartnerLink: false,
  },
  {
    id: "yunmao",
    name: "云猫寄售",
    tag: "低费率人民币通道",
    threshold: "托管寄售审核",
    deposit: "¥2,000",
    fee: "约 1.8%",
    payment: "支付宝",
    settlement: "T+1（24h 解冻）",
    fit: "自有货源且流水较大、希望压低人民币支付通道费率的卖家",
    hasPartnerLink: true,
  },
];

export default function OpenShopPage() {
  const ldxpUrl = buildOutboundUrl({ type: "partner", id: "ldxp" });

  return (
    <div className="min-h-screen" style={{ backgroundColor: "var(--bg-canvas)" }}>
      <SubpageHeader activePath="/open-shop" />

      <main className="mx-auto max-w-[1160px] space-y-10 px-4 py-8 sm:px-6 sm:py-10">
        {/* Hero */}
        <section
          className="flex flex-col justify-between gap-6 border-b pb-8 lg:flex-row lg:items-end"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          <div className="max-w-2xl">
            <span className="qt-tag-safe inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium">
              <Store className="h-3 w-3" />
              2026 发卡平台实操手册
            </span>
            <h1 className="mt-3 text-2xl font-bold tracking-tight text-[var(--ink-primary)] sm:text-3xl">
              从 0 开一家 AI 订阅发卡店：平台选型、费率对比与快速收录
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-[var(--ink-secondary)]">
              整理国内最主流的四类 AI 订阅发卡方案（托管平台 vs 开源 Dujiao-Next 独立站），帮你少踩保证金、高费率与接口不兼容的坑；通过雪貂合作通道开店，可享快速审核收录通道。
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <a
              href={ldxpUrl}
              target="_blank"
              rel="noreferrer noopener sponsored"
              className="cta-primary inline-flex h-10 items-center gap-1.5 rounded-lg px-5 text-xs font-semibold"
            >
              <span>前往链动小铺开店</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
            <a
              href="/submit"
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border px-4 text-xs font-medium text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
              style={{
                borderColor: "var(--border-subtle)",
                backgroundColor: "var(--bg-surface-1)",
              }}
            >
              <span>已有店铺？直接申请收录</span>
            </a>
          </div>
        </section>

        {/* Perks for Partner Onboarding */}
        <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {[
            {
              k: "快速收录通道",
              v: "免排队优先审核",
              d: "经雪貂合作通道新开店铺或搭建 Dujiao-Next 独立站，提交后优先完成自动采集适配。",
            },
            {
              k: "商家 Pro 体验",
              v: "首月体验权益",
              d: "店铺上架满 3 款核心 AI 订阅且正常营业后，凭店铺地址申请即赠 1 个月商家 Pro 体验。",
            },
            {
              k: "商家零额外成本",
              v: "费率完全一致",
              d: "平台若向雪貂分享渠道推广返佣，全部从平台固有服务费切出，商家费率与权益零损失。",
            },
          ].map((card) => (
            <div
              key={card.k}
              className="rounded-xl border p-5"
              style={{
                borderColor: "var(--border-subtle)",
                backgroundColor: "var(--bg-surface-1)",
              }}
            >
              <div className="text-xs text-[var(--ink-muted)]">{card.k}</div>
              <div className="mt-1 text-base font-bold text-[var(--qt-accent-ink)]">{card.v}</div>
              <p className="mt-2 text-xs leading-relaxed text-[var(--ink-secondary)]">{card.d}</p>
            </div>
          ))}
        </section>

        {/* Platform Selection Table */}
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
            <h2 className="text-base font-bold text-[var(--ink-primary)]">
              2026 主流发卡平台与独立站横向对比
            </h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left text-xs">
              <thead>
                <tr
                  className="border-b text-[var(--ink-muted)]"
                  style={{ borderColor: "var(--border-subtle)" }}
                >
                  <th className="px-5 py-3 font-medium">平台 / 方案</th>
                  <th className="px-4 py-3 font-medium">开店门槛</th>
                  <th className="px-4 py-3 font-medium">保证金</th>
                  <th className="px-4 py-3 font-medium">通道费率</th>
                  <th className="px-4 py-3 font-medium">支付 / 结算</th>
                  <th className="px-5 py-3 font-medium">适合人群</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: "var(--border-subtle)" }}>
                {PLATFORMS.map((p) => (
                  <tr
                    key={p.id}
                    className="hover:bg-[var(--qt-row-hover)]"
                    style={{ borderColor: "var(--border-subtle)" }}
                  >
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <div className="font-semibold text-[var(--ink-primary)]">{p.name}</div>
                      <span className="mt-1 inline-block rounded bg-[var(--bg-surface-2)] px-1.5 py-0.5 text-[10.5px] text-[var(--ink-muted)]">
                        {p.tag}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-[var(--ink-secondary)]">{p.threshold}</td>
                    <td className="font-mono-num px-4 py-3.5 text-[var(--ink-primary)]">
                      {p.deposit}
                    </td>
                    <td className="font-mono-num px-4 py-3.5 text-[var(--ink-secondary)]">
                      {p.fee}
                    </td>
                    <td className="px-4 py-3.5 text-[var(--ink-secondary)]">
                      <div>{p.payment}</div>
                      <div className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
                        {p.settlement}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-[var(--ink-secondary)]">
                      <div>{p.fit}</div>
                      {p.hasPartnerLink ? (
                        <a
                          href={buildOutboundUrl({ type: "partner", id: p.id })}
                          target="_blank"
                          rel="noreferrer noopener sponsored"
                          className="mt-1 inline-flex items-center gap-0.5 font-medium text-[var(--qt-accent-ink)] hover:underline"
                        >
                          直达入驻
                          <ArrowUpRight className="h-3 w-3" />
                        </a>
                      ) : (
                        <a
                          href="https://github.com/dujiao-next/dujiao-next"
                          target="_blank"
                          rel="noreferrer noopener"
                          className="mt-1 inline-flex items-center gap-0.5 font-medium text-[var(--ink-primary)] hover:underline"
                        >
                          查看开源项目
                          <ArrowUpRight className="h-3 w-3" />
                        </a>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* 4 Steps to Launch */}
        <section
          className="rounded-xl border p-5 sm:p-6"
          style={{
            borderColor: "var(--border-subtle)",
            backgroundColor: "var(--bg-surface-1)",
          }}
        >
          <div className="flex items-center gap-2 text-base font-bold text-[var(--ink-primary)]">
            <Rocket className="h-4 w-4 text-[var(--qt-accent-ink)]" />
            <span>4 步完成开店并接入雪貂实时比价</span>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { n: "01", t: "选定平台或独立站", d: "新手首选链动小铺免运维；有自有货源和服务器首选 Dujiao-Next 零抽成。" },
              { n: "02", t: "上架清晰标题商品", d: "标题写明「地区（如菲区）+ 交付方式（充自己号/成品号）+ 质保天数」，便于精准归类。" },
              { n: "03", t: "配置合理定价与库存", d: "对照雪貂各 SKU 实时中位价与官方低价区成本，保持现货与真实手续费率。" },
              { n: "04", t: "提交收录自动同步", d: "在 /submit 填写店铺入口，核验通过后每 6 小时自动刷新，全天承接精准买家点击。" },
            ].map((step) => (
              <div
                key={step.n}
                className="rounded-lg border p-4"
                style={{
                  borderColor: "var(--border-subtle)",
                  backgroundColor: "var(--bg-canvas)",
                }}
              >
                <div className="font-mono-num text-xs font-bold text-[var(--qt-accent-ink)]">
                  STEP {step.n}
                </div>
                <div className="mt-1 text-sm font-semibold text-[var(--ink-primary)]">{step.t}</div>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-muted)]">{step.d}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Transparent Disclosure Callout */}
        <section
          className="flex items-start gap-3 rounded-xl border p-4 text-xs leading-relaxed text-[var(--ink-muted)]"
          style={{
            borderColor: "var(--border-subtle)",
            backgroundColor: "var(--bg-surface-1)",
          }}
        >
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--ink-secondary)]" />
          <div>
            <strong className="text-[var(--ink-primary)]">商业披露：</strong>
            本页部分托管发卡平台的入驻链接包含渠道邀请参数（已标注 <code className="font-mono-num">rel=&quot;sponsored&quot;</code>），用于支持雪貂服务器与探活维护；是否通过邀请开店均不影响店铺在雪貂的自然比价排序。
            <a href="/disclosure" className="ml-2 text-[var(--qt-accent-ink)] hover:underline">
              查看完整商业披露 →
            </a>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
