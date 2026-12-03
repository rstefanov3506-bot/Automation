import type { MetadataRoute } from "next";
import { siteUrl, allowIndexing } from "@/lib/site";

// Pages Meta must be able to fetch to validate the Noxlytics Publisher app
// (privacy policy + data deletion instructions). Open to Meta's crawler only.
const META_PAGES = ["/privacy", "/en/privacy", "/data-deletion", "/en/data-deletion"];

// Blocks all crawling until NEXT_PUBLIC_ALLOW_INDEXING=true (see lib/site.ts);
// then allows everything and points crawlers at the sitemap.
export default function robots(): MetadataRoute.Robots {
  if (!allowIndexing) {
    return {
      rules: [
        { userAgent: ["facebookexternalhit", "Facebot", "meta-externalagent"], allow: META_PAGES, disallow: "/" },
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
