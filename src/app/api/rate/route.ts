import { auth } from "@clerk/nextjs/server";
import { NextRequest, NextResponse } from "next/server";
import { FULL_CONTEXT_COST } from "@/consts";
import {
  deductUserCredits,
  getRatingSigningSecret,
  jsonError,
  parseAndValidate,
  rateLimitResponse,
  refundUserCredits,
} from "@/lib/api-helpers";
import { signRatingToken } from "@/lib/crypto";
import { checkRateLimit, getClientIp } from "@/lib/ratelimit";
import { validateRateRequest } from "@/lib/validation";
import { rateOpenerWithAI } from "@/services/ai";

export async function POST(req: NextRequest) {
  const parsed = await parseAndValidate(req, validateRateRequest);
  if (!parsed.ok) return parsed.response;

  const { opener, mode, app, screenshots } = parsed.data;
  const { userId } = await auth();
  

  if (mode === "full" && !userId) {
    return jsonError("Sign in to use full context.", 401);
  }

  const signingSecret = getRatingSigningSecret();
  if (!signingSecret) {
    return jsonError("Rating signing secret is not configured.", 500);
  }

  const rateLimit = await checkRateLimit(
    userId
      ? { identifier: userId, tier: "user" }
      : { identifier: getClientIp(req.headers), tier: "guest" }
  );
  if (!rateLimit.allowed) {
    return rateLimitResponse(rateLimit.retryAfterSeconds);
  }

  const shouldCharge = mode === "full" && userId !== null;
  if (shouldCharge) {
    const deduction = await deductUserCredits(userId, FULL_CONTEXT_COST);
    if (!deduction.ok) return deduction.response;
  }

  try {
    const aiResult = await rateOpenerWithAI({
      opener,
      mode,
      app,
      screenshots,
    });

    const ratingToken = await signRatingToken(
      {
        opener,
        score: aiResult.score,
        feedback: aiResult.feedback,
      },
      signingSecret
    );

    return NextResponse.json({
      score: aiResult.score,
      verdict: aiResult.verdict,
      feedback: aiResult.feedback,
      ratingToken,
    });
  } catch (error: unknown) {
    console.error(
      "[POST /api/rate] AI error:",
      error instanceof Error ? error.message : error
    );
    if (shouldCharge) {
      await refundUserCredits(userId, FULL_CONTEXT_COST);
    }

    return jsonError(
      "AI service is temporarily unavailable. Please try again in a moment.",
      502
    );
  }
}
