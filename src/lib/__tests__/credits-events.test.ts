import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  getLatestKnownCredits,
  seedKnownCredits,
  syncCreditsFromServer,
} from "@/lib/credits-events";

describe("@/lib/credits-events", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    seedKnownCredits(null);
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    seedKnownCredits(null);
    vi.restoreAllMocks();
  });

  it("skips /api/credits network call when Clerk getToken() resolves to null", async () => {
    const fetchMock = vi.fn<typeof fetch>();
    globalThis.fetch = fetchMock;

    const result = await syncCreditsFromServer(async () => null);

    expect(result).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("deduplicates concurrent calls and attaches Authorization Bearer token", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
      new Response(JSON.stringify({ credits: 42 }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    );
    globalThis.fetch = fetchMock;
    const getToken = vi.fn(async () => "fresh_clerk_jwt");

    const [resA, resB] = await Promise.all([
      syncCreditsFromServer(getToken),
      syncCreditsFromServer(getToken),
    ]);

    expect(resA).toBe(42);
    expect(resB).toBe(42);
    expect(getLatestKnownCredits()).toBe(42);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("/api/credits");
    const headers = new Headers(init?.headers);
    expect(headers.get("authorization")).toBe("Bearer fresh_clerk_jwt");
  });

  it("reuses SSR-seeded credits unless force: true is passed", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
      new Response(JSON.stringify({ credits: 39 }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    );
    globalThis.fetch = fetchMock;
    seedKnownCredits(42);

    const cached = await syncCreditsFromServer(async () => "jwt_1");
    expect(cached).toBe(42);
    expect(fetchMock).not.toHaveBeenCalled();

    const forced = await syncCreditsFromServer(async () => "jwt_2", {
      force: true,
    });
    expect(forced).toBe(39);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
