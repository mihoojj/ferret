import type { Metadata } from "next";
import { PromotePageClient } from "@/components/PromotePageClient";

export const metadata: Metadata = {
  title: "单品置顶 · SKU 报价表前 3 位自助投放｜雪貂 Ferret",
  description:
    "在雪貂 Ferret 指定 AI 订阅 SKU 报价表自然 #1 之前展示置顶推广位，¥29 起投、每品类限量 3 席、0 交易抽佣，支持自定义标题与实时预览。",
};

export default function PromotePage() {
  return <PromotePageClient />;
}
