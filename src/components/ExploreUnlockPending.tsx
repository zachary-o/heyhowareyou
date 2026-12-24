"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

const MAX_POLL_ATTEMPTS = 10;
const POLL_INTERVAL_MS = 1500;

export default function ExploreUnlockPending() {
  const router = useRouter();
  const [status, setStatus] = useState<"polling" | "timed_out" | "checking">(
    "polling"
  );
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancelledRef = useRef(false);

  const checkAccess = useCallback(async (): Promise<boolean> => {
    try {
      const res = await fetch("/api/me", { cache: "no-store" });
      if (!res.ok) return false;
      const data = (await res.json()) as { isPremium?: boolean };
      if (data.isPremium) {
        router.refresh();
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }, [router]);

  useEffect(() => {
    cancelledRef.current = false;
    let attempts = 0;

    const poll = async () => {
      if (cancelledRef.current) return;
      attempts += 1;
      const unlocked = await checkAccess();
      if (cancelledRef.current || unlocked) return;

      if (attempts >= MAX_POLL_ATTEMPTS) {
        setStatus("timed_out");
        return;
      }

      timerRef.current = setTimeout(() => {
        void poll();
      }, POLL_INTERVAL_MS);
    };

    void poll();

    return () => {
      cancelledRef.current = true;
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [checkAccess]);

  const handleManualCheck = async () => {
    setStatus("checking");
    const unlocked = await checkAccess();
    if (!unlocked) {
      setStatus("timed_out");
      toast.info(
        "Payment confirmation hasn't arrived yet. Try again in a few seconds."
      );
    }
  };

  return (
    <div className="relative z-10 w-full max-w-md pt-16 pb-12 text-center">
      <div
        role="status"
        className="rounded-2xl border backdrop-blur-xl p-6 sm:p-8 shadow-2xl shadow-black/50 space-y-4"
        style={{
          backgroundColor: "var(--bg-glass)",
          borderColor: "var(--border-glass)",
        }}
      >
        {status === "timed_out" ? (
          <>
            <p className="text-3xl" aria-hidden="true">
              ⏳
            </p>
            <h1
              className="text-2xl font-bold text-white"
              style={{
                fontFamily: "var(--font-serif)",
                letterSpacing: "-0.03em",
              }}
            >
              Still confirming your access
            </h1>
            <p className="text-white/50 text-sm leading-relaxed">
              Your payment is being processed by Paddle. Access usually unlocks
              within a few seconds — click below to check again.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => void handleManualCheck()}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl text-sm font-semibold text-white cursor-pointer transition-opacity hover:opacity-90"
                style={{ background: "var(--accent-gradient)" }}
              >
                Check again
              </button>
              <Link
                href="/pricing"
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl text-xs font-medium text-white/60 hover:text-white/90 border border-white/10 hover:bg-white/5 transition-colors"
              >
                Back to Pricing
              </Link>
            </div>
          </>
        ) : (
          <>
            <div className="mx-auto w-10 h-10 rounded-full border-2 border-white/15 border-t-pink-400 animate-spin" />
            <h1
              className="text-2xl font-bold text-white"
              style={{
                fontFamily: "var(--font-serif)",
                letterSpacing: "-0.03em",
              }}
            >
              Payment received
            </h1>
            <p className="text-white/60 text-sm leading-relaxed">
              Unlocking Top Openers... Confirming your purchase with Paddle.
              This usually takes just a few seconds.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
