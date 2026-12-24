import { FLAME_PACKS, MIN_PUBLIC_SCORE } from "@/consts"
import {
  SITE_CONTACT_EMAIL,
  SITE_NAME,
  buildPublicPageMetadata,
  getSiteHost,
} from "@/lib/site"
import type { Metadata } from "next"
import Link from "next/link"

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
    <div className="relative z-10 w-full max-w-2xl p-4">
      <h1
        className="text-3xl font-bold text-white mb-2"
        style={{ fontFamily: "var(--font-serif)", letterSpacing: "-0.03em" }}
      >
        Terms &amp; Conditions
      </h1>
      <p className="text-white/30 text-sm mb-10">Last updated: December 2026</p>

      <div className="flex flex-col gap-8 text-white/60 text-sm leading-relaxed">
        <section>
          <h2 className="text-white/80 font-semibold mb-2">
            1. About the Service
          </h2>
          <p>
            {SITE_NAME} (<strong className="text-white/60">{siteHost}</strong>)
            is an AI-powered tool that rates and improves dating app opening
            messages. The service provides feedback and scores based on AI
            analysis. Results are for entertainment and informational purposes
            only.
          </p>
        </section>

        <section>
          <h2 className="text-white/80 font-semibold mb-2">
            2. Use of the Service
          </h2>
          <p>
            By using this service you must be at least 18 years old and agree to
            use it only for lawful purposes. You must not submit content that is
            offensive, abusive, or violates the privacy or rights of others,
            including uploading screenshots containing sensitive personal
            identifiers without permission. We reserve the right to suspend
            access to users who misuse the service or attempt to abuse credit or
            rate-limit protections.
          </p>
        </section>

        <section id="refunds" className="scroll-mt-20">
          <h2 className="text-white/80 font-semibold mb-2">
            3. Payments &amp; Refund Policy
          </h2>
          <p className="mb-3">
            Lifetime access to Top Openers (openers rated {MIN_PUBLIC_SCORE}+)
            is available for a one-time payment of $4.99 USD, and Flames
            (credits) are available as one-time packs (
            {FLAME_PACKS.map((p) => `${p.label} for ${p.price}`).join(", ")}{" "}
            USD). All purchases are processed securely by{" "}
            <strong className="text-white/70">Paddle</strong> as our Merchant of
            Record.
          </p>
          <p>
            In accordance with Paddle&apos;s Buyer Terms, you may request a full
            refund within 14 days of purchase. When a refund is processed, any
            associated Top Openers access or credited Flames from that
            transaction are revoked or adjusted accordingly. To request a
            refund, contact us at{" "}
            <strong className="text-white/70">{SITE_CONTACT_EMAIL}</strong> or
            use the link in your Paddle order receipt.
          </p>
        </section>

        <section>
          <h2 className="text-white/80 font-semibold mb-2">4. User Content</h2>
          <p>
            You retain ownership of any opening messages you submit to the
            service. When you choose to make an eligible opener (rated{" "}
            {MIN_PUBLIC_SCORE}+) public, you grant {SITE_NAME} a non-exclusive,
            royalty-free, worldwide, perpetual license to display, reproduce,
            and distribute that content on the platform and in promotional
            materials. You represent that you have the right to submit and share
            any content you make public, and that doing so does not violate any
            third-party rights.
          </p>
        </section>

        <section>
          <h2 className="text-white/80 font-semibold mb-2">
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
            All other intellectual property on the platform — including but not
            limited to the name, logo, design, software, scoring prompts, and
            written content — is the exclusive property of {SITE_NAME}. You may
            not copy, reproduce, modify, distribute, or create derivative works
            from any part of the platform without our prior written consent.
          </p>
          <p className="mt-3">
            If you believe any content on the platform infringes your
            intellectual property rights, please contact us at{" "}
            <strong className="text-white/60">{SITE_CONTACT_EMAIL}</strong> and
            we will promptly investigate.
          </p>
        </section>

        <section>
          <h2 className="text-white/80 font-semibold mb-2">6. Privacy</h2>
          <p>
            We collect your email address and name via authentication powered by
            Clerk. We store your saved openers and credit/premium status in our
            database. Screenshots uploaded for analysis are not stored on our
            servers. We do not sell your personal data to third parties. For
            more information see our{" "}
            <Link
              href="/privacy"
              className="text-pink-400/60 hover:text-pink-400 transition-colors"
            >
              Privacy Policy
            </Link>
            .
          </p>
        </section>

        <section>
          <h2 className="text-white/80 font-semibold mb-2">7. AI Disclaimer</h2>
          <p>
            Ratings and feedback are generated by AI and are not guaranteed to
            be accurate or effective. Results may vary. We are not responsible
            for outcomes of using openers on dating platforms.
          </p>
        </section>

        <section>
          <h2 className="text-white/80 font-semibold mb-2">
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
          <h2 className="text-white/80 font-semibold mb-2">
            9. Changes to Terms
          </h2>
          <p>
            We reserve the right to update these terms at any time. Continued
            use of the service after changes constitutes acceptance of the new
            terms.
          </p>
        </section>

        <section>
          <h2 className="text-white/80 font-semibold mb-2">10. Contact</h2>
          <p>
            For any questions regarding these terms or to request a refund,
            contact us at{" "}
            <strong className="text-white/60">{SITE_CONTACT_EMAIL}</strong>.
          </p>
        </section>
      </div>
    </div>
  )
}
