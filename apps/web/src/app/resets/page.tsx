import type { Metadata } from "next";
import { Workbench } from "@/components/Workbench";
import { loadWorkbenchData } from "@/lib/workbench-data";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "官方额度重置监控日历（Codex / Claude / Antigravity / Grok）｜雪貂 Ferret",
  description:
    "实时追踪 OpenAI Codex、Anthropic Claude、Google Antigravity 与 xAI Grok 官方发布的额度重置与补偿重置卡记录。",
};

export default async function ResetsPage() {
  return <Workbench {...await loadWorkbenchData("resets")} initialChannel="resets" />;
}
