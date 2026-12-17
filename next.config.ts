import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Room for a 4 MB bill. Vercel's own limit is 4.5 MB.
    serverActions: { bodySizeLimit: "4.4mb" },
  },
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
