import { PageHeader } from "@/components/PageHeader";
import { EARN_BACK_THRESHOLD, FLAME_PACKS, MIN_PUBLIC_SCORE } from "@/consts";
import {
  SITE_CONTACT_EMAIL,
  SITE_NAME,
  buildPublicPageMetadata,
  getSiteHost,
} from "@/lib/site";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  ...buildPublicPageMetadata({
    title: "Terms & Conditions",
    description: `Terms of use, Flames credits, Top Openers access, and refund policy for ${SITE_NAME}.`,
    path: "/terms-and-conditions",
  }),
  robots: {
    index: true,
    follow: true,
  },
}

export default function TermsPage() {
  const siteHost = getSiteHost()

  return (
    <div className="w-full">
      <PageHeader
        title="Terms & Conditions"
        subtitle="Last updated: December 2026"
      />

      <div className="flex flex-col gap-8 text-text-secondary text-sm leading-relaxed">
        <section>
          <h2 className="text-text-primary font-semibold mb-2">
            1. About the Service
          </h2>
          <p>
            {SITE_NAME} (<strong className="text-text-primary">{siteHost}</strong>)
            is an AI-powered tool that rates and improves dating app opening
            messages. The service provides feedback and scores based on AI
            analysis. Results are for entertainment and informational purposes
            only.
          </p>
        </section>

        <section>
          <h2 className="text-text-primary font-semibold mb-2">
            2. Use of the Service
          </h2>
          <p>
            By using this service you must be at least 18 years old and agree to
            use it only for lawful purposes. Screenshot uploads may only depict
            dating app profiles, prompts, bios, or match photos that you are
            permitted to view. You must not submit content that is offensive,
            abusive, or violates the privacy or rights of others, including
            uploading screenshots containing sensitive personal identifiers
            without permission, or submitting unrelated images to test or abuse
            automated processing. We reserve the right to suspend access to
            users who misuse the service or attempt to abuse credit or
            rate-limit protections.
          </p>
        </section>

        <section id="refunds" className="scroll-mt-20">
          <h2 className="text-text-primary font-semibold mb-2">
            3. Payments, Flames Usage &amp; Refund Policy
          </h2>
          <p className="mb-3">
            Lifetime access to Top Openers (openers rated {MIN_PUBLIC_SCORE}+)
            is available for a one-time payment of $4.99 USD, and Flames
            (credits) are available as one-time packs (
            {FLAME_PACKS.map((p) => `${p.label} for ${p.price}`).join(", ")}{" "}
            USD). All purchases are processed securely by{" "}
            <strong className="text-text-primary">Paddle</strong> as our Merchant of
            Record.
          </p>
          <p className="mb-3">
            Flames are deducted when a paid AI analysis (such as screenshot
            evaluation or AI opener rewrites) is submitted and processed by our
            AI providers. Because processing incurs immediate compute costs,
            Flames are non-refundable on a per-request basis once an AI response
            is returned, including when a submission receives a score of 0 due
            to invalid, gibberish, or unrelated text or non-dating-profile
            screenshots, or when an opener sent on a dating app does not receive
            a reply. Flames are automatically credited back to your balance only
            if a technical error prevents the AI provider from returning a
            response.
          </p>
          <p>
            In accordance with Paddle&apos;s Buyer Terms, you may request a full
            refund within 14 days of purchase. When a refund is processed, any
            associated Top Openers access or credited Flames from that
            transaction are revoked or adjusted accordingly. To request a
            refund, contact us at{" "}
            <strong className="text-text-primary">{SITE_CONTACT_EMAIL}</strong> or
            use the link in your Paddle order receipt.
          </p>
        </section>

        <section>
          <h2 className="text-text-primary font-semibold mb-2">
            4. User Content &amp; Publish Eligibility
          </h2>
          <p>
            You retain ownership of any original opening messages you write and
            submit to the service. Only original, human-written openers checked
            without profile screenshots and rated {MIN_PUBLIC_SCORE}/10 or
            higher are eligible to be published to Top Openers and earn bonus
            Flames (+1 Flame per {EARN_BACK_THRESHOLD} unique net-new bookmarks
            from other users).
          </p>
          <p className="mt-3">
            AI-suggested rewrites generated via the Improve feature, as well as
            openers evaluated with uploaded profile screenshots, may be saved to
            your account strictly for personal use and are not eligible for
            public listing or earn-back rewards. Re-submitting, copying, or
            lightly modifying AI-generated suggestions, screenshot-specific
            openers, or existing public openers to bypass publishing rules or
            farm Flames is prohibited; we reserve the right to block or remove
            such entries from Top Openers and revoke any improperly earned
            Flames.
          </p>
          <p className="mt-3">
            Purchased and earned Flames are platform credits for use within{" "}
            {SITE_NAME}, carry no cash value, and cannot be exchanged or
            withdrawn for money (except where covered by the 14-day purchase
            refund policy in Section 3). When you make an eligible opener
            public, you grant {SITE_NAME} a non-exclusive, royalty-free,
            worldwide, perpetual license to display, reproduce, and distribute
            that content on the platform and in promotional materials, and you
            represent that sharing it does not violate any third-party privacy
            or intellectual property rights.
          </p>
        </section>

        <section>
          <h2 className="text-text-primary font-semibold mb-2">
            5. Intellectual Property
          </h2>
          <p>
            By making an opener public on the platform, you acknowledge and
            agree that {SITE_NAME} may use, feature, adapt, and display that
            content across the platform, including in the Top Openers section,
            marketing materials, and social media, without additional
            compensation beyond any earn-back credits already provided by the
            platform. You waive any right to claim additional remuneration for
            such use.
          </p>
          <p className="mt-3">
            All other intellectual property on the platform, including but not
            limited to the name, logo, design, software, scoring prompts, and
            written content, is the exclusive property of {SITE_NAME}. You may
            not copy, reproduce, modify, distribute, or create derivative works
            from any part of the platform without our prior written consent.
          </p>
          <p className="mt-3">
            If you believe any content on the platform infringes your
            intellectual property rights, please contact us at{" "}
            <strong className="text-text-primary">{SITE_CONTACT_EMAIL}</strong> and
            we will promptly investigate.
          </p>
        </section>

        <section>
          <h2 className="text-text-primary font-semibold mb-2">6. Privacy</h2>
          <p>
            We collect your email address and name via authentication powered by
            Clerk. We store your saved openers and credit/premium status in our
            database. Screenshots uploaded for analysis are not stored on our
            servers. We do not sell your personal data to third parties. For
            more information see our{" "}
            <Link
              href="/privacy"
              className="text-accent-flame underline underline-offset-2 hover:text-accent-flame-hover transition-colors"
            >
              Privacy Policy
            </Link>
            .
          </p>
        </section>

        <section>
          <h2 className="text-text-primary font-semibold mb-2">
            7. AI Disclaimer &amp; No Reply Guarantee
          </h2>
          <p>
            Ratings, scores, and rewrites are generated by AI for informational
            and coaching purposes only and are not guaranteed to result in
            replies, matches, or dates. Real-world response rates depend on many
            factors outside your opening message, including your profile photos,
            bio, timing, and your match&apos;s personal preferences. Not getting
            a reply on a dating app does not qualify for replacement Flames or
            outcome-based compensation.
          </p>
        </section>

        <section>
          <h2 className="text-text-primary font-semibold mb-2">
            8. Limitation of Liability
          </h2>
          <p>
            The service is provided &apos;as is&apos; without warranties of any
            kind. We are not liable for any damages arising from your use of the
            service, including but not limited to loss of data, revenue, or
            romantic opportunities.
          </p>
        </section>

        <section>
          <h2 className="text-text-primary font-semibold mb-2">
            9. Changes to Terms
          </h2>
          <p>
            We reserve the right to update these terms at any time. Continued
            use of the service after changes constitutes acceptance of the new
            terms.
          </p>
        </section>

        <section>
          <h2 className="text-text-primary font-semibold mb-2">10. Contact</h2>
          <p>
            For any questions regarding these terms or to request a refund,
            contact us at{" "}
            <strong className="text-text-primary">{SITE_CONTACT_EMAIL}</strong>.
          </p>
        </section>
      </div>
    </div>
  )
}
