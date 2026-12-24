import PricingClient from "@/components/PricingClient";
import { buildPublicPageMetadata } from "@/lib/site";
import type { Metadata } from "next";

export const metadata: Metadata = buildPublicPageMetadata({
  title: "Pricing",
  description:
    "Get Flames to rate and improve your dating openers. Pay per use or unlock Top Openers with a one-time payment.",
  path: "/pricing",
});

export default function PricingPage() {
  return <PricingClient />;
}