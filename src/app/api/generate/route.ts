import { FULL_CONTEXT_COST, MIN_PUBLIC_SCORE } from "@/consts";
import {
  deductUserCredits,
  getRatingSigningSecret,
  jsonError,
  parseAndValidate,
  rateLimitResponse,
  refundUserCredits,
  requireAuth,
} from "@/lib/api-helpers";
import { signRatingToken } from "@/lib/crypto";
import { recordRestrictedOpenerFingerprints } from "@/lib/opener-fingerprint";
import { checkRateLimit } from "@/lib/ratelimit";
import { validateGenerateRequest } from "@/lib/validation";
import { generateOpenersWithAI } from "@/services/ai";
import type { ImprovedVariantItem } from "@/types";
import { NextRequest, NextResponse } from "next/server";

const FALLBACK_GENERATED_FEEDBACK =
  "AI-crafted opener tailored from your match's profile screenshots.";

export async function POST(req: NextRequest) {
  const authResult = await requireAuth("Sign in to use this feature.");
  if (!authResult.ok) return authResult.response;
  const userId = authResult.data;

  const parsed = await parseAndValidate(req, validateGenerateRequest);
  if (!parsed.ok) return parsed.response;

  const signingSecret = getRatingSigningSecret();
  if (!signingSecret) {
    return jsonError("Rating signing secret is not configured.", 500);
  }

  const rateLimit = await checkRateLimit({
    identifier: userId,
    tier: "user",
  });
  if (!rateLimit.allowed) {
    return rateLimitResponse(rateLimit.retryAfterSeconds);
  }

  const deduction = await deductUserCredits(userId, FULL_CONTEXT_COST);
  if (!deduction.ok) return deduction.response;

  const { app, screenshots } = parsed.data;

  try {
    const result = await generateOpenersWithAI({
      app,
      screenshots,
    });

    if (result.invalidScreenshot) {
      return NextResponse.json({
        invalidScreenshot: true,
        feedback: result.feedback,
        variants: [],
        items: [],
      });
    }

    const items: ImprovedVariantItem[] = await Promise.all(
      result.items.map(async (item) => {
        const normalizedScore = Math.max(
          MIN_PUBLIC_SCORE,
          Math.min(10, Math.round(item.score))
        );
        const normalizedFeedback =
          item.feedback.trim() || FALLBACK_GENERATED_FEEDBACK;
        const ratingToken = await signRatingToken(
          {
            opener: item.text,
            score: normalizedScore,
            feedback: normalizedFeedback,
            source: "ai",
            hasScreenshots: true,
          },
          signingSecret
        );

        return {
          text: item.text,
          score: normalizedScore,
          feedback: normalizedFeedback,
          ratingToken,
        };
      })
    );

    const variants = items.map((item) => item.text);
    await recordRestrictedOpenerFingerprints(variants, "ai");

    return NextResponse.json({
      invalidScreenshot: false,
      variants,
      items,
    });
  } catch (error: unknown) {
    console.error(
      "[POST /api/generate] AI error:",
      error instanceof Error ? error.message : error
    );
    await refundUserCredits(userId, FULL_CONTEXT_COST);

    return jsonError(
      "AI service is temporarily unavailable. Please try again in a moment.",
      502
    );
  }
}
