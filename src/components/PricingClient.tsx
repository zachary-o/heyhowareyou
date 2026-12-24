"use client"

import { FLAME_PACKS, MIN_PUBLIC_SCORE } from "@/consts"
import { trackEvent } from "@/lib/analytics"
import {
  openPaddleCheckout,
  type PaddleCheckoutParams,
} from "@/lib/paddle-client"
import { SignInButton, useUser } from "@clerk/nextjs"
import Link from "next/link"
import { useEffect, useState } from "react"
import { toast } from "sonner"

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
  const { isSignedIn, isLoaded, user } = useUser()
  const [loadingItem, setLoadingItem] = useState<string | null>(null)
  const [isPremium, setIsPremium] = useState(false)
  const [credits, setCredits] = useState<number | null>(null)
  const [error, setError] = useState("")

  useEffect(() => {
    if (!isLoaded || !isSignedIn) return

    let cancelled = false

    void Promise.all([
      fetch("/api/me").then((r) => readJsonSafe<{ isPremium: boolean }>(r)),
      fetch("/api/credits").then((r) => readJsonSafe<{ credits: number }>(r)),
    ])
      .then(([meData, creditsData]) => {
        if (cancelled) return
        setIsPremium(Boolean(meData.isPremium))
        setCredits(
          typeof creditsData.credits === "number" ? creditsData.credits : 0,
        )
      })
      .catch(() => {
        // Keep defaults if status fetch fails
      })

    return () => {
      cancelled = true
    }
  }, [isLoaded, isSignedIn])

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
    <div className="relative z-10 w-full max-w-md pt-4 text-center">
      <h1
        className="text-3xl font-bold text-white mb-3"
        style={{ fontFamily: "var(--font-serif)", letterSpacing: "-0.03em" }}
      >
        Level up your game
      </h1>
      <p className="text-white/40 text-sm mb-6 leading-relaxed">
        Use Flames for full context ratings and improvements. Or unlock the Top
        Openers vault forever.
      </p>

      {isSignedIn && credits !== null && (
        <div
          className="inline-flex items-center gap-2 mb-8 px-4 py-1.5 rounded-full border text-xs"
          style={{
            borderColor: "var(--border-glass)",
            backgroundColor: "var(--bg-glass)",
          }}
        >
          <span aria-hidden="true">🔥</span>
          <span className="text-white/70 font-medium">
            {credits} Flames available
          </span>
        </div>
      )}

      {error && (
        <p role="alert" className="mb-6 text-xs text-red-400/80">
          {error}
        </p>
      )}

      {/* Flames packs */}
      <p className="text-xs text-white/30 uppercase tracking-widest mb-3 text-left">
        🔥 Flames — pay per use
      </p>
      <div className="space-y-3 mb-8">
        {FLAME_PACKS.map((pack) => {
          const buyButton = (
            <button
              type="button"
              onClick={
                isSignedIn ? () => void handleCheckout(pack.id) : undefined
              }
              disabled={!isLoaded || loadingItem !== null}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-white transition-all duration-200 disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
              style={{
                background: pack.popular
                  ? "var(--accent-gradient)"
                  : "var(--bg-glass)",
                border: pack.popular ? "none" : "1px solid var(--border-glass)",
              }}
            >
              {loadingItem === pack.id ? "..." : "Buy"}
            </button>
          )

          return (
            <div
              key={pack.id}
              className="relative rounded-2xl border backdrop-blur-xl p-5 flex items-center justify-between"
              style={{
                backgroundColor: "var(--bg-glass)",
                borderColor: pack.popular
                  ? "rgba(236,72,153,0.35)"
                  : "var(--border-glass)",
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

              <div className="text-left">
                <p className="text-white/80 text-sm font-semibold">
                  {pack.label}
                </p>
                <p className="text-white/30 text-xs mt-0.5">
                  Full context · {pack.fullUses}x or Improve ·{" "}
                  {pack.improveUses}x
                </p>
              </div>

              <div className="flex items-center gap-3">
                <span
                  className="text-xl font-bold"
                  style={{
                    fontFamily: "var(--font-serif)",
                    color: pack.popular ? "rgb(249,168,212)" : "white",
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
          )
        })}
      </div>

      {/* Top Openers one-time */}
      <p className="text-xs text-white/30 uppercase tracking-widest mb-3 text-left">
        ⚡ Top Openers — one-time unlock
      </p>
      <div
        className="rounded-2xl border backdrop-blur-xl p-6 mb-6"
        style={{
          backgroundColor: "var(--bg-glass)",
          borderColor: "var(--border-glass)",
        }}
      >
        <p className="text-white/30 text-xs uppercase tracking-widest mb-2">
          One time payment
        </p>
        <p
          className="text-5xl font-bold text-white mb-1"
          style={{ fontFamily: "var(--font-serif)" }}
        >
          $4.99
        </p>
        <p className="text-white/30 text-xs mb-6">
          Lifetime access to openers rated {MIN_PUBLIC_SCORE}+ that actually get
          replies
        </p>

        {isLoaded && !isSignedIn ? (
          <SignInButton mode="modal">
            <button
              type="button"
              className="w-full py-3 rounded-xl text-sm font-semibold text-white transition-all duration-200 cursor-pointer"
              style={{ background: "var(--accent-gradient)" }}
            >
              Get Access →
            </button>
          </SignInButton>
        ) : (
          <button
            type="button"
            onClick={() => !isPremium && void handleCheckout("top_openers")}
            disabled={!isLoaded || loadingItem !== null || isPremium}
            className="w-full py-3 rounded-xl text-sm font-semibold text-white transition-all duration-200 disabled:opacity-50"
            style={{
              background: isPremium
                ? "var(--bg-glass)"
                : "var(--accent-gradient)",
              border: isPremium ? "1px solid var(--border-glass)" : "none",
              cursor: isPremium ? "default" : "pointer",
            }}
          >
            {isPremium
              ? "✓ Already purchased"
              : loadingItem === "top_openers"
                ? "Redirecting..."
                : "Get Access →"}
          </button>
        )}
      </div>

      <p className="text-white/30 text-xs">
        Secure payment via Paddle · 14-day refund policy
      </p>
      <div className="mt-2 flex items-center justify-center gap-3 text-[11px] text-white/35">
        <Link
          href="/terms-and-conditions"
          className="hover:text-white/70 transition-colors"
        >
          Terms &amp; Conditions
        </Link>
        <span aria-hidden="true">·</span>
        <Link
          href="/terms-and-conditions#refunds"
          className="hover:text-white/70 transition-colors"
        >
          Refund Policy
        </Link>
        <span aria-hidden="true">·</span>
        <Link href="/privacy" className="hover:text-white/70 transition-colors">
          Privacy Policy
        </Link>
      </div>
    </div>
  )
}
