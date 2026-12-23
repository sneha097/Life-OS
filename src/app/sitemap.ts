import type { MetadataRoute } from "next";

import { siteUrl } from "@/core/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "/privacy", "/terms"].map((path) => ({
    url: `${siteUrl()}${path}`,
    changeFrequency: "monthly",
  }));
}
