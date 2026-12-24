import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { INITIAL_CREDITS } from "@/consts";

const TEST_ENV = vi.hoisted(() => {
  const env = {
    NEXT_PUBLIC_APP_URL: "https://ratemyopener.app",
    PADDLE_API_KEY: "paddle_test_api_key",
    PADDLE_WEBHOOK_SECRET: "pdl_ntfset_test_secret_value_123456",
    PADDLE_PRICE_TOP_OPENERS: "pri_top_openers_test",
    PADDLE_PRICE_FLAMES_15: "pri_flames_15_test",
    PADDLE_PRICE_FLAMES_35: "pri_flames_35_test",
    PADDLE_PRICE_FLAMES_100: "pri_flames_100_test",
    CLERK_WEBHOOK_SECRET: "whsec_dGVzdC1jbGVyay13ZWJob29rLXNlY3JldC0xMjM=",
  };
  Object.assign(process.env, env);
  return env;
});

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  rpc: vi.fn(),
  from: vi.fn(),
  fetch: vi.fn(),
}));

vi.mock("@clerk/nextjs/server", () => ({
  auth: mocks.auth,
}));

vi.mock("@/lib/supabase-server", () => ({
  supabaseServer: {
    rpc: mocks.rpc,
    from: mocks.from,
  },
}));

import { POST as checkoutPost } from "@/app/api/checkout/route";
import { POST as clerkWebhookPost } from "@/app/api/webhook/clerk/route";
import { POST as paddleWebhookPost } from "@/app/api/webhook/paddle/route";

type SupabaseRecorder = {
  processedInsertCalls: Array<{ table: string; values: unknown }>;
  usersUpsertCalls: Array<{ table: string; values: unknown; options?: unknown }>;
  usersUpdateCalls: Array<{
    table: string;
    values: Record<string, unknown>;
    filters: Record<string, unknown>;
  }>;
  duplicateTransactionIds: Set<string>;
};

const textEncoder = new TextEncoder();

async function signPaddleWebhook(
  rawBody: string,
  secret: string,
  tsSec: number = Math.floor(Date.now() / 1000)
): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    textEncoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sigBuffer = await crypto.subtle.sign(
    "HMAC",
    key,
    textEncoder.encode(`${tsSec}:${rawBody}`)
  );
  const hex = Array.from(new Uint8Array(sigBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return `ts=${tsSec};h1=${hex}`;
}

async function signClerkWebhook(
  rawBody: string,
  svixId: string,
  svixTimestampSec: number,
  secret: string
): Promise<string> {
  const base64Secret = secret.startsWith("whsec_")
    ? secret.slice("whsec_".length)
    : secret;
  const binary = atob(base64Secret);
  const keyBytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    keyBytes[i] = binary.charCodeAt(i);
  }

  const key = await crypto.subtle.importKey(
    "raw",
    keyBytes,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sigBuffer = await crypto.subtle.sign(
    "HMAC",
    key,
    textEncoder.encode(`${svixId}.${svixTimestampSec}.${rawBody}`)
  );
  const sigBytes = new Uint8Array(sigBuffer);
  let sigBinary = "";
  for (let i = 0; i < sigBytes.length; i++) {
    sigBinary += String.fromCharCode(sigBytes[i]!);
  }
  return `v1,${btoa(sigBinary)}`;
}

function setupSupabaseMock(duplicateIds: string[] = []): SupabaseRecorder {
  const recorder: SupabaseRecorder = {
    processedInsertCalls: [],
    usersUpsertCalls: [],
    usersUpdateCalls: [],
    duplicateTransactionIds: new Set(duplicateIds),
  };

  mocks.from.mockImplementation((table: string) => {
    let mode: "insert" | "upsert" | "update" | null = null;
    let payload: unknown = null;
    let upsertOptions: unknown = undefined;
    const filters: Record<string, unknown> = {};

    const execute = () => {
      if (table === "processed_transactions" && mode === "insert") {
        recorder.processedInsertCalls.push({ table, values: payload });
        const row = payload as { transaction_id?: string } | null;
        if (
          row?.transaction_id &&
          recorder.duplicateTransactionIds.has(row.transaction_id)
        ) {
          return {
            data: null,
            error: {
              code: "23505",
              message: "duplicate key value violates unique constraint",
            },
          };
        }
        return { data: payload, error: null };
      }

      if (table === "users" && mode === "upsert") {
        recorder.usersUpsertCalls.push({
          table,
          values: payload,
          options: upsertOptions,
        });
        return { data: payload, error: null };
      }

      if (table === "users" && mode === "update") {
        recorder.usersUpdateCalls.push({
          table,
          values: (payload ?? {}) as Record<string, unknown>,
          filters: { ...filters },
        });
        return { data: payload, error: null };
      }

      return { data: null, error: null };
    };

    const builder = {
      insert(values: unknown) {
        mode = "insert";
        payload = values;
        return builder;
      },
      upsert(values: unknown, options?: unknown) {
        mode = "upsert";
        payload = values;
        upsertOptions = options;
        return builder;
      },
      update(values: Record<string, unknown>) {
        mode = "update";
        payload = values;
        return builder;
      },
      eq(column: string, value: unknown) {
        filters[column] = value;
        return builder;
      },
      select() {
        return builder;
      },
      single() {
        return Promise.resolve(execute());
      },
      maybeSingle() {
        return Promise.resolve(execute());
      },
      then<TResult1 = unknown, TResult2 = never>(
        onfulfilled?:
          | ((value: { data: unknown; error: unknown }) => TResult1 | PromiseLike<TResult1>)
          | null,
        onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null
      ) {
        return Promise.resolve(execute()).then(onfulfilled, onrejected);
      },
    };

    return builder;
  });

  return recorder;
}

function makeRequest(
  url: string,
  rawBody: string,
  headers: Record<string, string> = {}
): NextRequest {
  return new NextRequest(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...headers,
    },
    body: rawBody,
  });
}

let recorder: SupabaseRecorder;

beforeEach(() => {
  vi.clearAllMocks();
  Object.assign(process.env, TEST_ENV);

  vi.stubGlobal("fetch", mocks.fetch);
  mocks.auth.mockResolvedValue({ userId: null });
  mocks.rpc.mockResolvedValue({ data: 20, error: null });
  mocks.fetch.mockResolvedValue(
    new Response(JSON.stringify({ data: { id: "txn_default" } }), {
      status: 200,
      headers: { "content-type": "application/json" },
    })
  );
  recorder = setupSupabaseMock();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("POST /api/checkout", () => {
  it("returns 401 when unauthenticated (userId is null)", async () => {
    mocks.auth.mockResolvedValue({ userId: null });

    const req = makeRequest(
      "http://localhost/api/checkout",
      JSON.stringify({ item: "flames_15" })
    );
    const res = await checkoutPost(req);

    expect(res.status).toBe(401);
    expect(mocks.fetch).not.toHaveBeenCalled();
  });

  it("returns 400 on invalid JSON body", async () => {
    mocks.auth.mockResolvedValue({ userId: "user_123" });

    const req = makeRequest("http://localhost/api/checkout", "{invalid-json");
    const res = await checkoutPost(req);

    expect(res.status).toBe(400);
    expect(mocks.fetch).not.toHaveBeenCalled();
  });

  it.each(["flames_10", "flames_30", "unknown", ""])(
    "returns 400 for unknown item %j",
    async (item) => {
      mocks.auth.mockResolvedValue({ userId: "user_123" });

      const req = makeRequest(
        "http://localhost/api/checkout",
        JSON.stringify({ item })
      );
      const res = await checkoutPost(req);

      expect(res.status).toBe(400);
      expect(mocks.fetch).not.toHaveBeenCalled();
    }
  );

  it.each([
    { item: "flames_15", priceId: TEST_ENV.PADDLE_PRICE_FLAMES_15 },
    { item: "flames_35", priceId: TEST_ENV.PADDLE_PRICE_FLAMES_35 },
    { item: "flames_100", priceId: TEST_ENV.PADDLE_PRICE_FLAMES_100 },
  ])(
    "creates Paddle transaction for $item with /?purchased=true successUrl and returns 200 { transactionId, successUrl, environment }",
    async ({ item, priceId }) => {
      mocks.auth.mockResolvedValue({ userId: "user_abc" });
      mocks.fetch.mockResolvedValue(
        new Response(JSON.stringify({ data: { id: `txn_${item}` } }), {
          status: 200,
          headers: { "content-type": "application/json" },
        })
      );

      const req = makeRequest(
        "http://localhost/api/checkout",
        JSON.stringify({ item })
      );
      const res = await checkoutPost(req);
      const body = (await res.json()) as {
        transactionId?: string;
        successUrl?: string;
        environment?: string;
      };

      expect(res.status).toBe(200);
      expect(body.transactionId).toBe(`txn_${item}`);
      expect(body.successUrl).toBe(
        `${TEST_ENV.NEXT_PUBLIC_APP_URL}/?purchased=true`
      );
      expect(["sandbox", "production"]).toContain(body.environment);

      expect(mocks.fetch).toHaveBeenCalledTimes(1);
      const [fetchUrl, fetchInit] = mocks.fetch.mock.calls[0] as [
        string,
        RequestInit,
      ];
      expect(fetchUrl).toMatch(/\/transactions$/);
      expect(fetchInit.method).toBe("POST");
      expect(
        (fetchInit.headers as Record<string, string>)["Authorization"]
      ).toBe(`Bearer ${TEST_ENV.PADDLE_API_KEY}`);

      const sentPayload = JSON.parse(String(fetchInit.body)) as {
        items: Array<{ price_id: string; quantity: number }>;
        custom_data: { userId: string; item: string };
        checkout?: unknown;
      };
      expect(sentPayload.items).toEqual([{ price_id: priceId, quantity: 1 }]);
      expect(sentPayload.custom_data).toEqual({ userId: "user_abc", item });
      expect(sentPayload.checkout).toBeUndefined();
    }
  );

  it("creates Paddle transaction for top_openers with /explore?success=true successUrl and returns 200 { transactionId, successUrl, environment }", async () => {
    mocks.auth.mockResolvedValue({ userId: "user_premium" });
    mocks.fetch.mockResolvedValue(
      new Response(JSON.stringify({ data: { id: "txn_top_1" } }), {
        status: 200,
        headers: { "content-type": "application/json" },
      })
    );

    const req = makeRequest(
      "http://localhost/api/checkout",
      JSON.stringify({ item: "top_openers" })
    );
    const res = await checkoutPost(req);
    const body = (await res.json()) as {
      transactionId?: string;
      successUrl?: string;
      environment?: string;
    };

    expect(res.status).toBe(200);
    expect(body.transactionId).toBe("txn_top_1");
    expect(body.successUrl).toBe(
      `${TEST_ENV.NEXT_PUBLIC_APP_URL}/explore?success=true`
    );
    expect(["sandbox", "production"]).toContain(body.environment);

    expect(mocks.fetch).toHaveBeenCalledTimes(1);
    const [, fetchInit] = mocks.fetch.mock.calls[0] as [string, RequestInit];
    const sentPayload = JSON.parse(String(fetchInit.body)) as {
      items: Array<{ price_id: string; quantity: number }>;
      custom_data: { userId: string; item: string };
      checkout?: unknown;
    };
    expect(sentPayload.items).toEqual([
      { price_id: TEST_ENV.PADDLE_PRICE_TOP_OPENERS, quantity: 1 },
    ]);
    expect(sentPayload.custom_data).toEqual({
      userId: "user_premium",
      item: "top_openers",
    });
    expect(sentPayload.checkout).toBeUndefined();
  });

  it("returns 502 (or 500) without transactionId when Paddle API responds non-OK", async () => {
    mocks.auth.mockResolvedValue({ userId: "user_123" });
    mocks.fetch.mockResolvedValue(
      new Response(
        JSON.stringify({ error: { detail: "Invalid price_id" } }),
        {
          status: 400,
          headers: { "content-type": "application/json" },
        }
      )
    );

    const req = makeRequest(
      "http://localhost/api/checkout",
      JSON.stringify({ item: "flames_15" })
    );
    const res = await checkoutPost(req);
    const body = (await res.json()) as {
      transactionId?: string;
      error?: string;
    };

    expect([500, 502]).toContain(res.status);
    expect(body.transactionId).toBeUndefined();
  });
});

describe("POST /api/webhook/paddle", () => {
  it("returns 400 when paddle-signature header is missing", async () => {
    const rawBody = JSON.stringify({ event_type: "transaction.completed" });
    const req = makeRequest("http://localhost/api/webhook/paddle", rawBody);

    const res = await paddleWebhookPost(req);
    expect(res.status).toBe(400);
    expect(recorder.processedInsertCalls).toHaveLength(0);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("returns 400 for an invalid signature", async () => {
    const rawBody = JSON.stringify({
      event_type: "transaction.completed",
      data: { id: "txn_bad_sig" },
    });
    const tsSec = Math.floor(Date.now() / 1000);
    const req = makeRequest("http://localhost/api/webhook/paddle", rawBody, {
      "paddle-signature": `ts=${tsSec};h1=${"0".repeat(64)}`,
    });

    const res = await paddleWebhookPost(req);
    expect(res.status).toBe(400);
    expect(recorder.processedInsertCalls).toHaveLength(0);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("returns 400 when signature timestamp is expired (> 300s old)", async () => {
    const rawBody = JSON.stringify({
      event_type: "transaction.completed",
      data: {
        id: "txn_expired",
        custom_data: { userId: "user_123", item: "flames_15" },
      },
    });
    const expiredTs = Math.floor(Date.now() / 1000) - 301;
    const signature = await signPaddleWebhook(
      rawBody,
      TEST_ENV.PADDLE_WEBHOOK_SECRET,
      expiredTs
    );

    const req = makeRequest("http://localhost/api/webhook/paddle", rawBody, {
      "paddle-signature": signature,
    });
    const res = await paddleWebhookPost(req);

    expect(res.status).toBe(400);
    expect(recorder.processedInsertCalls).toHaveLength(0);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("returns 400 on invalid JSON body even with a valid signature", async () => {
    const rawBody = "{not-valid-json";
    const signature = await signPaddleWebhook(
      rawBody,
      TEST_ENV.PADDLE_WEBHOOK_SECRET
    );

    const req = makeRequest("http://localhost/api/webhook/paddle", rawBody, {
      "paddle-signature": signature,
    });
    const res = await paddleWebhookPost(req);

    expect(res.status).toBe(400);
    expect(recorder.processedInsertCalls).toHaveLength(0);
  });

  it.each([
    { item: "flames_15", amount: 15 },
    { item: "flames_35", amount: 35 },
    { item: "flames_100", amount: 100 },
  ])(
    "records idempotency key and increments credits by $amount on transaction.completed for $item",
    async ({ item, amount }) => {
      const transactionId = `txn_${item}_001`;
      const userId = "user_flame_buyer";
      const rawBody = JSON.stringify({
        event_type: "transaction.completed",
        data: {
          id: transactionId,
          custom_data: { userId, item },
        },
      });
      const signature = await signPaddleWebhook(
        rawBody,
        TEST_ENV.PADDLE_WEBHOOK_SECRET
      );

      const req = makeRequest("http://localhost/api/webhook/paddle", rawBody, {
        "paddle-signature": signature,
      });
      const res = await paddleWebhookPost(req);
      const body = await res.json();

      expect(res.status).toBe(200);
      expect(body).toEqual({ received: true });

      expect(recorder.processedInsertCalls).toHaveLength(1);
      expect(recorder.processedInsertCalls[0]!.values).toMatchObject({
        transaction_id: `transaction.completed:${transactionId}`,
      });

      expect(mocks.rpc).toHaveBeenCalledWith("increment_user_credits", {
        user_id: userId,
        amount,
      });
    }
  );

  it("multiplies flames by item quantity when quantity > 1 on transaction.completed", async () => {
    const transactionId = "txn_flames_qty2";
    const userId = "user_qty";
    const rawBody = JSON.stringify({
      event_type: "transaction.completed",
      data: {
        id: transactionId,
        items: [{ quantity: 2 }],
        custom_data: { userId, item: "flames_15" },
      },
    });
    const signature = await signPaddleWebhook(
      rawBody,
      TEST_ENV.PADDLE_WEBHOOK_SECRET
    );

    const req = makeRequest("http://localhost/api/webhook/paddle", rawBody, {
      "paddle-signature": signature,
    });
    const res = await paddleWebhookPost(req);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body).toEqual({ received: true });
    expect(mocks.rpc).toHaveBeenCalledWith("increment_user_credits", {
      user_id: userId,
      amount: 30,
    });
  });

  it("records idempotency key and upserts is_premium=true on transaction.completed for top_openers", async () => {
    const transactionId = "txn_top_openers_001";
    const userId = "user_top_buyer";
    const rawBody = JSON.stringify({
      event_type: "transaction.completed",
      data: {
        id: transactionId,
        custom_data: { userId, item: "top_openers" },
      },
    });
    const signature = await signPaddleWebhook(
      rawBody,
      TEST_ENV.PADDLE_WEBHOOK_SECRET
    );

    const req = makeRequest("http://localhost/api/webhook/paddle", rawBody, {
      "paddle-signature": signature,
    });
    const res = await paddleWebhookPost(req);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body).toEqual({ received: true });

    expect(recorder.processedInsertCalls).toHaveLength(1);
    expect(recorder.processedInsertCalls[0]!.values).toMatchObject({
      transaction_id: `transaction.completed:${transactionId}`,
    });

    expect(recorder.usersUpsertCalls).toHaveLength(1);
    expect(recorder.usersUpsertCalls[0]!.values).toEqual({
      id: userId,
      is_premium: true,
    });
    expect(recorder.usersUpsertCalls[0]!.options).toEqual({
      onConflict: "id",
    });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("returns 200 { received: true, duplicate: true } on duplicate webhook without incrementing credits or upserting users", async () => {
    const transactionId = "txn_duplicate_999";
    recorder = setupSupabaseMock([`transaction.completed:${transactionId}`]);

    const rawBody = JSON.stringify({
      event_type: "transaction.completed",
      data: {
        id: transactionId,
        custom_data: { userId: "user_dup", item: "flames_15" },
      },
    });
    const signature = await signPaddleWebhook(
      rawBody,
      TEST_ENV.PADDLE_WEBHOOK_SECRET
    );

    const req = makeRequest("http://localhost/api/webhook/paddle", rawBody, {
      "paddle-signature": signature,
    });
    const res = await paddleWebhookPost(req);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body).toEqual({ received: true, duplicate: true });
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(recorder.usersUpsertCalls).toHaveLength(0);
  });

  it("handles approved refund transaction.adjusted for flames_15 via adjust_user_credits_floor", async () => {
    const adjustmentId = "adj_refund_15";
    const transactionId = "txn_orig_15";
    const userId = "user_refund_flames";
    const rawBody = JSON.stringify({
      event_type: "transaction.adjusted",
      data: {
        id: adjustmentId,
        transaction_id: transactionId,
        action: "refund",
        status: "approved",
        custom_data: { userId, item: "flames_15" },
      },
    });
    const signature = await signPaddleWebhook(
      rawBody,
      TEST_ENV.PADDLE_WEBHOOK_SECRET
    );

    const req = makeRequest("http://localhost/api/webhook/paddle", rawBody, {
      "paddle-signature": signature,
    });
    const res = await paddleWebhookPost(req);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body).toEqual({ received: true });

    expect(recorder.processedInsertCalls).toHaveLength(1);
    expect(recorder.processedInsertCalls[0]!.values).toMatchObject({
      transaction_id: `transaction.adjusted:${adjustmentId}`,
    });

    expect(mocks.rpc).toHaveBeenCalledWith("adjust_user_credits_floor", {
      p_user_id: userId,
      p_delta: -15,
    });
  });

  it("handles approved refund transaction.adjusted for top_openers by setting is_premium=false", async () => {
    const transactionId = "txn_refund_top";
    const userId = "user_refund_premium";
    const rawBody = JSON.stringify({
      event_type: "transaction.adjusted",
      data: {
        transaction_id: transactionId,
        action: "refund",
        status: "approved",
        custom_data: { userId, item: "top_openers" },
      },
    });
    const signature = await signPaddleWebhook(
      rawBody,
      TEST_ENV.PADDLE_WEBHOOK_SECRET
    );

    const req = makeRequest("http://localhost/api/webhook/paddle", rawBody, {
      "paddle-signature": signature,
    });
    const res = await paddleWebhookPost(req);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body).toEqual({ received: true });

    expect(recorder.processedInsertCalls).toHaveLength(1);
    expect(recorder.processedInsertCalls[0]!.values).toMatchObject({
      transaction_id: `transaction.adjusted:${transactionId}`,
    });

    expect(recorder.usersUpdateCalls).toHaveLength(1);
    expect(recorder.usersUpdateCalls[0]!.values).toEqual({ is_premium: false });
    expect(recorder.usersUpdateCalls[0]!.filters).toEqual({ id: userId });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it.each(["adjustment.created", "adjustment.updated"] as const)(
    "handles approved refund %s event by adjusting user credits via adjust_user_credits_floor",
    async (eventType) => {
      const adjustmentId = `adj_${eventType.replace(".", "_")}`;
      const userId = "user_adj_refund";
      const rawBody = JSON.stringify({
        event_type: eventType,
        data: {
          id: adjustmentId,
          transaction_id: "txn_adj_orig",
          action: "refund",
          status: "approved",
          custom_data: { userId, item: "flames_35" },
        },
      });
      const signature = await signPaddleWebhook(
        rawBody,
        TEST_ENV.PADDLE_WEBHOOK_SECRET
      );

      const req = makeRequest("http://localhost/api/webhook/paddle", rawBody, {
        "paddle-signature": signature,
      });
      const res = await paddleWebhookPost(req);
      const body = await res.json();

      expect(res.status).toBe(200);
      expect(body).toEqual({ received: true });
      expect(recorder.processedInsertCalls).toHaveLength(1);
      expect(recorder.processedInsertCalls[0]!.values).toMatchObject({
        transaction_id: `transaction.adjusted:${adjustmentId}`,
      });
      expect(mocks.rpc).toHaveBeenCalledWith("adjust_user_credits_floor", {
        p_user_id: userId,
        p_delta: -35,
      });
    }
  );

  it.each([
    { action: "refund", status: "pending_approval" },
    { action: "refund", status: "rejected" },
    { action: "credit", status: "approved" },
  ])(
    "ignores transaction.adjusted with action=$action and status=$status without modifying credits or premium",
    async ({ action, status }) => {
      const rawBody = JSON.stringify({
        event_type: "transaction.adjusted",
        data: {
          id: "adj_ignored",
          transaction_id: "txn_ignored",
          action,
          status,
          custom_data: { userId: "user_ignored", item: "flames_15" },
        },
      });
      const signature = await signPaddleWebhook(
        rawBody,
        TEST_ENV.PADDLE_WEBHOOK_SECRET
      );

      const req = makeRequest("http://localhost/api/webhook/paddle", rawBody, {
        "paddle-signature": signature,
      });
      const res = await paddleWebhookPost(req);
      const body = await res.json();

      expect(res.status).toBe(200);
      expect(body).toEqual({ received: true });
      expect(mocks.rpc).not.toHaveBeenCalled();
      expect(recorder.usersUpdateCalls).toHaveLength(0);
      expect(recorder.usersUpsertCalls).toHaveLength(0);
    }
  );
});

describe("POST /api/webhook/clerk", () => {
  it.each([
    { missing: "svix-id" },
    { missing: "svix-timestamp" },
    { missing: "svix-signature" },
  ])("returns 400 when $missing header is missing", async ({ missing }) => {
    const rawBody = JSON.stringify({
      type: "user.created",
      data: { id: "user_new" },
    });
    const tsSec = Math.floor(Date.now() / 1000);
    const svixId = "msg_123";
    const sig = await signClerkWebhook(
      rawBody,
      svixId,
      tsSec,
      TEST_ENV.CLERK_WEBHOOK_SECRET
    );

    const headers: Record<string, string> = {
      "svix-id": svixId,
      "svix-timestamp": String(tsSec),
      "svix-signature": sig,
    };
    delete headers[missing];

    const req = makeRequest("http://localhost/api/webhook/clerk", rawBody, headers);
    const res = await clerkWebhookPost(req);

    expect(res.status).toBe(400);
    expect(recorder.usersUpsertCalls).toHaveLength(0);
  });

  it("returns 400 for an invalid Clerk signature", async () => {
    const rawBody = JSON.stringify({
      type: "user.created",
      data: { id: "user_bad_sig" },
    });
    const tsSec = Math.floor(Date.now() / 1000);

    const req = makeRequest("http://localhost/api/webhook/clerk", rawBody, {
      "svix-id": "msg_bad_sig",
      "svix-timestamp": String(tsSec),
      "svix-signature": "v1,aW52YWxpZC1zaWduYXR1cmU=",
    });
    const res = await clerkWebhookPost(req);

    expect(res.status).toBe(400);
    expect(recorder.usersUpsertCalls).toHaveLength(0);
  });

  it("returns 400 when svix-timestamp is expired (> 300s old)", async () => {
    const rawBody = JSON.stringify({
      type: "user.created",
      data: { id: "user_expired" },
    });
    const expiredTs = Math.floor(Date.now() / 1000) - 301;
    const svixId = "msg_expired";
    const sig = await signClerkWebhook(
      rawBody,
      svixId,
      expiredTs,
      TEST_ENV.CLERK_WEBHOOK_SECRET
    );

    const req = makeRequest("http://localhost/api/webhook/clerk", rawBody, {
      "svix-id": svixId,
      "svix-timestamp": String(expiredTs),
      "svix-signature": sig,
    });
    const res = await clerkWebhookPost(req);

    expect(res.status).toBe(400);
    expect(recorder.usersUpsertCalls).toHaveLength(0);
  });

  it("returns 400 on invalid JSON body even with a valid signature", async () => {
    const rawBody = "{not-valid-json";
    const tsSec = Math.floor(Date.now() / 1000);
    const svixId = "msg_bad_json";
    const sig = await signClerkWebhook(
      rawBody,
      svixId,
      tsSec,
      TEST_ENV.CLERK_WEBHOOK_SECRET
    );

    const req = makeRequest("http://localhost/api/webhook/clerk", rawBody, {
      "svix-id": svixId,
      "svix-timestamp": String(tsSec),
      "svix-signature": sig,
    });
    const res = await clerkWebhookPost(req);

    expect(res.status).toBe(400);
    expect(recorder.usersUpsertCalls).toHaveLength(0);
  });

  it("upserts user with INITIAL_CREDITS (5) and is_premium=false on user.created", async () => {
    expect(INITIAL_CREDITS).toBe(5);

    const userId = "user_created_123";
    const rawBody = JSON.stringify({
      type: "user.created",
      data: { id: userId },
    });
    const tsSec = Math.floor(Date.now() / 1000);
    const svixId = "msg_created_1";
    const sig = await signClerkWebhook(
      rawBody,
      svixId,
      tsSec,
      TEST_ENV.CLERK_WEBHOOK_SECRET
    );

    const req = makeRequest("http://localhost/api/webhook/clerk", rawBody, {
      "svix-id": svixId,
      "svix-timestamp": String(tsSec),
      "svix-signature": sig,
    });
    const res = await clerkWebhookPost(req);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body).toEqual({ received: true });
    expect(recorder.usersUpsertCalls).toHaveLength(1);
    expect(recorder.usersUpsertCalls[0]!.values).toEqual({
      id: userId,
      credits: INITIAL_CREDITS,
      is_premium: false,
    });
    expect(recorder.usersUpsertCalls[0]!.options).toEqual({
      onConflict: "id",
      ignoreDuplicates: true,
    });
  });

  it("returns 200 { received: true } for non-user.created events without touching users", async () => {
    const rawBody = JSON.stringify({
      type: "user.updated",
      data: { id: "user_updated_123" },
    });
    const tsSec = Math.floor(Date.now() / 1000);
    const svixId = "msg_updated_1";
    const sig = await signClerkWebhook(
      rawBody,
      svixId,
      tsSec,
      TEST_ENV.CLERK_WEBHOOK_SECRET
    );

    const req = makeRequest("http://localhost/api/webhook/clerk", rawBody, {
      "svix-id": svixId,
      "svix-timestamp": String(tsSec),
      "svix-signature": sig,
    });
    const res = await clerkWebhookPost(req);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body).toEqual({ received: true });
    expect(recorder.usersUpsertCalls).toHaveLength(0);
    expect(recorder.usersUpdateCalls).toHaveLength(0);
  });
});
