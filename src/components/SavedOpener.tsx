"use client";

import { EARN_BACK_THRESHOLD, MIN_PUBLIC_SCORE } from "@/consts";
import { useUser } from "@clerk/nextjs";
import { BookmarkX, Lock, Sparkles, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { OpenerType } from "../types/index";
import CopyToClipboard from "./CopyToClipboard";
import { FlameIcon } from "./FlameIcon";
import { ScoreRuler } from "./ScoreRuler";
import { Button } from "./ui/button";

export default function SavedOpener({
  opener,
  isBookmarked,
  onRequestDelete,
  onRequestRemoveBookmark,
}: {
  opener: OpenerType;
  isBookmarked: boolean;
  onRequestDelete?: (opener: OpenerType) => void;
  onRequestRemoveBookmark?: (opener: OpenerType) => void;
}) {
  const [loading, setLoading] = useState(false);
  const [isPublic, setIsPublic] = useState(opener.is_public);
  const [error, setError] = useState("");
  const { user } = useUser();
  const router = useRouter();

  const isAi = opener.source === "ai";
  const hasScreenshots = Boolean(opener.has_screenshots);
  const canPublish =
    !isBookmarked &&
    !isAi &&
    !hasScreenshots &&
    opener.score >= MIN_PUBLIC_SCORE;

  const bookmarkCount = opener.bookmark_count ?? 0;
  const highWater = Math.max(bookmarkCount, opener.earn_back_high_water ?? 0);
  const earnedCredits = Math.floor(highWater / EARN_BACK_THRESHOLD);
  const progressToNext = bookmarkCount % EARN_BACK_THRESHOLD;

  const handleTogglePublic = async () => {
    if (!user || loading) return;
    if (!isPublic && !canPublish) return;

    const nextPublic = !isPublic;
    setLoading(true);
    setError("");
    setIsPublic(nextPublic);

    try {
      const res = await fetch("/api/opener", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: opener.id, is_public: nextPublic }),
      });

      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Failed to update");
      router.refresh();
    } catch (e: unknown) {
      const message =
        e instanceof Error ? e.message : "Something went wrong";
      setIsPublic(!nextPublic);
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative rounded-2xl border border-border-subtle bg-bg-surface overflow-hidden transition-colors duration-200 hover:border-[#cbb69d] shadow-[0_10px_26px_-20px_rgba(42,23,20,0.25)]">
      {/* Opener text */}
      <p className="p-5 pb-3 text-text-primary text-base leading-relaxed">
        {opener.text}
      </p>

      {/* Bottom row */}
      <div className="px-5 pb-4 flex flex-wrap items-center justify-between gap-3">
        {/* Score + provenance/status badges */}
        <div className="flex flex-wrap items-center gap-2">
          <ScoreRuler score={opener.score} variant="compact" />

          {!isBookmarked && isAi && (
            <span
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-accent-flame px-2 py-0.5 rounded-full border border-accent-flame-border bg-accent-flame-soft"
              title="AI-suggested rewrite — saved for your personal use"
            >
              <Sparkles size={11} aria-hidden="true" />
              AI Rewrite
            </span>
          )}

          {!isBookmarked && !isAi && hasScreenshots && (
            <span
              className="inline-flex items-center gap-1 text-[11px] font-medium text-text-muted px-2 py-0.5 rounded-full border border-border-subtle bg-bg-canvas"
              title="Checked with profile screenshots — kept private to protect context and privacy"
            >
              <Lock size={11} aria-hidden="true" />
              Private · Profile context
            </span>
          )}

          {/* Bookmark count badge — only on public openers the user owns */}
          {isPublic && !isBookmarked && bookmarkCount > 0 && (
            <div
              className="flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold border border-accent-flame-border bg-accent-flame-soft text-accent-flame"
              title={`${bookmarkCount} bookmark${bookmarkCount !== 1 ? "s" : ""}`}
            >
              <span aria-hidden="true">🔖</span> {bookmarkCount}
            </div>
          )}

          {isBookmarked && !opener.is_public && (
            <span className="text-[11px] font-medium text-text-muted px-2 py-0.5 rounded-full border border-border-subtle bg-bg-canvas">
              Hidden from Explore
            </span>
          )}
        </div>

        {/* Right side actions */}
        <div className="flex items-center gap-1.5">
          <CopyToClipboard text={opener.text} />

          {!isBookmarked ? (
            <>
              {(canPublish || isPublic) && (
                <Button
                  type="button"
                  variant={isPublic ? "secondary" : "flame"}
                  size="sm"
                  onClick={() => void handleTogglePublic()}
                  disabled={loading}
                >
                  {loading ? (
                    <span className="w-3 h-3 border-2 border-current/30 border-t-current rounded-full animate-spin" />
                  ) : isPublic ? (
                    "Make private"
                  ) : (
                    <>
                      <FlameIcon size={13} />
                      Publish &amp; Earn
                    </>
                  )}
                </Button>
              )}

              {onRequestDelete && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  disabled={loading}
                  onClick={() => onRequestDelete(opener)}
                  aria-label="Delete opener"
                  title="Delete opener"
                  className="hover:text-score-weak hover:bg-score-weak-soft"
                >
                  <Trash2 size={15} aria-hidden="true" />
                </Button>
              )}
            </>
          ) : (
            onRequestRemoveBookmark && (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => onRequestRemoveBookmark(opener)}
                aria-label="Remove bookmark"
                title="Remove bookmark"
                className="hover:text-score-weak hover:bg-score-weak-soft"
              >
                <BookmarkX size={15} aria-hidden="true" />
              </Button>
            )
          )}
        </div>
      </div>

      {/* Public indicator + earn-back progress */}
      {isPublic && !isBookmarked && (
        <div className="px-5 pb-4 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-score-strong animate-pulse" />
              <span className="text-xs font-medium text-score-strong-text">
                Visible in Top Openers
              </span>
            </div>

            {/* Earn-back indicator */}
            {bookmarkCount > 0 && (
              <span className="inline-flex items-center gap-1 text-xs text-text-secondary">
                {earnedCredits > 0 ? (
                  <>
                    <FlameIcon size={12} className="text-accent-flame" />+
                    {earnedCredits} Flame{earnedCredits !== 1 ? "s" : ""} earned
                  </>
                ) : (
                  `${progressToNext}/${EARN_BACK_THRESHOLD} to earn a Flame`
                )}
              </span>
            )}
          </div>

          {/* Progress bar toward next flame */}
          {bookmarkCount > 0 && earnedCredits === 0 && (
            <div className="w-full h-1 rounded-full bg-score-track overflow-hidden">
              <div
                className="h-full rounded-full bg-accent-flame transition-all duration-500"
                style={{
                  width: `${(progressToNext / EARN_BACK_THRESHOLD) * 100}%`,
                }}
              />
            </div>
          )}
        </div>
      )}

      {/* Error */}
      {error && (
        <p className="px-5 pb-4 text-xs font-medium text-score-weak-text">
          {error}
        </p>
      )}
    </div>
  );
}
