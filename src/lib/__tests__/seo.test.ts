import { afterEach, describe, expect, it } from "vitest";
import { FLAME_PACKS } from "@/consts";
import { APP_PAGE_CONFIGS } from "@/lib/app-pages";
import { type BlogPost, getBlogPostCheckerPath } from "@/lib/blog";
import {
  HOME_FAQ_ITEMS,
  buildAppPageJsonLd,
  buildBlogPostJsonLd,
  buildHomeJsonLd,
  serializeJsonLd,
} from "@/lib/seo";
import { SITE_NAME } from "@/lib/site";

describe("buildHomeJsonLd", () => {
  const originalAppUrl = process.env.NEXT_PUBLIC_APP_URL;

  afterEach(() => {
    if (originalAppUrl === undefined) {
      delete process.env.NEXT_PUBLIC_APP_URL;
    } else {
      process.env.NEXT_PUBLIC_APP_URL = originalAppUrl;
    }
  });

  it("produces WebSite, Organization, WebApplication, and FAQPage graph entries using configured site URL and packs", () => {
    process.env.NEXT_PUBLIC_APP_URL = "https://checkmyopener.com";

    const jsonLd = buildHomeJsonLd();
    expect(jsonLd["@context"]).toBe("https://schema.org");
    expect(jsonLd["@graph"]).toHaveLength(4);

    const [webSite, organization, webApp, faqPage] = jsonLd["@graph"];
    expect(webSite).toMatchObject({
      "@type": "WebSite",
      "@id": "https://checkmyopener.com/#website",
      name: SITE_NAME,
      url: "https://checkmyopener.com",
      publisher: { "@id": "https://checkmyopener.com/#organization" },
    });
    expect(organization).toMatchObject({
      "@type": "Organization",
      "@id": "https://checkmyopener.com/#organization",
      name: SITE_NAME,
      url: "https://checkmyopener.com",
      logo: {
        "@type": "ImageObject",
        url: "https://checkmyopener.com/icon-512.png",
        width: 512,
        height: 512,
      },
    });
    expect(webApp["@type"]).toBe("WebApplication");
    expect(webApp.name).toBe(SITE_NAME);
    expect(webApp.url).toBe("https://checkmyopener.com");
    expect(webApp.isAccessibleForFree).toBe(true);
    expect(webApp.offers).toHaveLength(1 + FLAME_PACKS.length);
    expect(webApp.offers?.[0]).toMatchObject({
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
    });
    expect(webApp.offers?.[1]).toMatchObject({
      "@type": "Offer",
      name: FLAME_PACKS[0].label,
      price: "3.99",
      priceCurrency: "USD",
      url: "https://checkmyopener.com/pricing",
    });

    expect(faqPage["@type"]).toBe("FAQPage");
    expect(faqPage.mainEntity).toHaveLength(HOME_FAQ_ITEMS.length);
    expect(
      HOME_FAQ_ITEMS.some(
        (item) =>
          item.answer.includes("no subscription") &&
          item.answer.includes("never expire")
      )
    ).toBe(true);
    expect(faqPage.mainEntity?.[0]).toEqual({
      "@type": "Question",
      name: HOME_FAQ_ITEMS[0].question,
      acceptedAnswer: {
        "@type": "Answer",
        text: HOME_FAQ_ITEMS[0].answer,
      },
    });
  });

  it("escapes < characters in serialized JSON-LD to prevent script tag breakout", () => {
    const serialized = serializeJsonLd({
      text: "</script><script>alert(1)</script>",
    });

    expect(serialized).not.toContain("<");
    expect(serialized).toContain("\\u003c/script>");
  });
});

describe("buildAppPageJsonLd", () => {
  const originalAppUrl = process.env.NEXT_PUBLIC_APP_URL;

  afterEach(() => {
    if (originalAppUrl === undefined) {
      delete process.env.NEXT_PUBLIC_APP_URL;
    } else {
      process.env.NEXT_PUBLIC_APP_URL = originalAppUrl;
    }
  });

  it("produces WebApplication, BreadcrumbList, and FAQPage entries for an app checker page", () => {
    process.env.NEXT_PUBLIC_APP_URL = "https://checkmyopener.com";
    const config = APP_PAGE_CONFIGS["bumble-opener-checker"];

    const jsonLd = buildAppPageJsonLd(config);
    expect(jsonLd["@context"]).toBe("https://schema.org");
    expect(jsonLd["@graph"]).toHaveLength(3);

    const [webApp, breadcrumbs, faqPage] = jsonLd["@graph"];
    expect(webApp["@type"]).toBe("WebApplication");
    expect(webApp.name).toBe(`${config.heading} — ${SITE_NAME}`);
    expect(webApp.url).toBe("https://checkmyopener.com/bumble-opener-checker");
    expect(webApp.featureList).toEqual([...config.featureList]);
    expect(webApp.offers).toHaveLength(1 + FLAME_PACKS.length);
    expect(webApp.offers?.[0]).toMatchObject({
      "@type": "Offer",
      name: "Free Bumble Opener Rating",
      price: "0",
      url: "https://checkmyopener.com/bumble-opener-checker",
    });

    expect(breadcrumbs["@type"]).toBe("BreadcrumbList");
    expect(breadcrumbs.itemListElement).toEqual([
      {
        "@type": "ListItem",
        position: 1,
        name: SITE_NAME,
        item: "https://checkmyopener.com",
      },
      {
        "@type": "ListItem",
        position: 2,
        name: config.heading,
        item: "https://checkmyopener.com/bumble-opener-checker",
      },
    ]);

    expect(faqPage["@type"]).toBe("FAQPage");
    expect(faqPage.mainEntity).toHaveLength(config.faq.length);
    expect(faqPage.mainEntity?.[0]).toEqual({
      "@type": "Question",
      name: config.faq[0].question,
      acceptedAnswer: {
        "@type": "Answer",
        text: config.faq[0].answer,
      },
    });
  });
});

describe("buildBlogPostJsonLd & getBlogPostCheckerPath", () => {
  const originalAppUrl = process.env.NEXT_PUBLIC_APP_URL;

  const samplePost: BlogPost = {
    slug: "what-to-say-instead-of-hey-on-tinder",
    metaTitle: 'What to Say Instead of "Hey" on Tinder',
    metaDescription:
      "12 Tinder openers scored from 2/10 to 9/10 with honest breakdowns.",
    title: 'What to Say Instead of "Hey" on Tinder: 12 Openers Scored',
    excerpt: "Stop sending bare greetings that sink in the match queue.",
    publishedAt: "2026-12-25",
    updatedAt: "2026-12-25",
    readingTimeMinutes: 5,
    categoryLabel: "Tinder Guide",
    appTag: "Tinder",
    relatedAppSlug: "tinder-opener-checker",
    midCta: {
      heading: "Test your draft before you send it",
      description: "Get a free 1–10 Tinder score in seconds.",
      buttonLabel: "Check your Tinder opener →",
    },
    endCta: {
      heading: "Ready to send a 9/10 first message?",
      description: "Paste your Tinder opener for instant feedback.",
      buttonLabel: "Open Tinder Opener Checker →",
    },
    sections: [
      {
        id: "why-hey-stalls",
        heading: 'Why "Hey" Stalls Out',
        paragraphs: ["It puts all the conversational effort on your match."],
      },
    ],
  };

  afterEach(() => {
    if (originalAppUrl === undefined) {
      delete process.env.NEXT_PUBLIC_APP_URL;
    } else {
      process.env.NEXT_PUBLIC_APP_URL = originalAppUrl;
    }
  });

  it("builds Article and 3-level BreadcrumbList JSON-LD for a blog post", () => {
    process.env.NEXT_PUBLIC_APP_URL = "https://checkmyopener.com";

    const jsonLd = buildBlogPostJsonLd(samplePost);
    expect(jsonLd["@context"]).toBe("https://schema.org");
    expect(jsonLd["@graph"]).toHaveLength(2);

    const [article, breadcrumbs] = jsonLd["@graph"];
    expect(article).toMatchObject({
      "@type": "Article",
      headline: samplePost.title,
      description: samplePost.metaDescription,
      url: "https://checkmyopener.com/blog/what-to-say-instead-of-hey-on-tinder",
      image: "https://checkmyopener.com/opengraph-image",
      datePublished: "2026-12-25",
      dateModified: "2026-12-25",
    });

    expect(breadcrumbs).toEqual({
      "@type": "BreadcrumbList",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: SITE_NAME,
          item: "https://checkmyopener.com",
        },
        {
          "@type": "ListItem",
          position: 2,
          name: "Blog",
          item: "https://checkmyopener.com/blog",
        },
        {
          "@type": "ListItem",
          position: 3,
          name: samplePost.title,
          item: "https://checkmyopener.com/blog/what-to-say-instead-of-hey-on-tinder",
        },
      ],
    });
  });

  it("includes FAQPage in @graph only when post.faq is non-empty and resolves checker CTA paths", () => {
    const withFaq = buildBlogPostJsonLd({
      ...samplePost,
      faq: [
        {
          question: "Does timing matter on Tinder?",
          answer: "Yes — message while the match is still fresh.",
        },
      ],
    });
    expect(withFaq["@graph"]).toHaveLength(3);
    expect(withFaq["@graph"][2]?.["@type"]).toBe("FAQPage");

    expect(getBlogPostCheckerPath(samplePost)).toBe("/tinder-opener-checker");
    expect(getBlogPostCheckerPath({ relatedAppSlug: undefined })).toBe("/");
  });
});
