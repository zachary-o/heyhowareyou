import CopyToClipboard from "@/components/CopyToClipboard";
import { DatingAppIcon } from "@/components/DatingAppIcon";
import { PageHeader } from "@/components/PageHeader";
import {
  BLOG_INDEX_DESCRIPTION,
  type BlogCtaBlock,
  getAllBlogPosts,
  getBlogPostBySlug,
  getBlogPostCheckerPath,
} from "@/lib/blog";
import { buildBlogPostJsonLd, serializeJsonLd } from "@/lib/seo";
import { SITE_NAME, buildPublicPageMetadata } from "@/lib/site";
import { getScoreTier } from "@/utils";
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
    <aside className="rounded-2xl border border-accent-flame-border bg-accent-flame-soft p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
      <div className="space-y-1">
        <p
          className="text-lg sm:text-xl font-bold text-text-primary"
          style={{ fontFamily: "var(--font-serif)", letterSpacing: "-0.02em" }}
        >
          {cta.heading}
        </p>
        <p className="text-xs sm:text-sm text-text-secondary leading-relaxed">
          {cta.description}
        </p>
      </div>
      <Link
        href={href}
        className="inline-flex items-center justify-center shrink-0 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-accent-flame text-bg-surface hover:bg-accent-flame-hover transition-colors"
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

      <article className="w-full text-left">
        <PageHeader
          title={post.title}
          subtitle={post.excerpt}
          className="pb-6 border-b border-border-subtle mb-10"
        >
          <div className="mt-4 space-y-2.5">
            {/* Breadcrumb (matches BreadcrumbList JSON-LD) */}
            <nav aria-label="Breadcrumb" className="text-xs text-text-muted">
              <ol className="flex flex-wrap items-center gap-1.5">
                <li>
                  <Link
                    href="/"
                    className="hover:text-text-primary transition-colors"
                  >
                    {SITE_NAME}
                  </Link>
                </li>
                <li aria-hidden="true" className="text-text-muted">
                  /
                </li>
                <li>
                  <Link
                    href="/blog"
                    className="hover:text-text-primary transition-colors"
                  >
                    Blog
                  </Link>
                </li>
                <li aria-hidden="true" className="text-text-muted">
                  /
                </li>
                <li className="text-text-secondary font-medium truncate max-w-[16rem] sm:max-w-xs">
                  {post.title}
                </li>
              </ol>
            </nav>

            <div className="flex flex-wrap items-center gap-2 text-xs text-text-muted">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border border-border-subtle bg-bg-subtle text-[11px] font-medium text-text-primary">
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
          </div>
        </PageHeader>

        <div className="space-y-10">

        {/* Article sections */}
        <div className="space-y-12">
          {post.sections.map((section, index) => (
            <Fragment key={section.id}>
              <section id={section.id} className="space-y-4 scroll-mt-20">
                <h2
                  className="text-2xl font-bold text-text-primary"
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
                    className="text-sm sm:text-base text-text-secondary leading-relaxed"
                  >
                    {paragraph}
                  </p>
                ))}

                {section.bullets && section.bullets.length > 0 && (
                  <ul className="space-y-2.5 pt-1">
                    {section.bullets.map((bullet) => (
                      <li
                        key={bullet.lead}
                        className="rounded-xl border border-border-subtle bg-bg-canvas px-4 py-3 text-xs sm:text-sm text-text-secondary leading-relaxed"
                      >
                        <span className="font-semibold text-text-primary">
                          {bullet.lead}{" "}
                        </span>
                        {bullet.body}
                      </li>
                    ))}
                  </ul>
                )}

                {section.comparisons && section.comparisons.length > 0 && (
                  <div className="space-y-4 pt-2">
                    {section.comparisons.map((comparison) => {
                      const weakTier = getScoreTier(comparison.weakScore);
                      const strongTier = getScoreTier(comparison.strongScore);

                      return (
                        <div
                          key={comparison.context}
                          className="rounded-2xl border border-border-subtle bg-bg-surface p-4 sm:p-5 space-y-3"
                        >
                          <div className="text-xs text-text-secondary">
                            <span className="uppercase tracking-widest text-[10px] font-semibold text-text-muted mr-2">
                              Profile context
                            </span>
                            <span>{comparison.context}</span>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="rounded-xl border border-border-subtle bg-bg-canvas p-3.5 flex flex-col justify-between gap-2">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[11px] font-semibold uppercase tracking-widest text-text-muted">
                                  Weak opener
                                </span>
                                <span
                                  className="px-2 py-0.5 rounded-full text-xs font-bold border"
                                  style={{
                                    backgroundColor: weakTier.softBg,
                                    borderColor: weakTier.softBorder,
                                    color: weakTier.softText,
                                  }}
                                >
                                  {comparison.weakScore}/10
                                </span>
                              </div>
                              <p className="text-sm text-text-secondary leading-relaxed">
                                &ldquo;{comparison.weakOpener}&rdquo;
                              </p>
                            </div>

                            <div className="rounded-xl border border-border-bubble bg-bg-bubble p-3.5 flex flex-col justify-between gap-2">
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <span className="text-[11px] font-bold uppercase tracking-widest text-text-primary">
                                    Strong opener
                                  </span>
                                  <span
                                    className="px-2 py-0.5 rounded-full text-xs font-bold border"
                                    style={{
                                      backgroundColor: strongTier.softBg,
                                      borderColor: strongTier.softBorder,
                                      color: strongTier.softText,
                                    }}
                                  >
                                    {comparison.strongScore}/10
                                  </span>
                                </div>
                                <CopyToClipboard
                                  text={comparison.strongOpener}
                                />
                              </div>
                              <p className="text-sm text-text-primary leading-relaxed">
                                &ldquo;{comparison.strongOpener}&rdquo;
                              </p>
                            </div>
                          </div>

                          <p className="text-xs text-text-secondary leading-relaxed pt-0.5">
                            <span className="font-semibold text-text-primary">
                              Why it works:{" "}
                            </span>
                            {comparison.whyItWorks}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}

                {section.scoredExamples &&
                  section.scoredExamples.length > 0 && (
                    <div className="space-y-3 pt-2">
                      {section.scoredExamples.map((item) => {
                        const tier = getScoreTier(item.score);
                        return (
                          <div
                            key={item.opener}
                            className="rounded-2xl border border-border-subtle bg-bg-surface p-4 space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span
                                  className="text-xs font-bold px-2.5 py-0.5 rounded-full border"
                                  style={{
                                    backgroundColor: tier.softBg,
                                    borderColor: tier.softBorder,
                                    color: tier.softText,
                                  }}
                                >
                                  {item.score}/10
                                </span>
                                {item.label && (
                                  <span className="text-[11px] uppercase tracking-widest text-text-muted font-semibold">
                                    {item.label}
                                  </span>
                                )}
                              </div>
                              {item.score >= 7 && (
                                <CopyToClipboard text={item.opener} />
                              )}
                            </div>
                            <p className="text-sm sm:text-base text-text-primary leading-relaxed">
                              &ldquo;{item.opener}&rdquo;
                            </p>
                            <p className="text-xs text-text-secondary leading-relaxed">
                              {item.note}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  )}

                {section.callout && (
                  <div className="rounded-xl border border-accent-flame-border bg-accent-flame-soft px-4 py-3.5 text-xs sm:text-sm text-text-secondary leading-relaxed">
                    <span className="font-semibold text-accent-flame mr-1.5">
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
              className="text-2xl font-bold text-text-primary"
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
                  className="group rounded-2xl border border-border-subtle bg-bg-surface transition-colors open:border-[#cbb69d] open:bg-bg-bubble"
                >
                  <summary className="flex items-center justify-between gap-4 px-5 py-4 cursor-pointer list-none text-sm font-semibold text-text-primary transition-colors [&::-webkit-details-marker]:hidden">
                    <span>{item.question}</span>
                    <ChevronDown
                      aria-hidden="true"
                      className="w-4 h-4 shrink-0 text-text-muted transition-transform duration-200 group-open:rotate-180"
                    />
                  </summary>
                  <p className="px-5 pb-4 text-xs sm:text-sm text-text-secondary leading-relaxed">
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
            className="pt-8 border-t border-border-subtle space-y-4"
          >
            <h2
              className="text-xl font-bold text-text-primary"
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
                  className="group rounded-xl border border-border-subtle bg-bg-surface hover:border-[#cbb69d] hover:bg-bg-subtle p-4 transition-all space-y-1.5"
                >
                  <div className="flex items-center gap-1.5 text-[11px] text-text-muted">
                    {related.appTag && <DatingAppIcon app={related.appTag} />}
                    <span>{related.categoryLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span>{related.readingTimeMinutes} min</span>
                  </div>
                  <p
                    className="text-sm font-bold text-text-primary group-hover:text-text-primary transition-colors leading-snug"
                    style={{ fontFamily: "var(--font-serif)" }}
                  >
                    {related.title}
                  </p>
                </Link>
              ))}
            </div>
          </section>
        )}
        </div>
      </article>
    </>
  );
}
