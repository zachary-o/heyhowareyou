import HomeClient from "@/components/HomeClient";
import HomeSeoSection from "@/components/HomeSeoSection";
import { buildHomeJsonLd, serializeJsonLd } from "@/lib/seo";
import {
  SITE_DESCRIPTION,
  SITE_HOME_TITLE,
  buildPublicPageMetadata,
} from "@/lib/site";
import type { Metadata } from "next";

export const metadata: Metadata = buildPublicPageMetadata({
  title: SITE_HOME_TITLE,
  description: SITE_DESCRIPTION,
  path: "/",
  absoluteTitle: true,
});

export default function Home() {
  const jsonLd = buildHomeJsonLd();

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <HomeClient />
      <HomeSeoSection />
    </>
  );
}