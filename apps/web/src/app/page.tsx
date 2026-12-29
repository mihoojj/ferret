import { Workbench } from "@/components/Workbench";
import {
  loadAllSkuSlices,
  loadMerchantsSlice,
  loadRegionsSlice,
  loadRelaysSlice,
  loadSummarySlice,
} from "@/lib/slices";

export const revalidate = 300;

export default async function HomePage() {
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
      initialChannel="all"
      initialViewMode="catalog"
      initialBrandFilter="all"
    />
  );
}
