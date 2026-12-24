import { NextRequest, NextResponse } from "next/server";
import { IMPROVE_COST } from "@/consts";
import {
  deductUserCredits,
  jsonError,
  parseAndValidate,
  rateLimitResponse,
  refundUserCredits,
  requireAuth,
} from "@/lib/api-helpers";
import { checkRateLimit } from "@/lib/ratelimit";
import { validateImproveRequest } from "@/lib/validation";
import { improveOpenerWithAI } from "@/services/ai";

export async function POST(req: NextRequest) {
  const authResult = await requireAuth("Sign in to use this feature.");
  if (!authResult.ok) return authResult.response;
  const userId = authResult.data;

  const parsed = await parseAndValidate(req, validateImproveRequest);
  if (!parsed.ok) return parsed.response;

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

  try {
    const result = await improveOpenerWithAI({
      opener,
      feedback,
      app,
      screenshots,
    });

    return NextResponse.json({ variants: result.variants });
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
