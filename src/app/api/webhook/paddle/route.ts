import { FLAMES_BY_ITEM } from "@/consts";
import { trackServerEvent } from "@/lib/analytics";
import { jsonError } from "@/lib/api-helpers";
import { verifyPaddleSignature } from "@/lib/crypto";
import { supabaseServer } from "@/lib/supabase-server";
import { NextRequest, NextResponse } from "next/server";

type PaddleCustomData = {
  userId?: unknown;
  item?: unknown;
};

type PaddleEventData = {
  id?: unknown;
  transaction_id?: unknown;
  action?: unknown;
  status?: unknown;
  items?: unknown;
  custom_data?: PaddleCustomData | null;
};

type PaddleWebhookEvent = {
  event_type?: unknown;
  data?: PaddleEventData | null;
};

function asNonEmptyString(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function isFlamePackItem(item: string): boolean {
  return Object.prototype.hasOwnProperty.call(FLAMES_BY_ITEM, item);
}

function resolveItemQuantity(data: PaddleEventData): number {
  if (!Array.isArray(data.items) || data.items.length === 0) return 1;
  const first = data.items[0] as { quantity?: unknown } | null | undefined;
  const qty = first?.quantity;
  return typeof qty === "number" && Number.isInteger(qty) && qty >= 1 ? qty : 1;
}

async function recordProcessedTransaction(
  idempotencyKey: string,
  eventType: string,
  userId: string,
  item: string | null
): Promise<"recorded" | "duplicate" | "error"> {
  const { error } = await supabaseServer.from("processed_transactions").insert({
    transaction_id: idempotencyKey,
    event_type: eventType,
    user_id: userId,
    item,
  });

  if (!error) return "recorded";
  if (error.code === "23505") return "duplicate";
  return "error";
}

async function rollbackProcessedTransaction(
  idempotencyKey: string
): Promise<void> {
  try {
    await supabaseServer
      .from("processed_transactions")
      .delete()
      .eq("transaction_id", idempotencyKey);
  } catch {
    // Best-effort rollback so Paddle retries can reprocess transient failures.
  }
}

async function handleTransactionCompleted(
  data: PaddleEventData
): Promise<NextResponse> {
  const transactionId = asNonEmptyString(data.id);
  const userId = asNonEmptyString(data.custom_data?.userId);
  const item = asNonEmptyString(data.custom_data?.item);

  if (!transactionId || !userId || !item) {
    return NextResponse.json({ received: true });
  }

  const idempotencyKey = `transaction.completed:${transactionId}`;
  const recordStatus = await recordProcessedTransaction(
    idempotencyKey,
    "transaction.completed",
    userId,
    item
  );

  if (recordStatus === "duplicate") {
    return NextResponse.json({ received: true, duplicate: true });
  }
  if (recordStatus === "error") {
    return jsonError("Failed to record transaction.", 500);
  }

  let flamesAdded: number | undefined;

  if (item === "top_openers") {
    const { error } = await supabaseServer
      .from("users")
      .upsert({ id: userId, is_premium: true }, { onConflict: "id" });

    if (error) {
      await rollbackProcessedTransaction(idempotencyKey);
      return jsonError("Failed to update user premium status.", 500);
    }
  } else if (isFlamePackItem(item)) {
    const flamesToAdd = FLAMES_BY_ITEM[item]! * resolveItemQuantity(data);
    flamesAdded = flamesToAdd;
    const { error } = await supabaseServer.rpc("increment_user_credits", {
      user_id: userId,
      amount: flamesToAdd,
    });

    if (error) {
      await rollbackProcessedTransaction(idempotencyKey);
      return jsonError("Failed to increment user credits.", 500);
    }
  }

  await trackServerEvent("purchase_completed", userId, {
    item,
    transaction_id: transactionId,
    flames: flamesAdded,
  });

  return NextResponse.json({ received: true });
}

async function resolveRefundTarget(
  data: PaddleEventData,
  transactionId: string | null
): Promise<{ userId: string | null; item: string | null }> {
  let userId = asNonEmptyString(data.custom_data?.userId);
  let item = asNonEmptyString(data.custom_data?.item);

  if ((!userId || !item) && transactionId) {
    const { data: originalTx } = await supabaseServer
      .from("processed_transactions")
      .select("user_id, item")
      .eq("transaction_id", `transaction.completed:${transactionId}`)
      .maybeSingle();

    const row = originalTx as {
      user_id?: string | null;
      item?: string | null;
    } | null;

    userId = userId ?? asNonEmptyString(row?.user_id);
    item = item ?? asNonEmptyString(row?.item);
  }

  return { userId, item };
}

async function handleTransactionAdjusted(
  data: PaddleEventData
): Promise<NextResponse> {
  if (data.action !== "refund" || data.status !== "approved") {
    return NextResponse.json({ received: true });
  }

  const adjustmentId = asNonEmptyString(data.id);
  const transactionId = asNonEmptyString(data.transaction_id);
  const idempotencySuffix = adjustmentId || transactionId;
  if (!idempotencySuffix) {
    return NextResponse.json({ received: true });
  }

  const { userId, item } = await resolveRefundTarget(data, transactionId);
  if (!userId || !item) {
    return NextResponse.json({ received: true });
  }

  const adjustmentKey = `transaction.adjusted:${idempotencySuffix}`;
  const recordStatus = await recordProcessedTransaction(
    adjustmentKey,
    "transaction.adjusted",
    userId,
    item
  );

  if (recordStatus === "duplicate") {
    return NextResponse.json({ received: true, duplicate: true });
  }
  if (recordStatus === "error") {
    return jsonError("Failed to record refund adjustment.", 500);
  }

  if (item === "top_openers") {
    const { error } = await supabaseServer
      .from("users")
      .update({ is_premium: false })
      .eq("id", userId);

    if (error) {
      await rollbackProcessedTransaction(adjustmentKey);
      return jsonError("Failed to revoke premium status.", 500);
    }
  } else if (isFlamePackItem(item)) {
    const flames = FLAMES_BY_ITEM[item]!;
    const { error } = await supabaseServer.rpc("adjust_user_credits_floor", {
      p_user_id: userId,
      p_delta: -flames,
    });

    if (error) {
      await rollbackProcessedTransaction(adjustmentKey);
      return jsonError("Failed to adjust user credits.", 500);
    }
  }

  return NextResponse.json({ received: true });
}

/**
 * Verifies and processes Paddle billing webhooks idempotently.
 */
export async function POST(req: NextRequest): Promise<NextResponse> {
  const signature = req.headers.get("paddle-signature");
  const rawBody = await req.text();

  if (!signature) {
    return jsonError("Missing signature", 400);
  }

  const secret = process.env.PADDLE_WEBHOOK_SECRET?.trim();
  if (!secret) {
    return jsonError("Paddle webhook secret is not configured.", 500);
  }

  const isValid = await verifyPaddleSignature(rawBody, signature, secret);
  if (!isValid) {
    return jsonError("Invalid signature", 400);
  }

  let event: PaddleWebhookEvent;
  try {
    event = JSON.parse(rawBody) as PaddleWebhookEvent;
  } catch {
    return jsonError("Invalid JSON body.", 400);
  }

  if (typeof event !== "object" || event === null) {
    return jsonError("Invalid JSON body.", 400);
  }

  const eventData = event.data;
  if (!eventData || typeof eventData !== "object") {
    return NextResponse.json({ received: true });
  }

  if (event.event_type === "transaction.completed") {
    return handleTransactionCompleted(eventData);
  }

  if (
    event.event_type === "adjustment.created" ||
    event.event_type === "adjustment.updated" ||
    event.event_type === "transaction.adjusted"
  ) {
    return handleTransactionAdjusted(eventData);
  }

  return NextResponse.json({ received: true });
}
