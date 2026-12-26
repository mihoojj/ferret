import type { Metadata } from "next";
import { Workbench } from "@/components/Workbench";
import {
  loadAllSkuSlices,
  loadRegionsSlice,
  loadRelaysSlice,
  loadSummarySlice,
} from "@/lib/slices";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "API 中转站分模型实测 & Coding Plan 额度对比｜雪貂 Ferret",
  description:
    "免 Key 实时探活 10 家公开 API 中转站，按 GPT / Claude / Gemini 拆算每官方 $1 用量人民币实付价，附官方 API 原价与 Coding Plan 额度对照。",
};

export default async function RelaysPage() {
  const [summary, skus, relaysSlice, regionsSlice] = await Promise.all([
    loadSummarySlice(),
    loadAllSkuSlices(),
    loadRelaysSlice(),
    loadRegionsSlice(),
  ]);

  return (
    <Workbench
      summary={summary}
      skus={skus}
      relays={relaysSlice.items}
      regions={regionsSlice.items}
      initialChannel="relays"
    />
  );
}
