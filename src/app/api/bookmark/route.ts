import { NextRequest, NextResponse } from "next/server";
import {
  jsonError,
  parseAndValidate,
  requireAuth,
  type ResultOrResponse,
} from "@/lib/api-helpers";
import { supabaseServer } from "@/lib/supabase-server";
import { validateBookmarkRequest } from "@/lib/validation";

type AddBookmarkRpcResult = {
  status?:
    | "not_found"
    | "not_public"
    | "own_opener"
    | "already_bookmarked"
    | "added";
  bookmark_count?: number;
  awarded?: boolean;
};

type RemoveBookmarkRpcResult = {
  status?: "not_bookmarked" | "removed";
  bookmark_count?: number;
};

async function parseAuthorizedBookmark(
  req: NextRequest
): Promise<ResultOrResponse<{ userId: string; openerId: string }>> {
  const authResult = await requireAuth();
  if (!authResult.ok) return authResult;

  const parsed = await parseAndValidate(req, validateBookmarkRequest);
  if (!parsed.ok) return parsed;

  return {
    ok: true,
    data: {
      userId: authResult.data,
      openerId: parsed.data.opener_id,
    },
  };
}

export async function POST(req: NextRequest) {
  const context = await parseAuthorizedBookmark(req);
  if (!context.ok) return context.response;

  const { userId, openerId } = context.data;

  const { data, error } = await supabaseServer.rpc("add_public_bookmark", {
    p_user_id: userId,
    p_opener_id: openerId,
  });

  if (error) {
    return jsonError(error.message, 500);
  }

  const result = (data ?? {}) as AddBookmarkRpcResult;

  switch (result.status) {
    case "not_found":
      return jsonError("Opener not found.", 404);
    case "not_public":
      return jsonError("Cannot bookmark a private opener.", 403);
    case "own_opener":
      return jsonError("Cannot bookmark your own opener.", 403);
    case "already_bookmarked":
      return NextResponse.json({
        success: true,
        alreadyBookmarked: true,
        bookmark_count: result.bookmark_count ?? 0,
      });
    case "added":
      return NextResponse.json({
        success: true,
        alreadyBookmarked: false,
        bookmark_count: result.bookmark_count ?? 0,
        awarded: Boolean(result.awarded),
      });
    default:
      return jsonError("Unexpected bookmark response.", 500);
  }
}

export async function DELETE(req: NextRequest) {
  const context = await parseAuthorizedBookmark(req);
  if (!context.ok) return context.response;

  const { userId, openerId } = context.data;

  const { data, error } = await supabaseServer.rpc("remove_public_bookmark", {
    p_user_id: userId,
    p_opener_id: openerId,
  });

  if (error) {
    return jsonError(error.message, 500);
  }

  const result = (data ?? {}) as RemoveBookmarkRpcResult;

  if (result.status === "not_bookmarked" || result.status === "removed") {
    return NextResponse.json({
      success: true,
      bookmark_count: result.bookmark_count ?? 0,
    });
  }

  return jsonError("Unexpected bookmark response.", 500);
}
