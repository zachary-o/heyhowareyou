import {
  EARN_BACK_THRESHOLD,
  FLAME_PACKS,
  FULL_CONTEXT_COST,
  IMPROVE_COST,
  INITIAL_CREDITS,
  MAX_SCREENSHOTS,
  MIN_PUBLIC_SCORE,
} from "@/consts";
import type { AppPageConfig } from "@/lib/app-pages";
import type { BlogPost } from "@/lib/blog";
import { SITE_DESCRIPTION, SITE_NAME, getSiteUrl } from "@/lib/site";

export type FaqItem = {
  question: string;
  answer: string;
};

export const HOME_FAQ_ITEMS: readonly FaqItem[] = [
  {
    question: `Why use ${SITE_NAME} instead of asking ChatGPT?`,
    answer: `General chatbots are trained to be polite and agreeable, so they flatter weak drafts and suggest multi-question interview homework that stalls out on dating apps. ${SITE_NAME} is built specifically on proven high-reply openers, behavioral dating research (cognitive ease, playful polarity, and role-reversal), visual hook extraction from profile screenshots, and app-specific mechanics for Tinder, Hinge, and Bumble.`,
  },
  {
    question: `How does ${SITE_NAME} work?`,
    answer: `Paste your dating app first message to get an instant, free 1–10 score and honest AI feedback. For deeper advice, switch to screenshot mode to upload up to ${MAX_SCREENSHOTS} profile screenshots, or generate 2–3 tailored rewrites.`,
  },
  {
    question: "Which dating apps does it support?",
    answer: `${SITE_NAME} works for Tinder, Hinge, Bumble, OkCupid, and any other dating app. In Full Context mode, the AI adapts its feedback and rewrites to the vibe of the app you choose.`,
  },
  {
    question: `Is ${SITE_NAME} free to use?`,
    answer: `Yes. Basic text rating is free with no account required. Creating a free account gives you ${INITIAL_CREDITS} bonus Flames to try Full Context screenshot analysis (${FULL_CONTEXT_COST} Flames) and AI Improve rewrites (${IMPROVE_COST} Flames). Need more later? Flame packs are a one-time purchase with no subscription, and your Flames never expire.`,
  },
  {
    question: "Are my profile screenshots stored or shared?",
    answer:
      "No. Screenshots are compressed in your browser, used only to generate your rating or rewrites, and are never stored on our servers or shared publicly.",
  },
  {
    question: `What makes a dating opener score ${MIN_PUBLIC_SCORE}/10 or higher?`,
    answer:
      'Strong openers feel natural rather than scripted, reference something specific from your match\'s profile, and make it easy and fun to reply, with no generic "hey" or overused pickup lines.',
  },
  {
    question: "How does Publish & Earn work?",
    answer: `When your own original opener (checked without profile screenshots) scores ${MIN_PUBLIC_SCORE}/10 or higher, you can publish it to Top Openers and earn 1 bonus Flame for every ${EARN_BACK_THRESHOLD} unique bookmarks from other members. AI-generated rewrites and screenshot-based checks save privately to your personal library.`,
  },
];

function parseUsdPrice(price: string): string {
  return price.replace(/[^0-9.]/g, "");
}

function buildPaidOffers(siteUrl: string) {
  return FLAME_PACKS.map((pack) => ({
    "@type": "Offer",
    name: pack.label,
    price: parseUsdPrice(pack.price),
    priceCurrency: "USD",
    url: `${siteUrl}/pricing`,
    availability: "https://schema.org/InStock",
  }));
}

function buildFaqMainEntity(items: readonly FaqItem[]) {
  return items.map((item) => ({
    "@type": "Question",
    name: item.question,
    acceptedAnswer: {
      "@type": "Answer",
      text: item.answer,
    },
  }));
}

export function buildHomeJsonLd() {
  const siteUrl = getSiteUrl();
  const logoUrl = `${siteUrl}/icon-512.png`;

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${siteUrl}/#website`,
        name: SITE_NAME,
        url: siteUrl,
        description: SITE_DESCRIPTION,
        publisher: {
          "@id": `${siteUrl}/#organization`,
        },
      },
      {
        "@type": "Organization",
        "@id": `${siteUrl}/#organization`,
        name: SITE_NAME,
        url: siteUrl,
        logo: {
          "@type": "ImageObject",
          url: logoUrl,
          width: 512,
          height: 512,
        },
      },
      {
        "@type": "WebApplication",
        name: SITE_NAME,
        url: siteUrl,
        description: SITE_DESCRIPTION,
        applicationCategory: "LifestyleApplication",
        operatingSystem: "Any",
        browserRequirements: "Requires JavaScript",
        isAccessibleForFree: true,
        offers: [
          {
            "@type": "Offer",
            name: "Basic Text Opener Rating",
            price: "0",
            priceCurrency: "USD",
            url: siteUrl,
            availability: "https://schema.org/InStock",
          },
          ...buildPaidOffers(siteUrl),
        ],
      },
      {
        "@type": "FAQPage",
        mainEntity: buildFaqMainEntity(HOME_FAQ_ITEMS),
      },
    ],
  };
}

export function buildAppPageJsonLd(config: AppPageConfig) {
  const siteUrl = getSiteUrl();
  const pageUrl = `${siteUrl}${config.path}`;

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebApplication",
        name: `${config.heading} — ${SITE_NAME}`,
        url: pageUrl,
        description: config.metaDescription,
        applicationCategory: "LifestyleApplication",
        operatingSystem: "Any",
        browserRequirements: "Requires JavaScript",
        isAccessibleForFree: true,
        featureList: [...config.featureList],
        offers: [
          {
            "@type": "Offer",
            name: `Free ${config.app} Opener Rating`,
            price: "0",
            priceCurrency: "USD",
            url: pageUrl,
            availability: "https://schema.org/InStock",
          },
          ...buildPaidOffers(siteUrl),
        ],
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: SITE_NAME,
            item: siteUrl,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: config.heading,
            item: pageUrl,
          },
        ],
      },
      {
        "@type": "FAQPage",
        mainEntity: buildFaqMainEntity(config.faq),
      },
    ],
  };
}

export function buildBlogPostJsonLd(post: BlogPost) {
  const siteUrl = getSiteUrl();
  const pageUrl = `${siteUrl}/blog/${post.slug}`;

  const graph: Record<string, unknown>[] = [
    {
      "@type": "Article",
      headline: post.title,
      description: post.metaDescription,
      url: pageUrl,
      image: `${siteUrl}/opengraph-image`,
      datePublished: post.publishedAt,
      dateModified: post.updatedAt,
      isAccessibleForFree: true,
      mainEntityOfPage: {
        "@type": "WebPage",
        "@id": pageUrl,
      },
      author: {
        "@type": "Organization",
        name: SITE_NAME,
        url: siteUrl,
      },
      publisher: {
        "@type": "Organization",
        name: SITE_NAME,
        url: siteUrl,
        logo: {
          "@type": "ImageObject",
          url: `${siteUrl}/icon-512.png`,
          width: 512,
          height: 512,
        },
      },
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: SITE_NAME,
          item: siteUrl,
        },
        {
          "@type": "ListItem",
          position: 2,
          name: "Blog",
          item: `${siteUrl}/blog`,
        },
        {
          "@type": "ListItem",
          position: 3,
          name: post.title,
          item: pageUrl,
        },
      ],
    },
  ];

  if (post.faq && post.faq.length > 0) {
    graph.push({
      "@type": "FAQPage",
      mainEntity: buildFaqMainEntity(post.faq),
    });
  }

  return {
    "@context": "https://schema.org",
    "@graph": graph,
  };
}

/**
 * Safely serializes JSON-LD for inline <script type="application/ld+json">.
 */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
