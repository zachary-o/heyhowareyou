import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { FULL_CONTEXT_COST, MAX_SCREENSHOT_BASE64_LENGTH } from "@/consts";
import { verifyRatingToken } from "@/lib/crypto";

const mocks = vi.hoisted(() => {
  const fingerprintStore = new Map<string, "ai" | "screenshot">();
  return {
    auth: vi.fn(),
    rpc: vi.fn(),
    from: vi.fn(),
    checkRateLimit: vi.fn(),
    generateOpenersWithAI: vi.fn(),
    fingerprintStore,
  };
});

vi.mock("@/lib/opener-fingerprint", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/opener-fingerprint")>();
  const mockClient = {
    get: async (key: string) => mocks.fingerprintStore.get(key) ?? null,
    set: async (key: string, value: string) => {
      if (value === "ai" || value === "screenshot") {
        mocks.fingerprintStore.set(key, value);
      }
      return "OK";
    },
  };

  return {
    ...actual,
    recordRestrictedOpenerFingerprints: (
      texts: readonly string[],
      kind: "ai" | "screenshot"
    ) =>
      actual.recordRestrictedOpenerFingerprints(texts, kind, {
        client: mockClient,
      }),
  };
});

vi.mock("@clerk/nextjs/server", () => ({
  auth: mocks.auth,
}));

vi.mock("@/lib/supabase-server", () => ({
  supabaseServer: {
    rpc: mocks.rpc,
    from: mocks.from,
  },
}));

vi.mock("@/lib/ratelimit", () => ({
  checkRateLimit: mocks.checkRateLimit,
}));

vi.mock("@/services/ai", () => ({
  generateOpenersWithAI: mocks.generateOpenersWithAI,
}));

import { POST as generatePost } from "@/app/api/generate/route";

const TEST_SIGNING_SECRET = "test-signing-secret-32-chars-minimum!";
const VALID_SCREENSHOT = {
  data: "SGVsbG8gd29ybGQ=",
  mimeType: "image/jpeg" as const,
};

function makeJsonRequest(body: unknown): NextRequest {
  return new NextRequest("http://localhost/api/generate", {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "content-type": "application/json" },
  });
}

describe("POST /api/generate", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.fingerprintStore.clear();
    process.env.RATING_SIGNING_SECRET = TEST_SIGNING_SECRET;
    mocks.auth.mockResolvedValue({ userId: "user_123" });
    mocks.checkRateLimit.mockResolvedValue({ allowed: true });
    mocks.rpc.mockResolvedValue({ data: 2, error: null });
  });

  it("returns 401 when unauthenticated without deducting credits", async () => {
    mocks.auth.mockResolvedValueOnce({ userId: null });
    const res = await generatePost(
      makeJsonRequest({ screenshots: [VALID_SCREENSHOT] })
    );

    expect(res.status).toBe(401);
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(mocks.generateOpenersWithAI).not.toHaveBeenCalled();
  });

  it("returns 400 when screenshots are missing or empty and 413 when oversized", async () => {
    const emptyRes = await generatePost(makeJsonRequest({ screenshots: [] }));
    expect(emptyRes.status).toBe(400);

    const largeRes = await generatePost(
      makeJsonRequest({
        screenshots: [
          {
            data: "A".repeat(MAX_SCREENSHOT_BASE64_LENGTH + 4),
            mimeType: "image/png",
          },
        ],
      })
    );
    expect(largeRes.status).toBe(413);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("deducts FULL_CONTEXT_COST, signs AI tokens, and records restricted AI fingerprints", async () => {
    mocks.generateOpenersWithAI.mockResolvedValueOnce({
      invalidScreenshot: false,
      variants: [
        "Does your golden retriever approve your matches first?",
        "Quick bet, loser of Rainbow Road buys the iced coffee",
      ],
      items: [
        {
          text: "Does your golden retriever approve your matches first?",
          score: 9,
          feedback: "Hooks into the dog photo with playful curiosity.",
        },
        {
          text: "Quick bet, loser of Rainbow Road buys the iced coffee",
          score: 8,
          feedback: "Connects their Mario Kart prompt with coffee.",
        },
      ],
    });

    const res = await generatePost(
      makeJsonRequest({
        app: "Hinge",
        screenshots: [VALID_SCREENSHOT],
      })
    );
    const body = (await res.json()) as {
      invalidScreenshot: boolean;
      variants: string[];
      items: Array<{
        text: string;
        score: number;
        feedback: string;
        ratingToken: string;
      }>;
    };

    expect(res.status).toBe(200);
    expect(body.invalidScreenshot).toBe(false);
    expect(body.items).toHaveLength(2);
    expect(mocks.rpc).toHaveBeenCalledWith("deduct_credits", {
      user_id: "user_123",
      amount: FULL_CONTEXT_COST,
    });
    expect(mocks.fingerprintStore.size).toBe(2);

    const first = body.items[0]!;
    const verified = await verifyRatingToken(
      first.ratingToken,
      {
        opener: first.text,
        score: first.score,
        feedback: first.feedback,
        source: "ai",
        hasScreenshots: true,
      },
      TEST_SIGNING_SECRET
    );
    expect(verified).toBe(true);
  });

  it("keeps FULL_CONTEXT_COST deducted when invalidScreenshot is returned and refunds on 502 upstream error", async () => {
    mocks.generateOpenersWithAI.mockResolvedValueOnce({
      invalidScreenshot: true,
      feedback: "That looks like a software website, not a dating profile.",
      variants: [],
      items: [],
    });

    const invalidRes = await generatePost(
      makeJsonRequest({ screenshots: [VALID_SCREENSHOT] })
    );
    const invalidBody = (await invalidRes.json()) as {
      invalidScreenshot: boolean;
      feedback: string;
      items: unknown[];
    };

    expect(invalidRes.status).toBe(200);
    expect(invalidBody.invalidScreenshot).toBe(true);
    expect(invalidBody.items).toHaveLength(0);
    expect(mocks.rpc).toHaveBeenCalledTimes(1);

    vi.clearAllMocks();
    mocks.auth.mockResolvedValue({ userId: "user_123" });
    mocks.checkRateLimit.mockResolvedValue({ allowed: true });
    mocks.rpc
      .mockResolvedValueOnce({ data: 2, error: null })
      .mockResolvedValueOnce({ data: 5, error: null });
    mocks.generateOpenersWithAI.mockRejectedValueOnce(new Error("Provider 502"));

    const errRes = await generatePost(
      makeJsonRequest({ screenshots: [VALID_SCREENSHOT] })
    );
    expect(errRes.status).toBe(502);
    expect(mocks.rpc).toHaveBeenNthCalledWith(1, "deduct_credits", {
      user_id: "user_123",
      amount: FULL_CONTEXT_COST,
    });
    expect(mocks.rpc).toHaveBeenNthCalledWith(2, "increment_user_credits", {
      user_id: "user_123",
      amount: FULL_CONTEXT_COST,
    });
  });
});
