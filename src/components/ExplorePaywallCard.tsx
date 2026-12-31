"use client";

import { MIN_PUBLIC_SCORE } from "@/consts";
import { trackEvent } from "@/lib/analytics";
import {
  openPaddleCheckout,
  type PaddleCheckoutParams,
} from "@/lib/paddle-client";
import { SignInButton, useUser } from "@clerk/nextjs";
import { Lock } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ScoreRuler } from "./ScoreRuler";
import { Button } from "./ui/button";

const BLURRED_PLACEHOLDER_CARDS = [
  {
    score: 9,
    silhouette:
      "Playful high-reply opener hidden inside the vault. Unlock full access to copy and bookmark every proven line.",
  },
  {
    score: 9,
    silhouette:
      "Bold frame-flip hook calibrated on real dating chats. Sign in and unlock the vault to read every entry.",
  },
  {
    score: 8,
    silhouette:
      "Low-friction A/B opener from a real high-scoring submission. Unlock lifetime vault access to read all entries.",
  },
  {
    score: 9,
    silhouette:
      "Confident role-reversal hook rated nine out of ten. Unlock once to browse the entire curated collection forever.",
  },
] as const;

export default function ExplorePaywallCard({
  totalCount,
}: {
  totalCount: number;
}) {
  const { isLoaded, isSignedIn, user } = useUser();
  const [loadingCheckout, setLoadingCheckout] = useState(false);

  const handleUnlock = async () => {
    if (!isLoaded || !isSignedIn || loadingCheckout) return;
    setLoadingCheckout(true);

    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ item: "top_openers" }),
      });

      const data = (await res.json().catch(() => ({}))) as Partial<
        PaddleCheckoutParams
      > & { error?: string };

      if (
        !res.ok ||
        !data.transactionId ||
        !data.successUrl ||
        !data.environment
      ) {
        throw new Error(
          data.error || "Failed to start checkout. Please try again."
        );
      }

      trackEvent(
        "checkout_started",
        { item: "top_openers", source: "explore_paywall" },
        user?.id
      );

      await openPaddleCheckout({
        transactionId: data.transactionId,
        successUrl: data.successUrl,
        environment: data.environment,
      });
    } catch (e: unknown) {
      const message =
        e instanceof Error
          ? e.message
          : "Failed to start checkout. Please try again.";
      toast.error(message);
    } finally {
      setLoadingCheckout(false);
    }
  };

  const lockedCount = Math.max(0, totalCount - 2);

  return (
    <div className="relative mt-4">
      {/* Blurred non-secret silhouette cards */}
      <div
        aria-hidden="true"
        className="space-y-4 select-none pointer-events-none"
      >
        {BLURRED_PLACEHOLDER_CARDS.map((card, idx) => (
          <div
            key={idx}
            className="rounded-2xl border border-border-subtle bg-bg-surface p-5 opacity-75"
          >
            <p className="text-text-primary text-base leading-relaxed mb-3 blur-[6px]">
              {card.silhouette}
            </p>
            <div className="flex items-center justify-between gap-2 blur-[3px]">
              <ScoreRuler score={card.score} variant="compact" />
              <span className="text-xs font-semibold text-text-muted">
                Copy
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Gradient fade + paywall CTA overlay */}
      <div className="absolute inset-x-0 bottom-0 top-6 flex flex-col justify-end bg-gradient-to-t from-bg-canvas via-bg-canvas/95 to-transparent pt-12">
        <div className="rounded-2xl bg-text-primary text-bg-surface p-5 sm:p-6 shadow-[0_14px_34px_-12px_rgba(42,23,20,0.45)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5">
          <div className="space-y-1.5">
            <p className="text-bg-surface/75 text-[11px] font-semibold uppercase tracking-widest inline-flex items-center gap-1.5">
              <Lock size={12} aria-hidden="true" />
              Lifetime Vault Access · One-time payment
            </p>
            <div className="flex items-baseline gap-2.5">
              <span className="font-serif text-3xl sm:text-4xl font-bold">
                $4.99
              </span>
              <span className="text-xs text-bg-surface/75">
                forever · no subscription
              </span>
            </div>
            <p className="text-bg-surface/85 text-xs sm:text-sm leading-relaxed max-w-md">
              {lockedCount > 0
                ? `Unlock ${lockedCount}+ more proven openers rated ${MIN_PUBLIC_SCORE}/10 or higher, plus every new winner added by the community.`
                : `Unlock every community and curated opener rated ${MIN_PUBLIC_SCORE}/10 or higher forever.`}
            </p>
          </div>

          <div className="shrink-0">
            {isLoaded && !isSignedIn ? (
              <SignInButton mode="modal">
                <Button
                  type="button"
                  variant="flame"
                  size="lg"
                  className="w-full sm:w-auto"
                >
                  Sign in to unlock ($4.99) →
                </Button>
              </SignInButton>
            ) : (
              <Button
                type="button"
                variant="flame"
                size="lg"
                className="w-full sm:w-auto"
                onClick={() => void handleUnlock()}
                disabled={!isLoaded || loadingCheckout}
              >
                {loadingCheckout ? "Redirecting..." : "Unlock Vault ($4.99) →"}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
