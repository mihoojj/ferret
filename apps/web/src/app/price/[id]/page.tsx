import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SKUS } from "@ferret/core";
import { Workbench } from "@/components/Workbench";
import type { TopChannelKey } from "@/components/SiteHeader";
import { loadSkuSlice } from "@/lib/slices";
import { loadWorkbenchData } from "@/lib/workbench-data";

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
    description: `${sku.subtitle}。当前共 ${sku.quotesCount} 条报价，最低到手价 ¥${sku.minLandedCny.toFixed(2)}，中位价 ¥${sku.medianLandedCny.toFixed(0)}，含价格走势与官方低价区对比。`,
  };
}

export default async function PriceDetailPage(context: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await context.params;
  const data = await loadWorkbenchData("gpt", id);
  const target = data.initialSku;
  if (!target) notFound();

  const initialChannel: TopChannelKey =
    target.categoryGroup === "creative" ? "infra" : target.categoryGroup;

  return <Workbench {...data} initialChannel={initialChannel} initialSkuId={target.id} />;
}
