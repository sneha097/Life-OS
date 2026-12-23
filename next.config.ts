import type { NextConfig } from "next";

import { STATIC_SECURITY_HEADERS } from "./src/server/security/headers";

// The Content-Security-Policy is set per request in src/proxy.ts, with a nonce.

const nextConfig: NextConfig = {
  headers: async () => [
    { source: "/(.*)", headers: STATIC_SECURITY_HEADERS },
    // Font files never change under the same name, so browsers keep them.
    {
      source: "/fonts/:file*",
      headers: [
        {
          key: "Cache-Control",
          value: "public, max-age=31536000, immutable",
        },
      ],
    },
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
