import { readFile } from "node:fs/promises";
import path from "node:path";
import {
  OFFICIAL_REGIONS,
  RELAY_PROVIDERS,
  SKUS,
  buildMerchantDirectorySlice,
  buildSummarySlice,
  getSkuById,
} from "@ferret/core";
import type {
  CatalogSummarySlice,
  MerchantDirectorySlice,
  OfficialRegionOffer,
  PriceHistorySlice,
  RelayProvider,
  SkuItem,
  SyncMetaSlice,
} from "@ferret/core";

const SLICES_DIR = process.env.FERRET_DATA_DIR
  ? path.join(path.resolve(process.env.FERRET_DATA_DIR), "slices")
  : path.join(process.cwd(), "data", "slices");

async function readSliceJson<T>(filename: string): Promise<T | null> {
  try {
    const raw = await readFile(path.join(SLICES_DIR, filename), "utf8");
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export async function loadSummarySlice(): Promise<CatalogSummarySlice> {
  const fromDisk = await readSliceJson<CatalogSummarySlice>("summary.json");
  return fromDisk ?? buildSummarySlice();
}

export async function loadMerchantsSlice(): Promise<MerchantDirectorySlice> {
  const fromDisk = await readSliceJson<MerchantDirectorySlice>("merchants.json");
  return fromDisk ?? buildMerchantDirectorySlice();
}

export async function loadRelaysSlice(): Promise<{ generatedAt: string; items: RelayProvider[] }> {
  const fromDisk = await readSliceJson<{ generatedAt: string; items: RelayProvider[] }>(
    "relays.json",
  );
  return fromDisk ?? { generatedAt: new Date().toISOString(), items: RELAY_PROVIDERS };
}

export async function loadRegionsSlice(): Promise<{
  generatedAt: string;
  items: OfficialRegionOffer[];
}> {
  const fromDisk = await readSliceJson<{ generatedAt: string; items: OfficialRegionOffer[] }>(
    "regions.json",
  );
  return fromDisk ?? { generatedAt: new Date().toISOString(), items: OFFICIAL_REGIONS };
}

export async function loadSyncMetaSlice(): Promise<SyncMetaSlice | null> {
  return readSliceJson<SyncMetaSlice>("sync-meta.json");
}

export async function loadPriceHistorySlice(): Promise<PriceHistorySlice | null> {
  return readSliceJson<PriceHistorySlice>("price-history.json");
}

/** price-history.json is the only source of history: older sku slices embed estimated points. */
export async function loadSkuSlice(
  skuId: string,
  history: Promise<PriceHistorySlice | null> = loadPriceHistorySlice(),
): Promise<SkuItem | null> {
  const safeId = skuId.replace(/[^a-z0-9-]/gi, "");
  if (!safeId) return null;
  const sku = (await readSliceJson<SkuItem>(`sku-${safeId}.json`)) ?? getSkuById(safeId) ?? null;
  if (!sku) return null;
  return { ...sku, priceHistory30d: ((await history)?.skus[safeId] ?? []).slice(-30) };
}

export async function loadAllSkuSlices(): Promise<SkuItem[]> {
  const summary = await loadSummarySlice();
  const ids = summary.skus.length > 0 ? summary.skus.map((s) => s.id) : SKUS.map((s) => s.id);
  const history = loadPriceHistorySlice();
  const loaded = await Promise.all(ids.map((id) => loadSkuSlice(id, history)));
  const valid = loaded.filter((item): item is SkuItem => item !== null);
  return valid.length > 0 ? valid : SKUS;
}
