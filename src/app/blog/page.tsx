import { DatingAppIcon } from "@/components/DatingAppIcon";
import { APP_PAGES_LIST } from "@/lib/app-pages";
import {
  BLOG_INDEX_DESCRIPTION,
  BLOG_INDEX_TITLE,
  getAllBlogPosts,
} from "@/lib/blog";
import { SITE_NAME, buildPublicPageMetadata } from "@/lib/site";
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
    <div className="relative z-10 w-full max-w-2xl space-y-10 text-left">
      {/* Breadcrumb */}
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
          <li className="text-white/70 font-medium">Blog</li>
        </ol>
      </nav>

      {/* Header */}
      <header className="space-y-3">
        <p className="text-[11px] uppercase tracking-widest text-pink-300/80 font-semibold">
          Practical dating opener guides
        </p>
        <h1
          className="text-3xl sm:text-4xl font-bold text-white tracking-tight"
          style={{ fontFamily: "var(--font-serif)", letterSpacing: "-0.03em" }}
        >
          {BLOG_INDEX_TITLE}
        </h1>
        <p className="text-sm sm:text-base text-white/50 leading-relaxed">
          {BLOG_INDEX_DESCRIPTION}
        </p>
      </header>

      {/* Posts list or Empty state */}
      {posts.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-white/4 backdrop-blur-xl p-8 text-center space-y-3">
          <div className="mx-auto w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-white/50">
            <BookOpen className="w-5 h-5" aria-hidden="true" />
          </div>
          <h2
            className="text-lg font-bold text-white/85"
            style={{ fontFamily: "var(--font-serif)" }}
          >
            New opener breakdowns are on the way
          </h2>
          <p className="text-xs sm:text-sm text-white/50 max-w-md mx-auto leading-relaxed">
            In the meantime, test your draft first message directly in our free
            AI opener checker.
          </p>
          <div className="pt-2">
            <Link
              href="/"
              className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-white transition-opacity hover:opacity-95"
              style={{ background: "var(--accent-gradient)" }}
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
              className="group rounded-2xl border border-white/10 bg-white/4 hover:border-white/25 hover:bg-white/6 backdrop-blur-xl transition-all"
            >
              <Link href={`/blog/${post.slug}`} className="block p-5 sm:p-6">
                <div className="flex flex-wrap items-center gap-2 text-xs text-white/45 mb-2.5">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border border-white/10 bg-white/5 text-[11px] font-medium text-white/75">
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
                  className="text-xl sm:text-2xl font-bold text-white/90 group-hover:text-white transition-colors mb-2"
                  style={{
                    fontFamily: "var(--font-serif)",
                    letterSpacing: "-0.02em",
                  }}
                >
                  {post.title}
                </h2>

                <p className="text-xs sm:text-sm text-white/55 leading-relaxed mb-3">
                  {post.excerpt}
                </p>

                <span className="inline-flex items-center gap-1 text-xs font-semibold text-pink-300/85 group-hover:text-pink-200 transition-colors">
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
        className="rounded-2xl border border-white/10 bg-white/4 backdrop-blur-xl p-5 sm:p-6 space-y-4"
      >
        <div>
          <p className="text-[11px] uppercase tracking-widest text-white/35 mb-1">
            Interactive AI tools
          </p>
          <h2
            className="text-xl font-bold text-white/90"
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
              className="inline-flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border border-white/10 bg-white/5 hover:border-white/25 hover:bg-white/10 text-xs font-medium text-white/80 hover:text-white transition-all"
            >
              <span className="inline-flex items-center gap-1.5">
                <DatingAppIcon app={appPage.app} />
                {appPage.app} Checker
              </span>
              <span aria-hidden="true" className="text-white/40">
                →
              </span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
