import type { MetadataRoute } from "next";

import { env } from "@/lib/env";

// Student routes (proxy.ts) and the API stay out of crawls. Rules match by
// prefix, so the student review route is "/review/": "/review" would also
// block the public /reviews. /login and /register aren't disallowed, so
// crawlers can read their noindex
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/dashboard", "/account", "/classes", "/trial-lesson", "/review/"],
    },
    sitemap: `${env.SITE_URL}/sitemap.xml`,
  };
}
