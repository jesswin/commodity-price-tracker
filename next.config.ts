import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  experimental: {
    // Admin Tradestat CSV uploads go through a Server Action (Vercel caps request bodies at 4.5 MB).
    serverActions: { bodySizeLimit: "4mb" },
  },
  partialPrefetching: true,
  cacheLife: {
    // Mandi data is ingested every 3 hours; pages and queries revalidate on the same rhythm.
    mandi: { stale: 300, revalidate: 3 * 60 * 60, expire: 2 * 24 * 60 * 60 },
    // Trade data changes at most daily (Comtrade cron), which also invalidates the "trade" tag.
    trade: { stale: 3600, revalidate: 24 * 60 * 60, expire: 14 * 24 * 60 * 60 },
  },
  turbopack: {
    root: path.resolve(import.meta.dirname),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
