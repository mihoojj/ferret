import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SKUS } from "@ferret/core";
import { Workbench } from "@/components/Workbench";
import type { TopChannelKey } from "@/components/SiteHeader";
import {
  loadAllSkuSlices,
  loadMerchantsSlice,
  loadRegionsSlice,
  loadRelaysSlice,
  loadSkuSlice,
  loadSummarySlice,
} from "@/lib/slices";

export const revalidate = 300;

export function generateStaticParams() {
  return SKUS.map((sku) => ({ id: sku.id }));
}

export async function generateMetadata(context: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await context.params;
  const sku = await loadSkuSlice(id);
  if (!sku) return {};
  return {
    title: `${sku.name} 低至 ¥${sku.minLandedCny.toFixed(2)}｜雪貂 Ferret 实时比价`,
    description: `${sku.subtitle}。当前共 ${sku.quotesCount} 条报价，最低到手价 ¥${sku.minLandedCny.toFixed(2)}，中位价 ¥${sku.medianLandedCny.toFixed(0)}，含 30 天价格走势与官方低价区对比。`,
  };
}

export default async function PriceDetailPage(context: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await context.params;
  const [summary, skus, merchants, relaysSlice, regionsSlice] = await Promise.all([
    loadSummarySlice(),
    loadAllSkuSlices(),
    loadMerchantsSlice(),
    loadRelaysSlice(),
    loadRegionsSlice(),
  ]);

  const target = skus.find((s) => s.id === id);
  if (!target) notFound();

  const initialChannel: TopChannelKey =
    target.categoryGroup === "creative" ? "infra" : target.categoryGroup;

  return (
    <Workbench
      summary={summary}
      skus={skus}
      merchants={merchants}
      relays={relaysSlice.items}
      regions={regionsSlice.items}
      initialChannel={initialChannel}
      initialSkuId={target.id}
      initialViewMode="detail"
    />
  );
}
