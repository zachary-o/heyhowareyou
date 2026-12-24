"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { FLAME_PACKS } from "@/consts";
import { trackEvent } from "@/lib/analytics";
import {
  openPaddleCheckout,
  type PaddleCheckoutParams,
} from "@/lib/paddle-client";
import { SignInButton, useUser } from "@clerk/nextjs";
import { useState } from "react";
import { toast } from "sonner";

export default function BuyFlamesModal({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { isSignedIn, isLoaded, user } = useUser();
  const [loadingItem, setLoadingItem] = useState<string | null>(null);
  const [error, setError] = useState("");

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) setError("");
    onOpenChange(nextOpen);
  };

  const handleCheckout = async (item: string) => {
    if (!isLoaded || !isSignedIn || loadingItem !== null) return;

    setLoadingItem(item);
    setError("");
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ item }),
      });

      let data: Partial<PaddleCheckoutParams> & { error?: string } = {};
      try {
        data = (await res.json()) as Partial<PaddleCheckoutParams> & {
          error?: string;
        };
      } catch {
        data = {};
      }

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
        { item, source: "buy_flames_modal" },
        user?.id
      );
      onOpenChange(false);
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
      setError(message);
      toast.error(message);
    } finally {
      setLoadingItem(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="p-0 border-0 shadow-none bg-transparent max-w-sm w-full">
        <div
          className="rounded-2xl border overflow-hidden shadow-2xl shadow-black/50 backdrop-blur-xl"
          style={{
            backgroundColor: "var(--bg-surface-elevated)",
            borderColor: "var(--border-glass)",
          }}
        >
          {/* Header */}
          <div className="px-6 pt-6 pb-4 border-b border-white/5">
            <DialogTitle
              className="text-white/90 text-lg font-bold"
              style={{
                fontFamily: "var(--font-serif)",
                letterSpacing: "-0.03em",
              }}
            >
              Buy Flames 🔥
            </DialogTitle>
            <DialogDescription className="text-white/30 text-xs mt-1">
              Use Flames for full context ratings and improvements.
            </DialogDescription>
          </div>

          {/* Packs */}
          <div className="p-4 space-y-3">
            {FLAME_PACKS.map((pack) => {
              const buyButton = (
                <button
                  type="button"
                  onClick={
                    isSignedIn ? () => void handleCheckout(pack.id) : undefined
                  }
                  disabled={!isLoaded || loadingItem !== null}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-white transition-all duration-200 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                  style={{
                    background: pack.popular
                      ? "var(--accent-gradient)"
                      : "var(--bg-glass)",
                    border: pack.popular
                      ? "none"
                      : "1px solid var(--border-glass)",
                  }}
                >
                  {loadingItem === pack.id ? (
                    <span className="w-3 h-3 border border-white/40 border-t-white rounded-full animate-spin inline-block" />
                  ) : (
                    "Buy"
                  )}
                </button>
              );

              return (
                <div
                  key={pack.id}
                  className="relative rounded-xl border p-4 flex items-center justify-between"
                  style={{
                    borderColor: pack.popular
                      ? "rgba(236,72,153,0.35)"
                      : "var(--border-glass)",
                    background: pack.popular
                      ? "rgba(236,72,153,0.05)"
                      : "var(--bg-glass)",
                  }}
                >
                  {pack.popular && (
                    <span
                      className="absolute -top-2.5 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full text-[10px] font-semibold tracking-widest uppercase text-white"
                      style={{ background: "var(--accent-gradient)" }}
                    >
                      Most popular
                    </span>
                  )}

                  <div>
                    <p className="text-white/80 text-sm font-semibold">
                      {pack.label}
                    </p>
                    <p className="text-white/25 text-xs mt-0.5">
                      Full context · {pack.fullUses}x &nbsp;·&nbsp; Improve ·{" "}
                      {pack.improveUses}x
                    </p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span
                      className="text-lg font-bold"
                      style={{
                        fontFamily: "var(--font-serif)",
                        color: pack.popular
                          ? "rgb(249,168,212)"
                          : "rgba(255,255,255,0.8)",
                      }}
                    >
                      {pack.price}
                    </span>
                    {isLoaded && !isSignedIn ? (
                      <SignInButton mode="modal">{buyButton}</SignInButton>
                    ) : (
                      buyButton
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {error && (
            <p
              role="alert"
              className="px-6 pb-2 text-center text-xs text-red-400/80"
            >
              {error}
            </p>
          )}

          {/* Footer */}
          <div className="px-6 pb-5 pt-1">
            <p className="text-center text-white/20 text-xs">
              Secure payment via Paddle
            </p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}