import { NextResponse } from "next/server";
import { SKUS } from "@ferret/core";
import { loadSkuSlice } from "@/lib/slices";

export const revalidate = 300;

export function generateStaticParams() {
  return SKUS.map((sku) => ({ id: sku.id }));
}

/** The same SKU data /price/[id] embeds in its HTML, for switching SKUs without a page load. */
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const sku = await loadSkuSlice(id);
  if (!sku) return NextResponse.json({ error: "SKU not found" }, { status: 404 });
  return NextResponse.json(sku, { headers: { "X-Robots-Tag": "noindex" } });
}
