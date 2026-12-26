import { NextResponse } from "next/server";
import { loadRelaysSlice, loadSummarySlice, loadSyncMetaSlice } from "@/lib/slices";

export const revalidate = 300;

export async function GET() {
  const [summary, relaysSlice, syncMeta] = await Promise.all([
    loadSummarySlice(),
    loadRelaysSlice(),
    loadSyncMetaSlice(),
  ]);

  return NextResponse.json({
    status: "ok",
    service: "ferret-web",
    license: "AGPL-3.0",
    generatedAt: summary.generatedAt,
    fxUsdCny: summary.fxUsdCny,
    fxSource: syncMeta?.fxSource ?? "baseline",
    metrics: {
      skus: summary.skuCount,
      relays: relaysSlice.items.length,
      merchants: summary.merchantCount,
      liveMerchantsSynced: syncMeta?.liveMerchantsSynced ?? 0,
      liveRelaysProbed: syncMeta?.liveRelaysProbed ?? 0,
    },
  });
}
