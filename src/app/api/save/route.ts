import { NextRequest, NextResponse } from "next/server";
import {
  getRatingSigningSecret,
  jsonError,
  parseAndValidate,
  requireAuth,
} from "@/lib/api-helpers";
import { verifyRatingToken } from "@/lib/crypto";
import { supabaseServer } from "@/lib/supabase-server";
import { validateSaveRequest } from "@/lib/validation";

export async function POST(req: NextRequest) {
  const authResult = await requireAuth();
  if (!authResult.ok) return authResult.response;
  const userId = authResult.data;

  const parsed = await parseAndValidate(req, validateSaveRequest);
  if (!parsed.ok) return parsed.response;

  const signingSecret = getRatingSigningSecret();
  if (!signingSecret) {
    return jsonError("Rating signing secret is not configured.", 500);
  }

  const { opener, score, feedback, ratingToken } = parsed.data;

  const isValidToken = await verifyRatingToken(
    ratingToken,
    { opener, score, feedback },
    signingSecret
  );
  if (!isValidToken) {
    return jsonError("Invalid or expired rating token.", 403);
  }

  const { error: upsertError } = await supabaseServer
    .from("users")
    .upsert({ id: userId }, { onConflict: "id", ignoreDuplicates: true });

  if (upsertError) {
    return jsonError(upsertError.message, 500);
  }

  const { data, error: insertError } = await supabaseServer
    .from("openers")
    .insert({
      user_id: userId,
      text: opener,
      score,
      feedback,
      is_public: false,
    })
    .select("id")
    .single();

  if (insertError || !data) {
    return jsonError(insertError?.message ?? "Failed to save opener.", 500);
  }

  return NextResponse.json({ success: true, id: data.id });
}
