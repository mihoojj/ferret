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
  RelayProvider,
  SkuItem,
  SyncMetaSlice,
} from "@ferret/core";

const SLICES_DIR = path.join(process.cwd(), "public", "slices");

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

export async function loadSkuSlice(skuId: string): Promise<SkuItem | null> {
  const safeId = skuId.replace(/[^a-z0-9-]/gi, "");
  if (!safeId) return null;
  const fromDisk = await readSliceJson<SkuItem>(`sku-${safeId}.json`);
  if (fromDisk) return fromDisk;
  return getSkuById(safeId) ?? null;
}

export async function loadAllSkuSlices(): Promise<SkuItem[]> {
  const summary = await loadSummarySlice();
  const ids = summary.skus.length > 0 ? summary.skus.map((s) => s.id) : SKUS.map((s) => s.id);
  const loaded = await Promise.all(ids.map((id) => loadSkuSlice(id)));
  const valid = loaded.filter((item): item is SkuItem => item !== null);
  return valid.length > 0 ? valid : SKUS;
}
