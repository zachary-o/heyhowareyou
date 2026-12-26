import { IMPROVE_COST, MIN_PUBLIC_SCORE } from "@/consts";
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
import { validateImproveRequest } from "@/lib/validation";
import { improveOpenerWithAI } from "@/services/ai";
import type { ImprovedVariantItem } from "@/types";
import { NextRequest, NextResponse } from "next/server";

const FALLBACK_IMPROVED_SCORE = 8;
const FALLBACK_IMPROVED_FEEDBACK =
  "AI-improved opener tailored from your draft.";

export async function POST(req: NextRequest) {
  const authResult = await requireAuth("Sign in to use this feature.");
  if (!authResult.ok) return authResult.response;
  const userId = authResult.data;

  const parsed = await parseAndValidate(req, validateImproveRequest);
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

  const deduction = await deductUserCredits(userId, IMPROVE_COST);
  if (!deduction.ok) return deduction.response;

  const { opener, feedback, app, screenshots } = parsed.data;
  const hasScreenshots = screenshots.length > 0;

  try {
    const result = await improveOpenerWithAI({
      opener,
      feedback,
      app,
      screenshots,
    });

    const rawItems: ImprovedVariantItem[] =
      Array.isArray(result.items) && result.items.length > 0
        ? result.items
        : result.variants.map((text) => ({
            text,
            score: FALLBACK_IMPROVED_SCORE,
            feedback: FALLBACK_IMPROVED_FEEDBACK,
          }));

    const items: ImprovedVariantItem[] = await Promise.all(
      rawItems.map(async (item) => {
        const normalizedScore = Math.max(
          MIN_PUBLIC_SCORE,
          Math.min(10, Math.round(item.score))
        );
        const normalizedFeedback =
          item.feedback.trim() || FALLBACK_IMPROVED_FEEDBACK;
        const ratingToken = await signRatingToken(
          {
            opener: item.text,
            score: normalizedScore,
            feedback: normalizedFeedback,
            source: "ai",
            hasScreenshots,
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
      variants,
      items,
    });
  } catch (error: unknown) {
    console.error(
      "[POST /api/improve] AI error:",
      error instanceof Error ? error.message : error
    );
    await refundUserCredits(userId, IMPROVE_COST);

    return jsonError(
      "AI service is temporarily unavailable. Please try again in a moment.",
      502
    );
  }
}
