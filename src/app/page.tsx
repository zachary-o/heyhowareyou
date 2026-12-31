import HomeClient from "@/components/HomeClient";
import HomeSeoSection from "@/components/HomeSeoSection";
import { buildHomeJsonLd, serializeJsonLd } from "@/lib/seo";
import {
  SITE_DESCRIPTION,
  SITE_HOME_TITLE,
  buildPublicPageMetadata,
} from "@/lib/site";
import {
  formatOpenersRatedMilestone,
  getOpenersRatedCount,
} from "@/lib/site-stats";
import type { Metadata } from "next";

export const metadata: Metadata = buildPublicPageMetadata({
  title: SITE_HOME_TITLE,
  description: SITE_DESCRIPTION,
  path: "/",
  absoluteTitle: true,
});

export default async function Home() {
  const [jsonLd, openersRatedCount] = await Promise.all([
    Promise.resolve(buildHomeJsonLd()),
    getOpenersRatedCount(),
  ]);
  const ratedMilestone = formatOpenersRatedMilestone(openersRatedCount);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <HomeClient ratedMilestone={ratedMilestone} />
      <HomeSeoSection />
    </>
  );
}