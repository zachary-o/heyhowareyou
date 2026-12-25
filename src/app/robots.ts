import { APP_PAGES_LIST } from "@/lib/app-pages";
import { getSiteHost, getSiteUrl, isNonIndexableHost } from "@/lib/site";
import { MetadataRoute } from "next";
import { headers } from "next/headers";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const headerStore = await headers();
  const requestHost =
    headerStore.get("x-forwarded-host") || headerStore.get("host");
  const effectiveHost = requestHost?.trim() || getSiteHost();

  if (isNonIndexableHost(effectiveHost)) {
    return {
      rules: {
        userAgent: "*",
        disallow: "/",
      },
    };
  }

  const siteUrl = getSiteUrl();
  const siteHost = getSiteHost();

  return {
    rules: {
      userAgent: "*",
      allow: [
        "/",
        ...APP_PAGES_LIST.map((page) => page.path),
        "/blog",
        "/pricing",
        "/tips",
        "/privacy",
        "/terms-and-conditions",
      ],
      disallow: ["/saved", "/explore", "/sign-in", "/api/"],
    },
    ...(isNonIndexableHost(siteHost)
      ? {}
      : { sitemap: `${siteUrl}/sitemap.xml` }),
  };
}
