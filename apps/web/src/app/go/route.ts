import { NextResponse } from "next/server";
import { loadAllSkuSlices, loadMerchantsSlice, loadRelaysSlice } from "@/lib/slices";
import { upstashPipeline } from "@/lib/upstash";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PARTNER_DEFAULTS: Record<string, string> = {
  ldxp: "https://pay.ldxp.cn/",
  "16688": "https://www.16688.com.cn/",
  yunmao: "https://www.ymfaka.com/",
  kamixd: "https://kamixd.com/",
};

let cachedHosts: { hosts: Set<string>; expiresAt: number } | null = null;

async function getAllowedHostnames(): Promise<Set<string>> {
  const now = Date.now();
  if (cachedHosts && cachedHosts.expiresAt > now) {
    return cachedHosts.hosts;
  }

  const hosts = new Set<string>();
  const addUrl = (raw?: string) => {
    if (!raw) return;
    try {
      const u = new URL(raw);
      if (u.protocol === "http:" || u.protocol === "https:") {
        hosts.add(u.hostname.toLowerCase());
      }
    } catch {
      // ignore invalid URL
    }
  };

  for (const url of Object.values(PARTNER_DEFAULTS)) addUrl(url);

  const [allSkus, relays, merchants] = await Promise.all([
    loadAllSkuSlices(),
    loadRelaysSlice(),
    loadMerchantsSlice(),
  ]);
  for (const sku of allSkus) {
    for (const q of sku.quotes) {
      addUrl(q.merchantUrl);
    }
  }
  for (const r of relays.items) {
    addUrl(r.siteUrl);
  }
  for (const m of merchants.items) {
    addUrl(m.siteUrl);
  }

  // Also allow hosts explicitly configured in private FERRET_AFFILIATE_MAP
  const affMap = parseAffiliateMap();
  for (const val of Object.values(affMap)) {
    if (val.startsWith("http://") || val.startsWith("https://")) {
      addUrl(val);
    }
  }

  cachedHosts = { hosts, expiresAt: now + 5 * 60 * 1000 };
  return hosts;
}

function parseAffiliateMap(): Record<string, string> {
  const raw = process.env.FERRET_AFFILIATE_MAP?.trim();
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      const out: Record<string, string> = {};
      for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
        if (typeof v === "string" && v.trim()) out[k.trim()] = v.trim();
      }
      return out;
    }
  } catch {
    // ignore malformed JSON
  }
  return {};
}

function applyAffiliateOverride(destUrl: URL, id: string, affMap: Record<string, string>): URL {
  const override = affMap[id];
  if (!override) return destUrl;

  // Full URL override (e.g. partner registration invite link)
  if (override.startsWith("https://") || override.startsWith("http://")) {
    try {
      return new URL(override);
    } catch {
      return destUrl;
    }
  }

  // Query param injection (e.g. "aff=ferret" or "ref=123&src=ferret")
  const next = new URL(destUrl.toString());
  const params = new URLSearchParams(override.replace(/^\?/, ""));
  for (const [k, v] of params.entries()) {
    if (!next.searchParams.has(k)) {
      next.searchParams.set(k, v);
    }
  }
  return next;
}

const ALLOWED_GO_TYPES = new Set(["quote", "relay", "partner", "region"]);

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const rawType = (searchParams.get("type") || "quote").slice(0, 16);
  const type = ALLOWED_GO_TYPES.has(rawType) ? rawType : "quote";
  const id = (searchParams.get("id") || "unknown").replace(/[^a-zA-Z0-9._-]/g, "").slice(0, 64);
  const sku = (searchParams.get("sku") || "").replace(/[^a-zA-Z0-9._-]/g, "").slice(0, 64);
  const rawTarget = searchParams.get("u")?.trim() || "";

  const affMap = parseAffiliateMap();
  let destStr = rawTarget;

  if (type === "partner") {
    destStr = affMap[id] || PARTNER_DEFAULTS[id] || "";
  }

  if (!destStr) {
    return NextResponse.json({ ok: false, error: "Missing destination" }, { status: 400 });
  }

  let destUrl: URL;
  try {
    destUrl = new URL(destStr);
    if (destUrl.protocol !== "http:" && destUrl.protocol !== "https:") {
      throw new Error("Invalid protocol");
    }
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid destination URL" }, { status: 400 });
  }

  // Open-redirect protection: only redirect to verified merchant/relay/partner hostnames
  const allowedHosts = await getAllowedHostnames();
  if (!allowedHosts.has(destUrl.hostname.toLowerCase())) {
    return NextResponse.json({ ok: false, error: "Destination host not allowed" }, { status: 400 });
  }

  const finalUrl = type === "partner" ? destUrl : applyAffiliateOverride(destUrl, id, affMap);

  // Best-effort Upstash Redis click tracking (bounded <=800ms, never blocks redirect)
  const now = new Date();
  const dayKey = now.toISOString().slice(0, 10);
  const monthKey = dayKey.slice(0, 7);
  const cmds: Array<Array<string | number>> = [
    ["HINCRBY", "ferret:clicks:total", "all", 1],
    ["HINCRBY", "ferret:clicks:total", type, 1],
    ["HINCRBY", `ferret:clicks:daily:${dayKey}`, "total", 1],
    ["EXPIRE", `ferret:clicks:daily:${dayKey}`, 90 * 86400, "NX"],
    ["HINCRBY", `ferret:clicks:target:${monthKey}`, `${type}:${id}`, 1],
  ];
  if (sku) {
    cmds.push(["HINCRBY", `ferret:clicks:sku:${monthKey}`, sku, 1]);
  }
  await upstashPipeline(cmds, 800);

  return NextResponse.redirect(finalUrl.toString(), {
    status: 302,
    headers: {
      "Cache-Control": "no-store, no-cache, must-revalidate",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
