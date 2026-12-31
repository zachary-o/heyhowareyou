import { afterEach, describe, expect, it } from "vitest";
import sitemap from "@/app/sitemap";
import { APP_PAGES_LIST } from "@/lib/app-pages";
import {
  BLOG_POSTS,
  getAllBlogPosts,
  getBlogPostBySlug,
  getBlogPostCheckerPath,
  getBlogPostsForApp,
} from "@/lib/blog";
import { HOME_FAQ_ITEMS } from "@/lib/seo";
import { SITE_NAME } from "@/lib/site";

const BANNED_AI_CLICHES = [
  "delve",
  "tapestry",
  "game-changer",
  "unlock the secret",
  "in today's fast-paced",
  "let's dive in",
  "moreover",
  "furthermore",
  "testament",
  "realm",
  "navigate the landscape",
];

describe("BLOG_POSTS editorial & SEO guardrails", () => {
  const originalAppUrl = process.env.NEXT_PUBLIC_APP_URL;

  afterEach(() => {
    if (originalAppUrl === undefined) {
      delete process.env.NEXT_PUBLIC_APP_URL;
    } else {
      process.env.NEXT_PUBLIC_APP_URL = originalAppUrl;
    }
  });

  it("exposes published posts via lookup helpers", () => {
    const posts = getAllBlogPosts();
    expect(posts.length).toBeGreaterThanOrEqual(3);

    const hingePost = getBlogPostBySlug(
      "best-hinge-openers-that-actually-get-replies"
    );
    expect(hingePost).toBeDefined();
    expect(getBlogPostCheckerPath(hingePost!)).toBe("/hinge-opener-checker");
    expect(getBlogPostsForApp("hinge-opener-checker")).toContain(hingePost);

    const tinderPost = getBlogPostBySlug("what-to-say-instead-of-hey-on-tinder");
    expect(tinderPost).toBeDefined();
    expect(getBlogPostCheckerPath(tinderPost!)).toBe("/tinder-opener-checker");
    expect(getBlogPostsForApp("tinder-opener-checker")).toContain(tinderPost);

    const bumblePost = getBlogPostBySlug("bumble-first-message-examples");
    expect(bumblePost).toBeDefined();
    expect(getBlogPostCheckerPath(bumblePost!)).toBe("/bumble-opener-checker");
    expect(getBlogPostsForApp("bumble-opener-checker")).toContain(bumblePost);
    expect(getBlogPostBySlug("non-existent-post")).toBeUndefined();
  });

  it("enforces SERP title (<= 60 chars with brand) and metaDescription (120–160 chars) limits", () => {
    for (const post of BLOG_POSTS) {
      const fullTitle = `${post.metaTitle} | ${SITE_NAME}`;
      expect(fullTitle.length).toBeGreaterThanOrEqual(40);
      expect(fullTitle.length).toBeLessThanOrEqual(60);

      expect(post.metaDescription.length).toBeGreaterThanOrEqual(120);
      expect(post.metaDescription.length).toBeLessThanOrEqual(160);
      expect(post.sections.length).toBeGreaterThanOrEqual(3);
    }
  });

  it("prevents duplicate examples or FAQ questions against homepage and app checker pages", () => {
    const existingStrongOpeners = new Set(
      APP_PAGES_LIST.flatMap((page) =>
        page.examples.map((ex) => ex.strongOpener.toLowerCase())
      )
    );
    const existingQuestions = new Set([
      ...HOME_FAQ_ITEMS.map((item) => item.question.toLowerCase()),
      ...APP_PAGES_LIST.flatMap((page) =>
        page.faq.map((item) => item.question.toLowerCase())
      ),
    ]);

    for (const post of BLOG_POSTS) {
      for (const section of post.sections) {
        for (const comp of section.comparisons ?? []) {
          const normalized = comp.strongOpener.toLowerCase();
          expect(existingStrongOpeners.has(normalized)).toBe(false);
          existingStrongOpeners.add(normalized);
        }
        for (const ex of section.scoredExamples ?? []) {
          const normalized = ex.opener.toLowerCase();
          expect(existingStrongOpeners.has(normalized)).toBe(false);
          existingStrongOpeners.add(normalized);
        }
      }

      for (const item of post.faq ?? []) {
        const normalizedQ = item.question.toLowerCase();
        expect(existingQuestions.has(normalizedQ)).toBe(false);
        existingQuestions.add(normalizedQ);
      }
    }
  });

  it("keeps copy free of banned AI-slop clichés", () => {
    for (const post of BLOG_POSTS) {
      const serialized = JSON.stringify(post).toLowerCase();
      for (const phrase of BANNED_AI_CLICHES) {
        expect(serialized).not.toContain(phrase);
      }
    }
  });

  it("keeps the Tinder and Hinge posts free of long dashes (em/en dashes)", () => {
    for (const slug of [
      "what-to-say-instead-of-hey-on-tinder",
      "best-hinge-openers-that-actually-get-replies",
    ]) {
      const post = getBlogPostBySlug(slug);
      expect(post).toBeDefined();
      const serialized = JSON.stringify(post);
      expect(serialized).not.toContain("—");
      expect(serialized).not.toContain("–");
    }
  });

  it("includes /blog and published article URLs with lastModified in sitemap()", () => {
    process.env.NEXT_PUBLIC_APP_URL = "https://checkmyopener.com";

    const entries = sitemap();
    const blogIndex = entries.find(
      (entry) => entry.url === "https://checkmyopener.com/blog"
    );
    const hingePostEntry = entries.find(
      (entry) =>
        entry.url ===
        "https://checkmyopener.com/blog/best-hinge-openers-that-actually-get-replies"
    );
    const tinderPostEntry = entries.find(
      (entry) =>
        entry.url ===
        "https://checkmyopener.com/blog/what-to-say-instead-of-hey-on-tinder"
    );
    const bumblePostEntry = entries.find(
      (entry) =>
        entry.url ===
        "https://checkmyopener.com/blog/bumble-first-message-examples"
    );

    expect(blogIndex).toBeDefined();
    expect(hingePostEntry).toMatchObject({
      url: "https://checkmyopener.com/blog/best-hinge-openers-that-actually-get-replies",
      lastModified: "2026-12-31",
      priority: 0.8,
    });
    expect(tinderPostEntry).toMatchObject({
      url: "https://checkmyopener.com/blog/what-to-say-instead-of-hey-on-tinder",
      lastModified: "2026-12-28",
      priority: 0.8,
    });
    expect(bumblePostEntry).toMatchObject({
      url: "https://checkmyopener.com/blog/bumble-first-message-examples",
      lastModified: "2026-12-25",
      priority: 0.8,
    });
  });
});
