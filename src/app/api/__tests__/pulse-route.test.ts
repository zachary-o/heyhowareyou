import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/pulse/route";

describe("POST /api/pulse", () => {
  const originalKey = process.env.NEXT_PUBLIC_POSTHOG_KEY;
  const originalHost = process.env.NEXT_PUBLIC_POSTHOG_HOST;
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    process.env.NEXT_PUBLIC_POSTHOG_KEY = "phc_server_key";
    process.env.NEXT_PUBLIC_POSTHOG_HOST = "https://eu.i.posthog.com";
  });

  afterEach(() => {
    if (originalKey === undefined) delete process.env.NEXT_PUBLIC_POSTHOG_KEY;
    else process.env.NEXT_PUBLIC_POSTHOG_KEY = originalKey;

    if (originalHost === undefined) delete process.env.NEXT_PUBLIC_POSTHOG_HOST;
    else process.env.NEXT_PUBLIC_POSTHOG_HOST = originalHost;

    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("forwards event to PostHog with server api_key, CF-Connecting-IP GeoIP, and User-Agent", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(null, { status: 200 }));
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const req = new NextRequest("https://checkmyopener.com/api/pulse", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "cf-connecting-ip": "185.199.108.42",
        "user-agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)",
      },
      body: JSON.stringify({
        api_key: "phc_attacker_spoofed_key",
        event: "$pageview",
        distinct_id: "anon_0194036e-6c00-7000-8000-000000000001",
        properties: {
          $pathname: "/pricing",
          $session_id: "0194036e-6c00-7000-8000-000000000002",
        },
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(204);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://eu.i.posthog.com/capture/");
    expect(init.headers).toMatchObject({
      "Content-Type": "application/json",
      "X-Forwarded-For": "185.199.108.42",
      "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)",
    });

    const forwardedBody = JSON.parse(init.body as string) as {
      api_key: string;
      event: string;
      distinct_id: string;
      properties: Record<string, unknown>;
    };
    expect(forwardedBody.api_key).toBe("phc_server_key");
    expect(forwardedBody.event).toBe("$pageview");
    expect(forwardedBody.properties.$ip).toBe("185.199.108.42");
    expect(forwardedBody.properties.$raw_user_agent).toBe(
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)"
    );
    expect(forwardedBody.properties.$pathname).toBe("/pricing");
  });

  it("rejects invalid JSON or missing required fields with 400", async () => {
    const fetchMock = vi.fn();
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const badReq = new NextRequest("https://checkmyopener.com/api/pulse", {
      method: "POST",
      body: JSON.stringify({ event: "", distinct_id: "" }),
    });

    const res = await POST(badReq);
    expect(res.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("silently drops bot and link-scanner requests with 204 without forwarding to PostHog", async () => {
    const fetchMock = vi.fn();
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const botUaReq = new NextRequest("https://checkmyopener.com/api/pulse", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "user-agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.6422.60 Safari/537.36 Edge/12.246",
      },
      body: JSON.stringify({
        event: "$pageview",
        distinct_id: "anon_bot_1",
        properties: { $pathname: "/explore" },
      }),
    });

    const metaScannerReq = new NextRequest(
      "https://checkmyopener.com/api/pulse",
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "user-agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/144.0.0.0 Safari/537.36",
        },
        body: JSON.stringify({
          event: "$pageview",
          distinct_id: "anon_meta_scanner",
          properties: {
            $pathname: "/",
            $screen_width: 2000,
            $screen_height: 2000,
            $viewport_width: 1050,
            $viewport_height: 1893,
          },
        }),
      }
    );

    const res1 = await POST(botUaReq);
    const res2 = await POST(metaScannerReq);
    expect(res1.status).toBe(204);
    expect(res2.status).toBe(204);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
