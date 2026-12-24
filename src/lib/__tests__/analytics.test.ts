import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  _resetAnonymousSessionIdForTests,
  trackEvent,
  trackServerEvent,
} from "@/lib/analytics";

describe("@/lib/analytics", () => {
  const originalKey = process.env.NEXT_PUBLIC_POSTHOG_KEY;
  const originalHost = process.env.NEXT_PUBLIC_POSTHOG_HOST;
  const originalWindow = globalThis.window;
  const originalDocument = globalThis.document;
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    delete process.env.NEXT_PUBLIC_POSTHOG_KEY;
    delete process.env.NEXT_PUBLIC_POSTHOG_HOST;
    _resetAnonymousSessionIdForTests();
  });

  afterEach(() => {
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
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("does nothing on client or server when NEXT_PUBLIC_POSTHOG_KEY is unset", async () => {
    const fetchMock = vi.fn();
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    Object.defineProperty(globalThis, "window", {
      value: {
        location: {
          href: "https://checkmyopener.com/",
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

  it("sends cookieless anonymous client event with UTM params and strips undefined values", () => {
    process.env.NEXT_PUBLIC_POSTHOG_KEY = "phc_test_key";
    process.env.NEXT_PUBLIC_POSTHOG_HOST = "https://eu.i.posthog.com/";

    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 200 }));
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    Object.defineProperty(globalThis, "window", {
      value: {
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

    trackEvent("rate_submitted", {
      mode: "basic",
      app: undefined,
      screenshot_count: 0,
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://eu.i.posthog.com/capture/");
    expect(init.method).toBe("POST");
    expect(init.keepalive).toBe(true);

    const body = JSON.parse(init.body as string) as {
      api_key: string;
      event: string;
      distinct_id: string;
      properties: Record<string, unknown>;
    };
    expect(body.api_key).toBe("phc_test_key");
    expect(body.event).toBe("rate_submitted");
    expect(body.distinct_id).toMatch(/^anon_/);
    expect(body.properties).toMatchObject({
      $current_url:
        "https://checkmyopener.com/?utm_source=google&utm_medium=organic",
      $pathname: "/",
      $host: "checkmyopener.com",
      $referrer: "https://www.google.com/",
      utm_source: "google",
      utm_medium: "organic",
      $process_person_profile: false,
      mode: "basic",
      screenshot_count: 0,
    });
    expect("app" in body.properties).toBe(false);
  });

  it("uses authenticated distinctId and enables person profile when signed in", () => {
    process.env.NEXT_PUBLIC_POSTHOG_KEY = "phc_test_key";
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 200 }));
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

  it("sends server-side purchase_completed event and fails silently on network errors", async () => {
    process.env.NEXT_PUBLIC_POSTHOG_KEY = "phc_live_key";
    process.env.NEXT_PUBLIC_POSTHOG_HOST = "https://us.i.posthog.com";

    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 200 }));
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
