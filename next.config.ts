import type { NextConfig } from "next";

/**
 * Other sites can't show LIFE OS in a frame. They learn only our address,
 * never which page you were on. Google's button needs that address.
 */
const SECURITY_HEADERS = [
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
];

const nextConfig: NextConfig = {
  headers: async () => [
    { source: "/(.*)", headers: SECURITY_HEADERS },
    // Phones should pick up a new worker straight away.
    {
      source: "/sw.js",
      headers: [{ key: "Cache-Control", value: "no-cache" }],
    },
  ],
  // Without this, development prints every private message in the terminal.
  logging: { serverFunctions: false },
  experimental: {
    // Room for a 4 MB bill. Vercel's own limit is 4.5 MB.
    serverActions: { bodySizeLimit: "4.4mb" },
    // A page seen in the last minute opens at once when you go back to it.
    // Saving anything clears this, so nothing out of date is shown.
    staleTimes: { dynamic: 60, static: 300 },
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
