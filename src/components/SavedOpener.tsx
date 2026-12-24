"use client";

import { EARN_BACK_THRESHOLD } from "@/consts";
import { getScoreColor } from "@/utils";
import { useUser } from "@clerk/nextjs";
import { BookmarkX, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { OpenerType } from "../types/index";
import CopyToClipboard from "./CopyToClipboard";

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

  const scoreColor = getScoreColor(opener.score);
  const bookmarkCount = opener.bookmark_count ?? 0;
  const highWater = Math.max(bookmarkCount, opener.earn_back_high_water ?? 0);
  const earnedCredits = Math.floor(highWater / EARN_BACK_THRESHOLD);
  const progressToNext = bookmarkCount % EARN_BACK_THRESHOLD;

  const handleTogglePublic = async () => {
    if (!user || loading) return;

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
    <div className="relative rounded-2xl border border-white/10 bg-white/4 backdrop-blur-xl overflow-hidden transition-all duration-200 hover:border-white/20 hover:bg-white/6">
      {/* Score accent bar */}
      <div
        className="absolute top-0 left-0 right-0 h-0.5 opacity-60"
        style={{ background: scoreColor }}
      />

      {/* Opener text */}
      <p
        className="p-5 pb-3 text-white/80 text-base leading-relaxed"
        style={{ fontFamily: "var(--font-serif)" }}
      >
        {opener.text}
      </p>

      {/* Bottom row */}
      <div className="px-5 pb-4 flex flex-wrap items-center justify-between gap-3">
        {/* Score badge */}
        <div className="flex items-center gap-2">
          <div
            className="relative w-10 h-10 rounded-full flex items-center justify-center shrink-0"
            style={{
              background: `conic-gradient(${scoreColor} ${opener.score * 10}%, rgba(255,255,255,0.05) 0%)`,
            }}
          >
            <div
              className="absolute inset-0.75 rounded-full flex items-center justify-center"
              style={{ backgroundColor: "var(--bg-surface-elevated)" }}
            >
              <span
                className="text-[10px] font-bold"
                style={{ color: "white", fontFamily: "var(--font-serif)" }}
              >
                {opener.score}
              </span>
            </div>
          </div>
          <span className="text-xs text-white/30">/10</span>

          {/* Bookmark count badge — only on public openers the user owns */}
          {isPublic && !isBookmarked && bookmarkCount > 0 && (
            <div
              className="flex items-center gap-1 px-2 py-0.5 rounded-full text-xs"
              style={{
                background: "rgba(236,72,153,0.08)",
                border: "1px solid rgba(236,72,153,0.15)",
                color: "rgba(249,168,212,0.7)",
              }}
              title={`${bookmarkCount} bookmark${bookmarkCount !== 1 ? "s" : ""}`}
            >
              <span aria-hidden="true">🔖</span> {bookmarkCount}
            </div>
          )}

          {isBookmarked && !opener.is_public && (
            <span className="text-[11px] text-white/35 px-2 py-0.5 rounded-full border border-white/10 bg-white/4">
              Hidden from Explore
            </span>
          )}
        </div>

        {/* Right side actions */}
        <div className="flex items-center gap-1.5">
          <CopyToClipboard text={opener.text} />

          {!isBookmarked ? (
            <>
              <button
                type="button"
                onClick={() => void handleTogglePublic()}
                disabled={loading}
                className="flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                style={{
                  background: isPublic
                    ? "rgba(255,255,255,0.06)"
                    : "var(--accent-gradient)",
                  color: isPublic ? "rgba(255,255,255,0.45)" : "white",
                  border: isPublic
                    ? "1px solid rgba(255,255,255,0.1)"
                    : "none",
                }}
              >
                {loading ? (
                  <span className="w-3 h-3 border border-white/40 border-t-white rounded-full animate-spin" />
                ) : isPublic ? (
                  "Make private"
                ) : (
                  "Share with others 🔥"
                )}
              </button>

              {onRequestDelete && (
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => onRequestDelete(opener)}
                  aria-label="Delete opener"
                  title="Delete opener"
                  className="p-2 rounded-xl text-white/30 hover:text-red-400 hover:bg-red-500/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <Trash2 size={15} aria-hidden="true" />
                </button>
              )}
            </>
          ) : (
            onRequestRemoveBookmark && (
              <button
                type="button"
                onClick={() => onRequestRemoveBookmark(opener)}
                aria-label="Remove bookmark"
                title="Remove bookmark"
                className="p-2 rounded-xl text-white/30 hover:text-red-400 hover:bg-red-500/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30 transition-colors cursor-pointer"
              >
                <BookmarkX size={15} aria-hidden="true" />
              </button>
            )
          )}
        </div>
      </div>

      {/* Public indicator + earn-back progress */}
      {isPublic && !isBookmarked && (
        <div className="px-5 pb-4 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
              <span className="text-xs text-green-400/60">
                Visible in Top Openers
              </span>
            </div>

            {/* Earn-back indicator */}
            {bookmarkCount > 0 && (
              <span className="text-xs text-white/25">
                {earnedCredits > 0
                  ? `🔥 +${earnedCredits} Flame${earnedCredits !== 1 ? "s" : ""} earned`
                  : `${progressToNext}/${EARN_BACK_THRESHOLD} to earn a Flame`}
              </span>
            )}
          </div>

          {/* Progress bar toward next flame */}
          {bookmarkCount > 0 && earnedCredits === 0 && (
            <div className="w-full h-0.5 rounded-full bg-white/5 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${(progressToNext / EARN_BACK_THRESHOLD) * 100}%`,
                  background: "var(--accent-gradient)",
                }}
              />
            </div>
          )}
        </div>
      )}

      {/* Error */}
      {error && <p className="px-5 pb-4 text-xs text-red-400/70">{error}</p>}
    </div>
  );
}
