import { INITIAL_CREDITS } from "@/consts";
import { ensureUserExists } from "@/lib/api-helpers";
import { supabaseServer } from "@/lib/supabase-server";
import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

export async function GET() {
  const { userId } = await auth();

  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: user, error } = await supabaseServer
    .from("users")
    .select("credits")
    .eq("id", userId)
    .maybeSingle();

  if (error) {
    return NextResponse.json({ credits: 0 });
  }

  if (!user) {
    const ensured = await ensureUserExists(userId);
    if (!ensured) {
      return NextResponse.json({ credits: 0 });
    }

    const { data: createdUser } = await supabaseServer
      .from("users")
      .select("credits")
      .eq("id", userId)
      .maybeSingle();

    return NextResponse.json({
      credits:
        typeof createdUser?.credits === "number"
          ? createdUser.credits
          : INITIAL_CREDITS,
    });
  }

  return NextResponse.json({ credits: user.credits });
}
