import { afterEach, describe, expect, it } from "vitest";
import { FLAME_PACKS } from "@/consts";
import { HOME_FAQ_ITEMS, buildHomeJsonLd, serializeJsonLd } from "@/lib/seo";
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

  it("produces WebApplication and FAQPage graph entries using configured site URL and packs", () => {
    process.env.NEXT_PUBLIC_APP_URL = "https://checkmyopener.com";

    const jsonLd = buildHomeJsonLd();
    expect(jsonLd["@context"]).toBe("https://schema.org");
    expect(jsonLd["@graph"]).toHaveLength(2);

    const [webApp, faqPage] = jsonLd["@graph"];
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
