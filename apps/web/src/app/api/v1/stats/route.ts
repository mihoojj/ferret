import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { isUpstashConfigured, upstashPipeline } from "@/lib/upstash";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function safeKeyEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

function parseHashReply(raw: unknown): Record<string, number> {
  if (!Array.isArray(raw)) return {};
  const out: Record<string, number> = {};
  for (let i = 0; i + 1 < raw.length; i += 2) {
    const k = String(raw[i]);
    const v = Number(raw[i + 1]);
    if (Number.isFinite(v)) out[k] = v;
  }
  return out;
}

export async function GET(req: Request) {
  const adminKey = process.env.FERRET_ADMIN_KEY?.trim();
  const provided =
    req.headers.get("x-ferret-admin-key")?.trim() ||
    new URL(req.url).searchParams.get("key")?.trim() ||
    "";

  if (!adminKey || !safeKeyEquals(provided, adminKey)) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  if (!isUpstashConfigured()) {
    return NextResponse.json({
      ok: true,
      configured: false,
      message: "UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN 尚未配置。",
    });
  }

  const now = new Date();
  const dayKey = now.toISOString().slice(0, 10);
  const monthKey = dayKey.slice(0, 7);

  const res = await upstashPipeline([
    ["HGETALL", "ferret:clicks:total"],
    ["HGETALL", `ferret:clicks:daily:${dayKey}`],
    ["HGETALL", `ferret:clicks:target:${monthKey}`],
    ["HGETALL", `ferret:clicks:sku:${monthKey}`],
  ]);

  if (!res) {
    return NextResponse.json({ ok: false, error: "Redis read failed" }, { status: 502 });
  }

  return NextResponse.json(
    {
      ok: true,
      configured: true,
      date: dayKey,
      month: monthKey,
      totals: parseHashReply(res[0]?.result),
      today: parseHashReply(res[1]?.result),
      byTarget: parseHashReply(res[2]?.result),
      bySku: parseHashReply(res[3]?.result),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
