"use client"

import { FLAME_PACKS, MIN_PUBLIC_SCORE } from "@/consts"
import { trackEvent } from "@/lib/analytics"
import {
  openPaddleCheckout,
  type PaddleCheckoutParams,
} from "@/lib/paddle-client"
import { cn } from "@/lib/utils"
import { SignInButton, useAuth, useUser } from "@clerk/nextjs"
import { Check, Lock, Zap } from "lucide-react"
import Link from "next/link"
import { useEffect, useState } from "react"
import { toast } from "sonner"
import { FlameIcon } from "./FlameIcon"
import { PageHeader } from "./PageHeader"
import { Button } from "./ui/button"

async function readJsonSafe<T>(
  res: Response,
): Promise<Partial<T> & { error?: string }> {
  try {
    return (await res.json()) as Partial<T> & { error?: string }
  } catch {
    return {}
  }
}

export default function PricingClient() {
  const { getToken } = useAuth()
  const { isSignedIn, isLoaded, user } = useUser()
  const [loadingItem, setLoadingItem] = useState<string | null>(null)
  const [isPremium, setIsPremium] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    if (!isLoaded || !isSignedIn) return

    let cancelled = false

    void (async () => {
      try {
        const token = await getToken()
        if (!token || cancelled) return

        const res = await fetch("/api/me", {
          cache: "no-store",
          headers: { Authorization: `Bearer ${token}` },
        })
        if (!res.ok || cancelled) return

        const meData = await readJsonSafe<{ isPremium: boolean }>(res)
        if (!cancelled) {
          setIsPremium(Boolean(meData.isPremium))
        }
      } catch {
        // Keep defaults if status fetch fails
      }
    })()

    return () => {
      cancelled = true
    }
  }, [isLoaded, isSignedIn, getToken])

  const handleCheckout = async (item: string) => {
    if (!isLoaded || !isSignedIn || loadingItem !== null) return

    setLoadingItem(item)
    setError("")
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ item }),
      })
      const data = await readJsonSafe<PaddleCheckoutParams>(res)
      if (
        !res.ok ||
        !data.transactionId ||
        !data.successUrl ||
        !data.environment
      ) {
        throw new Error(
          data.error || "Failed to start checkout. Please try again.",
        )
      }
      trackEvent(
        "checkout_started",
        { item, source: "pricing_page" },
        user?.id,
      )
      await openPaddleCheckout({
        transactionId: data.transactionId,
        successUrl: data.successUrl,
        environment: data.environment,
      })
    } catch (e: unknown) {
      const message =
        e instanceof Error
          ? e.message
          : "Failed to start checkout. Please try again."
      setError(message)
      toast.error(message)
    } finally {
      setLoadingItem(null)
    }
  }

  return (
    <div className="w-full">
      <PageHeader
        title="Level up your game"
        subtitle="One-time Flame packs that never expire — no subscriptions, no recurring charges. Or unlock the Top Openers vault forever."
      />

      {error && (
        <p
          role="alert"
          className="mb-6 rounded-xl border border-score-weak-border bg-score-weak-soft px-4 py-2.5 text-xs font-medium text-score-weak-text"
        >
          {error}
        </p>
      )}

      {/* Flames packs — 3-column catalog on desktop, stacked on mobile */}
      <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-text-muted uppercase tracking-widest mb-3">
        <FlameIcon size={12} className="text-accent-flame" />
        Flames — one-time packs · no subscription · never expire
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 mb-8">
        {FLAME_PACKS.map((pack) => {
          const buyButton = (
            <Button
              type="button"
              variant={pack.popular ? "flame" : "secondary"}
              size="default"
              className="w-full mt-4"
              onClick={
                isSignedIn ? () => void handleCheckout(pack.id) : undefined
              }
              disabled={!isLoaded || loadingItem !== null}
            >
              {loadingItem === pack.id ? (
                "Redirecting..."
              ) : (
                <>
                  <FlameIcon size={13} />
                  Buy {pack.label}
                </>
              )}
            </Button>
          )

          return (
            <div
              key={pack.id}
              className={cn(
                "relative rounded-2xl border p-5 flex flex-col justify-between shadow-[0_10px_26px_-18px_rgba(42,23,20,0.2)]",
                pack.popular
                  ? "border-[1.5px] border-accent-flame bg-accent-flame-soft"
                  : "border-border-subtle bg-bg-surface",
              )}
            >
              {pack.popular && (
                <span className="absolute -top-2.5 left-4 px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-widest uppercase text-bg-surface bg-accent-flame">
                  Most popular
                </span>
              )}

              <div className="space-y-2">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-text-primary text-sm font-bold inline-flex items-center gap-1.5">
                    <FlameIcon size={14} className="text-accent-flame" />
                    {pack.label}
                  </p>
                </div>

                <p
                  className={cn(
                    "font-serif text-3xl font-bold tracking-tight",
                    pack.popular ? "text-accent-flame" : "text-text-primary",
                  )}
                >
                  {pack.price}
                </p>

                <p className="text-text-secondary text-xs leading-relaxed">
                  {pack.fullUses}x Full Context checks or {pack.improveUses}x AI
                  rewrites
                </p>

                <p className="text-text-muted text-[11px] font-medium">
                  One-time payment · Never expires
                </p>
              </div>

              {isLoaded && !isSignedIn ? (
                <SignInButton mode="modal">{buyButton}</SignInButton>
              ) : (
                buyButton
              )}
            </div>
          )
        })}
      </div>

      {/* Top Openers one-time vault banner */}
      <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-text-muted uppercase tracking-widest mb-3">
        <Zap size={12} aria-hidden="true" className="text-accent-flame" />
        Top Openers — one-time unlock
      </p>

      <div className="rounded-2xl bg-text-primary text-bg-surface p-5 sm:p-6 mb-6 shadow-[0_10px_26px_-14px_rgba(42,23,20,0.4)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5">
        <div className="space-y-1.5">
          <p className="text-bg-surface/70 text-[11px] font-semibold uppercase tracking-widest">
            Lifetime Vault Access · One-time payment
          </p>
          <div className="flex items-baseline gap-2.5">
            <span className="font-serif text-3xl sm:text-4xl font-bold">
              $4.99
            </span>
            <span className="text-xs text-bg-surface/70">forever</span>
          </div>
          <p className="text-bg-surface/80 text-xs sm:text-sm leading-relaxed max-w-md">
            Unlock every community &amp; curated opener rated {MIN_PUBLIC_SCORE}
            /10 or higher that actually gets replies.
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
                Get Access →
              </Button>
            </SignInButton>
          ) : isPremium ? (
            <Button
              type="button"
              variant="secondary"
              size="lg"
              className="w-full sm:w-auto"
              disabled
            >
              <Check size={15} aria-hidden="true" />
              Already purchased
            </Button>
          ) : (
            <Button
              type="button"
              variant="flame"
              size="lg"
              className="w-full sm:w-auto"
              onClick={() => void handleCheckout("top_openers")}
              disabled={!isLoaded || loadingItem !== null}
            >
              {loadingItem === "top_openers"
                ? "Redirecting..."
                : "Get Access →"}
            </Button>
          )}
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pt-2 border-t border-border-subtle text-xs text-text-muted">
        <p className="inline-flex items-center gap-1.5 text-text-secondary">
          <Lock size={12} aria-hidden="true" />
          Secure payment via Paddle · 14-day refund policy
        </p>
        <div className="flex items-center gap-3 text-[11px]">
          <Link
            href="/terms-and-conditions"
            className="hover:text-text-primary transition-colors"
          >
            Terms &amp; Conditions
          </Link>
          <span aria-hidden="true">·</span>
          <Link
            href="/terms-and-conditions#refunds"
            className="hover:text-text-primary transition-colors"
          >
            Refund Policy
          </Link>
          <span aria-hidden="true">·</span>
          <Link
            href="/privacy"
            className="hover:text-text-primary transition-colors"
          >
            Privacy Policy
          </Link>
        </div>
      </div>
    </div>
  )
}
