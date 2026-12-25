import { afterEach, describe, expect, it } from "vitest";
import sitemap from "@/app/sitemap";
import {
  APP_PAGES_LIST,
  APP_PAGE_CONFIGS,
  APP_PAGE_SLUGS,
  getAppPageConfigByApp,
  getAppPagePath,
} from "@/lib/app-pages";
import { HOME_FAQ_ITEMS } from "@/lib/seo";
import { SITE_NAME } from "@/lib/site";

describe("app-pages SEO configurations", () => {
  const originalAppUrl = process.env.NEXT_PUBLIC_APP_URL;

  afterEach(() => {
    if (originalAppUrl === undefined) {
      delete process.env.NEXT_PUBLIC_APP_URL;
    } else {
      process.env.NEXT_PUBLIC_APP_URL = originalAppUrl;
    }
  });

  it("defines exactly 3 high-intent dating app tool pages", () => {
    expect(APP_PAGE_SLUGS).toEqual([
      "hinge-opener-checker",
      "tinder-opener-checker",
      "bumble-opener-checker",
    ]);
    expect(APP_PAGES_LIST).toHaveLength(3);
  });

  it("keeps SERP titles under 60 chars with brand suffix and descriptions within 120–160 chars", () => {
    for (const page of APP_PAGES_LIST) {
      const fullTitle = `${page.metaTitle} | ${SITE_NAME}`;
      expect(fullTitle.length).toBeGreaterThanOrEqual(40);
      expect(fullTitle.length).toBeLessThanOrEqual(60);

      expect(page.metaDescription.length).toBeGreaterThanOrEqual(120);
      expect(page.metaDescription.length).toBeLessThanOrEqual(160);
    }
  });

  it("enforces unique FAQ questions and contrast examples across all pages (anti-doorway check)", () => {
    const seenQuestions = new Set(
      HOME_FAQ_ITEMS.map((item) => item.question.toLowerCase())
    );
    const seenStrongOpeners = new Set<string>();

    for (const page of APP_PAGES_LIST) {
      expect(page.rules).toHaveLength(3);
      expect(page.examples).toHaveLength(3);
      expect(page.faq).toHaveLength(4);

      for (const example of page.examples) {
        expect(example.weakScore).toBeLessThanOrEqual(3);
        expect(example.strongScore).toBeGreaterThanOrEqual(8);

        const normalizedStrong = example.strongOpener.toLowerCase();
        expect(seenStrongOpeners.has(normalizedStrong)).toBe(false);
        seenStrongOpeners.add(normalizedStrong);
      }

      for (const item of page.faq) {
        const normalizedQ = item.question.toLowerCase();
        expect(seenQuestions.has(normalizedQ)).toBe(false);
        seenQuestions.add(normalizedQ);
      }
    }
  });

  it("reflects Bumble's current 72-hour timer and anyone-messages-first rules", () => {
    const bumble = APP_PAGE_CONFIGS["bumble-opener-checker"];
    const combinedText = JSON.stringify(bumble);

    expect(combinedText).toContain("72-hour");
    expect(combinedText).toContain("one opening message");
    expect(combinedText.toLowerCase()).toContain("anyone");
  });

  it("maps Hinge, Tinder, and Bumble to dedicated paths and returns undefined for others", () => {
    expect(getAppPagePath("Hinge")).toBe("/hinge-opener-checker");
    expect(getAppPagePath("Tinder")).toBe("/tinder-opener-checker");
    expect(getAppPagePath("Bumble")).toBe("/bumble-opener-checker");
    expect(getAppPagePath("OkCupid")).toBeUndefined();
    expect(getAppPagePath("Other")).toBeUndefined();
    expect(getAppPageConfigByApp("Hinge")?.app).toBe("Hinge");
  });

  it("exposes all 3 app checker URLs in sitemap.xml with 0.9 priority", () => {
    process.env.NEXT_PUBLIC_APP_URL = "https://checkmyopener.com";

    const entries = sitemap();
    const urls = entries.map((entry) => entry.url);

    expect(urls).toContain("https://checkmyopener.com/hinge-opener-checker");
    expect(urls).toContain("https://checkmyopener.com/tinder-opener-checker");
    expect(urls).toContain("https://checkmyopener.com/bumble-opener-checker");

    const hingeEntry = entries.find(
      (entry) => entry.url === "https://checkmyopener.com/hinge-opener-checker"
    );
    expect(hingeEntry?.priority).toBe(0.9);
  });
});
