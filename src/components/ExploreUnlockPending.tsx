"use client";

import { useAuth } from "@clerk/nextjs";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "./ui/button";

const MAX_POLL_ATTEMPTS = 10;
const POLL_INTERVAL_MS = 1500;

export default function ExploreUnlockPending() {
  const router = useRouter();
  const { getToken } = useAuth();
  const [status, setStatus] = useState<"polling" | "timed_out" | "checking">(
    "polling"
  );
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancelledRef = useRef(false);

  const checkAccess = useCallback(async (): Promise<boolean> => {
    try {
      const token = await getToken();
      if (!token) return false;

      const res = await fetch("/api/me", {
        cache: "no-store",
        headers: { Authorization: `Bearer ${token}` },
      });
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
  }, [getToken, router]);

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
    <div className="w-full text-center">
      <div
        role="status"
        className="rounded-2xl border border-border-subtle bg-bg-surface p-6 sm:p-8 shadow-[0_10px_26px_-16px_rgba(42,23,20,0.2)] space-y-4"
      >
        {status === "timed_out" ? (
          <>
            <h1
              className="font-serif text-2xl font-bold text-text-primary"
              style={{ letterSpacing: "-0.03em" }}
            >
              Still confirming your access
            </h1>
            <p className="text-text-secondary text-sm leading-relaxed">
              Your payment is being processed by Paddle. Access usually unlocks
              within a few seconds — click below to check again.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2">
              <Button
                type="button"
                variant="flame"
                size="lg"
                className="w-full sm:w-auto"
                onClick={() => void handleManualCheck()}
              >
                Check again
              </Button>
              <Button
                asChild
                variant="outline"
                size="lg"
                className="w-full sm:w-auto"
              >
                <Link href="/pricing">Back to Pricing</Link>
              </Button>
            </div>
          </>
        ) : (
          <>
            <div className="mx-auto w-10 h-10 rounded-full border-2 border-border-subtle border-t-accent-flame animate-spin" />
            <h1
              className="font-serif text-2xl font-bold text-text-primary"
              style={{ letterSpacing: "-0.03em" }}
            >
              Payment received
            </h1>
            <p className="text-text-secondary text-sm leading-relaxed">
              Unlocking Top Openers... Confirming your purchase with Paddle.
              This usually takes just a few seconds.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
