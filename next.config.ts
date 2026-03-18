import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Server mode required for API routes (session persistence)
  // For Tauri desktop builds, switch to "export" and use local file APIs instead
  images: {
    unoptimized: true,
  },
  // Required for Tauri: assets must be served from relative paths
  assetPrefix: process.env.TAURI_ENV_PLATFORM ? "/" : undefined,
  // PWA headers
  headers: async () => [
    {
      source: "/sw.js",
      headers: [
        { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
        { key: "Service-Worker-Allowed", value: "/" },
      ],
    },
  ],
};

export default nextConfig;
