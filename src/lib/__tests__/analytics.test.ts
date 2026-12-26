import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  _resetAnonymousSessionIdForTests,
  flushPageleave,
  generateUuidV7,
  resumeActivePageOnVisible,
  trackEvent,
  trackPageview,
  trackServerEvent,
  updateActivePageScroll,
} from "@/lib/analytics";

const UUID_V7_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe("@/lib/analytics", () => {
  const originalKey = process.env.NEXT_PUBLIC_POSTHOG_KEY;
  const originalHost = process.env.NEXT_PUBLIC_POSTHOG_HOST;
  const originalWindow = globalThis.window;
  const originalDocument = globalThis.document;
  const originalNavigator = globalThis.navigator;
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    delete process.env.NEXT_PUBLIC_POSTHOG_KEY;
    delete process.env.NEXT_PUBLIC_POSTHOG_HOST;
    _resetAnonymousSessionIdForTests();
  });

  afterEach(() => {
    vi.useRealTimers();

    if (originalKey === undefined) delete process.env.NEXT_PUBLIC_POSTHOG_KEY;
    else process.env.NEXT_PUBLIC_POSTHOG_KEY = originalKey;

    if (originalHost === undefined) delete process.env.NEXT_PUBLIC_POSTHOG_HOST;
    else process.env.NEXT_PUBLIC_POSTHOG_HOST = originalHost;

    Object.defineProperty(globalThis, "window", {
      value: originalWindow,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, "document", {
      value: originalDocument,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, "navigator", {
      value: originalNavigator,
      configurable: true,
      writable: true,
    });
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("generates RFC 9562 compliant UUIDv7 values with embedded millisecond timestamps", () => {
    const fixedTs = 1_735_224_000_123;
    const id = generateUuidV7(fixedTs);

    expect(id).toMatch(UUID_V7_REGEX);

    const timestampHex = id.replace(/-/g, "").slice(0, 12);
    expect(parseInt(timestampHex, 16)).toBe(fixedTs);
  });

  it("does nothing on client or server when NEXT_PUBLIC_POSTHOG_KEY is unset", async () => {
    const fetchMock = vi.fn();
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    Object.defineProperty(globalThis, "window", {
      value: {
        location: {
          href: "https://checkmyopener.com/",
          origin: "https://checkmyopener.com",
          pathname: "/",
          host: "checkmyopener.com",
          search: "",
        },
      },
      configurable: true,
      writable: true,
    });

    trackEvent("rate_submitted", { mode: "basic" });
    await trackServerEvent("purchase_completed", "user_123", {
      item: "flames_35",
    });

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends cookieless client event via /api/pulse with UUIDv7 session, proxy host, and UTM params", () => {
    process.env.NEXT_PUBLIC_POSTHOG_KEY = "phc_test_key";
    process.env.NEXT_PUBLIC_POSTHOG_HOST = "https://eu.i.posthog.com/";

    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(null, { status: 204 }));
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    Object.defineProperty(globalThis, "window", {
      value: {
        innerWidth: 390,
        innerHeight: 844,
        screen: { width: 390, height: 844 },
        location: {
          href: "https://checkmyopener.com/?utm_source=google&utm_medium=organic",
          pathname: "/",
          host: "checkmyopener.com",
          search: "?utm_source=google&utm_medium=organic",
        },
      },
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, "document", {
      value: { referrer: "https://www.google.com/" },
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, "navigator", {
      value: {
        userAgent:
          "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
      },
      configurable: true,
      writable: true,
    });

    trackEvent("rate_submitted", {
      mode: "basic",
      app: undefined,
      screenshot_count: 0,
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/pulse");
    expect(init.method).toBe("POST");
    expect(init.keepalive).toBe(true);

    const body = JSON.parse(init.body as string) as {
      api_key?: string;
      event: string;
      distinct_id: string;
      properties: Record<string, unknown>;
    };
    expect(body.api_key).toBeUndefined();
    expect(body.event).toBe("rate_submitted");
    expect(body.distinct_id).toMatch(/^anon_/);
    expect(body.properties.$session_id).toMatch(UUID_V7_REGEX);
    expect(body.properties.$window_id).toMatch(UUID_V7_REGEX);
    expect(body.properties).toMatchObject({
      $lib: "web",
      $lib_custom_api_host: "https://checkmyopener.com/api/pulse",
      $current_url:
        "https://checkmyopener.com/?utm_source=google&utm_medium=organic",
      $pathname: "/",
      $host: "checkmyopener.com",
      $referrer: "https://www.google.com/",
      $referring_domain: "www.google.com",
      utm_source: "google",
      utm_medium: "organic",
      $viewport_width: 390,
      $viewport_height: 844,
      $device_type: "Mobile",
      $os: "iOS",
      $browser: "Mobile Safari",
      $process_person_profile: false,
      mode: "basic",
      screenshot_count: 0,
    });
    expect("app" in body.properties).toBe(false);
  });

  it("tracks time on page and scroll depth across SPA navigation and tab hide", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-26T12:00:00.000Z"));

    process.env.NEXT_PUBLIC_POSTHOG_KEY = "phc_test_key";
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(null, { status: 204 }));
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const beaconMock = vi.fn().mockReturnValue(true);
    Object.defineProperty(globalThis, "navigator", {
      value: { sendBeacon: beaconMock, userAgent: "" },
      configurable: true,
      writable: true,
    });

    const mockWindow = {
      scrollY: 0,
      innerHeight: 500,
      location: {
        href: "https://checkmyopener.com/",
        origin: "https://checkmyopener.com",
        pathname: "/",
        host: "checkmyopener.com",
        search: "",
      },
    };
    Object.defineProperty(globalThis, "window", {
      value: mockWindow,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, "document", {
      value: {
        referrer: "",
        body: { scrollHeight: 1500, offsetHeight: 1500 },
        documentElement: {
          scrollHeight: 1500,
          offsetHeight: 1500,
          clientHeight: 500,
        },
      },
      configurable: true,
      writable: true,
    });

    // 1. Initial landing on "/"
    trackPageview();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const firstPageview = JSON.parse(
      (fetchMock.mock.calls[0] as [string, RequestInit])[1].body as string
    );
    expect(firstPageview.event).toBe("$pageview");
    expect(firstPageview.properties.$pageview_id).toMatch(UUID_V7_REGEX);

    // 2. User reads for 14.25s and scrolls 750px out of 1000px scrollable (75%), then scrolls up slightly to 500px
    mockWindow.scrollY = 750;
    updateActivePageScroll();
    mockWindow.scrollY = 500;
    updateActivePageScroll();
    vi.advanceTimersByTime(14_250);

    // 3. SPA transition to "/pricing"
    mockWindow.scrollY = 0;
    mockWindow.location = {
      href: "https://checkmyopener.com/pricing",
      origin: "https://checkmyopener.com",
      pathname: "/pricing",
      host: "checkmyopener.com",
      search: "",
    };
    trackPageview();

    expect(fetchMock).toHaveBeenCalledTimes(3);
    const pageleaveBody = JSON.parse(
      (fetchMock.mock.calls[1] as [string, RequestInit])[1].body as string
    );
    const pricingPageviewBody = JSON.parse(
      (fetchMock.mock.calls[2] as [string, RequestInit])[1].body as string
    );

    expect(pageleaveBody.event).toBe("$pageleave");
    expect(pageleaveBody.properties).toMatchObject({
      $pathname: "/",
      $prev_pageview_pathname: "/",
      $prev_pageview_duration: 14.25,
      $prev_pageview_max_scroll: 750,
      $prev_pageview_max_scroll_percentage: 0.75,
      $prev_pageview_last_scroll: 500,
      $prev_pageview_last_scroll_percentage: 0.5,
      $prev_pageview_max_content: 1250,
      $prev_pageview_max_content_percentage: 0.8333,
    });
    expect(pricingPageviewBody.event).toBe("$pageview");
    expect(pricingPageviewBody.properties.$pathname).toBe("/pricing");
    expect(pricingPageviewBody.properties.$prev_pageview_pathname).toBe("/");

    // 4. User stays 8s on /pricing, hides tab for 5 minutes, returns for 3s, and closes tab
    vi.advanceTimersByTime(8_000);
    flushPageleave(true);
    flushPageleave(true); // duplicate pagehide right after visibilitychange must not double-fire
    expect(beaconMock).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(5 * 60 * 1000);
    resumeActivePageOnVisible();
    vi.advanceTimersByTime(3_000);
    flushPageleave(true);
    expect(beaconMock).toHaveBeenCalledTimes(2);
  });

  it("uses authenticated distinctId and enables person profile when signed in", () => {
    process.env.NEXT_PUBLIC_POSTHOG_KEY = "phc_test_key";
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(null, { status: 204 }));
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    Object.defineProperty(globalThis, "window", {
      value: {
        location: {
          href: "https://checkmyopener.com/pricing",
          pathname: "/pricing",
          host: "checkmyopener.com",
          search: "",
        },
      },
      configurable: true,
      writable: true,
    });

    trackEvent(
      "checkout_started",
      { item: "flames_35", source: "pricing_page" },
      "user_clerk_42"
    );

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const body = JSON.parse(init.body as string) as {
      distinct_id: string;
      properties: Record<string, unknown>;
    };
    expect(body.distinct_id).toBe("user_clerk_42");
    expect(body.properties.$process_person_profile).toBe(true);
    expect(body.properties.item).toBe("flames_35");
  });

  it("sends server-side purchase_completed event with $geoip_disable and fails silently on network errors", async () => {
    process.env.NEXT_PUBLIC_POSTHOG_KEY = "phc_live_key";
    process.env.NEXT_PUBLIC_POSTHOG_HOST = "https://us.i.posthog.com";

    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(null, { status: 200 }));
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    await trackServerEvent("purchase_completed", "user_abc", {
      item: "flames_15",
      flames: 15,
      transaction_id: "txn_1",
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://us.i.posthog.com/capture/");
    expect(JSON.parse(init.body as string)).toEqual({
      api_key: "phc_live_key",
      event: "purchase_completed",
      distinct_id: "user_abc",
      properties: {
        $process_person_profile: true,
        $geoip_disable: true,
        item: "flames_15",
        flames: 15,
        transaction_id: "txn_1",
      },
    });

    fetchMock.mockRejectedValueOnce(new Error("Network down"));
    await expect(
      trackServerEvent("purchase_completed", "user_abc", { item: "top_openers" })
    ).resolves.toBeUndefined();
  });
});
