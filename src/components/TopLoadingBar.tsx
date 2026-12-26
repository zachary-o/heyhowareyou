"use client";

import {
  GLOBAL_LOADING_START_EVENT,
  GLOBAL_LOADING_STOP_EVENT,
} from "@/lib/loading-events";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

export function TopLoadingBar() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const routeKey = `${pathname}?${searchParams.toString()}`;

  const [visible, setVisible] = useState(false);
  const [progress, setProgress] = useState(0);

  const trickleRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const finishTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const safetyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeRef = useRef(false);
  const prevRouteKeyRef = useRef(routeKey);

  const clearTimers = () => {
    if (trickleRef.current) {
      clearInterval(trickleRef.current);
      trickleRef.current = null;
    }
    if (finishTimerRef.current) {
      clearTimeout(finishTimerRef.current);
      finishTimerRef.current = null;
    }
    if (resetTimerRef.current) {
      clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    }
    if (safetyTimerRef.current) {
      clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
  };

  const finishLoading = () => {
    if (!activeRef.current) return;
    activeRef.current = false;
    clearTimers();

    setProgress(100);
    finishTimerRef.current = setTimeout(() => {
      setVisible(false);
      resetTimerRef.current = setTimeout(() => {
        setProgress(0);
      }, 220);
    }, 180);
  };

  const beginLoading = () => {
    clearTimers();
    activeRef.current = true;
    setVisible(true);
    setProgress((prev) => (prev > 18 && prev < 90 ? prev : 18));

    trickleRef.current = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 90) return prev;
        const step = Math.max(1.5, (90 - prev) * 0.18);
        return Math.min(90, prev + step);
      });
    }, 220);

    safetyTimerRef.current = setTimeout(() => {
      finishLoading();
    }, 10000);
  };

  useEffect(() => {
    const handleStart = () => beginLoading();
    const handleStop = () => finishLoading();

    const handleDocumentClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }

      const target = event.target;
      if (!(target instanceof Element)) return;

      const anchor = target.closest("a[href]");
      if (!(anchor instanceof HTMLAnchorElement)) return;
      if (
        anchor.target === "_blank" ||
        anchor.hasAttribute("download") ||
        anchor.getAttribute("rel")?.includes("external")
      ) {
        return;
      }

      let nextUrl: URL;
      try {
        nextUrl = new URL(anchor.href, window.location.href);
      } catch {
        return;
      }

      if (nextUrl.origin !== window.location.origin) return;
      if (
        nextUrl.pathname === window.location.pathname &&
        nextUrl.search === window.location.search
      ) {
        return;
      }

      beginLoading();
    };

    window.addEventListener(GLOBAL_LOADING_START_EVENT, handleStart);
    window.addEventListener(GLOBAL_LOADING_STOP_EVENT, handleStop);
    document.addEventListener("click", handleDocumentClick, true);

    return () => {
      window.removeEventListener(GLOBAL_LOADING_START_EVENT, handleStart);
      window.removeEventListener(GLOBAL_LOADING_STOP_EVENT, handleStop);
      document.removeEventListener("click", handleDocumentClick, true);
      clearTimers();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (prevRouteKeyRef.current === routeKey) return;
    prevRouteKeyRef.current = routeKey;

    if (!activeRef.current) return;
    const timer = setTimeout(() => {
      finishLoading();
    }, 0);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeKey]);

  return (
    <div
      aria-hidden="true"
      className={`fixed top-0 left-0 right-0 z-50 h-0.5 pointer-events-none transition-opacity duration-200 ${
        visible ? "opacity-100" : "opacity-0"
      }`}
    >
      <div
        className="h-full origin-left transition-transform duration-200 ease-out"
        style={{
          transform: `scaleX(${progress / 100})`,
          backgroundColor: "var(--accent-flame)",
          boxShadow: "0 0 8px rgba(229, 72, 30, 0.45)",
        }}
      />
    </div>
  );
}
