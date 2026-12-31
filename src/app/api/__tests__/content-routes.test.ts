import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  FULL_CONTEXT_COST,
  IMPROVE_COST,
  INITIAL_CREDITS,
  MAX_OPENER_LENGTH,
  MAX_SCREENSHOT_BASE64_LENGTH,
} from "@/consts";
import { signRatingToken, verifyRatingToken } from "@/lib/crypto";

const mocks = vi.hoisted(() => {
  const fingerprintStore = new Map<string, "ai" | "screenshot">();
  return {
    auth: vi.fn(),
    rpc: vi.fn(),
    from: vi.fn(),
    checkRateLimit: vi.fn(),
    getClientIp: vi.fn(),
    rateOpenerWithAI: vi.fn(),
    improveOpenerWithAI: vi.fn(),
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
    getRestrictedOpenerFingerprint: (text: string) =>
      actual.getRestrictedOpenerFingerprint(text, { client: mockClient }),
    recordRestrictedOpenerFingerprint: (
      text: string,
      kind: "ai" | "screenshot"
    ) =>
      actual.recordRestrictedOpenerFingerprint(text, kind, {
        client: mockClient,
      }),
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
  getClientIp: mocks.getClientIp,
}));

vi.mock("@/services/ai", () => ({
  rateOpenerWithAI: mocks.rateOpenerWithAI,
  improveOpenerWithAI: mocks.improveOpenerWithAI,
}));

import { POST as bookmarkPost, DELETE as bookmarkDelete } from "@/app/api/bookmark/route";
import { GET as creditsGet } from "@/app/api/credits/route";
import { POST as improvePost } from "@/app/api/improve/route";
import { DELETE as openerDelete, PATCH as openerPatch } from "@/app/api/opener/route";
import { POST as ratePost } from "@/app/api/rate/route";
import { POST as savePost } from "@/app/api/save/route";

const TEST_SIGNING_SECRET = "test-signing-secret-32-chars-minimum!";
const VALID_UUID = "550e8400-e29b-41d4-a716-446655440000";
const VALID_BASE64 = "SGVsbG8gd29ybGQ=";
const VALID_SCREENSHOT = {
  data: VALID_BASE64,
  mimeType: "image/jpeg" as const,
};

type OpenerRow = {
  id: string;
  user_id: string;
  text: string;
  normalized_text?: string;
  score: number;
  feedback: string;
  is_public: boolean;
  source?: "user" | "ai";
  has_screenshots?: boolean;
};

type UserRow = {
  id: string;
  credits: number;
  is_premium: boolean;
};

type SupabaseRecorder = {
  rows: OpenerRow[];
  users: UserRow[];
  upsertCalls: Array<{ table: string; values: unknown; options?: unknown }>;
  insertCalls: Array<{ table: string; values: unknown }>;
  updateCalls: Array<{
    table: string;
    values: Record<string, unknown>;
    filters: Record<string, unknown>;
  }>;
  deleteCalls: Array<{
    table: string;
    filters: Record<string, unknown>;
  }>;
};

type SetupSupabaseOptions = {
  deleteError?: { code?: string; message: string } | null;
  initialUsers?: UserRow[];
};

function setupSupabaseTables(
  initialOpeners: OpenerRow[] = [],
  options: SetupSupabaseOptions = {}
): SupabaseRecorder {
  const recorder: SupabaseRecorder = {
    rows: initialOpeners.map((row) => ({ ...row })),
    users: (options.initialUsers ?? [{ id: "user_123", credits: 0, is_premium: false }]).map(
      (u) => ({ ...u })
    ),
    upsertCalls: [],
    insertCalls: [],
    updateCalls: [],
    deleteCalls: [],
  };

  mocks.from.mockImplementation((table: string) => {
    let mode: "select" | "insert" | "update" | "upsert" | "delete" | null = null;
    let payload: unknown = null;
    let upsertOptions: unknown = undefined;
    const filters: Record<string, unknown> = {};

    const matchRows = () =>
      recorder.rows.filter((row) =>
        Object.entries(filters).every(
          ([key, value]) => row[key as keyof OpenerRow] === value
        )
      );

    const execute = (cardinality: "many" | "single" | "maybeSingle") => {
      if (table === "users" && mode === "upsert") {
        recorder.upsertCalls.push({
          table,
          values: payload,
          options: upsertOptions,
        });
        const row = payload as Partial<UserRow> | null;
        if (row?.id && !recorder.users.some((u) => u.id === row.id)) {
          recorder.users.push({
            id: row.id,
            credits: row.credits ?? INITIAL_CREDITS,
            is_premium: row.is_premium ?? false,
          });
        }
        return { data: null, error: null };
      }

      if (table === "users" && mode === "select") {
        const matches = recorder.users.filter((u) =>
          Object.entries(filters).every(
            ([key, value]) => u[key as keyof UserRow] === value
          )
        );
        if (cardinality === "single") {
          return matches[0]
            ? { data: matches[0], error: null }
            : { data: null, error: { code: "PGRST116", message: "0 rows" } };
        }
        if (cardinality === "maybeSingle") {
          return { data: matches[0] ?? null, error: null };
        }
        return { data: matches, error: null };
      }

      if (table === "openers" && mode === "insert") {
        recorder.insertCalls.push({ table, values: payload });
        const inserted: OpenerRow = {
          id: VALID_UUID,
          user_id: "",
          text: "",
          score: 7,
          feedback: "",
          is_public: false,
          ...(payload as Partial<OpenerRow>),
        };
        recorder.rows.push(inserted);
        return { data: inserted, error: null };
      }

      if (table === "openers" && mode === "update") {
        const updatePayload = (payload ?? {}) as Record<string, unknown>;
        recorder.updateCalls.push({
          table,
          values: updatePayload,
          filters: { ...filters },
        });
        const matches = matchRows();
        for (const row of matches) {
          Object.assign(row, updatePayload);
        }
        if (cardinality === "single") {
          return matches[0]
            ? { data: matches[0], error: null }
            : { data: null, error: { code: "PGRST116", message: "0 rows" } };
        }
        if (cardinality === "maybeSingle") {
          return { data: matches[0] ?? null, error: null };
        }
        return { data: matches, error: null };
      }

      if (table === "openers" && mode === "select") {
        const matches = matchRows();
        if (cardinality === "single") {
          return matches[0]
            ? { data: matches[0], error: null }
            : { data: null, error: { code: "PGRST116", message: "0 rows" } };
        }
        if (cardinality === "maybeSingle") {
          return { data: matches[0] ?? null, error: null };
        }
        return { data: matches, error: null };
      }

      if (table === "openers" && mode === "delete") {
        recorder.deleteCalls.push({ table, filters: { ...filters } });
        if (options.deleteError) {
          return { data: null, error: options.deleteError };
        }
        const matches = matchRows();
        const matchIds = new Set(matches.map((row) => row.id));
        recorder.rows = recorder.rows.filter((row) => !matchIds.has(row.id));
        if (cardinality === "single") {
          return matches[0]
            ? { data: matches[0], error: null }
            : { data: null, error: { code: "PGRST116", message: "0 rows" } };
        }
        if (cardinality === "maybeSingle") {
          return { data: matches[0] ?? null, error: null };
        }
        return { data: matches, count: matches.length, error: null };
      }

      return { data: null, error: null };
    };

    const builder = {
      select: () => {
        if (!mode) mode = "select";
        return builder;
      },
      insert: (values: unknown) => {
        mode = "insert";
        payload = values;
        return builder;
      },
      update: (values: unknown) => {
        mode = "update";
        payload = values;
        return builder;
      },
      upsert: (values: unknown, options?: unknown) => {
        mode = "upsert";
        payload = values;
        upsertOptions = options;
        return builder;
      },
      delete: () => {
        mode = "delete";
        return builder;
      },
      eq: (column: string, value: unknown) => {
        filters[column] = value;
        return builder;
      },
      gte: () => builder,
      single: () => Promise.resolve(execute("single")),
      maybeSingle: () => Promise.resolve(execute("maybeSingle")),
      then: (
        onFulfilled?: (value: unknown) => unknown,
        onRejected?: (reason: unknown) => unknown
      ) => Promise.resolve(execute("many")).then(onFulfilled, onRejected),
    };

    return builder;
  });

  return recorder;
}

function makeJsonRequest(
  url: string,
  method: string,
  body: unknown
): NextRequest {
  return new NextRequest(url, {
    method,
    body: JSON.stringify(body),
    headers: { "content-type": "application/json" },
  });
}

function makeRawRequest(
  url: string,
  method: string,
  rawBody: string
): NextRequest {
  return new NextRequest(url, {
    method,
    body: rawBody,
    headers: { "content-type": "application/json" },
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.fingerprintStore.clear();
  process.env.RATING_SIGNING_SECRET = TEST_SIGNING_SECRET;

  mocks.auth.mockResolvedValue({ userId: null });
  mocks.getClientIp.mockReturnValue("203.0.113.10");
  mocks.checkRateLimit.mockResolvedValue({ allowed: true });
  mocks.rpc.mockResolvedValue({ data: 10, error: null });
  setupSupabaseTables();
});

describe("POST /api/rate", () => {
  it("returns 400 on invalid JSON body without calling rate limit or AI", async () => {
    const req = makeRawRequest("http://localhost/api/rate", "POST", "{bad-json");
    const res = await ratePost(req);

    expect(res.status).toBe(400);
    expect(mocks.checkRateLimit).not.toHaveBeenCalled();
    expect(mocks.rateOpenerWithAI).not.toHaveBeenCalled();
  });

  it("returns 400 for empty opener without calling checkRateLimit or rateOpenerWithAI", async () => {
    const req = makeJsonRequest("http://localhost/api/rate", "POST", {
      opener: "   ",
      mode: "basic",
    });
    const res = await ratePost(req);

    expect(res.status).toBe(400);
    expect(mocks.checkRateLimit).not.toHaveBeenCalled();
    expect(mocks.rateOpenerWithAI).not.toHaveBeenCalled();
  });

  it("returns 400 for opener > 500 chars without calling checkRateLimit or rateOpenerWithAI", async () => {
    const req = makeJsonRequest("http://localhost/api/rate", "POST", {
      opener: "a".repeat(MAX_OPENER_LENGTH + 1),
      mode: "basic",
    });
    const res = await ratePost(req);

    expect(res.status).toBe(400);
    expect(mocks.checkRateLimit).not.toHaveBeenCalled();
    expect(mocks.rateOpenerWithAI).not.toHaveBeenCalled();
  });

  it("returns 400 when screenshots are provided in basic mode without calling checkRateLimit or rateOpenerWithAI", async () => {
    const req = makeJsonRequest("http://localhost/api/rate", "POST", {
      opener: "Are you a WiFi signal? Because I feel a connection.",
      mode: "basic",
      screenshots: [VALID_SCREENSHOT],
    });
    const res = await ratePost(req);

    expect(res.status).toBe(400);
    expect(mocks.checkRateLimit).not.toHaveBeenCalled();
    expect(mocks.rateOpenerWithAI).not.toHaveBeenCalled();
  });

  it("returns 413 for oversized screenshot payload", async () => {
    mocks.auth.mockResolvedValue({ userId: "user_123" });

    const req = makeJsonRequest("http://localhost/api/rate", "POST", {
      opener: "Nice hiking photo — which trail is that?",
      mode: "full",
      screenshots: [
        {
          data: "A".repeat(MAX_SCREENSHOT_BASE64_LENGTH + 4),
          mimeType: "image/jpeg",
        },
      ],
    });
    const res = await ratePost(req);

    expect(res.status).toBe(413);
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(mocks.rateOpenerWithAI).not.toHaveBeenCalled();
  });

  it("returns 429 with Retry-After header when rate limited, without calling AI or deducting credits", async () => {
    mocks.auth.mockResolvedValue({ userId: "user_123" });
    mocks.checkRateLimit.mockResolvedValue({
      allowed: false,
      retryAfterSeconds: 42,
    });

    const req = makeJsonRequest("http://localhost/api/rate", "POST", {
      opener: "Two truths and a lie: I make great tacos.",
      mode: "full",
    });
    const res = await ratePost(req);

    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("42");
    expect(mocks.rateOpenerWithAI).not.toHaveBeenCalled();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it('returns 401 for mode: "full" when unauthenticated', async () => {
    mocks.auth.mockResolvedValue({ userId: null });

    const req = makeJsonRequest("http://localhost/api/rate", "POST", {
      opener: "Loved your dog photo!",
      mode: "full",
    });
    const res = await ratePost(req);

    expect(res.status).toBe(401);
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(mocks.rateOpenerWithAI).not.toHaveBeenCalled();
  });

  it('returns 402 for mode: "full" when deduct_credits returns null, without calling AI', async () => {
    mocks.auth.mockResolvedValue({ userId: "user_123" });
    mocks.rpc.mockResolvedValueOnce({ data: null, error: null });

    const req = makeJsonRequest("http://localhost/api/rate", "POST", {
      opener: "Loved your dog photo!",
      mode: "full",
    });
    const res = await ratePost(req);

    expect(res.status).toBe(402);
    expect(mocks.rpc).toHaveBeenCalledWith("deduct_credits", {
      user_id: "user_123",
      amount: FULL_CONTEXT_COST,
    });
    expect(mocks.rateOpenerWithAI).not.toHaveBeenCalled();
  });

  it('returns 502 (or 500) and refunds FULL_CONTEXT_COST when rateOpenerWithAI throws in mode: "full"', async () => {
    mocks.auth.mockResolvedValue({ userId: "user_123" });
    mocks.rpc
      .mockResolvedValueOnce({ data: 2, error: null })
      .mockResolvedValueOnce({ data: 5, error: null });
    mocks.rateOpenerWithAI.mockRejectedValueOnce(new Error("Upstream failure"));

    const req = makeJsonRequest("http://localhost/api/rate", "POST", {
      opener: "Loved your dog photo!",
      mode: "full",
      app: "Hinge",
      screenshots: [VALID_SCREENSHOT],
    });
    const res = await ratePost(req);
    const body = (await res.json()) as { error?: string };

    expect(res.status).toBe(502);
    expect(body.error).not.toContain("Upstream failure");
    expect(mocks.rpc).toHaveBeenNthCalledWith(1, "deduct_credits", {
      user_id: "user_123",
      amount: FULL_CONTEXT_COST,
    });
    expect(mocks.rpc).toHaveBeenNthCalledWith(2, "increment_user_credits", {
      user_id: "user_123",
      amount: FULL_CONTEXT_COST,
    });
  });

  it('returns 200 with valid ratingToken in mode: "basic" for guest user', async () => {
    mocks.auth.mockResolvedValue({ userId: null });
    const opener = "Do you actually like pineapple on pizza or are you just chaotic?";
    const aiResult = {
      score: 8,
      verdict: "Strong Hook",
      feedback: "Playful and invites an easy reply.",
    };
    mocks.rateOpenerWithAI.mockResolvedValueOnce(aiResult);

    const req = makeJsonRequest("http://localhost/api/rate", "POST", {
      opener,
      mode: "basic",
    });
    const res = await ratePost(req);
    const body = (await res.json()) as {
      score: number;
      verdict: string;
      feedback: string;
      ratingToken: string;
    };

    expect(res.status).toBe(200);
    expect(body.score).toBe(8);
    expect(body.verdict).toBe("Strong Hook");
    expect(body.feedback).toBe("Playful and invites an easy reply.");
    expect(typeof body.ratingToken).toBe("string");
    expect(mocks.rpc).not.toHaveBeenCalledWith(
      "deduct_credits",
      expect.anything()
    );
    expect(mocks.rpc).toHaveBeenCalledWith("increment_site_stat", {
      p_key: "openers_rated",
      p_delta: 1,
    });

    const verified = await verifyRatingToken(
      body.ratingToken,
      { opener, score: body.score, feedback: body.feedback },
      TEST_SIGNING_SECRET
    );
    expect(verified).toBe(true);
  });

  it("does not increment site_stats counter when AI returns score 0 (invalid gibberish)", async () => {
    mocks.auth.mockResolvedValue({ userId: null });
    mocks.rateOpenerWithAI.mockResolvedValueOnce({
      score: 0,
      verdict: "Invalid Input",
      feedback: "That does not look like a dating app opener.",
    });

    const req = makeJsonRequest("http://localhost/api/rate", "POST", {
      opener: "asdfghjkl 12345",
      mode: "basic",
    });
    const res = await ratePost(req);

    expect(res.status).toBe(200);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("keeps FULL_CONTEXT_COST deducted (preventing OpenRouter vision abuse) and skips fingerprint/stats when attached screenshot is rejected with score 0", async () => {
    mocks.auth.mockResolvedValue({ userId: "user_123" });
    mocks.rpc.mockResolvedValueOnce({ data: 2, error: null });
    mocks.rateOpenerWithAI.mockResolvedValueOnce({
      score: 0,
      verdict: "Invalid Screenshot",
      feedback:
        "That looks like a software directory screenshot, not a dating app profile. Attach a real profile screenshot.",
    });

    const req = makeJsonRequest("http://localhost/api/rate", "POST", {
      opener: "Quick question: Sunday pancakes or Mario Kart first?",
      mode: "full",
      app: "Hinge",
      screenshots: [VALID_SCREENSHOT],
    });
    const res = await ratePost(req);
    const body = (await res.json()) as {
      score: number;
      verdict: string;
      hasScreenshots: boolean;
    };

    expect(res.status).toBe(200);
    expect(body.score).toBe(0);
    expect(body.verdict).toBe("Invalid Screenshot");
    expect(body.hasScreenshots).toBe(false);
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
    expect(mocks.rpc).toHaveBeenCalledWith("deduct_credits", {
      user_id: "user_123",
      amount: FULL_CONTEXT_COST,
    });
    expect(mocks.fingerprintStore.size).toBe(0);
  });
});

describe("POST /api/improve", () => {
  it("returns 401 when unauthenticated", async () => {
    mocks.auth.mockResolvedValue({ userId: null });

    const req = makeJsonRequest("http://localhost/api/improve", "POST", {
      opener: "Hey",
      feedback: "Too generic",
    });
    const res = await improvePost(req);

    expect(res.status).toBe(401);
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(mocks.improveOpenerWithAI).not.toHaveBeenCalled();
  });

  it("returns 429 with Retry-After when rate limited and does not deduct credits", async () => {
    mocks.auth.mockResolvedValue({ userId: "user_123" });
    mocks.checkRateLimit.mockResolvedValue({
      allowed: false,
      retryAfterSeconds: 90,
    });

    const req = makeJsonRequest("http://localhost/api/improve", "POST", {
      opener: "Hey there",
      feedback: "Needs specificity",
    });
    const res = await improvePost(req);

    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("90");
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(mocks.improveOpenerWithAI).not.toHaveBeenCalled();
  });

  it("returns 400 on validation error before deducting credits", async () => {
    mocks.auth.mockResolvedValue({ userId: "user_123" });

    const req = makeJsonRequest("http://localhost/api/improve", "POST", {
      opener: "   ",
      feedback: "Needs specificity",
    });
    const res = await improvePost(req);

    expect(res.status).toBe(400);
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(mocks.improveOpenerWithAI).not.toHaveBeenCalled();
  });

  it("returns 413 on oversized screenshot payload before deducting credits", async () => {
    mocks.auth.mockResolvedValue({ userId: "user_123" });

    const req = makeJsonRequest("http://localhost/api/improve", "POST", {
      opener: "Hey there",
      feedback: "Needs specificity",
      screenshots: [
        {
          data: "A".repeat(MAX_SCREENSHOT_BASE64_LENGTH + 4),
          mimeType: "image/png",
        },
      ],
    });
    const res = await improvePost(req);

    expect(res.status).toBe(413);
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(mocks.improveOpenerWithAI).not.toHaveBeenCalled();
  });

  it("returns 402 when deduct_credits returns null", async () => {
    mocks.auth.mockResolvedValue({ userId: "user_123" });
    mocks.rpc.mockResolvedValueOnce({ data: null, error: null });

    const req = makeJsonRequest("http://localhost/api/improve", "POST", {
      opener: "Hey there",
      feedback: "Needs specificity",
    });
    const res = await improvePost(req);

    expect(res.status).toBe(402);
    expect(mocks.rpc).toHaveBeenCalledWith("deduct_credits", {
      user_id: "user_123",
      amount: IMPROVE_COST,
    });
    expect(mocks.improveOpenerWithAI).not.toHaveBeenCalled();
  });

  it("returns 502 and refunds IMPROVE_COST when improveOpenerWithAI throws", async () => {
    mocks.auth.mockResolvedValue({ userId: "user_123" });
    mocks.rpc
      .mockResolvedValueOnce({ data: 3, error: null })
      .mockResolvedValueOnce({ data: 5, error: null });
    mocks.improveOpenerWithAI.mockRejectedValueOnce(new Error("AI timeout"));

    const req = makeJsonRequest("http://localhost/api/improve", "POST", {
      opener: "Hey there",
      feedback: "Needs specificity",
    });
    const res = await improvePost(req);
    const body = (await res.json()) as { error?: string };

    expect(res.status).toBe(502);
    expect(body.error).not.toContain("AI timeout");
    expect(mocks.rpc).toHaveBeenNthCalledWith(1, "deduct_credits", {
      user_id: "user_123",
      amount: IMPROVE_COST,
    });
    expect(mocks.rpc).toHaveBeenNthCalledWith(2, "increment_user_credits", {
      user_id: "user_123",
      amount: IMPROVE_COST,
    });
  });

  it("passes opener, feedback, app, and screenshots to improveOpenerWithAI and returns 200 { variants, items } with signed ratingTokens that can be saved via POST /api/save", async () => {
    mocks.auth.mockResolvedValue({ userId: "user_123" });
    mocks.rpc.mockResolvedValueOnce({ data: 3, error: null });
    const db = setupSupabaseTables();
    mocks.improveOpenerWithAI.mockResolvedValueOnce({
      variants: [
        "That summit view looks unreal — which trail did you hike?",
        "Your dog clearly runs the household. What's the boss's name?",
      ],
      items: [
        {
          text: "That summit view looks unreal — which trail did you hike?",
          score: 8,
          feedback: "Specific visual question tied to their hiking photo.",
        },
        {
          text: "Your dog clearly runs the household. What's the boss's name?",
          score: 9,
          feedback: "Playful dog observation that invites an easy reply.",
        },
      ],
    });

    const req = makeJsonRequest("http://localhost/api/improve", "POST", {
      opener: "Hey cool pics",
      feedback: "Reference the hiking photo or dog instead of generic praise.",
      app: "Hinge",
      screenshots: [VALID_SCREENSHOT],
    });
    const res = await improvePost(req);
    const body = (await res.json()) as {
      variants: string[];
      items: Array<{
        text: string;
        score: number;
        feedback: string;
        ratingToken: string;
      }>;
    };

    expect(res.status).toBe(200);
    expect(mocks.improveOpenerWithAI).toHaveBeenCalledWith(
      expect.objectContaining({
        opener: "Hey cool pics",
        feedback: "Reference the hiking photo or dog instead of generic praise.",
        app: "Hinge",
        screenshots: [VALID_SCREENSHOT],
      })
    );
    expect(body.variants).toEqual([
      "That summit view looks unreal — which trail did you hike?",
      "Your dog clearly runs the household. What's the boss's name?",
    ]);
    expect(body.items).toHaveLength(2);
    expect(body.items[1]?.score).toBe(9);
    expect(typeof body.items[1]?.ratingToken).toBe("string");

    // End-to-end: save the chosen improved variant directly to My Openers
    const chosen = body.items[1]!;
    const saveReq = makeJsonRequest("http://localhost/api/save", "POST", {
      opener: chosen.text,
      score: chosen.score,
      feedback: chosen.feedback,
      ratingToken: chosen.ratingToken,
    });
    const saveRes = await savePost(saveReq);
    expect(saveRes.status).toBe(200);
    expect(db.insertCalls).toHaveLength(1);
    expect(db.insertCalls[0]?.values).toMatchObject({
      user_id: "user_123",
      text: chosen.text,
      score: 9,
      feedback: chosen.feedback,
      is_public: false,
      source: "ai",
      has_screenshots: true,
    });

    // Tampering with the variant text must fail HMAC check
    const tamperedReq = makeJsonRequest("http://localhost/api/save", "POST", {
      opener: "Forged opener text",
      score: chosen.score,
      feedback: chosen.feedback,
      ratingToken: chosen.ratingToken,
    });
    const tamperedRes = await savePost(tamperedReq);
    expect(tamperedRes.status).toBe(403);
  });
});

describe("POST /api/save", () => {
  it("returns 401 when unauthenticated", async () => {
    mocks.auth.mockResolvedValue({ userId: null });
    const token = await signRatingToken(
      { opener: "Great opener", score: 8, feedback: "Solid hook" },
      TEST_SIGNING_SECRET
    );

    const req = makeJsonRequest("http://localhost/api/save", "POST", {
      opener: "Great opener",
      score: 8,
      feedback: "Solid hook",
      ratingToken: token,
    });
    const res = await savePost(req);

    expect(res.status).toBe(401);
  });

  it("returns 400 when score < 7", async () => {
    mocks.auth.mockResolvedValue({ userId: "user_123" });
    const token = await signRatingToken(
      { opener: "Okay opener", score: 6, feedback: "Needs work" },
      TEST_SIGNING_SECRET
    );

    const req = makeJsonRequest("http://localhost/api/save", "POST", {
      opener: "Okay opener",
      score: 6,
      feedback: "Needs work",
      ratingToken: token,
    });
    const res = await savePost(req);

    expect(res.status).toBe(400);
  });

  it("returns 403 when score was tampered after signing (4 -> 9)", async () => {
    mocks.auth.mockResolvedValue({ userId: "user_123" });
    const db = setupSupabaseTables();
    const token = await signRatingToken(
      { opener: "Weak opener", score: 4, feedback: "Too generic" },
      TEST_SIGNING_SECRET
    );

    const req = makeJsonRequest("http://localhost/api/save", "POST", {
      opener: "Weak opener",
      score: 9,
      feedback: "Too generic",
      ratingToken: token,
    });
    const res = await savePost(req);

    expect(res.status).toBe(403);
    expect(db.insertCalls).toHaveLength(0);
  });

  it("returns 403 when ratingToken is wrong or malformed", async () => {
    mocks.auth.mockResolvedValue({ userId: "user_123" });
    const db = setupSupabaseTables();

    const req = makeJsonRequest("http://localhost/api/save", "POST", {
      opener: "Strong opener",
      score: 8,
      feedback: "Specific and fun",
      ratingToken: "1700000000000.deadbeef",
    });
    const res = await savePost(req);

    expect(res.status).toBe(403);
    expect(db.insertCalls).toHaveLength(0);
  });

  it("upserts user, inserts opener with is_public: false, and returns 200 { success: true, id }", async () => {
    mocks.auth.mockResolvedValue({ userId: "user_123" });
    const db = setupSupabaseTables();
    const opener = "Your dog clearly runs the household. What's his name?";
    const feedback = "Playful, specific, and invites an easy reply.";
    const token = await signRatingToken(
      { opener, score: 8, feedback },
      TEST_SIGNING_SECRET
    );

    const req = makeJsonRequest("http://localhost/api/save", "POST", {
      opener,
      score: 8,
      feedback,
      ratingToken: token,
    });
    const res = await savePost(req);
    const body = (await res.json()) as { success: boolean; id: string };

    expect(res.status).toBe(200);
    expect(body).toEqual({ success: true, id: VALID_UUID });
    expect(db.upsertCalls).toHaveLength(1);
    expect(db.upsertCalls[0]?.table).toBe("users");
    expect(db.upsertCalls[0]?.values).toEqual({ id: "user_123" });

    expect(db.insertCalls).toHaveLength(1);
    expect(db.insertCalls[0]?.table).toBe("openers");
    expect(db.insertCalls[0]?.values).toEqual(
      expect.objectContaining({
        user_id: "user_123",
        text: opener,
        score: 8,
        feedback,
        is_public: false,
      })
    );
  });
});

describe("PATCH /api/opener", () => {
  it("returns 401 when unauthenticated", async () => {
    mocks.auth.mockResolvedValue({ userId: null });

    const req = makeJsonRequest("http://localhost/api/opener", "PATCH", {
      id: VALID_UUID,
      is_public: true,
    });
    const res = await openerPatch(req);

    expect(res.status).toBe(401);
  });

  it("returns 400 for invalid UUID id", async () => {
    mocks.auth.mockResolvedValue({ userId: "user_123" });

    const req = makeJsonRequest("http://localhost/api/opener", "PATCH", {
      id: "not-a-uuid",
      is_public: true,
    });
    const res = await openerPatch(req);

    expect(res.status).toBe(400);
  });

  it("returns 400 for non-boolean is_public", async () => {
    mocks.auth.mockResolvedValue({ userId: "user_123" });

    const req = makeJsonRequest("http://localhost/api/opener", "PATCH", {
      id: VALID_UUID,
      is_public: "true",
    });
    const res = await openerPatch(req);

    expect(res.status).toBe(400);
  });

  it("returns 400 or 403 when trying to publish an opener with score < 7", async () => {
    mocks.auth.mockResolvedValue({ userId: "user_123" });
    const db = setupSupabaseTables([
      {
        id: VALID_UUID,
        user_id: "user_123",
        text: "Meh opener",
        score: 6,
        feedback: "Average",
        is_public: false,
      },
    ]);

    const req = makeJsonRequest("http://localhost/api/opener", "PATCH", {
      id: VALID_UUID,
      is_public: true,
    });
    const res = await openerPatch(req);

    expect([400, 403]).toContain(res.status);
    expect(db.rows[0]?.is_public).toBe(false);
  });

  it("returns 404 when opener does not exist", async () => {
    mocks.auth.mockResolvedValue({ userId: "user_123" });
    setupSupabaseTables([]);

    const req = makeJsonRequest("http://localhost/api/opener", "PATCH", {
      id: VALID_UUID,
      is_public: true,
    });
    const res = await openerPatch(req);

    expect(res.status).toBe(404);
  });

  it("returns 404 when opener is owned by another user", async () => {
    mocks.auth.mockResolvedValue({ userId: "user_123" });
    const db = setupSupabaseTables([
      {
        id: VALID_UUID,
        user_id: "user_other",
        text: "Someone else's opener",
        score: 9,
        feedback: "Great",
        is_public: false,
      },
    ]);

    const req = makeJsonRequest("http://localhost/api/opener", "PATCH", {
      id: VALID_UUID,
      is_public: true,
    });
    const res = await openerPatch(req);

    expect(res.status).toBe(404);
    expect(db.rows[0]?.is_public).toBe(false);
  });

  it("updates is_public and returns 200 { success: true } for own opener with score >= 7", async () => {
    mocks.auth.mockResolvedValue({ userId: "user_123" });
    const db = setupSupabaseTables([
      {
        id: VALID_UUID,
        user_id: "user_123",
        text: "Strong opener",
        score: 8,
        feedback: "Great hook",
        is_public: false,
      },
    ]);

    const req = makeJsonRequest("http://localhost/api/opener", "PATCH", {
      id: VALID_UUID,
      is_public: true,
    });
    const res = await openerPatch(req);
    const body = (await res.json()) as { success: boolean };

    expect(res.status).toBe(200);
    expect(body).toEqual({ success: true });
    expect(db.rows[0]?.is_public).toBe(true);
  });

  it("allows making own opener private (is_public: false) and returns 200 { success: true }", async () => {
    mocks.auth.mockResolvedValue({ userId: "user_123" });
    const db = setupSupabaseTables([
      {
        id: VALID_UUID,
        user_id: "user_123",
        text: "Previously public opener",
        score: 8,
        feedback: "Great hook",
        is_public: true,
      },
    ]);

    const req = makeJsonRequest("http://localhost/api/opener", "PATCH", {
      id: VALID_UUID,
      is_public: false,
    });
    const res = await openerPatch(req);
    const body = (await res.json()) as { success: boolean };

    expect(res.status).toBe(200);
    expect(body).toEqual({ success: true });
    expect(db.rows[0]?.is_public).toBe(false);
  });

  it("rejects publishing AI-suggested openers (403) and screenshot-evaluated openers (403)", async () => {
    mocks.auth.mockResolvedValue({ userId: "user_123" });
    const aiId = "550e8400-e29b-41d4-a716-446655440001";
    const screenshotId = "550e8400-e29b-41d4-a716-446655440002";
    const db = setupSupabaseTables([
      {
        id: aiId,
        user_id: "user_123",
        text: "Quick deal: two truths and a lie, loser buys first round.",
        score: 9,
        feedback: "Playful bet",
        is_public: false,
        source: "ai",
        has_screenshots: false,
      },
      {
        id: screenshotId,
        user_id: "user_123",
        text: "Okay Sarah, holding a golden retriever in Milan is wild.",
        score: 9,
        feedback: "Specific photo hook",
        is_public: false,
        source: "user",
        has_screenshots: true,
      },
    ]);

    const aiRes = await openerPatch(
      makeJsonRequest("http://localhost/api/opener", "PATCH", {
        id: aiId,
        is_public: true,
      })
    );
    expect(aiRes.status).toBe(403);
    expect(db.rows[0]?.is_public).toBe(false);

    const screenshotRes = await openerPatch(
      makeJsonRequest("http://localhost/api/opener", "PATCH", {
        id: screenshotId,
        is_public: true,
      })
    );
    expect(screenshotRes.status).toBe(403);
    expect(db.rows[1]?.is_public).toBe(false);
  });

  it("blocks copy-pasting an AI-generated rewrite back into basic /api/rate to launder it as a public opener", async () => {
    mocks.auth.mockResolvedValue({ userId: "user_123" });
    mocks.rpc.mockResolvedValue({ data: 3, error: null });
    const db = setupSupabaseTables();

    const aiLine =
      "If I guess how many tattoos you have, we go to dinner. If I'm wrong, coffee at your favorite spot.";
    mocks.improveOpenerWithAI.mockResolvedValueOnce({
      variants: [aiLine],
      items: [
        {
          text: aiLine,
          score: 9,
          feedback: "Win-win playful wager.",
        },
      ],
    });

    // Step 1: User runs Improve (records Redis fingerprint)
    const impRes = await improvePost(
      makeJsonRequest("http://localhost/api/improve", "POST", {
        opener: "Hey saw your tattoos",
        feedback: "Make it playful",
      })
    );
    expect(impRes.status).toBe(200);

    // Step 2: User copies the AI line (tweaking punctuation/emoji) into free Basic /api/rate without saving first
    const pastedWithTweaks =
      "if i guess how many tattoos you have, we go to dinner!! if im wrong, coffee at your favorite spot 😄";
    mocks.rateOpenerWithAI.mockResolvedValueOnce({
      score: 9,
      verdict: "Elite",
      feedback: "Playful wager.",
    });

    const rateRes = await ratePost(
      makeJsonRequest("http://localhost/api/rate", "POST", {
        opener: pastedWithTweaks,
        mode: "basic",
      })
    );
    const rateBody = (await rateRes.json()) as {
      score: number;
      feedback: string;
      ratingToken: string;
      source: string;
      canPublish: boolean;
    };

    expect(rateRes.status).toBe(200);
    expect(rateBody.source).toBe("ai");
    expect(rateBody.canPublish).toBe(false);

    // Step 3: Even if user saves it and hits PATCH /api/opener directly, it is stored as source="ai" and rejected
    const saveRes = await savePost(
      makeJsonRequest("http://localhost/api/save", "POST", {
        opener: pastedWithTweaks,
        score: rateBody.score,
        feedback: rateBody.feedback,
        ratingToken: rateBody.ratingToken,
      })
    );
    expect(saveRes.status).toBe(200);
    expect(db.rows[0]?.source).toBe("ai");

    const pubRes = await openerPatch(
      makeJsonRequest("http://localhost/api/opener", "PATCH", {
        id: db.rows[0]!.id,
        is_public: true,
      })
    );
    expect(pubRes.status).toBe(403);
    expect(db.rows[0]?.is_public).toBe(false);
  });

  it("allows publishing Full Context openers checked WITHOUT screenshots, but blocks Full Context WITH screenshots", async () => {
    mocks.auth.mockResolvedValue({ userId: "user_123" });
    mocks.rpc.mockResolvedValue({ data: 5, error: null });
    const db = setupSupabaseTables();

    // Full Context with app="Hinge" and NO screenshots -> eligible to publish
    const appOnlyOpener =
      "Quick Hinge vibe check: spontaneous plans tonight or calendar invite three days out?";
    mocks.rateOpenerWithAI.mockResolvedValueOnce({
      score: 8,
      verdict: "Strong",
      feedback: "Fits Hinge well.",
    });
    const appOnlyRateRes = await ratePost(
      makeJsonRequest("http://localhost/api/rate", "POST", {
        opener: appOnlyOpener,
        mode: "full",
        app: "Hinge",
      })
    );
    const appOnlyRate = (await appOnlyRateRes.json()) as {
      score: number;
      feedback: string;
      ratingToken: string;
      canPublish: boolean;
      hasScreenshots: boolean;
    };
    expect(appOnlyRate.hasScreenshots).toBe(false);
    expect(appOnlyRate.canPublish).toBe(true);

    await savePost(
      makeJsonRequest("http://localhost/api/save", "POST", {
        opener: appOnlyOpener,
        score: appOnlyRate.score,
        feedback: appOnlyRate.feedback,
        ratingToken: appOnlyRate.ratingToken,
      })
    );
    expect(db.rows[0]?.has_screenshots).toBe(false);

    const appOnlyPubRes = await openerPatch(
      makeJsonRequest("http://localhost/api/opener", "PATCH", {
        id: db.rows[0]!.id,
        is_public: true,
      })
    );
    expect(appOnlyPubRes.status).toBe(200);
    expect(db.rows[0]?.is_public).toBe(true);

    // Full Context WITH screenshots -> canPublish=false and PATCH rejected with 403
    const screenshotOpener =
      "That summit hike photo in Dolomites looks unreal — which trail is that?";
    mocks.rateOpenerWithAI.mockResolvedValueOnce({
      score: 9,
      verdict: "Spot On",
      feedback: "Great visual callback.",
    });
    const shotRateRes = await ratePost(
      makeJsonRequest("http://localhost/api/rate", "POST", {
        opener: screenshotOpener,
        mode: "full",
        app: "Hinge",
        screenshots: [VALID_SCREENSHOT],
      })
    );
    const shotRate = (await shotRateRes.json()) as {
      canPublish: boolean;
      hasScreenshots: boolean;
    };
    expect(shotRate.hasScreenshots).toBe(true);
    expect(shotRate.canPublish).toBe(false);
  });

  it("rejects publishing duplicate or near-duplicate openers already in Top Openers (409)", async () => {
    mocks.auth.mockResolvedValue({ userId: "user_123" });
    const existingPublicId = "550e8400-e29b-41d4-a716-446655440010";
    const copycatId = "550e8400-e29b-41d4-a716-446655440011";
    const db = setupSupabaseTables([
      {
        id: existingPublicId,
        user_id: "system_curated",
        text: "Quick deal: you tell me two truths and a lie, and if I spot the lie, first round is on you.",
        normalized_text:
          "quick deal you tell me two truths and a lie and if i spot the lie first round is on you",
        score: 9,
        feedback: "Curated hit",
        is_public: true,
        source: "user",
        has_screenshots: false,
      },
      {
        id: copycatId,
        user_id: "user_123",
        text: "Quick deal: you tell me two truths and a lie, and if I spot the lie, coffee is on you!",
        normalized_text:
          "quick deal you tell me two truths and a lie and if i spot the lie coffee is on you",
        score: 8,
        feedback: "Good",
        is_public: false,
        source: "user",
        has_screenshots: false,
      },
    ]);

    const res = await openerPatch(
      makeJsonRequest("http://localhost/api/opener", "PATCH", {
        id: copycatId,
        is_public: true,
      })
    );
    expect(res.status).toBe(409);
    expect(db.rows[1]?.is_public).toBe(false);
  });
});

describe("POST /api/bookmark & DELETE /api/bookmark", () => {
  it("returns 401 on both POST and DELETE when unauthenticated", async () => {
    mocks.auth.mockResolvedValue({ userId: null });

    const postRes = await bookmarkPost(
      makeJsonRequest("http://localhost/api/bookmark", "POST", {
        opener_id: VALID_UUID,
      })
    );
    const deleteRes = await bookmarkDelete(
      makeJsonRequest("http://localhost/api/bookmark", "DELETE", {
        opener_id: VALID_UUID,
      })
    );

    expect(postRes.status).toBe(401);
    expect(deleteRes.status).toBe(401);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("returns 400 on both POST and DELETE for invalid UUID opener_id", async () => {
    mocks.auth.mockResolvedValue({ userId: "user_123" });

    const postRes = await bookmarkPost(
      makeJsonRequest("http://localhost/api/bookmark", "POST", {
        opener_id: "invalid-uuid",
      })
    );
    const deleteRes = await bookmarkDelete(
      makeJsonRequest("http://localhost/api/bookmark", "DELETE", {
        opener_id: "invalid-uuid",
      })
    );

    expect(postRes.status).toBe(400);
    expect(deleteRes.status).toBe(400);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it('POST returns 404 when add_public_bookmark returns status: "not_found"', async () => {
    mocks.auth.mockResolvedValue({ userId: "user_123" });
    mocks.rpc.mockResolvedValueOnce({
      data: { status: "not_found" },
      error: null,
    });

    const res = await bookmarkPost(
      makeJsonRequest("http://localhost/api/bookmark", "POST", {
        opener_id: VALID_UUID,
      })
    );

    expect(res.status).toBe(404);
    expect(mocks.rpc).toHaveBeenCalledWith("add_public_bookmark", {
      p_user_id: "user_123",
      p_opener_id: VALID_UUID,
    });
  });

  it('POST returns 403 or 400 when add_public_bookmark returns status: "not_public"', async () => {
    mocks.auth.mockResolvedValue({ userId: "user_123" });
    mocks.rpc.mockResolvedValueOnce({
      data: { status: "not_public" },
      error: null,
    });

    const res = await bookmarkPost(
      makeJsonRequest("http://localhost/api/bookmark", "POST", {
        opener_id: VALID_UUID,
      })
    );

    expect([400, 403]).toContain(res.status);
  });

  it('POST returns 403 or 400 when add_public_bookmark returns status: "own_opener"', async () => {
    mocks.auth.mockResolvedValue({ userId: "user_123" });
    mocks.rpc.mockResolvedValueOnce({
      data: { status: "own_opener" },
      error: null,
    });

    const res = await bookmarkPost(
      makeJsonRequest("http://localhost/api/bookmark", "POST", {
        opener_id: VALID_UUID,
      })
    );

    expect([400, 403]).toContain(res.status);
  });

  it('POST returns 200 { success: true, alreadyBookmarked: true, bookmark_count } when status: "already_bookmarked"', async () => {
    mocks.auth.mockResolvedValue({ userId: "user_123" });
    mocks.rpc.mockResolvedValueOnce({
      data: {
        status: "already_bookmarked",
        bookmark_count: 4,
        awarded: false,
      },
      error: null,
    });

    const res = await bookmarkPost(
      makeJsonRequest("http://localhost/api/bookmark", "POST", {
        opener_id: VALID_UUID,
      })
    );
    const body = (await res.json()) as Record<string, unknown>;

    expect(res.status).toBe(200);
    expect(body).toEqual({
      success: true,
      alreadyBookmarked: true,
      bookmark_count: 4,
    });
  });

  it('POST returns 200 { success: true, alreadyBookmarked: false, bookmark_count, awarded } when status: "added"', async () => {
    mocks.auth.mockResolvedValue({ userId: "user_123" });
    mocks.rpc.mockResolvedValueOnce({
      data: {
        status: "added",
        bookmark_count: 5,
        awarded: true,
      },
      error: null,
    });

    const res = await bookmarkPost(
      makeJsonRequest("http://localhost/api/bookmark", "POST", {
        opener_id: VALID_UUID,
      })
    );
    const body = (await res.json()) as Record<string, unknown>;

    expect(res.status).toBe(200);
    expect(body).toEqual({
      success: true,
      alreadyBookmarked: false,
      bookmark_count: 5,
      awarded: true,
    });
  });

  it("DELETE calls remove_public_bookmark and returns 200 { success: true, bookmark_count }", async () => {
    mocks.auth.mockResolvedValue({ userId: "user_123" });
    mocks.rpc.mockResolvedValueOnce({
      data: {
        status: "removed",
        bookmark_count: 3,
      },
      error: null,
    });

    const res = await bookmarkDelete(
      makeJsonRequest("http://localhost/api/bookmark", "DELETE", {
        opener_id: VALID_UUID,
      })
    );
    const body = (await res.json()) as Record<string, unknown>;

    expect(res.status).toBe(200);
    expect(mocks.rpc).toHaveBeenCalledWith("remove_public_bookmark", {
      p_user_id: "user_123",
      p_opener_id: VALID_UUID,
    });
    expect(body).toEqual({
      success: true,
      bookmark_count: 3,
    });
  });
});

describe("DELETE /api/opener", () => {
  it("returns 401 when unauthenticated", async () => {
    mocks.auth.mockResolvedValue({ userId: null });
    const db = setupSupabaseTables([
      {
        id: VALID_UUID,
        user_id: "user_123",
        text: "My saved opener",
        score: 8,
        feedback: "Strong",
        is_public: false,
      },
    ]);

    const req = makeJsonRequest("http://localhost/api/opener", "DELETE", {
      id: VALID_UUID,
    });
    const res = await openerDelete(req);

    expect(res.status).toBe(401);
    expect(db.deleteCalls).toHaveLength(0);
    expect(db.rows).toHaveLength(1);
  });

  it("returns 400 on invalid JSON body", async () => {
    mocks.auth.mockResolvedValue({ userId: "user_123" });
    const db = setupSupabaseTables();

    const req = makeRawRequest("http://localhost/api/opener", "DELETE", "{bad-json");
    const res = await openerDelete(req);

    expect(res.status).toBe(400);
    expect(db.deleteCalls).toHaveLength(0);
  });

  it("returns 400 for invalid or non-UUID id", async () => {
    mocks.auth.mockResolvedValue({ userId: "user_123" });
    const db = setupSupabaseTables();

    const req = makeJsonRequest("http://localhost/api/opener", "DELETE", {
      id: "not-a-valid-uuid",
    });
    const res = await openerDelete(req);

    expect(res.status).toBe(400);
    expect(db.deleteCalls).toHaveLength(0);
  });

  it("returns 404 when opener does not exist", async () => {
    mocks.auth.mockResolvedValue({ userId: "user_123" });
    setupSupabaseTables([]);

    const req = makeJsonRequest("http://localhost/api/opener", "DELETE", {
      id: VALID_UUID,
    });
    const res = await openerDelete(req);

    expect(res.status).toBe(404);
  });

  it("returns 404 when opener belongs to another user and does not delete it", async () => {
    mocks.auth.mockResolvedValue({ userId: "user_123" });
    const db = setupSupabaseTables([
      {
        id: VALID_UUID,
        user_id: "user_other",
        text: "Another user's opener",
        score: 9,
        feedback: "Great",
        is_public: true,
      },
    ]);

    const req = makeJsonRequest("http://localhost/api/opener", "DELETE", {
      id: VALID_UUID,
    });
    const res = await openerDelete(req);

    expect(res.status).toBe(404);
    expect(db.rows).toHaveLength(1);
  });

  it("returns 500 when Supabase delete returns an unexpected database error", async () => {
    mocks.auth.mockResolvedValue({ userId: "user_123" });
    setupSupabaseTables(
      [
        {
          id: VALID_UUID,
          user_id: "user_123",
          text: "My saved opener",
          score: 8,
          feedback: "Strong",
          is_public: false,
        },
      ],
      { deleteError: { code: "XX000", message: "Unexpected database failure" } }
    );

    const req = makeJsonRequest("http://localhost/api/opener", "DELETE", {
      id: VALID_UUID,
    });
    const res = await openerDelete(req);

    expect(res.status).toBe(500);
  });

  it("deletes own opener and returns 200 { success: true }", async () => {
    mocks.auth.mockResolvedValue({ userId: "user_123" });
    const db = setupSupabaseTables([
      {
        id: VALID_UUID,
        user_id: "user_123",
        text: "My saved opener",
        score: 8,
        feedback: "Strong",
        is_public: true,
      },
    ]);

    const req = makeJsonRequest("http://localhost/api/opener", "DELETE", {
      id: VALID_UUID,
    });
    const res = await openerDelete(req);
    const body = (await res.json()) as { success: boolean };

    expect(res.status).toBe(200);
    expect(body).toEqual({ success: true });
    expect(db.rows).toHaveLength(0);
    expect(db.deleteCalls[0]?.filters).toEqual({
      id: VALID_UUID,
      user_id: "user_123",
    });
  });
});

describe("GET /api/credits & lazy user initialization", () => {
  it("returns 401 when unauthenticated", async () => {
    mocks.auth.mockResolvedValue({ userId: null });
    const res = await creditsGet();
    expect(res.status).toBe(401);
  });

  it("returns existing user credits without calling upsert", async () => {
    mocks.auth.mockResolvedValue({ userId: "user_existing" });
    const db = setupSupabaseTables([], {
      initialUsers: [{ id: "user_existing", credits: 12, is_premium: false }],
    });

    const res = await creditsGet();
    const body = (await res.json()) as { credits: number };

    expect(res.status).toBe(200);
    expect(body).toEqual({ credits: 12 });
    expect(db.upsertCalls).toHaveLength(0);
  });

  it("lazily initializes a missing user row with INITIAL_CREDITS (5)", async () => {
    mocks.auth.mockResolvedValue({ userId: "user_brand_new" });
    const db = setupSupabaseTables([], { initialUsers: [] });

    const res = await creditsGet();
    const body = (await res.json()) as { credits: number };

    expect(res.status).toBe(200);
    expect(body).toEqual({ credits: INITIAL_CREDITS });
    expect(db.upsertCalls).toHaveLength(1);
    expect(db.upsertCalls[0]?.values).toEqual({
      id: "user_brand_new",
      credits: INITIAL_CREDITS,
      is_premium: false,
    });
    expect(db.upsertCalls[0]?.options).toEqual({
      onConflict: "id",
      ignoreDuplicates: true,
    });
  });

  it("lazily initializes a missing user row before failing 402 in POST /api/rate full mode", async () => {
    mocks.auth.mockResolvedValue({ userId: "user_delayed_webhook" });
    const db = setupSupabaseTables([], { initialUsers: [] });
    mocks.rpc
      .mockResolvedValueOnce({ data: null, error: null })
      .mockResolvedValueOnce({ data: INITIAL_CREDITS - FULL_CONTEXT_COST, error: null });
    mocks.rateOpenerWithAI.mockResolvedValueOnce({
      score: 8,
      verdict: "Strong",
      feedback: "Great hook.",
    });

    const req = makeJsonRequest("http://localhost/api/rate", "POST", {
      opener: "Loved your travel photo!",
      mode: "full",
    });
    const res = await ratePost(req);

    expect(res.status).toBe(200);
    expect(db.upsertCalls).toHaveLength(1);
    expect(db.upsertCalls[0]?.values).toEqual({
      id: "user_delayed_webhook",
      credits: INITIAL_CREDITS,
      is_premium: false,
    });
    expect(mocks.rpc).toHaveBeenNthCalledWith(1, "deduct_credits", {
      user_id: "user_delayed_webhook",
      amount: FULL_CONTEXT_COST,
    });
    expect(mocks.rpc).toHaveBeenNthCalledWith(2, "deduct_credits", {
      user_id: "user_delayed_webhook",
      amount: FULL_CONTEXT_COST,
    });
    expect(mocks.rpc).toHaveBeenNthCalledWith(3, "increment_site_stat", {
      p_key: "openers_rated",
      p_delta: 1,
    });
    expect(mocks.rpc).toHaveBeenCalledTimes(3);
  });
});
