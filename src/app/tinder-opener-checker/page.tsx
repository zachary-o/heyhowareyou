import AppSeoSection from "@/components/AppSeoSection";
import HomeClient from "@/components/HomeClient";
import { APP_PAGE_CONFIGS } from "@/lib/app-pages";
import { buildAppPageJsonLd, serializeJsonLd } from "@/lib/seo";
import { buildPublicPageMetadata } from "@/lib/site";
import type { Metadata } from "next";

const config = APP_PAGE_CONFIGS["tinder-opener-checker"];

export const metadata: Metadata = buildPublicPageMetadata({
  title: config.metaTitle,
  description: config.metaDescription,
  path: config.path,
});

export default function TinderOpenerCheckerPage() {
  const jsonLd = buildAppPageJsonLd(config);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <HomeClient
        defaultApp={config.app}
        heading={config.heading}
        subtitle={config.subtitle}
        badgeText={config.badgeText}
      />
      <AppSeoSection config={config} />
    </>
  );
}
