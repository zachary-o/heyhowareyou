import { auth } from "@clerk/nextjs/server";
import { NextRequest, NextResponse } from "next/server";
import { INITIAL_CREDITS } from "@/consts";
import { supabaseServer } from "@/lib/supabase-server";
import type { ValidationResult } from "@/lib/validation";

export type ResultOrResponse<T> =
  | { ok: true; data: T }
  | { ok: false; response: NextResponse };

/**
 * Creates a standardized JSON error response.
 */
export function jsonError(
  message: string,
  status: number,
  headers?: HeadersInit
): NextResponse {
  return NextResponse.json({ error: message }, { status, headers });
}

/**
 * Creates a 429 Too Many Requests response with a Retry-After header.
 */
export function rateLimitResponse(retryAfterSeconds?: number): NextResponse {
  const retryAfter = String(retryAfterSeconds ?? 60);
  return jsonError("Too many requests. Please try again later.", 429, {
    "Retry-After": retryAfter,
  });
}

/**
 * Ensures the request is authenticated via Clerk and returns the userId.
 */
export async function requireAuth(
  unauthorizedMessage = "Unauthorized"
): Promise<ResultOrResponse<string>> {
  const { userId } = await auth();
  if (!userId) {
    return { ok: false, response: jsonError(unauthorizedMessage, 401) };
  }
  return { ok: true, data: userId };
}

/**
 * Safely parses a JSON request body, returning a 400 response on malformed JSON.
 */
export async function parseJsonBody(
  req: NextRequest
): Promise<ResultOrResponse<unknown>> {
  try {
    const data: unknown = await req.json();
    return { ok: true, data };
  } catch {
    return { ok: false, response: jsonError("Invalid JSON body.", 400) };
  }
}

/**
 * Parses and validates a JSON request body using the provided validator function.
 */
export async function parseAndValidate<T>(
  req: NextRequest,
  validator: (body: unknown) => ValidationResult<T>
): Promise<ResultOrResponse<T>> {
  const parsed = await parseJsonBody(req);
  if (!parsed.ok) return parsed;

  const validated = validator(parsed.data);
  if (!validated.ok) {
    return {
      ok: false,
      response: jsonError(validated.error, validated.status),
    };
  }

  return { ok: true, data: validated.data };
}

/**
 * Reads RATING_SIGNING_SECRET from the environment, returning null if missing or blank.
 */
export function getRatingSigningSecret(): string | null {
  const secret =
    typeof process !== "undefined"
      ? process.env.RATING_SIGNING_SECRET?.trim()
      : undefined;
  return secret && secret.length > 0 ? secret : null;
}

/**
 * Atomically ensures a row exists in `users` with INITIAL_CREDITS.
 * Uses ON CONFLICT DO NOTHING so existing balances/premium flags are never overwritten.
 */
export async function ensureUserExists(userId: string): Promise<boolean> {
  const { error } = await supabaseServer
    .from("users")
    .upsert(
      { id: userId, credits: INITIAL_CREDITS, is_premium: false },
      { onConflict: "id", ignoreDuplicates: true }
    );

  if (error) {
    console.error("Failed to ensure user row:", error.message);
    return false;
  }

  return true;
}

/**
 * Atomically deducts credits for a user, returning a 402 or 500 response on failure.
 * Lazily initializes missing user rows (e.g. if Clerk webhook was delayed) once before returning 402.
 */
export async function deductUserCredits(
  userId: string,
  amount: number
): Promise<ResultOrResponse<number>> {
  let { data: remaining, error } = await supabaseServer.rpc("deduct_credits", {
    user_id: userId,
    amount,
  });

  if (error) {
    return {
      ok: false,
      response: jsonError("Failed to deduct credits.", 500),
    };
  }

  if (remaining === null) {
    const { data: existingUser, error: lookupError } = await supabaseServer
      .from("users")
      .select("id")
      .eq("id", userId)
      .maybeSingle();

    if (!lookupError && !existingUser) {
      const created = await ensureUserExists(userId);
      if (created) {
        const retry = await supabaseServer.rpc("deduct_credits", {
          user_id: userId,
          amount,
        });
        remaining = retry.data;
        error = retry.error;

        if (error) {
          return {
            ok: false,
            response: jsonError("Failed to deduct credits.", 500),
          };
        }
      }
    }
  }

  if (remaining === null || typeof remaining !== "number") {
    return {
      ok: false,
      response: jsonError(
        "Not enough Flames. Purchase more to continue.",
        402
      ),
    };
  }

  return { ok: true, data: remaining };
}

/**
 * Refunds credits to a user after a downstream AI call failure.
 */
export async function refundUserCredits(
  userId: string,
  amount: number
): Promise<void> {
  try {
    const { error } = await supabaseServer.rpc("increment_user_credits", {
      user_id: userId,
      amount,
    });
    if (error) {
      console.error("Failed to refund user credits:", error.message);
    }
  } catch (err) {
    console.error("Failed to refund user credits:", err);
  }
}
