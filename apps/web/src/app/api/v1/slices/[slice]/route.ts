import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { SKUS } from "@ferret/core";
import {
  loadRegionsSlice,
  loadRelaysSlice,
  loadSkuSlice,
  loadSummarySlice,
  loadSyncMetaSlice,
} from "@/lib/slices";
import { checkDistributedRateLimit } from "@/lib/upstash";

export const revalidate = 300;

const SLICE_RL_WINDOW_MS = 10 * 60 * 1000;
const SLICE_RL_MAX_HITS = 30;
const sliceBucket = new Map<string, number[]>();

function checkLocalRateLimit(ip: string): boolean {
  const now = Date.now();
  const prev = (sliceBucket.get(ip) ?? []).filter((ts) => now - ts < SLICE_RL_WINDOW_MS);
  if (prev.length >= SLICE_RL_MAX_HITS) {
    sliceBucket.set(ip, prev);
    return false;
  }
  prev.push(now);
  sliceBucket.set(ip, prev);
  if (sliceBucket.size > 500) {
    for (const [k, list] of sliceBucket.entries()) {
      if (list.every((ts) => now - ts >= SLICE_RL_WINDOW_MS)) sliceBucket.delete(k);
    }
  }
  return true;
}

function safeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

function hasValidSliceApiKey(req: Request): boolean {
  const provided = req.headers.get("x-ferret-api-key")?.trim() || "";
  if (!provided) return false;
  const keys = [process.env.FERRET_API_KEY?.trim(), process.env.FERRET_ADMIN_KEY?.trim()].filter(
    (k): k is string => Boolean(k),
  );
  return keys.some((k) => safeEquals(provided, k));
}

export async function GET(
  request: Request,
  context: { params: Promise<{ slice: string }> },
) {
  const { slice } = await context.params;
  const clean = slice.replace(/\.json$/i, "");

  const forwarded = request.headers.get("x-forwarded-for") || "";
  const clientIp = forwarded.split(",")[0]?.trim() || "unknown";
  const distributedAllowed = await checkDistributedRateLimit(
    `ferret:rl:slices:${clientIp}`,
    SLICE_RL_MAX_HITS,
    Math.floor(SLICE_RL_WINDOW_MS / 1000),
  );
  const allowed = distributedAllowed !== null ? distributedAllowed : checkLocalRateLimit(clientIp);
  if (!allowed) {
    return NextResponse.json(
      { error: "Too many requests. Please slow down." },
      { status: 429 },
    );
  }

  const headers = {
    "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=3600",
  };

  // Aggregate summary & official regional index remain publicly readable (no curated merchant dump)
  if (clean === "summary") {
    return NextResponse.json(await loadSummarySlice(), { headers });
  }
  if (clean === "regions") {
    return NextResponse.json(await loadRegionsSlice(), { headers });
  }

  // Protect raw per-SKU merchant quotes & relay lists from bulk scraping when enabled
  if (process.env.FERRET_PROTECT_SLICES === "1" && !hasValidSliceApiKey(request)) {
    return NextResponse.json(
      {
        error: "Protected slice endpoint. Browse live quotes at https://ferretai.top or provide x-ferret-api-key.",
      },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (clean === "relays") {
    return NextResponse.json(await loadRelaysSlice(), { headers });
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
