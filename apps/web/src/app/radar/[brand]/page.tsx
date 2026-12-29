import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Workbench } from "@/components/Workbench";
import type { TopChannelKey } from "@/components/SiteHeader";
import {
  loadAllSkuSlices,
  loadMerchantsSlice,
  loadRegionsSlice,
  loadRelaysSlice,
  loadSummarySlice,
} from "@/lib/slices";

export const revalidate = 300;

const RADAR_META: Record<string, { channel: TopChannelKey; title: string; desc: string }> = {
  openai: {
    channel: "gpt",
    title: "OpenAI / ChatGPT Plus · Pro · Codex 卡网实时比价｜雪貂 Ferret",
    desc: "对比 ChatGPT Plus 直充、成品号、Pro 100/200/500、Team 席位与 Codex 额度包真实到手价。",
  },
  claude: {
    channel: "claude",
    title: "Claude Pro · Max 5x/20x · KYC 代过卡网比价｜雪貂 Ferret",
    desc: "对比 Claude Pro 直充、成品号、Max 5X/20X、KYC 实名代过与 API 额度实时到手价。",
  },
  gemini: {
    channel: "gemini",
    title: "Gemini AI Pro · 反重力 Antigravity · Ultra 比价｜雪貂 Ferret",
    desc: "对比 Google AI Plus、Gemini Pro 家庭组/直充、反重力与 Ultra 5x/20x 及 Veo3 积分实时报价。",
  },
  coding: {
    channel: "coding",
    title: "Cursor · Kiro · Copilot · Windsurf AI 编程订阅比价｜雪貂 Ferret",
    desc: "对比 Cursor Pro/Pro+/Ultra、Kiro、Windsurf、GitHub Copilot、Trae 与 Perplexity 实时到手价。",
  },
  grok: {
    channel: "grok",
    title: "Grok Plus · Premium · Super · Ultra 订阅比价｜雪貂 Ferret",
    desc: "对比 xAI Grok Plus、Premium、SuperGrok 与 Ultra 三合一订阅真实到手价。",
  },
  tools: {
    channel: "infra",
    title: "AI 视频音频创作与海外邮箱 / Apple ID 配套比价｜雪貂 Ferret",
    desc: "对比 Midjourney、Muse、Runway、可灵、Suno、ElevenLabs、海外邮箱与海外 Apple ID 实时价格。",
  },
};

export function generateStaticParams() {
  return Object.keys(RADAR_META).map((brand) => ({ brand }));
}

export async function generateMetadata(context: {
  params: Promise<{ brand: string }>;
}): Promise<Metadata> {
  const { brand } = await context.params;
  const meta = RADAR_META[brand];
  if (!meta) return {};
  return { title: meta.title, description: meta.desc };
}

export default async function RadarBrandPage(context: {
  params: Promise<{ brand: string }>;
}) {
  const { brand } = await context.params;
  const meta = RADAR_META[brand];
  if (!meta) notFound();

  const [summary, skus, merchants, relaysSlice, regionsSlice] = await Promise.all([
    loadSummarySlice(),
    loadAllSkuSlices(),
    loadMerchantsSlice(),
    loadRelaysSlice(),
    loadRegionsSlice(),
  ]);

  return (
    <Workbench
      summary={summary}
      skus={skus}
      merchants={merchants}
      relays={relaysSlice.items}
      regions={regionsSlice.items}
      initialChannel={meta.channel}
      initialViewMode="catalog"
      initialBrandFilter={meta.channel}
    />
  );
}
