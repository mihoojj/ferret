import type { Metadata } from "next";
import { Workbench } from "@/components/Workbench";
import {
  loadAllSkuSlices,
  loadMerchantsSlice,
  loadRegionsSlice,
  loadRelaysSlice,
  loadSummarySlice,
} from "@/lib/slices";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "2026 全球官方低价区实时汇率对照（ChatGPT / Claude / Gemini / Grok）｜雪貂 Ferret",
  description:
    "对比 2026 核验后的 17 档官方订阅全球最低地区原币价、当日实时人民币折算与本站卡网稳妥底价。",
};

export default async function RegionsPage() {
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
      initialChannel="regions"
    />
  );
}
