import type { Metadata } from "next";
import { Scale, ShieldAlert, ShieldCheck, Wallet } from "lucide-react";
import { SiteFooter } from "@/components/SiteFooter";
import { SubpageHeader } from "@/components/SubpageHeader";

export const metadata: Metadata = {
  title: "商业披露、排序口径与免责声明｜雪貂 Ferret",
  description:
    "雪貂 Ferret 的完整商业化披露：公开排序算法、中转站与开店返佣说明、付费置顶隔离规则与非交易中介免责声明。",
};

export default function DisclosurePage() {
  return (
    <div className="min-h-screen" style={{ backgroundColor: "var(--bg-canvas)" }}>
      <SubpageHeader activePath="/disclosure" />

      <main className="mx-auto max-w-[860px] space-y-6 px-4 py-8 sm:px-6 sm:py-10">
        <div className="border-b pb-6" style={{ borderColor: "var(--border-subtle)" }}>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--ink-primary)]">
            商业披露、排序口径与免责声明
          </h1>
          <p className="mt-2 text-sm text-[var(--ink-secondary)]">
            雪貂 · Ferret 坚持 100% 开源（AGPL-3.0）与透明运营。我们把所有赚钱方式与底线规则直接摆在明面上，接受每一位买家、商家和开发者监督。
          </p>
        </div>

        <section
          className="space-y-3 rounded-xl border p-5"
          style={{
            borderColor: "var(--border-subtle)",
            backgroundColor: "var(--bg-surface-1)",
          }}
        >
          <div className="flex items-center gap-2 text-base font-semibold text-[var(--ink-primary)]">
            <Scale className="h-4 w-4 text-[var(--qt-accent-ink)]" />
            <h2>1. 自然排序 100% 客观，绝不售卖自然名次</h2>
          </div>
          <ul className="space-y-2 text-xs leading-relaxed text-[var(--ink-secondary)]">
            <li>
              • <strong>AI 订阅报价表</strong>：严格按「真实到手价 = 标价 × (1 + 支付手续费率)」从低到高排序，计算代码完全开源可审计。
            </li>
            <li>
              • <strong>API 中转站排行榜</strong>：按开源加权公式（探活稳定 45% + 三大模型实价 30% + 响应延迟 15% + 定价透明 10%）自动计算，不接受任何人工调分。
            </li>
            <li>
              • <strong>风险标签不可消除</strong>：「仅保首登」「需交密码」「封号不保」「限老号续费」「异常低价预警」等避坑提醒由规则引擎自动提取，<strong>任何付费合作均不能隐藏或篡改风险提示</strong>。
            </li>
          </ul>
        </section>

        <section
          className="space-y-3 rounded-xl border p-5"
          style={{
            borderColor: "var(--border-subtle)",
            backgroundColor: "var(--bg-surface-1)",
          }}
        >
          <div className="flex items-center gap-2 text-base font-semibold text-[var(--ink-primary)]">
            <Wallet className="h-4 w-4 text-[var(--qt-accent-ink)]" />
            <h2>2. 收入来源与推广返佣（AFF）透明说明</h2>
          </div>
          <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
            为了持续支付域名、巡检节点与开发维护成本，雪貂线上站可能通过以下 4 种完全透明的方式获得收入：
          </p>
          <ul className="space-y-2 text-xs leading-relaxed text-[var(--ink-secondary)]">
            <li>
              • <strong>推广返佣（Affiliate / CPS）</strong>：部分 API 中转站或托管发卡平台的外链在通过 <code className="font-mono-num">/go</code> 跳转时可能附加站长推广参数。买家支付价格与普通链接<strong>完全一致（0 额外支出）</strong>，且返佣比例绝不影响自然排序。开源仓库本身不包含任何硬编码返佣参数。
            </li>
            <li>
              • <strong>单品置顶与独立赞助位</strong>：仅限明示标注「置顶」或「赞助」的独立席位，外链标记 <code className="font-mono-num">rel=&quot;sponsored&quot;</code>，并与自然比价表严格分隔。
            </li>
            <li>
              • <strong>商家 Pro 经营服务</strong>：提供高频同步、差价雷达与掉线预警等效率工具，不提供自然名次加权。
            </li>
            <li>
              • <strong>AGPL-3.0 商业闭源授权</strong>：针对希望基于雪貂源码进行闭源私有化部署或商业定制的团队提供合规授权。
            </li>
          </ul>
        </section>

        <section
          className="space-y-3 rounded-xl border p-5"
          style={{
            borderColor: "var(--border-subtle)",
            backgroundColor: "var(--bg-surface-1)",
          }}
        >
          <div className="flex items-center gap-2 text-base font-semibold text-[var(--ink-primary)]">
            <ShieldAlert className="h-4 w-4 text-[var(--status-warn)]" />
            <h2>3. 非交易中介免责声明</h2>
          </div>
          <ul className="space-y-2 text-xs leading-relaxed text-[var(--ink-secondary)]">
            <li>
              • 雪貂 · Ferret <strong>不售卖任何账号、卡密或 API 额度，不代收代付、不经手任何交易资金</strong>。
            </li>
            <li>
              • 所有价格、库存与探活结果均采集自第三方商家公开页面或公开接口，仅供参考；实际价格、交付与售后请以下单时第三方商家页面及条款为准。
            </li>
            <li>
              • 第三方订阅与代充存在官方风控（掉订阅、锁号等）固有风险。如遇商家违约、跑路或虚假宣传，欢迎第一时间点击右下角「反馈建议」提交证据，核实后我们将立即加注风险提示或下架该店铺。
            </li>
          </ul>
        </section>

        <section
          className="flex items-center justify-between gap-4 rounded-xl border p-5 text-xs"
          style={{
            borderColor: "var(--border-subtle)",
            backgroundColor: "var(--bg-surface-1)",
          }}
        >
          <div className="flex items-center gap-2 text-[var(--ink-secondary)]">
            <ShieldCheck className="h-4 w-4 text-[var(--qt-accent-ink)]" />
            <span>发现任何疑似偏袒、报错或可疑店铺？欢迎公开监督。</span>
          </div>
          <a href="/submit" className="shrink-0 font-medium text-[var(--qt-accent-ink)] hover:underline">
            前往收录与商务中心 →
          </a>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
