import type { TopChannelKey } from "@/components/SiteHeader";
import type { WorkbenchData } from "@/components/Workbench";
import { loadRegionsSlice, loadRelaysSlice, loadSkuSlice, loadSummarySlice } from "./slices";

/**
 * Everything a page needs to render the workbench. Only the SKU on screen carries its quotes;
 * the browser fetches the others from /price/[id]/quotes when they are opened.
 */
export async function loadWorkbenchData(
  channel: TopChannelKey,
  skuId?: string,
): Promise<WorkbenchData> {
  const [{ skus, ...summary }, relays, regions] = await Promise.all([
    loadSummarySlice(),
    loadRelaysSlice(),
    loadRegionsSlice(),
  ]);
  const openSkuId = skuId ?? skus.find((s) => s.categoryGroup === channel)?.id;

  return {
    summary,
    skus: skus.map(({ priceHistory30d: _history, ...meta }) => meta),
    initialSku: openSkuId ? await loadSkuSlice(openSkuId) : null,
    relays: relays.items,
    regions: regions.items,
  };
}
