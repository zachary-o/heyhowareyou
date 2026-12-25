import { APP_PAGES_LIST, type AppPageConfig } from "@/lib/app-pages";
import { getBlogPostsForApp } from "@/lib/blog";
import { SITE_NAME } from "@/lib/site";
import { getScoreColor } from "@/utils";
import { ChevronDown } from "lucide-react";
import Link from "next/link";
import CopyToClipboard from "./CopyToClipboard";
import { DatingAppIcon } from "./DatingAppIcon";

export default function AppSeoSection({ config }: { config: AppPageConfig }) {
  const otherAppPages = APP_PAGES_LIST.filter(
    (item) => item.slug !== config.slug
  );
  const relatedBlogPosts = getBlogPostsForApp(config.slug);

  return (
    <section
      aria-label={`${config.heading} guide, examples, and FAQ`}
      className="relative z-10 w-full max-w-2xl mt-16 sm:mt-24 pt-10 border-t border-white/10 space-y-14 text-left"
    >
      {/* Breadcrumb (matches BreadcrumbList JSON-LD) */}
      <nav aria-label="Breadcrumb" className="text-xs text-white/40">
        <ol className="flex flex-wrap items-center gap-1.5">
          <li>
            <Link href="/" className="hover:text-white/75 transition-colors">
              {SITE_NAME}
            </Link>
          </li>
          <li aria-hidden="true" className="text-white/20">
            /
          </li>
          <li className="text-white/70 font-medium">{config.heading}</li>
        </ol>
      </nav>

      {/* App-specific rules */}
      <div>
        <p className="text-[11px] uppercase tracking-widest text-white/35 mb-2">
          {config.rulesEyebrow}
        </p>
        <h2
          className="text-2xl sm:text-3xl font-bold text-white/90 mb-2"
          style={{ fontFamily: "var(--font-serif)", letterSpacing: "-0.02em" }}
        >
          {config.rulesHeading}
        </h2>
        <p className="text-xs sm:text-sm text-white/50 leading-relaxed mb-5">
          {config.rulesIntro}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {config.rules.map((rule) => (
            <div
              key={rule.number}
              className="rounded-2xl border border-white/10 bg-white/4 backdrop-blur-xl p-4 sm:p-5"
            >
              <span className="inline-block text-[11px] font-semibold tracking-widest text-pink-300/80 mb-2">
                {rule.number}
              </span>
              <h3 className="text-sm font-semibold text-white/85 mb-1.5">
                {rule.title}
              </h3>
              <p className="text-xs text-white/50 leading-relaxed">
                {rule.description}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Weak vs Strong contrast examples */}
      <div>
        <p className="text-[11px] uppercase tracking-widest text-white/35 mb-2">
          {config.examplesEyebrow}
        </p>
        <h2
          className="text-2xl sm:text-3xl font-bold text-white/90 mb-2"
          style={{ fontFamily: "var(--font-serif)", letterSpacing: "-0.02em" }}
        >
          {config.examplesHeading}
        </h2>
        <p className="text-xs sm:text-sm text-white/50 leading-relaxed mb-5">
          {config.examplesIntro}
        </p>

        <div className="space-y-4">
          {config.examples.map((example) => (
            <div
              key={example.context}
              className="rounded-2xl border border-white/10 bg-white/4 backdrop-blur-xl p-4 sm:p-5 space-y-3"
            >
              <div className="text-xs text-white/55">
                <span className="uppercase tracking-widest text-[10px] font-semibold text-white/35 mr-2">
                  Profile context
                </span>
                <span>{example.context}</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Weak card */}
                <div className="rounded-xl border border-white/10 bg-white/3 p-3.5 flex flex-col justify-between gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-widest text-white/40">
                      Weak opener
                    </span>
                    <span
                      className="text-xs font-bold"
                      style={{
                        color: getScoreColor(example.weakScore),
                        fontFamily: "var(--font-serif)",
                      }}
                    >
                      {example.weakScore}/10
                    </span>
                  </div>
                  <p
                    className="text-sm text-white/60 italic leading-relaxed"
                    style={{ fontFamily: "var(--font-serif)" }}
                  >
                    &ldquo;{example.weakOpener}&rdquo;
                  </p>
                </div>

                {/* Strong card */}
                <div className="rounded-xl border border-white/15 bg-white/6 p-3.5 flex flex-col justify-between gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-widest text-white/70">
                        Strong opener
                      </span>
                      <span
                        className="text-xs font-bold"
                        style={{
                          color: getScoreColor(example.strongScore),
                          fontFamily: "var(--font-serif)",
                        }}
                      >
                        {example.strongScore}/10
                      </span>
                    </div>
                    <CopyToClipboard text={example.strongOpener} />
                  </div>
                  <p
                    className="text-sm text-white/90 italic leading-relaxed"
                    style={{ fontFamily: "var(--font-serif)" }}
                  >
                    &ldquo;{example.strongOpener}&rdquo;
                  </p>
                </div>
              </div>

              <p className="text-xs text-white/50 leading-relaxed pt-0.5">
                <span className="font-semibold text-white/70">
                  Why it works:{" "}
                </span>
                {example.whyItWorks}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* App FAQ */}
      <div>
        <p className="text-[11px] uppercase tracking-widest text-white/35 mb-2">
          FAQ
        </p>
        <h2
          className="text-2xl sm:text-3xl font-bold text-white/90 mb-5"
          style={{ fontFamily: "var(--font-serif)", letterSpacing: "-0.02em" }}
        >
          {config.faqHeading}
        </h2>

        <div className="space-y-2.5">
          {config.faq.map((item) => (
            <details
              key={item.question}
              className="group rounded-2xl border border-white/10 bg-white/4 backdrop-blur-xl transition-colors open:border-white/20 open:bg-white/6"
            >
              <summary className="flex items-center justify-between gap-4 px-5 py-4 cursor-pointer list-none text-sm font-medium text-white/85 hover:text-white transition-colors [&::-webkit-details-marker]:hidden">
                <span>{item.question}</span>
                <ChevronDown
                  aria-hidden="true"
                  className="w-4 h-4 shrink-0 text-white/40 transition-transform duration-200 group-open:rotate-180"
                />
              </summary>
              <p className="px-5 pb-4 text-xs sm:text-sm text-white/55 leading-relaxed">
                {item.answer}
              </p>
            </details>
          ))}
        </div>
      </div>

      {/* Cross-linking to other app checkers & core pages */}
      <div className="rounded-2xl border border-white/10 bg-white/4 backdrop-blur-xl p-5 sm:p-6">
        <p className="text-[11px] uppercase tracking-widest text-white/35 mb-2">
          More opener tools
        </p>
        <h2
          className="text-xl sm:text-2xl font-bold text-white/90 mb-4"
          style={{ fontFamily: "var(--font-serif)", letterSpacing: "-0.02em" }}
        >
          Check openers for other dating apps
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {otherAppPages.map((other) => (
            <Link
              key={other.slug}
              href={other.path}
              className="group rounded-xl border border-white/10 bg-white/5 hover:border-white/25 hover:bg-white/8 p-4 transition-all"
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-white/85 group-hover:text-white transition-colors">
                  <DatingAppIcon app={other.app} />
                  {other.heading}
                </span>
                <span
                  aria-hidden="true"
                  className="text-xs text-white/35 group-hover:text-white/75 transition-colors"
                >
                  →
                </span>
              </div>
              <p className="text-xs text-white/45 leading-relaxed">
                {other.badgeText}
              </p>
            </Link>
          ))}
        </div>

        <p className="mt-4 text-[11px] text-white/25">
          Independent AI tool — not affiliated with Tinder, Hinge, Bumble, or
          OkCupid.
        </p>

        {relatedBlogPosts.length > 0 && (
          <div className="mt-5 pt-4 border-t border-white/10 space-y-2">
            <p className="text-[11px] uppercase tracking-widest text-white/35">
              {config.app} opener guides
            </p>
            <div className="flex flex-col gap-1.5">
              {relatedBlogPosts.map((post) => (
                <Link
                  key={post.slug}
                  href={`/blog/${post.slug}`}
                  className="text-xs sm:text-sm font-medium text-pink-300/85 hover:text-pink-200 transition-colors"
                >
                  {post.title} →
                </Link>
              ))}
            </div>
          </div>
        )}

        <div className="mt-5 pt-4 border-t border-white/10 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-white/45">
          <Link href="/" className="hover:text-white/80 transition-colors">
            All dating apps checker →
          </Link>
          <Link href="/blog" className="hover:text-white/80 transition-colors">
            Read dating opener guides →
          </Link>
          <Link href="/tips" className="hover:text-white/80 transition-colors">
            Read our dating opener tips →
          </Link>
          <Link
            href="/pricing"
            className="hover:text-white/80 transition-colors"
          >
            See Flames &amp; Top Openers pricing →
          </Link>
        </div>
      </div>
    </section>
  );
}
