"use client";

import { SidebarTrigger } from "@/components/ui/sidebar";
import { FLAMES_UPDATED_EVENT } from "@/lib/credits-events";
import { SITE_NAME } from "@/lib/site";
import { SignInButton, useUser } from "@clerk/nextjs";
import Link from "next/link";
import { useEffect, useState } from "react";
import BuyFlamesModal from "./BuyFlamesModal";

export function MobileHeader({
  userId,
  initialCredits,
}: {
  userId: string | null;
  initialCredits: number | null;
}) {
  const { isSignedIn: clerkSignedIn, isLoaded } = useUser();
  const isSignedIn = isLoaded ? Boolean(clerkSignedIn) : Boolean(userId);
  const [credits, setCredits] = useState<number | null>(initialCredits);
  const [buyModalOpen, setBuyModalOpen] = useState(false);

  useEffect(() => {
    setCredits(initialCredits);
  }, [initialCredits]);

  useEffect(() => {
    const onFlamesUpdated = (event: Event) => {
      const detail = (event as CustomEvent<{ credits?: number }>).detail;
      if (typeof detail?.credits === "number") {
        setCredits(detail.credits);
      }
    };

    window.addEventListener(FLAMES_UPDATED_EVENT, onFlamesUpdated);
    return () => {
      window.removeEventListener(FLAMES_UPDATED_EVENT, onFlamesUpdated);
    };
  }, []);

  useEffect(() => {
    if (!isLoaded || !clerkSignedIn || credits !== null) return;

    let cancelled = false;
    void fetch("/api/credits")
      .then((res) => (res.ok ? res.json() : { credits: 0 }))
      .then((data: { credits?: number }) => {
        if (!cancelled) {
          setCredits(typeof data.credits === "number" ? data.credits : 0);
        }
      })
      .catch(() => {
        if (!cancelled) setCredits(0);
      });

    return () => {
      cancelled = true;
    };
  }, [isLoaded, clerkSignedIn, credits]);

  return (
    <>
      <header
        className="md:hidden sticky top-0 z-30 w-full h-14 px-3 flex items-center justify-between border-b border-white/5 backdrop-blur-xl"
        style={{ backgroundColor: "rgba(10, 10, 15, 0.78)" }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <SidebarTrigger
            aria-label="Open menu"
            className="size-9 rounded-xl cursor-pointer text-white/60 hover:text-white/90 hover:bg-white/8 transition-colors shrink-0"
          />
          <Link
            href="/"
            className="text-sm font-bold text-white/85 truncate tracking-tight"
            style={{ fontFamily: "var(--font-serif)" }}
          >
            {SITE_NAME}
          </Link>
        </div>

        <div className="flex items-center shrink-0">
          {isSignedIn ? (
            credits === null ? null : credits > 0 ? (
              <div
                aria-label={`${credits} Flames available`}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-white/10 bg-white/5 text-xs text-white/80 font-medium"
              >
                <span aria-hidden="true">🔥</span>
                <span>{credits}</span>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setBuyModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold text-white cursor-pointer transition-opacity hover:opacity-90"
                style={{ background: "var(--accent-gradient)" }}
              >
                <span aria-hidden="true">🔥</span>
                <span>Buy Flames</span>
              </button>
            )
          ) : (
            <SignInButton mode="modal">
              <button
                type="button"
                className="px-3 py-1.5 rounded-xl border border-white/10 bg-white/5 text-xs font-medium text-white/75 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                Sign in
              </button>
            </SignInButton>
          )}
        </div>
      </header>

      <BuyFlamesModal open={buyModalOpen} onOpenChange={setBuyModalOpen} />
    </>
  );
}
