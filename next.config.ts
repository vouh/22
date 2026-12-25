import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Baked into each build, so an open app can tell when a newer one is live.
  env: { BUILD: process.env.VERCEL_GIT_COMMIT_SHA ?? "local" },
  // Resized photos stay cached for 31 days. Give a photo a new file name when it changes.
  images: { minimumCacheTTL: 2678400 },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
