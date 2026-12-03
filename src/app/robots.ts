import type { MetadataRoute } from "next";
import { siteUrl, allowIndexing } from "@/lib/site";

// Meta's crawlers may read the whole site even while it is closed to search
// engines: Meta validates the Noxlytics Publisher app's privacy/data-deletion
// URLs with them and they build link previews. One group per bot with a plain
// "Allow: /" - Meta kept answering 403 (its own robots verdict, even for
// /robots.txt) with a shared group + path allowlist. Pages still carry
// meta noindex, so this does not put the site in any search index.
const META_BOTS = ["facebookexternalhit", "Facebot", "meta-externalagent", "meta-externalfetcher"];

// Blocks all crawling until NEXT_PUBLIC_ALLOW_INDEXING=true (see lib/site.ts);
// then allows everything and points crawlers at the sitemap.
export default function robots(): MetadataRoute.Robots {
  if (!allowIndexing) {
    return {
      rules: [
        ...META_BOTS.map((userAgent) => ({ userAgent, allow: "/" })),
        { userAgent: "*", disallow: "/" },
      ],
    };
  }
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl,
  };
}
