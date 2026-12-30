import type { Metadata } from "next";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";

export const metadata: Metadata = {
  title: "雪貂 · Ferret — 开源 AI 订阅与 API 中转比价雷达",
  description:
    "AGPL-3.0 开源 AI 订阅真实到手价（含手续费）比价、API 中转站倍率与 24h 探活、官方低价区汇率对照、官方额度重置监控与免 Key MCP 服务。",
  icons: {
    icon: "/logo.jpg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" data-theme="dark" suppressHydrationWarning>
      <body>
        {children}
        <Analytics />
      </body>
    </html>
  );
}
