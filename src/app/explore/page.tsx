import ExplorePaywallCard from "@/components/ExplorePaywallCard";
import ExploreUnlockPending from "@/components/ExploreUnlockPending";
import { FlameIcon } from "@/components/FlameIcon";
import { PageHeader } from "@/components/PageHeader";
import TopOpener from "@/components/TopOpener";
import { Button } from "@/components/ui/button";
import { MIN_PUBLIC_SCORE } from "@/consts";
import { supabaseServer } from "@/lib/supabase-server";
import { OpenerType } from "@/types";
import { auth } from "@clerk/nextjs/server";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Top Openers",
  robots: {
    index: false,
    follow: false,
  },
};

const PAGE_SIZE = 20;
const FREE_PREVIEW_COUNT = 2;

export default async function ExplorePage({
  searchParams,
}: {
  searchParams: Promise<{ success?: string; page?: string }>;
}) {
  const [{ userId }, resolvedParams] = await Promise.all([
    auth(),
    searchParams,
  ]);
  const showSuccessBanner = resolvedParams.success === "true";

  let isPremium = false;
  if (userId) {
    const { data: user } = await supabaseServer
      .from("users")
      .select("is_premium")
      .eq("id", userId)
      .maybeSingle();
    isPremium = Boolean(user?.is_premium);
  }

  if (userId && !isPremium && showSuccessBanner) {
    return <ExploreUnlockPending />;
  }

  // Non-premium & guest showcase: 3 live sample openers + blurred paywall
  if (!isPremium) {
    const [{ data: previewRows }, { count: totalPublicCount }] =
      await Promise.all([
        supabaseServer
          .from("openers")
          .select("*")
          .eq("is_public", true)
          .gte("score", MIN_PUBLIC_SCORE)
          .order("bookmark_count", { ascending: false })
          .order("score", { ascending: false })
          .order("created_at", { ascending: false })
          .limit(FREE_PREVIEW_COUNT),
        supabaseServer
          .from("openers")
          .select("id", { count: "exact", head: true })
          .eq("is_public", true)
          .gte("score", MIN_PUBLIC_SCORE),
      ]);

    const previewOpeners = (previewRows ?? []) as OpenerType[];
    const savedSet = new Set<string>();

    if (userId && previewOpeners.length > 0) {
      const { data: savedRows } = await supabaseServer
        .from("saved_openers")
        .select("opener_id")
        .eq("user_id", userId)
        .in(
          "opener_id",
          previewOpeners.map((o) => o.id)
        );

      for (const row of savedRows ?? []) {
        savedSet.add(row.opener_id);
      }
    }

    return (
      <div className="w-full">
        <PageHeader
          title={
            <span className="inline-flex items-center gap-2.5">
              Top Openers
              <FlameIcon size={28} className="text-accent-flame" />
            </span>
          }
          subtitle={`Preview ${FREE_PREVIEW_COUNT} high-reply openers rated ${MIN_PUBLIC_SCORE}/10+ below, or unlock the full vault forever for a one-time $4.99.`}
        />

        {previewOpeners.length > 0 && (
          <div className="flex flex-col gap-4">
            {previewOpeners.map((opener) => (
              <TopOpener
                key={opener.id}
                opener={opener}
                currentUserId={userId}
                initialSaved={savedSet.has(opener.id)}
              />
            ))}
          </div>
        )}

        <ExplorePaywallCard totalCount={totalPublicCount ?? 0} />
      </div>
    );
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

  if (userId && openerIds.length > 0) {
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
    <div className="w-full">
      {showSuccessBanner && (
        <div
          role="status"
          className="mb-6 rounded-2xl border border-score-strong-border bg-score-strong-soft px-4 py-3 text-left text-xs sm:text-sm"
        >
          <p className="font-semibold text-score-strong-text">
            Access unlocked. Welcome to Top Openers!
          </p>
          <p className="text-xs text-text-secondary mt-0.5">
            Your lifetime access is now active. Browse and bookmark your
            favorites below.
          </p>
        </div>
      )}

      <PageHeader
        title={
          <span className="inline-flex items-center gap-2.5">
            Top Openers
            <FlameIcon size={28} className="text-accent-flame" />
          </span>
        }
        subtitle={`Battle-tested openers rated ${MIN_PUBLIC_SCORE}+ that actually get replies.`}
      />

      {openers.length === 0 ? (
        <div className="rounded-2xl border border-border-subtle bg-bg-surface py-12 px-4 text-center">
          <p
            className="font-serif text-text-primary text-xl font-bold mb-2"
            style={{ letterSpacing: "-0.02em" }}
          >
            {page > 1 ? "No more openers on this page" : "No public openers yet"}
          </p>
          <p className="text-text-secondary text-sm mb-6">
            {page > 1
              ? "Head back to see earlier top-rated openers."
              : "Be the first: rate an opener and share it with others."}
          </p>
          <div className="flex items-center justify-center gap-3">
            {page > 1 && (
              <Button asChild variant="outline">
                <Link
                  href={page === 2 ? "/explore" : `/explore?page=${page - 1}`}
                >
                  ← Previous
                </Link>
              </Button>
            )}
            <Button asChild variant="flame">
              <Link href="/">Check an opener →</Link>
            </Button>
          </div>
        </div>
      ) : (
        <>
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
                <Button asChild variant="outline">
                  <Link
                    href={page === 2 ? "/explore" : `/explore?page=${page - 1}`}
                  >
                    ← Previous
                  </Link>
                </Button>
              ) : (
                <span />
              )}

              <span className="text-xs text-text-muted">Page {page}</span>

              {hasNextPage ? (
                <Button asChild variant="outline">
                  <Link href={`/explore?page=${page + 1}`}>Next →</Link>
                </Button>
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
