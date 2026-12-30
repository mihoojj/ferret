import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  ...(process.env.NEXT_OUTPUT_STANDALONE === "1" ? { output: "standalone" as const } : {}),
  transpilePackages: ["@ferret/core"],
  images: {
    unoptimized: true,
  },
  async redirects() {
    return [
      { source: "/c/gpt", destination: "/radar/openai", permanent: true },
      { source: "/c/infra", destination: "/radar/tools", permanent: true },
      { source: "/c/:brand", destination: "/radar/:brand", permanent: true },
      { source: "/sku/:id", destination: "/price/:id", permanent: true },
      { source: "/official-prices", destination: "/regions", permanent: true },
      { source: "/open-shop", destination: "/submit", permanent: false },
    ];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
        ],
      },
      {
        source: "/slices/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=60, s-maxage=300, stale-while-revalidate=3600",
          },
        ],
      },
      {
        source: "/avatars/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=86400, immutable",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
