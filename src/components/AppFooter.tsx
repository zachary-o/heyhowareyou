import { BrandLogo } from "@/components/BrandLogo";
import { APP_PAGES_LIST } from "@/lib/app-pages";
import { SITE_NAME } from "@/lib/site";
import Link from "next/link";

const linkClass =
  "text-sm text-text-secondary hover:text-text-primary transition-colors";

export function AppFooter() {
  return (
    <footer className="w-full border-t border-border-subtle bg-bg-canvas">
      <div className="mx-auto w-full max-w-6xl px-4 py-10 grid grid-cols-2 md:grid-cols-4 gap-8">
        <div className="col-span-2 md:col-span-1 space-y-2">
          <Link
            href="/"
            className="inline-flex items-center gap-2 font-serif text-lg font-bold text-text-primary hover:opacity-85 transition-opacity"
            style={{ letterSpacing: "-0.03em" }}
          >
            <BrandLogo size={24} />
            <span>{SITE_NAME}</span>
          </Link>
          <p className="text-xs text-text-muted leading-relaxed max-w-xs">
            Because &ldquo;Hey, how are you&rdquo; isn&apos;t working. Honest,
            research-backed feedback before you hit send.
          </p>
        </div>

        <nav aria-label="Opener checkers" className="space-y-2.5">
          <p className="text-[11px] font-semibold uppercase tracking-widest text-text-muted">
            Checkers
          </p>
          <ul className="space-y-2">
            <li>
              <Link href="/" className={linkClass}>
                All dating apps
              </Link>
            </li>
            {APP_PAGES_LIST.map((page) => (
              <li key={page.slug}>
                <Link href={page.path} className={linkClass}>
                  {page.app} Opener Checker
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label="Explore" className="space-y-2.5">
          <p className="text-[11px] font-semibold uppercase tracking-widest text-text-muted">
            Explore
          </p>
          <ul className="space-y-2">
            <li>
              <Link href="/blog" className={linkClass}>
                Blog
              </Link>
            </li>
            <li>
              <Link href="/tips" className={linkClass}>
                Tips &amp; Advice
              </Link>
            </li>
            <li>
              <Link href="/pricing" className={linkClass}>
                Pricing
              </Link>
            </li>
          </ul>
        </nav>

        <nav aria-label="Legal" className="space-y-2.5">
          <p className="text-[11px] font-semibold uppercase tracking-widest text-text-muted">
            Legal
          </p>
          <ul className="space-y-2">
            <li>
              <Link href="/terms-and-conditions" className={linkClass}>
                Terms &amp; Conditions
              </Link>
            </li>
            <li>
              <Link href="/terms-and-conditions#refunds" className={linkClass}>
                Refund Policy
              </Link>
            </li>
            <li>
              <Link href="/privacy" className={linkClass}>
                Privacy Policy
              </Link>
            </li>
          </ul>
        </nav>
      </div>

      <div className="border-t border-border-subtle">
        <p className="mx-auto w-full max-w-6xl px-4 py-4 text-[11px] text-text-muted">
          © {new Date().getFullYear()} {SITE_NAME}. Independent AI tool, not
          affiliated with Tinder, Hinge, Bumble, or OkCupid.
        </p>
      </div>
    </footer>
  );
}
