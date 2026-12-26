"use client";

import {
  setAnalyticsDistinctId,
  startPageEngagementListeners,
  trackPageview,
} from "@/lib/analytics";
import { useUser } from "@clerk/nextjs";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";

export function AnalyticsPageview() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { user, isLoaded } = useUser();
  const lastTrackedRef = useRef<string | null>(null);

  const searchString = searchParams?.toString() ?? "";

  useEffect(() => {
    return startPageEngagementListeners();
  }, []);

  useEffect(() => {
    if (isLoaded) {
      setAnalyticsDistinctId(user?.id);
    }
  }, [isLoaded, user?.id]);

  useEffect(() => {
    if (!isLoaded || !pathname) return;

    const key = searchString ? `${pathname}?${searchString}` : pathname;
    if (lastTrackedRef.current === key) return;
    lastTrackedRef.current = key;

    trackPageview(user?.id);
  }, [isLoaded, pathname, searchString, user?.id]);

  return null;
}
