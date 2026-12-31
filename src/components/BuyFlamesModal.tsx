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
import { cn } from "@/lib/utils";
import { SignInButton, useUser } from "@clerk/nextjs";
import { useState } from "react";
import { toast } from "sonner";
import { FlameIcon } from "./FlameIcon";
import { Button } from "./ui/button";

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
      <DialogContent
        showCloseButton
        className="p-0 gap-0 overflow-hidden border border-border-subtle bg-bg-surface shadow-2xl shadow-[#2a1714]/20 max-w-sm w-full rounded-2xl"
      >
        {/* Header */}
        <div className="px-6 pt-6 pb-4 border-b border-border-subtle">
          <DialogTitle
            className="font-serif inline-flex items-center gap-2 text-text-primary text-xl font-bold leading-tight"
            style={{ letterSpacing: "-0.03em" }}
          >
            Buy Flames
            <FlameIcon size={18} className="text-accent-flame" />
          </DialogTitle>
          <DialogDescription className="text-text-secondary text-xs mt-1 leading-relaxed">
            Use Flames for screenshot checks, opener generation, and AI
            rewrites. One-time purchase: no subscription, and Flames never
            expire.
          </DialogDescription>
        </div>

        {/* Packs */}
        <div className="p-4 space-y-3">
          {FLAME_PACKS.map((pack) => {
            const buyButton = (
              <Button
                type="button"
                variant={pack.popular ? "flame" : "secondary"}
                onClick={
                  isSignedIn ? () => void handleCheckout(pack.id) : undefined
                }
                disabled={!isLoaded || loadingItem !== null}
              >
                {loadingItem === pack.id ? (
                  <span className="w-3 h-3 border-2 border-current/40 border-t-current rounded-full animate-spin inline-block" />
                ) : (
                  "Buy"
                )}
              </Button>
            );

            return (
              <div
                key={pack.id}
                className={cn(
                  "relative rounded-xl border p-4 flex items-center justify-between",
                  pack.popular
                    ? "border-[1.5px] border-accent-flame bg-accent-flame-soft"
                    : "border-border-subtle bg-bg-canvas"
                )}
              >
                {pack.popular && (
                  <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full text-[10px] font-bold tracking-widest uppercase text-bg-surface bg-accent-flame">
                    Most popular
                  </span>
                )}

                <div>
                  <p className="text-text-primary text-sm font-bold">
                    {pack.label}
                  </p>
                  <p className="text-text-secondary text-xs mt-0.5">
                    Full context · {pack.fullUses}x &nbsp;·&nbsp; Improve ·{" "}
                    {pack.improveUses}x
                  </p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span
                    className={cn(
                      "font-serif text-lg font-bold",
                      pack.popular ? "text-accent-flame" : "text-text-primary"
                    )}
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
            className="px-6 pb-2 text-center text-xs font-medium text-score-weak-text"
          >
            {error}
          </p>
        )}

        {/* Footer */}
        <div className="px-6 pb-5 pt-1 space-y-1">
          <p className="text-center text-text-secondary text-[11px] font-medium">
            No subscription · Flames never expire
          </p>
          <p className="text-center text-text-muted text-xs">
            Secure payment via Paddle · 14-day refund policy
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
