import { PageHeader } from "@/components/PageHeader";
import SavedClient from "@/components/SavedClient";
import SavedGuestCta from "@/components/SavedGuestCta";
import { INITIAL_CREDITS, MIN_PUBLIC_SCORE } from "@/consts";
import { getSavedOpenersPage } from "@/services/saved";
import { auth } from "@clerk/nextjs/server";
import { Bookmark, Sparkles, Trophy } from "lucide-react";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "My Openers",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function SavedPage({
  searchParams,
}: {
  searchParams: Promise<{
    tab?: string;
    q?: string;
    sort?: string;
    page?: string;
  }>;
}) {
  const { userId } = await auth();

  if (!userId) {
    return (
      <div className="w-full">
        <PageHeader
          title="My Openers"
          subtitle="Your personal swipe file for high-scoring drafts, private AI rewrites, and bookmarked winners."
        />

        <div className="rounded-2xl border border-border-subtle bg-bg-surface p-5 sm:p-6 space-y-5 shadow-[0_10px_26px_-16px_rgba(42,23,20,0.18)]">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl border border-border-subtle bg-bg-canvas p-3.5 space-y-1">
              <p className="text-xs font-bold text-text-primary inline-flex items-center gap-1.5">
                <Trophy size={13} aria-hidden="true" className="text-accent-flame" />
                Your {MIN_PUBLIC_SCORE}+ Winners
              </p>
              <p className="text-xs text-text-secondary leading-relaxed">
                Save your own top-scoring drafts and publish context-free lines
                to earn bonus Flames.
              </p>
            </div>

            <div className="rounded-xl border border-border-subtle bg-bg-canvas p-3.5 space-y-1">
              <p className="text-xs font-bold text-text-primary inline-flex items-center gap-1.5">
                <Sparkles size={13} aria-hidden="true" className="text-accent-flame" />
                Private AI Rewrites
              </p>
              <p className="text-xs text-text-secondary leading-relaxed">
                Keep tailored AI rewrites and screenshot-generated openers in a
                private library.
              </p>
            </div>

            <div className="rounded-xl border border-border-subtle bg-bg-canvas p-3.5 space-y-1">
              <p className="text-xs font-bold text-text-primary inline-flex items-center gap-1.5">
                <Bookmark size={13} aria-hidden="true" className="text-accent-flame" />
                Bookmarked Vault Lines
              </p>
              <p className="text-xs text-text-secondary leading-relaxed">
                Bookmark your favorite community openers from Top Openers for
                one-tap copying.
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-2 border-t border-border-subtle">
            <p className="text-xs text-text-secondary">
              Sign in for free and get{" "}
              <strong className="text-text-primary">
                {INITIAL_CREDITS} starter Flames
              </strong>{" "}
              included.
            </p>
            <SavedGuestCta />
          </div>
        </div>
      </div>
    );
  }

  const resolvedParams = await searchParams;
  const data = await getSavedOpenersPage(userId, resolvedParams);

  return <SavedClient data={data} />;
}
