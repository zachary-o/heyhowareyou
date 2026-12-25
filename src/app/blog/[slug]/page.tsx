import CopyToClipboard from "@/components/CopyToClipboard";
import { DatingAppIcon } from "@/components/DatingAppIcon";
import {
  BLOG_INDEX_DESCRIPTION,
  type BlogCtaBlock,
  getAllBlogPosts,
  getBlogPostBySlug,
  getBlogPostCheckerPath,
} from "@/lib/blog";
import { buildBlogPostJsonLd, serializeJsonLd } from "@/lib/seo";
import { SITE_NAME, buildPublicPageMetadata } from "@/lib/site";
import { getScoreColor } from "@/utils";
import { ChevronDown } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Fragment } from "react";

type BlogPostPageProps = {
  params: Promise<{ slug: string }>;
};

export function generateStaticParams(): Array<{ slug: string }> {
  return getAllBlogPosts().map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({
  params,
}: BlogPostPageProps): Promise<Metadata> {
  const { slug } = await params;
  const post = getBlogPostBySlug(slug);

  if (!post) {
    return buildPublicPageMetadata({
      title: "Article Not Found",
      description: BLOG_INDEX_DESCRIPTION,
      path: "/blog",
    });
  }

  return buildPublicPageMetadata({
    title: post.metaTitle,
    description: post.metaDescription,
    path: `/blog/${post.slug}`,
  });
}

function formatIsoDate(isoDate: string): string {
  return new Date(`${isoDate}T00:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

function CheckerCtaCard({ cta, href }: { cta: BlogCtaBlock; href: string }) {
  return (
    <aside className="rounded-2xl border border-pink-500/25 bg-pink-500/8 backdrop-blur-xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
      <div className="space-y-1">
        <p
          className="text-lg sm:text-xl font-bold text-white/95"
          style={{ fontFamily: "var(--font-serif)", letterSpacing: "-0.02em" }}
        >
          {cta.heading}
        </p>
        <p className="text-xs sm:text-sm text-white/60 leading-relaxed">
          {cta.description}
        </p>
      </div>
      <Link
        href={href}
        className="inline-flex items-center justify-center shrink-0 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-white transition-opacity hover:opacity-95"
        style={{ background: "var(--accent-gradient)" }}
      >
        {cta.buttonLabel}
      </Link>
    </aside>
  );
}

export default async function BlogPostPage({ params }: BlogPostPageProps) {
  const { slug } = await params;
  const post = getBlogPostBySlug(slug);

  if (!post) {
    notFound();
  }

  const jsonLd = buildBlogPostJsonLd(post);
  const checkerHref = getBlogPostCheckerPath(post);
  const relatedPosts = getAllBlogPosts().filter(
    (candidate) => candidate.slug !== post.slug
  );
  const midCtaAfterIndex =
    post.sections.length >= 2
      ? Math.max(0, Math.floor(post.sections.length / 2) - 1)
      : -1;

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />

      <article className="relative z-10 w-full max-w-2xl space-y-10 text-left">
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
            <li>
              <Link
                href="/blog"
                className="hover:text-white/75 transition-colors"
              >
                Blog
              </Link>
            </li>
            <li aria-hidden="true" className="text-white/20">
              /
            </li>
            <li className="text-white/70 font-medium truncate max-w-[16rem] sm:max-w-xs">
              {post.title}
            </li>
          </ol>
        </nav>

        {/* Article header */}
        <header className="space-y-4 pb-6 border-b border-white/10">
          <div className="flex flex-wrap items-center gap-2 text-xs text-white/45">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border border-white/10 bg-white/5 text-[11px] font-medium text-white/80">
              {post.appTag && <DatingAppIcon app={post.appTag} />}
              {post.categoryLabel}
            </span>
            <span aria-hidden="true">·</span>
            <span>{post.readingTimeMinutes} min read</span>
            <span aria-hidden="true">·</span>
            <span>
              Updated{" "}
              <time dateTime={post.updatedAt}>
                {formatIsoDate(post.updatedAt)}
              </time>
            </span>
          </div>

          <h1
            className="text-3xl sm:text-4xl font-bold text-white tracking-tight leading-tight"
            style={{
              fontFamily: "var(--font-serif)",
              letterSpacing: "-0.03em",
            }}
          >
            {post.title}
          </h1>

          <p className="text-sm sm:text-base text-white/55 leading-relaxed">
            {post.excerpt}
          </p>
        </header>

        {/* Article sections */}
        <div className="space-y-12">
          {post.sections.map((section, index) => (
            <Fragment key={section.id}>
              <section id={section.id} className="space-y-4 scroll-mt-20">
                <h2
                  className="text-2xl font-bold text-white/90"
                  style={{
                    fontFamily: "var(--font-serif)",
                    letterSpacing: "-0.02em",
                  }}
                >
                  {section.heading}
                </h2>

                {section.paragraphs.map((paragraph, pIndex) => (
                  <p
                    key={`${section.id}-p-${pIndex}`}
                    className="text-sm sm:text-base text-white/65 leading-relaxed"
                  >
                    {paragraph}
                  </p>
                ))}

                {section.bullets && section.bullets.length > 0 && (
                  <ul className="space-y-2.5 pt-1">
                    {section.bullets.map((bullet) => (
                      <li
                        key={bullet.lead}
                        className="rounded-xl border border-white/10 bg-white/3 px-4 py-3 text-xs sm:text-sm text-white/60 leading-relaxed"
                      >
                        <span className="font-semibold text-white/85">
                          {bullet.lead}{" "}
                        </span>
                        {bullet.body}
                      </li>
                    ))}
                  </ul>
                )}

                {section.comparisons && section.comparisons.length > 0 && (
                  <div className="space-y-4 pt-2">
                    {section.comparisons.map((comparison) => (
                      <div
                        key={comparison.context}
                        className="rounded-2xl border border-white/10 bg-white/4 backdrop-blur-xl p-4 sm:p-5 space-y-3"
                      >
                        <div className="text-xs text-white/55">
                          <span className="uppercase tracking-widest text-[10px] font-semibold text-white/35 mr-2">
                            Profile context
                          </span>
                          <span>{comparison.context}</span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="rounded-xl border border-white/10 bg-white/3 p-3.5 flex flex-col justify-between gap-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-semibold uppercase tracking-widest text-white/40">
                                Weak opener
                              </span>
                              <span
                                className="text-xs font-bold"
                                style={{
                                  color: getScoreColor(comparison.weakScore),
                                  fontFamily: "var(--font-serif)",
                                }}
                              >
                                {comparison.weakScore}/10
                              </span>
                            </div>
                            <p
                              className="text-sm text-white/60 italic leading-relaxed"
                              style={{ fontFamily: "var(--font-serif)" }}
                            >
                              &ldquo;{comparison.weakOpener}&rdquo;
                            </p>
                          </div>

                          <div className="rounded-xl border border-white/15 bg-white/6 p-3.5 flex flex-col justify-between gap-2">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span className="text-[11px] font-semibold uppercase tracking-widest text-white/70">
                                  Strong opener
                                </span>
                                <span
                                  className="text-xs font-bold"
                                  style={{
                                    color: getScoreColor(
                                      comparison.strongScore
                                    ),
                                    fontFamily: "var(--font-serif)",
                                  }}
                                >
                                  {comparison.strongScore}/10
                                </span>
                              </div>
                              <CopyToClipboard text={comparison.strongOpener} />
                            </div>
                            <p
                              className="text-sm text-white/90 italic leading-relaxed"
                              style={{ fontFamily: "var(--font-serif)" }}
                            >
                              &ldquo;{comparison.strongOpener}&rdquo;
                            </p>
                          </div>
                        </div>

                        <p className="text-xs text-white/50 leading-relaxed pt-0.5">
                          <span className="font-semibold text-white/70">
                            Why it works:{" "}
                          </span>
                          {comparison.whyItWorks}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                {section.scoredExamples &&
                  section.scoredExamples.length > 0 && (
                    <div className="space-y-3 pt-2">
                      {section.scoredExamples.map((item) => (
                        <div
                          key={item.opener}
                          className="rounded-2xl border border-white/10 bg-white/4 backdrop-blur-xl p-4 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span
                                className="text-xs font-bold px-2 py-0.5 rounded-full bg-white/6 border border-white/10"
                                style={{
                                  color: getScoreColor(item.score),
                                  fontFamily: "var(--font-serif)",
                                }}
                              >
                                {item.score}/10
                              </span>
                              {item.label && (
                                <span className="text-[11px] uppercase tracking-widest text-white/45 font-semibold">
                                  {item.label}
                                </span>
                              )}
                            </div>
                            {item.score >= 7 && (
                              <CopyToClipboard text={item.opener} />
                            )}
                          </div>
                          <p
                            className="text-sm sm:text-base text-white/90 italic leading-relaxed"
                            style={{ fontFamily: "var(--font-serif)" }}
                          >
                            &ldquo;{item.opener}&rdquo;
                          </p>
                          <p className="text-xs text-white/50 leading-relaxed">
                            {item.note}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}

                {section.callout && (
                  <div className="rounded-xl border border-purple-500/25 bg-purple-500/8 px-4 py-3.5 text-xs sm:text-sm text-white/75 leading-relaxed">
                    <span className="font-semibold text-purple-200 mr-1.5">
                      {section.callout.label}:
                    </span>
                    {section.callout.text}
                  </div>
                )}
              </section>

              {index === midCtaAfterIndex && (
                <CheckerCtaCard cta={post.midCta} href={checkerHref} />
              )}
            </Fragment>
          ))}
        </div>

        {/* Optional article FAQ */}
        {post.faq && post.faq.length > 0 && (
          <section className="space-y-4 pt-2">
            <h2
              className="text-2xl font-bold text-white/90"
              style={{
                fontFamily: "var(--font-serif)",
                letterSpacing: "-0.02em",
              }}
            >
              Frequently asked questions
            </h2>
            <div className="space-y-2.5">
              {post.faq.map((item) => (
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
          </section>
        )}

        {/* End-of-article CTA */}
        <CheckerCtaCard cta={post.endCta} href={checkerHref} />

        {/* Related posts */}
        {relatedPosts.length > 0 && (
          <section
            aria-label="More dating opener guides"
            className="pt-8 border-t border-white/10 space-y-4"
          >
            <h2
              className="text-xl font-bold text-white/90"
              style={{
                fontFamily: "var(--font-serif)",
                letterSpacing: "-0.02em",
              }}
            >
              More dating opener guides
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {relatedPosts.slice(0, 3).map((related) => (
                <Link
                  key={related.slug}
                  href={`/blog/${related.slug}`}
                  className="group rounded-xl border border-white/10 bg-white/4 hover:border-white/25 hover:bg-white/6 p-4 transition-all space-y-1.5"
                >
                  <div className="flex items-center gap-1.5 text-[11px] text-white/45">
                    {related.appTag && <DatingAppIcon app={related.appTag} />}
                    <span>{related.categoryLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span>{related.readingTimeMinutes} min</span>
                  </div>
                  <p
                    className="text-sm font-bold text-white/85 group-hover:text-white transition-colors leading-snug"
                    style={{ fontFamily: "var(--font-serif)" }}
                  >
                    {related.title}
                  </p>
                </Link>
              ))}
            </div>
          </section>
        )}
      </article>
    </>
  );
}
