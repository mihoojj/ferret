import { NextResponse } from "next/server";
import {
  fetchAndValidateOpenFeedUrl,
  validateOpenFeedPayload,
} from "@ferret/adapters/validate";
import { loadSummarySlice } from "@/lib/slices";
import { checkDistributedRateLimit } from "@/lib/upstash";

export const dynamic = "force-dynamic";

const VALIDATE_WINDOW_MS = 10 * 60 * 1000;
const VALIDATE_MAX_HITS = 20;
const validateBucket = new Map<string, number[]>();

function checkLocalRateLimit(ip: string): boolean {
  const now = Date.now();
  const prev = (validateBucket.get(ip) ?? []).filter((ts) => now - ts < VALIDATE_WINDOW_MS);
  if (prev.length >= VALIDATE_MAX_HITS) {
    validateBucket.set(ip, prev);
    return false;
  }
  prev.push(now);
  validateBucket.set(ip, prev);
  if (validateBucket.size > 500) {
    for (const [k, list] of validateBucket.entries()) {
      if (list.every((ts) => now - ts >= VALIDATE_WINDOW_MS)) validateBucket.delete(k);
    }
  }
  return true;
}

interface ValidateRequestBody {
  mode?: "url" | "json";
  feedUrl?: string;
  payload?: string | unknown;
}

export async function POST(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for") || "";
  const clientIp = forwarded.split(",")[0]?.trim() || "unknown";
  const distributedAllowed = await checkDistributedRateLimit(
    `ferret:rl:validate:${clientIp}`,
    VALIDATE_MAX_HITS,
    Math.floor(VALIDATE_WINDOW_MS / 1000),
  );
  const allowed = distributedAllowed !== null ? distributedAllowed : checkLocalRateLimit(clientIp);
  if (!allowed) {
    return NextResponse.json(
      { ok: false, errors: ["校验过于频繁，请 10 分钟后再试"], warnings: [], items: [] },
      { status: 429 },
    );
  }

  let body: ValidateRequestBody;
  try {
    body = (await request.json()) as ValidateRequestBody;
  } catch {
    return NextResponse.json(
      { ok: false, errors: ["请求体必须是合法 JSON"], warnings: [], items: [] },
      { status: 400 },
    );
  }

  const summary = await loadSummarySlice();
  const mode = body.mode === "url" ? "url" : "json";

  if (mode === "url") {
    const feedUrl = typeof body.feedUrl === "string" ? body.feedUrl.trim() : "";
    if (!feedUrl) {
      return NextResponse.json(
        { ok: false, errors: ["请输入公开可访问的 OpenFeed JSON URL"], warnings: [], items: [] },
        { status: 400 },
      );
    }
    const report = await fetchAndValidateOpenFeedUrl(feedUrl, {
      timeoutMs: 6000,
      fxUsdCny: summary.fxUsdCny,
    });
    return NextResponse.json(report, { status: report.ok ? 200 : 422 });
  }

  let parsedPayload: unknown = body.payload;
  if (typeof body.payload === "string") {
    if (body.payload.length > 512 * 1024) {
      return NextResponse.json(
        { ok: false, errors: ["JSON 内容超过 512KB 上限"], warnings: [], items: [] },
        { status: 413 },
      );
    }
    try {
      parsedPayload = JSON.parse(body.payload);
    } catch {
      return NextResponse.json(
        { ok: false, errors: ["粘贴的内容不是合法 JSON，请检查逗号或引号格式"], warnings: [], items: [] },
        { status: 422 },
      );
    }
  }

  const report = validateOpenFeedPayload(parsedPayload, summary.fxUsdCny);
  return NextResponse.json(report, { status: report.ok ? 200 : 422 });
}
