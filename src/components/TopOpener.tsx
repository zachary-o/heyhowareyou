"use client";

import { OpenerType } from "@/types";
import { AlertCircle, Check, Save } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import CopyToClipboard from "./CopyToClipboard";

export default function TopOpener({
  opener,
  currentUserId,
  initialSaved = false,
}: {
  opener: OpenerType;
  currentUserId: string;
  initialSaved?: boolean;
}) {
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(initialSaved);
  const [error, setError] = useState("");

  const handleToggleSave = async () => {
    if (saving) return;
    setSaving(true);
    setError("");
    const nextSaved = !saved;

    try {
      const res = await fetch("/api/bookmark", {
        method: nextSaved ? "POST" : "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ opener_id: opener.id }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        alreadyBookmarked?: boolean;
      };
      if (!res.ok) throw new Error(data.error || "Failed to update bookmark");

      setSaved(nextSaved || Boolean(data.alreadyBookmarked));
    } catch (e: unknown) {
      const message =
        e instanceof Error ? e.message : "Failed to update bookmark";
      setError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const isCurrentUserAuthor = currentUserId && currentUserId === opener.user_id;

  return (
    <div
      className={`rounded-2xl border ${isCurrentUserAuthor ? "border-violet-500/20" : "border-white/10"} bg-white/4 backdrop-blur-xl p-5 transition-all duration-200 hover:border-white/20 hover:bg-white/6`}
    >
      <p
        className="text-white/80 text-base leading-relaxed mb-3"
        style={{ fontFamily: "var(--font-serif)" }}
      >
        {opener.text}
      </p>

      <div className="flex items-center justify-between gap-2">
        {/* Score badge */}
        <span
          className="text-xs font-bold px-2 py-1 rounded-lg"
          style={{
            background: "rgba(74, 222, 128, 0.1)",
            color: "var(--score-strong)",
          }}
        >
          {opener.score}/10
        </span>

        {/* Actions */}
        <div className="flex items-center gap-1.5">
          {isCurrentUserAuthor && (
            <span className="text-xs text-violet-500 px-2 py-1 rounded-lg border border-violet-600">
              yours
            </span>
          )}

          {error && (
            <span title={error}>
              <AlertCircle size={14} className="text-red-400/70" />
            </span>
          )}

          {!isCurrentUserAuthor && (
            <button
              type="button"
              onClick={() => void handleToggleSave()}
              disabled={saving}
              aria-label={saved ? "Remove bookmark" : "Bookmark opener"}
              className={`flex items-center gap-1.5 px-2 py-1.5 rounded-lg transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                saved
                  ? "hover:bg-white/5"
                  : "text-white/30 hover:text-white/60 hover:bg-white/5"
              }`}
              style={saved ? { color: "var(--score-strong)" } : undefined}
            >
              {saving ? (
                <span className="w-3 h-3 border border-white/40 border-t-white rounded-full animate-spin" />
              ) : saved ? (
                <>
                  <Check size={14} />
                  <span className="text-xs">Saved</span>
                </>
              ) : (
                <Save size={14} />
              )}
            </button>
          )}

          <CopyToClipboard text={opener.text} />
        </div>
      </div>
    </div>
  );
}
