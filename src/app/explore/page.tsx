import ExploreUnlockPending from "@/components/ExploreUnlockPending";
import TopOpener from "@/components/TopOpener";
import { MIN_PUBLIC_SCORE } from "@/consts";
import { supabaseServer } from "@/lib/supabase-server";
import { OpenerType } from "@/types";
import { auth } from "@clerk/nextjs/server";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "Top Openers",
  robots: {
    index: false,
    follow: false,
  },
};

const PAGE_SIZE = 20;

export default async function ExplorePage({
  searchParams,
}: {
  searchParams: Promise<{ success?: string; page?: string }>;
}) {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");

  const resolvedParams = await searchParams;
  const showSuccessBanner = resolvedParams.success === "true";

  const { data: user } = await supabaseServer
    .from("users")
    .select("is_premium")
    .eq("id", userId)
    .single();

  if (!user?.is_premium) {
    if (showSuccessBanner) {
      return <ExploreUnlockPending />;
    }
    redirect("/pricing");
  }

  const parsedPage = Number.parseInt(resolvedParams.page ?? "1", 10);
  const page = Number.isFinite(parsedPage) && parsedPage >= 1 ? parsedPage : 1;
  const offset = (page - 1) * PAGE_SIZE;

  const { data: rawOpeners } = await supabaseServer
    .from("openers")
    .select("*")
    .eq("is_public", true)
    .gte("score", MIN_PUBLIC_SCORE)
    .order("created_at", { ascending: false })
    .range(offset, offset + PAGE_SIZE);

  const fetchedOpeners = (rawOpeners ?? []) as OpenerType[];
  const hasNextPage = fetchedOpeners.length > PAGE_SIZE;
  const openers = hasNextPage
    ? fetchedOpeners.slice(0, PAGE_SIZE)
    : fetchedOpeners;

  const openerIds = openers.map((opener) => opener.id);
  const savedSet = new Set<string>();

  if (openerIds.length > 0) {
    const { data: savedRows } = await supabaseServer
      .from("saved_openers")
      .select("opener_id")
      .eq("user_id", userId)
      .in("opener_id", openerIds);

    for (const row of savedRows ?? []) {
      savedSet.add(row.opener_id);
    }
  }

  return (
    <div className="relative z-10 w-full max-w-lg pt-16 pb-12">
      {showSuccessBanner && (
        <div
          role="status"
          className="mb-6 rounded-2xl border border-green-400/25 bg-green-400/10 px-4 py-3 text-left text-xs sm:text-sm text-white/90 backdrop-blur-xl"
        >
          <p className="font-semibold text-green-300">
            ⚡ Access unlocked — welcome to Top Openers!
          </p>
          <p className="text-xs text-white/60 mt-0.5">
            Your lifetime access is now active. Browse and bookmark your
            favorites below.
          </p>
        </div>
      )}

      {openers.length === 0 ? (
        <div className="text-center pt-16">
          <p className="text-4xl mb-3">🏜️</p>
          <p
            className="text-white/60 text-lg mb-2"
            style={{ fontFamily: "var(--font-serif)" }}
          >
            {page > 1 ? "No more openers on this page" : "No public openers yet"}
          </p>
          <p className="text-white/30 text-sm mb-6">
            {page > 1
              ? "Head back to see earlier top-rated openers."
              : "Be the first — rate an opener and share it with others."}
          </p>
          <div className="flex items-center justify-center gap-3">
            {page > 1 && (
              <Link
                href={page === 2 ? "/explore" : `/explore?page=${page - 1}`}
                className="text-xs text-white/70 hover:text-white transition-colors px-4 py-2 rounded-xl border border-white/10 hover:bg-white/5"
              >
                ← Previous
              </Link>
            )}
            <Link
              href="/"
              className="text-xs font-semibold text-white px-4 py-2 rounded-xl transition-opacity hover:opacity-90"
              style={{ background: "var(--accent-gradient)" }}
            >
              Rate an opener →
            </Link>
          </div>
        </div>
      ) : (
        <>
          <div className="mb-8 text-center">
            <h1
              className="text-3xl font-bold text-white mb-2"
              style={{
                fontFamily: "var(--font-serif)",
                letterSpacing: "-0.03em",
              }}
            >
              Top Openers 🔥
            </h1>
            <p className="text-white/40 text-sm">
              Battle-tested openers rated {MIN_PUBLIC_SCORE}+ that actually get
              replies
            </p>
          </div>

          <div className="flex flex-col gap-4">
            {openers.map((opener) => (
              <TopOpener
                key={opener.id}
                opener={opener}
                currentUserId={userId}
                initialSaved={savedSet.has(opener.id)}
              />
            ))}
          </div>

          {(page > 1 || hasNextPage) && (
            <nav
              aria-label="Pagination"
              className="mt-8 flex items-center justify-between gap-4"
            >
              {page > 1 ? (
                <Link
                  href={page === 2 ? "/explore" : `/explore?page=${page - 1}`}
                  className="text-xs text-white/70 hover:text-white transition-colors px-4 py-2 rounded-xl border border-white/10 hover:bg-white/5"
                >
                  ← Previous
                </Link>
              ) : (
                <span />
              )}

              <span className="text-xs text-white/30">Page {page}</span>

              {hasNextPage ? (
                <Link
                  href={`/explore?page=${page + 1}`}
                  className="text-xs text-white/70 hover:text-white transition-colors px-4 py-2 rounded-xl border border-white/10 hover:bg-white/5"
                >
                  Next →
                </Link>
              ) : (
                <span />
              )}
            </nav>
          )}
        </>
      )}
    </div>
  );
}
