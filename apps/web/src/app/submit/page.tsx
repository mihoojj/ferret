import type { Metadata } from "next";
import { SubmitPageClient } from "@/components/SubmitPageClient";

export const metadata: Metadata = {
  title: "申请免费收录 & 商务合作｜雪貂 Ferret",
  description:
    "免费申请将优质 AI 订阅发卡店铺或公开定价 API 中转站接入雪貂 Ferret 实时比价，支持链动小铺、16688、异次元、New-API、Sub2API，0 抽成透明排序。",
};

export default function SubmitPage() {
  return <SubmitPageClient />;
}
