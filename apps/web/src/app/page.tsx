import { Workbench } from "@/components/Workbench";
import {
  loadAllSkuSlices,
  loadRegionsSlice,
  loadRelaysSlice,
  loadSummarySlice,
} from "@/lib/slices";

export const revalidate = 300;

export default async function HomePage() {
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
      initialChannel="gpt"
    />
  );
}
