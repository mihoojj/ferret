import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { checkDistributedRateLimit } from "@/lib/upstash";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type InboxKind = "shop" | "relay" | "business" | "feedback";

interface InboxPayload {
  kind?: InboxKind;
  // honeypot
  websiteHp?: string;
  // onboarding (shop / relay)
  name?: string;
  siteUrl?: string;
  categories?: string[];
  contact?: string;
  advantage?: string;
  // business
  bizType?: string;
  bizBrand?: string;
  bizContact?: string;
  bizNote?: string;
  // feedback
  feedbackType?: string;
  content?: string;
  pageUrl?: string;
}

const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX_HITS = 6;
const rateBucket = new Map<string, number[]>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const prev = (rateBucket.get(ip) ?? []).filter((ts) => now - ts < RATE_WINDOW_MS);
  if (prev.length >= RATE_MAX_HITS) {
    rateBucket.set(ip, prev);
    return false;
  }
  prev.push(now);
  rateBucket.set(ip, prev);
  if (rateBucket.size > 500) {
    for (const [k, list] of rateBucket.entries()) {
      if (list.every((ts) => now - ts >= RATE_WINDOW_MS)) rateBucket.delete(k);
    }
  }
  return true;
}

function cleanStr(val: unknown, maxLen: number): string {
  if (typeof val !== "string") return "";
  return val.trim().slice(0, maxLen);
}

function makeReceiptId(): string {
  const d = new Date();
  const ym = `${String(d.getUTCFullYear()).slice(-2)}${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
  const rand = crypto.randomBytes(2).toString("hex").toUpperCase();
  return `FR-${ym}-${rand}`;
}

function sanitizeMdCell(s: string): string {
  return s.replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
}

export async function POST(req: Request) {
  let body: InboxPayload;
  try {
    body = (await req.json()) as InboxPayload;
  } catch {
    return NextResponse.json({ ok: false, error: "请求格式错误" }, { status: 400 });
  }

  // Honeypot trap: silently accept spam bots without creating issues
  if (typeof body.websiteHp === "string" && body.websiteHp.trim().length > 0) {
    return NextResponse.json({
      ok: true,
      receiptId: makeReceiptId(),
      message: "已收到你的提交，我们会尽快处理。",
    });
  }

  const forwarded = req.headers.get("x-forwarded-for") || "";
  const clientIp = forwarded.split(",")[0]?.trim() || "unknown";
  const distributedAllowed = await checkDistributedRateLimit(
    `ferret:rl:inbox:${clientIp}`,
    RATE_MAX_HITS,
    Math.floor(RATE_WINDOW_MS / 1000),
  );
  const allowed = distributedAllowed !== null ? distributedAllowed : checkRateLimit(clientIp);
  if (!allowed) {
    return NextResponse.json(
      { ok: false, error: "提交过于频繁，请 10 分钟后再试。" },
      { status: 429 },
    );
  }

  const kind = body.kind;
  if (kind !== "shop" && kind !== "relay" && kind !== "business" && kind !== "feedback") {
    return NextResponse.json({ ok: false, error: "无效的提交类型" }, { status: 400 });
  }

  const receiptId = makeReceiptId();
  const submittedAt = new Date().toISOString();
  const country = req.headers.get("x-vercel-ip-country") || "unknown";

  let issueTitle = "";
  let issueBody = "";
  let labels: string[] = [];

  if (kind === "shop" || kind === "relay") {
    const name = cleanStr(body.name, 80);
    const siteUrl = cleanStr(body.siteUrl, 300);
    const contact = cleanStr(body.contact, 120);
    const advantage = cleanStr(body.advantage, 1000);
    const categories = Array.isArray(body.categories)
      ? body.categories.map((c) => cleanStr(c, 40)).filter(Boolean).slice(0, 10)
      : [];

    if (!name || !siteUrl || !contact || categories.length === 0) {
      return NextResponse.json(
        { ok: false, error: "请完整填写名称、网址、主营品类与联系方式。" },
        { status: 400 },
      );
    }

    const kindLabel = kind === "shop" ? "卡网店铺" : "API中转站";
    issueTitle = `[收录申请 · ${kindLabel}] ${name} (${receiptId})`;
    labels = ["收录申请", kindLabel];
    issueBody = [
      `## 收录申请单 \`${receiptId}\``,
      "",
      `| 字段 | 内容 |`,
      `| :--- | :--- |`,
      `| 申请编号 | \`${receiptId}\` |`,
      `| 接入类型 | ${kindLabel} |`,
      `| 站点名称 | ${sanitizeMdCell(name)} |`,
      `| 入口网址 | ${sanitizeMdCell(siteUrl)} |`,
      `| 主营品类 | ${sanitizeMdCell(categories.join("、"))} |`,
      `| 联系方式 | ${sanitizeMdCell(contact)} |`,
      `| 提交时间 | ${submittedAt} (${country}) |`,
      "",
      `### 主打商品与优势说明`,
      advantage || "（未补充）",
    ].join("\n");
  } else if (kind === "business") {
    const bizType = cleanStr(body.bizType, 60) || "商务合作";
    const bizBrand = cleanStr(body.bizBrand, 80);
    const bizContact = cleanStr(body.bizContact, 120);
    const bizNote = cleanStr(body.bizNote, 1200);

    if (!bizBrand || !bizContact) {
      return NextResponse.json(
        { ok: false, error: "请填写品牌/店铺名称和联系方式。" },
        { status: 400 },
      );
    }

    issueTitle = `[商务合作 · ${bizType}] ${bizBrand} (${receiptId})`;
    labels = ["商务合作"];
    issueBody = [
      `## 商务合作咨询 \`${receiptId}\``,
      "",
      `| 字段 | 内容 |`,
      `| :--- | :--- |`,
      `| 咨询编号 | \`${receiptId}\` |`,
      `| 合作意向 | ${sanitizeMdCell(bizType)} |`,
      `| 品牌名称 | ${sanitizeMdCell(bizBrand)} |`,
      `| 联系方式 | ${sanitizeMdCell(bizContact)} |`,
      `| 提交时间 | ${submittedAt} (${country}) |`,
      "",
      `### 合作需求与周期`,
      bizNote || "（未补充）",
    ].join("\n");
  } else {
    const feedbackType = cleanStr(body.feedbackType, 40) || "功能建议";
    const content = cleanStr(body.content, 1500);
    const contact = cleanStr(body.contact, 120);
    const pageUrl = cleanStr(body.pageUrl, 300);

    if (!content) {
      return NextResponse.json({ ok: false, error: "请填写具体反馈内容。" }, { status: 400 });
    }

    issueTitle = `[${feedbackType}] ${content.slice(0, 36)} (${receiptId})`;
    labels = ["用户反馈"];
    issueBody = [
      `## 用户反馈 \`${receiptId}\``,
      "",
      `| 字段 | 内容 |`,
      `| :--- | :--- |`,
      `| 反馈编号 | \`${receiptId}\` |`,
      `| 反馈类型 | ${sanitizeMdCell(feedbackType)} |`,
      `| 来源页面 | ${sanitizeMdCell(pageUrl || "未知")} |`,
      `| 联系方式 | ${sanitizeMdCell(contact || "未留")} |`,
      `| 提交时间 | ${submittedAt} (${country}) |`,
      "",
      `### 详细说明`,
      content,
    ].join("\n");
  }

  const token = process.env.FERRET_GITHUB_TOKEN?.trim();
  const repo = process.env.FERRET_INBOX_REPO?.trim() || "mihoojj/ferret-inbox";

  if (!token) {
    return NextResponse.json(
      {
        ok: false,
        code: "TOKEN_NOT_CONFIGURED",
        error: "站内直提通道尚未配置服务端令牌，可先点击右侧「复制」发送或稍后再试。",
      },
      { status: 503 },
    );
  }

  try {
    const ghRes = await fetch(`https://api.github.com/repos/${repo}/issues`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "Content-Type": "application/json",
        "User-Agent": "ferret-web-inbox",
        "X-GitHub-Api-Version": "2022-11-28",
      },
      body: JSON.stringify({
        title: issueTitle,
        body: issueBody,
        labels,
      }),
    });

    if (!ghRes.ok) {
      const errText = await ghRes.text().catch(() => "");
      console.error("[ferret:inbox] GitHub API error:", ghRes.status, errText.slice(0, 300));
      return NextResponse.json(
        {
          ok: false,
          error: "工单入库暂时失败，请稍后重试或使用复制按钮发送。",
        },
        { status: 502 },
      );
    }

    const created = (await ghRes.json()) as { number?: number };

    // Optional parallel webhook alert (e.g. Feishu / WeCom / Discord)
    const webhookUrl = process.env.FERRET_WEBHOOK_URL?.trim();
    if (webhookUrl) {
      await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          msg_type: "text",
          content: { text: `${issueTitle}\n工单号: #${created.number ?? "-"}\n编号: ${receiptId}` },
          text: `${issueTitle} (#${created.number ?? "-"})`,
        }),
      }).catch(() => {});
    }

    return NextResponse.json({
      ok: true,
      receiptId,
      issueNumber: created.number ?? null,
      message: "提交成功！已进入审核工单队列。",
    });
  } catch (err) {
    console.error("[ferret:inbox] Network error:", err);
    return NextResponse.json(
      { ok: false, error: "网络请求超时，请稍后再试。" },
      { status: 502 },
    );
  }
}
