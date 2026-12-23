import type { MetadataRoute } from "next";

import { siteUrl } from "@/core/site";

/** Search engines may list the public pages. Everything else needs a login. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: ["/$", "/privacy", "/terms"],
      disallow: "/",
    },
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
