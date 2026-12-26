import { DatingAppIcon } from "@/components/DatingAppIcon";
import { PageHeader } from "@/components/PageHeader";
import { APP_PAGES_LIST } from "@/lib/app-pages";
import {
  BLOG_INDEX_DESCRIPTION,
  BLOG_INDEX_TITLE,
  getAllBlogPosts,
} from "@/lib/blog";
import { buildPublicPageMetadata } from "@/lib/site";
import { BookOpen } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = buildPublicPageMetadata({
  title: BLOG_INDEX_TITLE,
  description: BLOG_INDEX_DESCRIPTION,
  path: "/blog",
});

function formatIsoDate(isoDate: string): string {
  return new Date(`${isoDate}T00:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

export default function BlogIndexPage() {
  const posts = getAllBlogPosts();

  return (
    <div className="w-full text-left">
      <PageHeader
        title={BLOG_INDEX_TITLE}
        subtitle={BLOG_INDEX_DESCRIPTION}
      />

      <div className="space-y-10">

      {/* Posts list or Empty state */}
      {posts.length === 0 ? (
        <div className="rounded-2xl border border-border-subtle bg-bg-surface p-8 text-center space-y-3">
          <div className="mx-auto w-10 h-10 rounded-xl bg-bg-subtle border border-border-subtle flex items-center justify-center text-text-secondary">
            <BookOpen className="w-5 h-5" aria-hidden="true" />
          </div>
          <h2
            className="text-lg font-bold text-text-primary"
            style={{ fontFamily: "var(--font-serif)" }}
          >
            New opener breakdowns are on the way
          </h2>
          <p className="text-xs sm:text-sm text-text-secondary max-w-md mx-auto leading-relaxed">
            In the meantime, test your draft first message directly in our free
            AI opener checker.
          </p>
          <div className="pt-2">
            <Link
              href="/"
              className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-accent-flame text-bg-surface hover:bg-accent-flame-hover transition-colors"
            >
              Check my opener →
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {posts.map((post) => (
            <article
              key={post.slug}
              className="group rounded-2xl border border-border-subtle bg-bg-surface hover:border-[#cbb69d] hover:bg-bg-subtle transition-all"
            >
              <Link href={`/blog/${post.slug}`} className="block p-5 sm:p-6">
                <div className="flex flex-wrap items-center gap-2 text-xs text-text-muted mb-2.5">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border border-border-subtle bg-bg-subtle text-[11px] font-medium text-text-secondary">
                    {post.appTag && <DatingAppIcon app={post.appTag} />}
                    {post.categoryLabel}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{post.readingTimeMinutes} min read</span>
                  <span aria-hidden="true">·</span>
                  <time dateTime={post.updatedAt}>
                    {formatIsoDate(post.updatedAt)}
                  </time>
                </div>

                <h2
                  className="text-xl sm:text-2xl font-bold text-text-primary group-hover:text-text-primary transition-colors mb-2"
                  style={{
                    fontFamily: "var(--font-serif)",
                    letterSpacing: "-0.02em",
                  }}
                >
                  {post.title}
                </h2>

                <p className="text-xs sm:text-sm text-text-secondary leading-relaxed mb-3">
                  {post.excerpt}
                </p>

                <span className="inline-flex items-center gap-1 text-xs font-semibold text-accent-flame group-hover:text-accent-flame-hover transition-colors">
                  Read guide <span aria-hidden="true">→</span>
                </span>
              </Link>
            </article>
          ))}
        </div>
      )}

      {/* App tool pages hub */}
      <section
        aria-label="Free dating app opener checkers"
        className="rounded-2xl border border-border-subtle bg-bg-surface p-5 sm:p-6 space-y-4"
      >
        <div>
          <p className="text-[11px] uppercase tracking-widest text-text-muted mb-1">
            Interactive AI tools
          </p>
          <h2
            className="text-xl font-bold text-text-primary"
            style={{
              fontFamily: "var(--font-serif)",
              letterSpacing: "-0.02em",
            }}
          >
            Test your own first message for free
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {APP_PAGES_LIST.map((appPage) => (
            <Link
              key={appPage.slug}
              href={appPage.path}
              className="inline-flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border border-border-subtle bg-bg-canvas hover:border-[#cbb69d] hover:bg-bg-subtle text-xs font-semibold text-text-primary transition-all"
            >
              <span className="inline-flex items-center gap-1.5">
                <DatingAppIcon app={appPage.app} />
                {appPage.app} Checker
              </span>
              <span aria-hidden="true" className="text-text-muted">
                →
              </span>
            </Link>
          ))}
        </div>
      </section>
      </div>
    </div>
  );
}
