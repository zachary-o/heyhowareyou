import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  SITE_NAME,
  buildPublicPageMetadata,
  isNonIndexableHost,
} from "@/lib/site";

const mockHeaders = vi.fn<() => Promise<Headers>>();

vi.mock("next/headers", () => ({
  headers: () => mockHeaders(),
}));

import robots from "@/app/robots";

describe("isNonIndexableHost", () => {
  it("flags workers.dev, pages.dev, and local hostnames as non-indexable", () => {
    expect(isNonIndexableHost("ratemyopener.zakhar-osetskyi.workers.dev")).toBe(
      true
    );
    expect(isNonIndexableHost("preview.ratemyopener.pages.dev")).toBe(true);
    expect(isNonIndexableHost("localhost:3000")).toBe(true);
    expect(isNonIndexableHost("sub.localhost:3000")).toBe(true);
    expect(isNonIndexableHost("127.0.0.1:8787")).toBe(true);
    expect(isNonIndexableHost("[::1]:3000")).toBe(true);
    expect(
      isNonIndexableHost("ratemyopener.zakhar-osetskyi.workers.dev, proxy.local")
    ).toBe(true);
  });

  it("allows production custom domains", () => {
    expect(isNonIndexableHost("checkmyopener.com")).toBe(false);
    expect(isNonIndexableHost("www.checkmyopener.com")).toBe(false);
    expect(isNonIndexableHost("checkmyopener.app:443")).toBe(false);
    expect(isNonIndexableHost("")).toBe(false);
    expect(isNonIndexableHost(null)).toBe(false);
  });
});

describe("robots()", () => {
  const originalAppUrl = process.env.NEXT_PUBLIC_APP_URL;

  beforeEach(() => {
    mockHeaders.mockReset();
  });

  afterEach(() => {
    if (originalAppUrl === undefined) {
      delete process.env.NEXT_PUBLIC_APP_URL;
    } else {
      process.env.NEXT_PUBLIC_APP_URL = originalAppUrl;
    }
  });

  it("disallows everything on *.workers.dev even when NEXT_PUBLIC_APP_URL is a custom domain", async () => {
    process.env.NEXT_PUBLIC_APP_URL = "https://checkmyopener.com";
    mockHeaders.mockResolvedValue(
      new Headers({ host: "ratemyopener.zakhar-osetskyi.workers.dev" })
    );

    const result = await robots();
    expect(result).toEqual({
      rules: {
        userAgent: "*",
        disallow: "/",
      },
    });
  });

  it("disallows everything on localhost", async () => {
    process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3000";
    mockHeaders.mockResolvedValue(new Headers({ host: "localhost:3000" }));

    const result = await robots();
    expect(result).toEqual({
      rules: {
        userAgent: "*",
        disallow: "/",
      },
    });
  });

  it("allows public pages and exposes sitemap on custom production domain", async () => {
    process.env.NEXT_PUBLIC_APP_URL = "https://checkmyopener.com";
    mockHeaders.mockResolvedValue(
      new Headers({ "x-forwarded-host": "checkmyopener.com" })
    );

    const result = await robots();
    expect(result).toEqual({
      rules: {
        userAgent: "*",
        allow: [
          "/",
          "/hinge-opener-checker",
          "/tinder-opener-checker",
          "/bumble-opener-checker",
          "/blog",
          "/pricing",
          "/tips",
          "/privacy",
          "/terms-and-conditions",
        ],
        disallow: ["/saved", "/explore", "/sign-in", "/api/"],
      },
      sitemap: "https://checkmyopener.com/sitemap.xml",
    });
  });

  it("omits sitemap if production host is served while NEXT_PUBLIC_APP_URL still points to workers.dev", async () => {
    process.env.NEXT_PUBLIC_APP_URL =
      "https://ratemyopener.zakhar-osetskyi.workers.dev";
    mockHeaders.mockResolvedValue(new Headers({ host: "checkmyopener.com" }));

    const result = await robots();
    expect(result.sitemap).toBeUndefined();
    expect(result.rules).toEqual({
      userAgent: "*",
      allow: [
        "/",
        "/hinge-opener-checker",
        "/tinder-opener-checker",
        "/bumble-opener-checker",
        "/blog",
        "/pricing",
        "/tips",
        "/privacy",
        "/terms-and-conditions",
      ],
      disallow: ["/saved", "/explore", "/sign-in", "/api/"],
    });
  });
});

describe("buildPublicPageMetadata", () => {
  it("builds canonical, OpenGraph, and Twitter metadata with brand template title", () => {
    const meta = buildPublicPageMetadata({
      title: "Pricing",
      description: "Pay per use Flames.",
      path: "/pricing",
    });

    expect(meta.title).toBe("Pricing");
    expect(meta.alternates).toEqual({ canonical: "/pricing" });
    expect(meta.openGraph).toEqual({
      title: `Pricing | ${SITE_NAME}`,
      description: "Pay per use Flames.",
      url: "/pricing",
      siteName: SITE_NAME,
      type: "website",
    });
    expect(meta.twitter).toEqual({
      card: "summary_large_image",
      title: `Pricing | ${SITE_NAME}`,
      description: "Pay per use Flames.",
    });
  });

  it("supports absolute titles without appending brand suffix", () => {
    const meta = buildPublicPageMetadata({
      title: "Check My Opener — AI Dating App Opener Checker & Improver",
      description: "Home description",
      path: "/",
      absoluteTitle: true,
    });

    expect(meta.title).toEqual({
      absolute: "Check My Opener — AI Dating App Opener Checker & Improver",
    });
    expect(meta.alternates).toEqual({ canonical: "/" });
    expect(meta.openGraph?.title).toBe(
      "Check My Opener — AI Dating App Opener Checker & Improver"
    );
    expect(meta.twitter?.title).toBe(
      "Check My Opener — AI Dating App Opener Checker & Improver"
    );
  });
});
