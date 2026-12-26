import { NextRequest, NextResponse } from "next/server";
import { MIN_PUBLIC_SCORE } from "@/consts";
import { jsonError, parseAndValidate, requireAuth } from "@/lib/api-helpers";
import {
  areOpenersNearDuplicates,
  getRestrictedOpenerFingerprint,
  normalizeOpenerText,
} from "@/lib/opener-fingerprint";
import { supabaseServer } from "@/lib/supabase-server";
import {
  validateDeleteOpenerRequest,
  validatePatchOpenerRequest,
} from "@/lib/validation";
import type { OpenerSource } from "@/types";

type ExistingOpenerRow = {
  id: string;
  text: string;
  normalized_text?: string | null;
  score: number;
  source?: OpenerSource | null;
  has_screenshots?: boolean | null;
  is_public?: boolean | null;
};

type DuplicateCandidateRow = {
  id: string;
  text: string;
  normalized_text?: string | null;
  source?: OpenerSource | null;
  has_screenshots?: boolean | null;
};

const RECENT_PUBLIC_SIMILARITY_SCAN_LIMIT = 300;

async function fetchRecentPublicCandidates(): Promise<{
  data: DuplicateCandidateRow[] | null;
  error: { message: string } | null;
}> {
  const baseQuery = supabaseServer
    .from("openers")
    .select("id, text, normalized_text")
    .eq("is_public", true);

  const maybeOrdered = baseQuery as unknown as {
    order?: (
      col: string,
      opts: { ascending: boolean }
    ) => { limit?: (n: number) => PromiseLike<unknown> };
  };

  if (typeof maybeOrdered.order === "function") {
    const ordered = maybeOrdered.order("created_at", { ascending: false });
    if (typeof ordered.limit === "function") {
      return (await ordered.limit(RECENT_PUBLIC_SIMILARITY_SCAN_LIMIT)) as {
        data: DuplicateCandidateRow[] | null;
        error: { message: string } | null;
      };
    }
  }

  return (await baseQuery) as {
    data: DuplicateCandidateRow[] | null;
    error: { message: string } | null;
  };
}

export async function PATCH(req: NextRequest) {
  const authResult = await requireAuth();
  if (!authResult.ok) return authResult.response;
  const userId = authResult.data;

  const parsed = await parseAndValidate(req, validatePatchOpenerRequest);
  if (!parsed.ok) return parsed.response;

  const { id, is_public } = parsed.data;

  const { data: rawExisting, error: fetchError } = await supabaseServer
    .from("openers")
    .select(
      "id, text, normalized_text, score, source, has_screenshots, is_public"
    )
    .eq("id", id)
    .eq("user_id", userId)
    .single();

  if (fetchError) {
    if (fetchError.code === "PGRST116") {
      return jsonError("Opener not found.", 404);
    }
    return jsonError(fetchError.message, 500);
  }

  const existing = rawExisting as ExistingOpenerRow | null;
  if (!existing) {
    return jsonError("Opener not found.", 404);
  }

  if (is_public) {
    if (existing.score < MIN_PUBLIC_SCORE) {
      return jsonError(
        `Only openers with a score of ${MIN_PUBLIC_SCORE} or higher can be made public.`,
        403
      );
    }

    if (existing.source === "ai") {
      return jsonError(
        "AI-suggested openers are saved for personal use only and cannot be published to Top Openers.",
        403
      );
    }

    if (existing.has_screenshots) {
      return jsonError(
        "Openers rated with profile screenshots stay private and cannot be published to Top Openers.",
        403
      );
    }

    const restrictedKind = await getRestrictedOpenerFingerprint(existing.text);
    if (restrictedKind === "ai") {
      return jsonError(
        "AI-suggested openers are saved for personal use only and cannot be published to Top Openers.",
        403
      );
    }
    if (restrictedKind === "screenshot") {
      return jsonError(
        "Openers rated with profile screenshots stay private and cannot be published to Top Openers.",
        403
      );
    }

    const normalizedCandidate =
      existing.normalized_text || normalizeOpenerText(existing.text);

    const [ownRowsRes, exactPublicRes, recentPublicRes] = await Promise.all([
      supabaseServer
        .from("openers")
        .select("id, text, normalized_text, source, has_screenshots")
        .eq("user_id", userId),
      normalizedCandidate.length > 0
        ? supabaseServer
            .from("openers")
            .select("id, text, normalized_text")
            .eq("is_public", true)
            .eq("normalized_text", normalizedCandidate)
        : Promise.resolve({ data: [], error: null }),
      fetchRecentPublicCandidates(),
    ]);

    if (ownRowsRes.error) {
      return jsonError(ownRowsRes.error.message, 500);
    }
    if (exactPublicRes.error) {
      return jsonError(exactPublicRes.error.message, 500);
    }
    if (recentPublicRes.error) {
      return jsonError(recentPublicRes.error.message, 500);
    }

    const ownRows = (ownRowsRes.data ?? []) as DuplicateCandidateRow[];
    for (const row of ownRows) {
      if (row.id === existing.id) continue;
      if (row.source !== "ai" && !row.has_screenshots) continue;

      if (areOpenersNearDuplicates(existing.text, row.text)) {
        return jsonError(
          row.source === "ai"
            ? "This opener is too close to an AI-suggested rewrite to be published to Top Openers."
            : "This opener is too close to a screenshot-based opener to be published to Top Openers.",
          403
        );
      }
    }

    const exactPublicRows = (exactPublicRes.data ??
      []) as DuplicateCandidateRow[];
    if (exactPublicRows.some((row) => row.id !== existing.id)) {
      return jsonError(
        "An identical opener is already published in Top Openers.",
        409
      );
    }

    const recentPublicRows = (recentPublicRes.data ??
      []) as DuplicateCandidateRow[];
    for (const row of recentPublicRows) {
      if (row.id === existing.id) continue;
      if (areOpenersNearDuplicates(existing.text, row.text)) {
        return jsonError(
          "A nearly identical opener is already published in Top Openers.",
          409
        );
      }
    }
  }

  const { error: updateError } = await supabaseServer
    .from("openers")
    .update({ is_public })
    .eq("id", id)
    .eq("user_id", userId);

  if (updateError) {
    if (updateError.code === "23505") {
      return jsonError(
        "An identical opener is already published in Top Openers.",
        409
      );
    }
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
