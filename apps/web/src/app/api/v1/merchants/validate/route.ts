import { NextResponse } from "next/server";
import {
  fetchAndValidateOpenFeedUrl,
  validateOpenFeedPayload,
} from "@ferret/adapters/validate";
import { loadSummarySlice } from "@/lib/slices";

export const dynamic = "force-dynamic";

interface ValidateRequestBody {
  mode?: "url" | "json";
  feedUrl?: string;
  payload?: string | unknown;
}

export async function POST(request: Request) {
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
