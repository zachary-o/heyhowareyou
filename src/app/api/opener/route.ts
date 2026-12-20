import { NextRequest, NextResponse } from "next/server";
import { MIN_PUBLIC_SCORE } from "@/consts";
import { jsonError, parseAndValidate, requireAuth } from "@/lib/api-helpers";
import { supabaseServer } from "@/lib/supabase-server";
import {
  validateDeleteOpenerRequest,
  validatePatchOpenerRequest,
} from "@/lib/validation";

export async function PATCH(req: NextRequest) {
  const authResult = await requireAuth();
  if (!authResult.ok) return authResult.response;
  const userId = authResult.data;

  const parsed = await parseAndValidate(req, validatePatchOpenerRequest);
  if (!parsed.ok) return parsed.response;

  const { id, is_public } = parsed.data;

  const { data: existing, error: fetchError } = await supabaseServer
    .from("openers")
    .select("id, score")
    .eq("id", id)
    .eq("user_id", userId)
    .single();

  if (fetchError) {
    if (fetchError.code === "PGRST116") {
      return jsonError("Opener not found.", 404);
    }
    return jsonError(fetchError.message, 500);
  }

  if (!existing) {
    return jsonError("Opener not found.", 404);
  }

  if (is_public && existing.score < MIN_PUBLIC_SCORE) {
    return jsonError(
      `Only openers with a score of ${MIN_PUBLIC_SCORE} or higher can be made public.`,
      403
    );
  }

  const { error: updateError } = await supabaseServer
    .from("openers")
    .update({ is_public })
    .eq("id", id)
    .eq("user_id", userId);

  if (updateError) {
    return jsonError(updateError.message, 500);
  }

  return NextResponse.json({ success: true });
}

export async function DELETE(req: NextRequest) {
  const authResult = await requireAuth();
  if (!authResult.ok) return authResult.response;
  const userId = authResult.data;

  const parsed = await parseAndValidate(req, validateDeleteOpenerRequest);
  if (!parsed.ok) return parsed.response;

  const { id } = parsed.data;

  const { data, error } = await supabaseServer
    .from("openers")
    .delete()
    .eq("id", id)
    .eq("user_id", userId)
    .select("id")
    .maybeSingle();

  if (error) {
    if (error.code === "PGRST116") {
      return jsonError("Opener not found.", 404);
    }
    console.error("[DELETE /api/opener]", error.message);
    return jsonError("Failed to delete opener.", 500);
  }

  if (!data) {
    return jsonError("Opener not found.", 404);
  }

  return NextResponse.json({ success: true });
}
