"use client";

import { OpenerType } from "@/types";
import { SignInButton } from "@clerk/nextjs";
import { AlertCircle, Check, Save } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import CopyToClipboard from "./CopyToClipboard";
import { ScoreRuler } from "./ScoreRuler";
import { Button } from "./ui/button";

export default function TopOpener({
  opener,
  currentUserId,
  initialSaved = false,
}: {
  opener: OpenerType;
  currentUserId: string | null;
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
      className={`rounded-2xl border bg-bg-surface p-5 transition-colors duration-200 hover:border-[#cbb69d] shadow-[0_10px_26px_-20px_rgba(42,23,20,0.25)] ${
        isCurrentUserAuthor
          ? "border-[1.5px] border-text-primary"
          : "border-border-subtle"
      }`}
    >
      <p className="text-text-primary text-base leading-relaxed mb-3">
        {opener.text}
      </p>

      <div className="flex items-center justify-between gap-2">
        <ScoreRuler score={opener.score} variant="compact" />

        {/* Actions */}
        <div className="flex items-center gap-1.5">
          {isCurrentUserAuthor && (
            <span className="text-[11px] font-bold uppercase tracking-wider text-text-primary px-2 py-1 rounded-full border border-border-strong bg-bg-subtle">
              yours
            </span>
          )}

          {error && (
            <span title={error}>
              <AlertCircle
                size={14}
                aria-hidden="true"
                className="text-score-weak"
              />
            </span>
          )}

          {!isCurrentUserAuthor &&
            (currentUserId ? (
              <Button
                type="button"
                variant={saved ? "secondary" : "ghost"}
                size="sm"
                onClick={() => void handleToggleSave()}
                disabled={saving}
                aria-label={saved ? "Remove bookmark" : "Bookmark opener"}
              >
                {saving ? (
                  <span className="w-3 h-3 border-2 border-current/30 border-t-current rounded-full animate-spin" />
                ) : saved ? (
                  <>
                    <Check size={14} aria-hidden="true" />
                    Saved
                  </>
                ) : (
                  <Save size={14} aria-hidden="true" />
                )}
              </Button>
            ) : (
              <SignInButton mode="modal">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-label="Sign in to bookmark opener"
                >
                  <Save size={14} aria-hidden="true" />
                </Button>
              </SignInButton>
            ))}

          <CopyToClipboard text={opener.text} />
        </div>
      </div>
    </div>
  );
}
