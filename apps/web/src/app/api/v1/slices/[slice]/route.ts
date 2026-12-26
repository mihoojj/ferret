import { NextResponse } from "next/server";
import { SKUS } from "@ferret/core";
import {
  loadRegionsSlice,
  loadRelaysSlice,
  loadSkuSlice,
  loadSummarySlice,
  loadSyncMetaSlice,
} from "@/lib/slices";

export const revalidate = 300;

export async function GET(
  _request: Request,
  context: { params: Promise<{ slice: string }> },
) {
  const { slice } = await context.params;
  const clean = slice.replace(/\.json$/i, "");

  const headers = {
    "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=3600",
  };

  if (clean === "summary") {
    return NextResponse.json(await loadSummarySlice(), { headers });
  }
  if (clean === "relays") {
    return NextResponse.json(await loadRelaysSlice(), { headers });
  }
  if (clean === "regions") {
    return NextResponse.json(await loadRegionsSlice(), { headers });
  }
  if (clean === "sync-meta") {
    const meta = await loadSyncMetaSlice();
    if (!meta) {
      return NextResponse.json({ error: "Sync metadata not generated yet" }, { status: 404 });
    }
    return NextResponse.json(meta, { headers });
  }
  if (clean.startsWith("sku-")) {
    const skuId = clean.slice(4);
    const sku = await loadSkuSlice(skuId);
    if (!sku) {
      return NextResponse.json({ error: "SKU not found" }, { status: 404 });
    }
    return NextResponse.json(sku, { headers });
  }

  return NextResponse.json(
    {
      error: "Unknown slice",
      available: ["summary", "relays", "regions", "sync-meta", ...SKUS.map((s) => `sku-${s.id}`)],
    },
    { status: 404 },
  );
}
