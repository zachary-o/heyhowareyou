import { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  const siteUrl = getSiteUrl();

  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/pricing", "/tips", "/privacy", "/terms-and-conditions"],
      disallow: ["/saved", "/explore", "/sign-in", "/api/"],
    },
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
