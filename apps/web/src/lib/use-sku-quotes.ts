import { useCallback, useEffect, useRef, useState } from "react";
import type { SkuItem } from "@ferret/core";

const TIMEOUT_MS = 15_000;

export type SkuLoadState = "ready" | "loading" | "failed";

/** Quotes per SKU, fetched the first time a SKU is opened and kept for the rest of the visit. */
export function useSkuQuotes(initialSku: SkuItem | null, activeSkuId: string | null) {
  const [loaded, setLoaded] = useState<Record<string, SkuItem>>(
    initialSku ? { [initialSku.id]: initialSku } : {},
  );
  const [failedIds, setFailedIds] = useState<string[]>([]);
  // Loaded or on their way; a ref so hovering and clicking the same SKU sends one request
  const requested = useRef(new Set(initialSku ? [initialSku.id] : []));

  const load = useCallback(async (skuId: string) => {
    if (requested.current.has(skuId)) return;
    requested.current.add(skuId);
    setFailedIds((prev) => prev.filter((id) => id !== skuId));
    try {
      const res = await fetch(`/price/${skuId}/quotes`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const sku = (await res.json()) as SkuItem;
      setLoaded((prev) => ({ ...prev, [skuId]: sku }));
    } catch {
      requested.current.delete(skuId);
      setFailedIds((prev) => [...prev, skuId]);
    }
  }, []);

  useEffect(() => {
    if (activeSkuId) void load(activeSkuId);
  }, [activeSkuId, load]);

  const activeSku = activeSkuId ? loaded[activeSkuId] : undefined;
  const state: SkuLoadState = activeSku
    ? "ready"
    : activeSkuId && failedIds.includes(activeSkuId)
      ? "failed"
      : "loading";
  return { activeSku, state, load };
}
