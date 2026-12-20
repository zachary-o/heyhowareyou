import { NextRequest, NextResponse } from "next/server";
import { INITIAL_CREDITS } from "@/consts";
import { jsonError } from "@/lib/api-helpers";
import { verifyClerkSignature } from "@/lib/crypto";
import { supabaseServer } from "@/lib/supabase-server";

type ClerkWebhookEvent = {
  type?: unknown;
  data?: {
    id?: unknown;
  } | null;
};

/**
 * Verifies and processes Clerk/Svix user lifecycle webhooks.
 */
export async function POST(req: NextRequest): Promise<NextResponse> {
  const svixId = req.headers.get("svix-id");
  const svixTimestamp = req.headers.get("svix-timestamp");
  const svixSignature = req.headers.get("svix-signature");
  const rawBody = await req.text();

  if (!svixId || !svixTimestamp || !svixSignature) {
    return jsonError("Missing headers", 400);
  }

  const secret = process.env.CLERK_WEBHOOK_SECRET?.trim();
  if (!secret) {
    return jsonError("Clerk webhook secret is not configured.", 500);
  }

  const isValid = await verifyClerkSignature(
    rawBody,
    svixId,
    svixTimestamp,
    svixSignature,
    secret
  );

  if (!isValid) {
    return jsonError("Invalid signature", 400);
  }

  let event: ClerkWebhookEvent;
  try {
    event = JSON.parse(rawBody) as ClerkWebhookEvent;
  } catch {
    return jsonError("Invalid JSON body.", 400);
  }

  if (typeof event !== "object" || event === null) {
    return jsonError("Invalid JSON body.", 400);
  }

  if (event.type === "user.created") {
    const userId = event.data?.id;
    if (typeof userId === "string" && userId.length > 0) {
      const { error } = await supabaseServer
        .from("users")
        .upsert(
          { id: userId, credits: INITIAL_CREDITS, is_premium: false },
          { onConflict: "id", ignoreDuplicates: true }
        );

      if (error) {
        return jsonError("Failed to initialize user.", 500);
      }
    }
  }

  return NextResponse.json({ received: true });
}
