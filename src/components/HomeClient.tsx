"use client";

import {
  ALLOWED_IMAGE_MIMES,
  DATING_APPS,
  FULL_CONTEXT_COST,
  IMPROVE_COST,
  MAX_OPENER_LENGTH,
  MAX_SCREENSHOTS,
  MIN_PUBLIC_SCORE,
} from "@/consts";
import { emitFlamesUpdated } from "@/lib/credits-events";
import { trackEvent } from "@/lib/analytics";
import { compressImageFiles } from "@/lib/image-compression";
import { SITE_NAME } from "@/lib/site";
import type {
  DatingApp,
  ImproveResponse,
  RateResponse,
  RatingMode,
  Result,
  ScreenshotPayload,
} from "@/types";
import { getScoreColor } from "@/utils";
import { SignInButton, useUser } from "@clerk/nextjs";
import Link from "next/link";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { toast } from "sonner";
import BuyFlamesModal from "./BuyFlamesModal";
import CopyToClipboard from "./CopyToClipboard";
import { DatingAppIcon } from "./DatingAppIcon";
import { Skeleton } from "./ui/skeleton";

type ScreenshotPreview = {
  url: string;
  name: string;
};

export type HomeClientProps = {
  defaultApp?: DatingApp;
  heading?: string;
  subtitle?: string;
  badgeText?: string;
};

const noopSubscribe = () => () => {};

function getClientSubmitModifierKey(): "⌘" | "Ctrl" | null {
  if (typeof navigator === "undefined") return null;

  const navWithUaData = navigator as Navigator & {
    userAgentData?: { platform?: string };
  };
  const platformSource =
    navWithUaData.userAgentData?.platform ||
    navigator.platform ||
    navigator.userAgent ||
    "";

  return /mac|ipod|iphone|ipad/i.test(platformSource) ? "⌘" : "Ctrl";
}

function getServerSubmitModifierKey(): null {
  return null;
}

async function readJsonSafe<T>(
  res: Response
): Promise<Partial<T> & { error?: string }> {
  try {
    return (await res.json()) as Partial<T> & { error?: string };
  } catch {
    return {};
  }
}

export default function HomeClient({
  defaultApp,
  heading,
  subtitle,
  badgeText,
}: HomeClientProps = {}) {
  const [opener, setOpener] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [shared, setShared] = useState(false);
  const [improving, setImproving] = useState(false);
  const [improvedVariants, setImprovedVariants] = useState<string[] | null>(
    null
  );
  const [error, setError] = useState("");
  const [insufficientCredits, setInsufficientCredits] = useState(false);

  // Mode & context
  const [mode, setMode] = useState<RatingMode>("basic");
  const [selectedApp, setSelectedApp] = useState<DatingApp | "">(
    defaultApp ?? ""
  );
  const [compressedScreenshots, setCompressedScreenshots] = useState<
    ScreenshotPayload[]
  >([]);
  const [screenshotPreviews, setScreenshotPreviews] = useState<
    ScreenshotPreview[]
  >([]);
  const [compressing, setCompressing] = useState(false);

  // Credits & purchase return state
  const [credits, setCredits] = useState<number | null>(null);
  const [buyModalOpen, setBuyModalOpen] = useState(false);
  const [purchaseBanner, setPurchaseBanner] = useState(false);
  const [updatingCredits, setUpdatingCredits] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const savedOpenerRef = useRef<string | null>(null);
  const activePreviewUrlsRef = useRef<string[]>([]);
  const { isSignedIn, user } = useUser();
  const submitModifierKey = useSyncExternalStore(
    noopSubscribe,
    getClientSubmitModifierKey,
    getServerSubmitModifierKey
  );

  const activeApp: DatingApp | undefined =
    defaultApp ?? (mode === "full" ? selectedApp || undefined : undefined);

  const revokeAllPreviewUrls = useCallback(() => {
    for (const url of activePreviewUrlsRef.current) {
      URL.revokeObjectURL(url);
    }
    activePreviewUrlsRef.current = [];
  }, []);

  const fetchCredits = useCallback(async (): Promise<number | null> => {
    try {
      const res = await fetch("/api/credits");
      const data = await readJsonSafe<{ credits: number }>(res);
      const nextCredits = typeof data.credits === "number" ? data.credits : 0;
      setCredits(nextCredits);
      emitFlamesUpdated(nextCredits);
      return nextCredits;
    } catch {
      setCredits(0);
      return null;
    }
  }, []);

  useEffect(() => {
    textareaRef.current?.focus();
  }, []);

  useEffect(() => {
    return () => {
      revokeAllPreviewUrls();
    };
  }, [revokeAllPreviewUrls]);

  useEffect(() => {
    if (isSignedIn) {
      void fetchCredits();
    }
  }, [isSignedIn, fetchCredits]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("purchased") === "true") {
      setPurchaseBanner(true);
      const url = new URL(window.location.href);
      url.searchParams.delete("purchased");
      window.history.replaceState(
        {},
        "",
        `${url.pathname}${url.search}${url.hash}`
      );
    }
  }, []);

  useEffect(() => {
    if (!purchaseBanner || !isSignedIn) return;

    let cancelled = false;
    const timers: ReturnType<typeof setTimeout>[] = [];
    setUpdatingCredits(true);

    const pollDelaysMs = [0, 1500, 3500];
    pollDelaysMs.forEach((delay, index) => {
      const timer = setTimeout(() => {
        if (cancelled) return;
        void fetchCredits().finally(() => {
          if (!cancelled && index === pollDelaysMs.length - 1) {
            setUpdatingCredits(false);
          }
        });
      }, delay);
      timers.push(timer);
    });

    return () => {
      cancelled = true;
      for (const timer of timers) {
        clearTimeout(timer);
      }
    };
  }, [purchaseBanner, isSignedIn, fetchCredits]);

  const handleScreenshots = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (files.length === 0) return;

    const remainingSlots = MAX_SCREENSHOTS - compressedScreenshots.length;
    if (remainingSlots <= 0) return;

    const filesToProcess = files.slice(0, remainingSlots);
    setCompressing(true);
    setError("");

    try {
      const payloads = await compressImageFiles(filesToProcess, remainingSlots);
      const nextPreviews = filesToProcess.map((file) => {
        const url = URL.createObjectURL(file);
        activePreviewUrlsRef.current.push(url);
        return { url, name: file.name };
      });

      setCompressedScreenshots((prev) => [...prev, ...payloads]);
      setScreenshotPreviews((prev) => [...prev, ...nextPreviews]);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Failed to process screenshots.";
      setError(message);
      toast.error(message);
    } finally {
      setCompressing(false);
    }
  };

  const removeScreenshot = (index: number) => {
    const target = screenshotPreviews[index];
    if (target) {
      URL.revokeObjectURL(target.url);
      activePreviewUrlsRef.current = activePreviewUrlsRef.current.filter(
        (url) => url !== target.url
      );
    }

    setCompressedScreenshots((prev) => prev.filter((_, idx) => idx !== index));
    setScreenshotPreviews((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = async () => {
    if (!opener.trim() || loading || compressing) return;

    setLoading(true);
    setError("");
    setInsufficientCredits(false);
    setResult(null);
    setSaved(false);
    setShared(false);
    setImprovedVariants(null);
    savedOpenerRef.current = null;

    try {
      trackEvent(
        "rate_submitted",
        {
          mode,
          app: activeApp,
          screenshot_count: mode === "full" ? compressedScreenshots.length : 0,
          is_signed_in: Boolean(isSignedIn),
        },
        user?.id
      );

      const body = {
        opener,
        mode,
        app: activeApp,
        screenshots:
          mode === "full" && compressedScreenshots.length > 0
            ? compressedScreenshots
            : undefined,
      };

      const res = await fetch("/api/rate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const data = await readJsonSafe<RateResponse>(res);
      if (!res.ok) {
        if (res.status === 402) {
          const message =
            data.error || "Not enough Flames. Buy more Flames to continue.";
          setInsufficientCredits(true);
          setError(message);
          toast.error(message);
          setBuyModalOpen(true);
          return;
        }
        if (res.status === 429) {
          const message =
            data.error ||
            "Too many requests — try again in a few minutes or sign in.";
          setError(message);
          toast.error(message);
          return;
        }
        throw new Error(data.error || "Something went wrong.");
      }

      if (
        typeof data.score !== "number" ||
        typeof data.verdict !== "string" ||
        typeof data.feedback !== "string"
      ) {
        throw new Error("Received an invalid rating response.");
      }

      setResult({
        score: data.score,
        verdict: data.verdict,
        feedback: data.feedback,
        ratingToken: data.ratingToken,
      });
      trackEvent("rate_completed", { mode, score: data.score }, user?.id);

      if (mode === "full") {
        void fetchCredits();
      }
    } catch (e: unknown) {
      const message =
        e instanceof Error ? e.message : "Something went wrong.";
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  // Returns the saved opener's id, or null on failure
  const saveOpener = async (): Promise<string | null> => {
    if (!result) return null;
    if (!result.ratingToken) {
      const message = "Missing rating verification token. Please rate again.";
      setError(message);
      toast.error(message);
      return null;
    }

    try {
      const res = await fetch("/api/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          opener,
          score: result.score,
          feedback: result.feedback,
          ratingToken: result.ratingToken,
        }),
      });
      const data = await readJsonSafe<{ id: string }>(res);
      if (!res.ok || !data.id) {
        throw new Error(data.error || "Failed to save.");
      }
      return data.id;
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : "Failed to save.";
      setError(message);
      toast.error(message);
      return null;
    }
  };

  const handleSave = async () => {
    if (!result || saving || saved) return;
    if (savedOpenerRef.current) {
      setSaved(true);
      return;
    }

    setSaving(true);
    setError("");
    const id = await saveOpener();
    if (id) {
      savedOpenerRef.current = id;
      setSaved(true);
      trackEvent("opener_saved", { score: result.score }, user?.id);
    }
    setSaving(false);
  };

  const handleShare = async () => {
    if (!result || sharing || shared) return;
    setSharing(true);
    setError("");

    let openerIdToShare = savedOpenerRef.current;
    if (!openerIdToShare) {
      openerIdToShare = await saveOpener();
      if (openerIdToShare) {
        savedOpenerRef.current = openerIdToShare;
        setSaved(true);
      }
    }

    if (!openerIdToShare) {
      setSharing(false);
      return;
    }

    try {
      const res = await fetch("/api/opener", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: openerIdToShare, is_public: true }),
      });
      const data = await readJsonSafe<{ success: boolean }>(res);
      if (!res.ok) throw new Error(data.error || "Failed to share.");
      setShared(true);
      trackEvent("opener_shared", { score: result.score }, user?.id);
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : "Failed to share.";
      setError(message);
      toast.error(message);
    } finally {
      setSharing(false);
    }
  };

  const handleImprove = async () => {
    if (!result || improving) return;
    setImproving(true);
    setError("");
    setInsufficientCredits(false);

    try {
      trackEvent(
        "improve_clicked",
        {
          mode,
          app: activeApp,
          screenshot_count: mode === "full" ? compressedScreenshots.length : 0,
        },
        user?.id
      );

      const res = await fetch("/api/improve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          opener,
          feedback: result.feedback,
          app: activeApp,
          screenshots:
            mode === "full" && compressedScreenshots.length > 0
              ? compressedScreenshots
              : undefined,
        }),
      });

      const data = await readJsonSafe<ImproveResponse>(res);
      if (!res.ok) {
        if (res.status === 402) {
          const message =
            data.error || "Not enough Flames. Buy more Flames to continue.";
          setInsufficientCredits(true);
          setError(message);
          toast.error(message);
          setBuyModalOpen(true);
          return;
        }
        if (res.status === 429) {
          const message =
            data.error ||
            "Too many requests — try again in a few minutes or sign in.";
          setError(message);
          toast.error(message);
          return;
        }
        throw new Error(data.error || "Failed to improve opener.");
      }

      if (!Array.isArray(data.variants) || data.variants.length === 0) {
        throw new Error("No improved variants were returned.");
      }

      setImprovedVariants(data.variants);
      void fetchCredits();
    } catch (e: unknown) {
      const message =
        e instanceof Error ? e.message : "Failed to improve opener.";
      setError(message);
      toast.error(message);
    } finally {
      setImproving(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      void handleSubmit();
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setOpener(e.target.value);
  };

  const getScoreLabel = (score: number) => {
    if (score <= 3) return "Weak";
    if (score <= 6) return "Average";
    return "Strong";
  };

  const reset = () => {
    revokeAllPreviewUrls();
    savedOpenerRef.current = null;
    setResult(null);
    setOpener("");
    setSaved(false);
    setShared(false);
    setImprovedVariants(null);
    setError("");
    setInsufficientCredits(false);
    setMode("basic");
    setSelectedApp(defaultApp ?? "");
    setCompressedScreenshots([]);
    setScreenshotPreviews([]);
    setTimeout(() => textareaRef.current?.focus(), 100);
  };

  const canSave = result !== null && result.score >= MIN_PUBLIC_SCORE;
  const canShare = result !== null && result.score >= MIN_PUBLIC_SCORE;
  const hasEnoughCreditsForFull =
    credits === null || credits >= FULL_CONTEXT_COST;
  const hasEnoughCreditsForImprove =
    credits === null || credits >= IMPROVE_COST;

  return (
    <div className="w-full min-h-[calc(100svh-8rem)] flex flex-col items-center justify-center">
      {/* Header */}
      <div className="relative z-10 mb-8 sm:mb-10 w-full max-w-lg text-center">
        {purchaseBanner && (
          <div
            role="status"
            className="mb-5 flex items-center justify-between gap-3 rounded-2xl border border-green-400/25 bg-green-400/10 px-4 py-3 text-left text-xs sm:text-sm text-white/90 backdrop-blur-xl"
          >
            <div>
              <p className="font-semibold text-green-300">
                🔥 Purchase confirmed — thank you!
              </p>
              {updatingCredits && (
                <p className="text-xs text-white/60 mt-0.5">
                  Updating your Flames balance...
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setPurchaseBanner(false)}
              aria-label="Dismiss purchase confirmation"
              className="shrink-0 rounded-lg px-2 py-1 text-xs text-white/50 hover:text-white/90 hover:bg-white/10 transition-colors cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}

        <div className="inline-flex items-center gap-2 mb-4 px-3 py-1 rounded-full border border-white/10 bg-white/5 text-[11px] sm:text-xs text-white/50 tracking-wide">
          <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse shrink-0" />
          {badgeText ??
            "Calibrated on real dating app openers that actually get replies"}
        </div>

        <h1
          className="text-4xl sm:text-5xl font-bold text-white tracking-tight mb-3"
          style={{ fontFamily: "var(--font-serif)", letterSpacing: "-0.03em" }}
        >
          {heading ?? SITE_NAME}
        </h1>

        <p className="text-white/50 text-sm sm:text-base max-w-sm mx-auto leading-relaxed">
          {subtitle ?? (
            <>
              Because &ldquo;Hey, how are you&rdquo; isn&apos;t working — get
              honest feedback before you hit send.
            </>
          )}
        </p>

        {/* Credits badge (desktop; mobile uses MobileHeader) */}
        {isSignedIn && credits !== null && (
          <div className="hidden md:inline-flex items-center gap-2 mt-4 px-4 py-1.5 rounded-full border border-white/10 bg-white/5 text-xs">
            <span aria-hidden="true">🔥</span>
            <span className="text-white/70 font-medium">{credits} Flames</span>
            <button
              type="button"
              className="font-semibold cursor-pointer transition-all duration-200 text-transparent bg-clip-text"
              style={{ backgroundImage: "var(--accent-gradient)" }}
              onClick={() => setBuyModalOpen(true)}
            >
              + Buy
            </button>
          </div>
        )}
      </div>

      {/* Card */}
      <div className="relative z-10 w-full max-w-lg">
        <div
          className="rounded-2xl border backdrop-blur-xl overflow-hidden shadow-2xl shadow-black/50"
          style={{
            backgroundColor: "var(--bg-glass)",
            borderColor: "var(--border-glass)",
          }}
        >
          {!result ? (
            <>
              {/* Mode toggle */}
              <div className="flex gap-2 p-4 pb-0">
                <button
                  type="button"
                  onClick={() => setMode("basic")}
                  className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-semibold transition-all duration-200 cursor-pointer border ${
                    mode === "basic"
                      ? "bg-white/8 text-white/85 border-white/15"
                      : "bg-transparent text-white/35 border-transparent hover:text-white/55"
                  }`}
                >
                  Basic rating
                  <span className="ml-1 text-white/40">· Free</span>
                </button>

                {isSignedIn ? (
                  <button
                    type="button"
                    onClick={() => setMode("full")}
                    className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-semibold transition-all duration-200 cursor-pointer border ${
                      mode === "full"
                        ? "bg-pink-500/15 text-white/90 border-pink-500/30"
                        : "bg-transparent text-white/35 border-transparent hover:text-white/55"
                    }`}
                  >
                    🔥 Full context
                    <span className="ml-1 text-pink-300/75">
                      · {FULL_CONTEXT_COST} Flames
                    </span>
                  </button>
                ) : (
                  <SignInButton mode="modal">
                    <button
                      type="button"
                      className="flex-1 py-2.5 px-3 rounded-xl text-xs font-semibold transition-all duration-200 cursor-pointer bg-transparent text-white/35 border border-transparent hover:text-white/55"
                    >
                      🔥 Full context
                      <span className="ml-1 text-pink-300/50">· Sign in</span>
                    </button>
                  </SignInButton>
                )}
              </div>

              {/* Full context options */}
              {mode === "full" && (
                <div className="px-4 pt-3 space-y-3">
                  {/* App selector (universal homepage only) */}
                  {!defaultApp && (
                    <div>
                      <p className="text-xs text-white/40 mb-2 uppercase tracking-widest">
                        Dating app
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {DATING_APPS.map((app) => (
                          <button
                            key={app}
                            type="button"
                            onClick={() =>
                              setSelectedApp(selectedApp === app ? "" : app)
                            }
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer border ${
                              selectedApp === app
                                ? "bg-pink-500/20 text-white/90 border-pink-500/40"
                                : "bg-white/5 text-white/45 border-white/10 hover:text-white/70"
                            }`}
                          >
                            <DatingAppIcon app={app} />
                            {app}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Screenshot upload */}
                  <div>
                    <p className="text-xs text-white/40 mb-2 uppercase tracking-widest">
                      {defaultApp
                        ? `${defaultApp} profile screenshots`
                        : "Profile screenshots"}{" "}
                      <span className="text-white/30 normal-case">
                        (optional, up to {MAX_SCREENSHOTS})
                      </span>
                    </p>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept={ALLOWED_IMAGE_MIMES.join(",")}
                      multiple
                      className="hidden"
                      onChange={handleScreenshots}
                    />

                    {screenshotPreviews.length === 0 ? (
                      <button
                        type="button"
                        disabled={compressing}
                        onClick={() => fileInputRef.current?.click()}
                        className="w-full py-3.5 px-3 rounded-xl text-xs text-white/40 border border-dashed border-white/15 hover:border-white/30 hover:text-white/65 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-wait"
                      >
                        {compressing
                          ? "Compressing..."
                          : defaultApp
                            ? `+ Upload their ${defaultApp} profile photos & bio`
                            : "+ Upload their profile photos & bio"}
                      </button>
                    ) : (
                      <div className="space-y-2">
                        <div className="grid grid-cols-3 gap-2">
                          {screenshotPreviews.map((preview, i) => (
                            <div
                              key={preview.url}
                              className="relative aspect-square rounded-xl overflow-hidden border border-white/10 bg-white/5"
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={preview.url}
                                alt={`Profile screenshot ${i + 1}: ${preview.name}`}
                                className="w-full h-full object-cover"
                              />
                              <button
                                type="button"
                                aria-label="Remove screenshot"
                                onClick={() => removeScreenshot(i)}
                                className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full flex items-center justify-center text-white/90 text-xs cursor-pointer transition-colors hover:bg-black/90"
                                style={{ backgroundColor: "var(--bg-canvas)" }}
                              >
                                ✕
                              </button>
                            </div>
                          ))}
                        </div>

                        {compressing && (
                          <div className="flex items-center gap-2 text-xs text-white/50">
                            <span className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                            Compressing...
                          </div>
                        )}

                        {screenshotPreviews.length < MAX_SCREENSHOTS && (
                          <button
                            type="button"
                            disabled={compressing}
                            onClick={() => fileInputRef.current?.click()}
                            className="text-xs text-white/40 hover:text-white/70 transition-colors cursor-pointer disabled:opacity-50"
                          >
                            + Add screenshot ({screenshotPreviews.length}/
                            {MAX_SCREENSHOTS})
                          </button>
                        )}
                      </div>
                    )}

                    <p className="mt-2 text-[11px] text-white/35 leading-snug">
                      Screenshots are compressed on your device and never stored
                      on our servers.
                    </p>
                  </div>

                  <div className="h-px bg-white/5" />
                </div>
              )}

              {/* Textarea */}
              <div className="relative">
                <textarea
                  ref={textareaRef}
                  value={opener}
                  onChange={handleChange}
                  onKeyDown={handleKeyDown}
                  placeholder={
                    defaultApp
                      ? `Type your ${defaultApp} opener here...`
                      : "Type your opener here..."
                  }
                  rows={5}
                  maxLength={MAX_OPENER_LENGTH}
                  className="w-full bg-transparent text-white/90 placeholder-white/25 resize-none p-4 sm:p-5 pb-3 text-base sm:text-lg focus:outline-none leading-relaxed"
                  style={{ fontFamily: "var(--font-serif)" }}
                />
                <div className="px-4 sm:px-5 pb-2 text-right text-xs text-white/25">
                  {opener.length}/{MAX_OPENER_LENGTH}
                </div>
              </div>

              <div className="h-px bg-white/10 mx-4 sm:mx-5" />

              <div className="flex items-center justify-between px-4 sm:px-5 py-3">
                {submitModifierKey && (
                  <span className="text-xs text-white/25 hidden sm:[@media(hover:hover)_and_(pointer:fine)]:block">
                    {submitModifierKey} + Enter to submit
                  </span>
                )}

                {mode === "full" && !hasEnoughCreditsForFull ? (
                  <button
                    type="button"
                    className="ml-auto flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold cursor-pointer text-white transition-all duration-200"
                    style={{ background: "var(--accent-gradient)" }}
                    onClick={() => setBuyModalOpen(true)}
                  >
                    🔥 Buy Flames
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleSubmit}
                    disabled={!opener.trim() || loading || compressing}
                    className="ml-auto flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white transition-all duration-200 cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed bg-white/10"
                    style={
                      opener.trim() && !loading && !compressing
                        ? { background: "var(--accent-gradient)" }
                        : undefined
                    }
                  >
                    {loading ? (
                      <>
                        <span className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                        Analyzing...
                      </>
                    ) : mode === "full" ? (
                      <>Rate it · {FULL_CONTEXT_COST} 🔥</>
                    ) : (
                      <>Rate it →</>
                    )}
                  </button>
                )}
              </div>
            </>
          ) : (
            <div className="p-5 sm:p-8">
              {/* Score ring */}
              <div className="flex flex-col items-center mb-6">
                <div
                  className="relative w-28 h-28 rounded-full flex items-center justify-center mb-3"
                  style={{
                    background: `conic-gradient(${getScoreColor(result.score)} ${result.score * 10}%, rgba(255,255,255,0.05) 0%)`,
                  }}
                >
                  <div
                    className="absolute inset-2 rounded-full flex flex-col items-center justify-center"
                    style={{ backgroundColor: "var(--bg-canvas)" }}
                  >
                    <span
                      className="text-3xl font-bold"
                      style={{
                        color: getScoreColor(result.score),
                        fontFamily: "var(--font-serif)",
                      }}
                    >
                      {result.score}
                    </span>
                    <span className="text-white/30 text-xs">/10</span>
                  </div>
                </div>
                <span
                  className="text-lg font-semibold tracking-wide"
                  style={{ color: getScoreColor(result.score) }}
                >
                  {result.verdict || `${getScoreLabel(result.score)} Opener`}
                </span>
              </div>

              {/* Original opener */}
              <div className="mb-4 px-4 py-3 rounded-xl bg-white/5 border border-white/10">
                <p className="text-xs text-white/35 mb-1 uppercase tracking-widest">
                  Your opener
                </p>
                <p
                  className="text-white/75 text-sm italic"
                  style={{ fontFamily: "var(--font-serif)" }}
                >
                  {opener}
                </p>
              </div>

              {/* Feedback */}
              <div className="mb-4 px-4 py-3 rounded-xl bg-white/5 border border-white/10">
                <p className="text-xs text-white/35 mb-1 uppercase tracking-widest">
                  Feedback
                </p>
                <p className="text-white/85 text-sm leading-relaxed">
                  {result.feedback}
                </p>
              </div>

              {/* Improving skeletons */}
              {improving && (
                <div
                  className="mb-4 space-y-2.5"
                  aria-label="Generating improved openers"
                >
                  {[0, 1, 2].map((item) => (
                    <div
                      key={item}
                      className="px-4 py-3 rounded-xl border border-purple-500/20 bg-purple-500/5 space-y-2"
                    >
                      <Skeleton className="h-3 w-20 bg-white/10" />
                      <Skeleton className="h-4 w-full bg-white/10" />
                      <Skeleton className="h-4 w-4/5 bg-white/10" />
                    </div>
                  ))}
                </div>
              )}

              {/* Improved variants */}
              {improvedVariants && improvedVariants.length > 0 && (
                <div className="mb-4 space-y-2.5">
                  <p className="text-xs text-purple-300/70 uppercase tracking-widest px-1">
                    ✨ Improved openers
                  </p>
                  {improvedVariants.map((variant, index) => (
                    <div
                      key={`${index}-${variant}`}
                      className="px-4 py-3 rounded-xl border border-purple-500/25 bg-purple-500/5"
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-[11px] font-semibold uppercase tracking-widest text-purple-300/80">
                          Option {index + 1}
                        </span>
                        <CopyToClipboard text={variant} />
                      </div>
                      <p
                        className="text-white/90 text-sm italic leading-relaxed"
                        style={{ fontFamily: "var(--font-serif)" }}
                      >
                        {variant}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {/* Improve button */}
              {!improvedVariants &&
                (isSignedIn ? (
                  !hasEnoughCreditsForImprove ? (
                    <button
                      type="button"
                      onClick={() => setBuyModalOpen(true)}
                      className="w-full mb-2 py-2.5 rounded-xl text-sm font-semibold cursor-pointer flex items-center justify-center gap-2 transition-all duration-200 text-white"
                      style={{ background: "var(--accent-gradient)" }}
                    >
                      🔥 Buy Flames to improve
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleImprove}
                      disabled={improving}
                      className="w-full mb-2 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2 border border-purple-500/30 bg-purple-500/15 text-purple-200 hover:bg-purple-500/20"
                    >
                      {improving ? (
                        <>
                          <span className="w-3.5 h-3.5 border-2 border-purple-300/40 border-t-purple-300 rounded-full animate-spin" />
                          Improving...
                        </>
                      ) : (
                        <>✨ Improve this opener · {IMPROVE_COST} 🔥</>
                      )}
                    </button>
                  )
                ) : (
                  <SignInButton mode="modal">
                    <button
                      type="button"
                      className="w-full mb-2 py-2.5 rounded-xl text-sm font-semibold cursor-pointer flex items-center justify-center gap-2 border border-purple-500/30 bg-purple-500/15 text-purple-200 hover:bg-purple-500/20 transition-all duration-200"
                    >
                      ✨ Sign in to improve opener · {IMPROVE_COST} 🔥
                    </button>
                  </SignInButton>
                ))}

              {/* Save + Share row */}
              {canSave && (
                <div className="flex gap-2 mb-2">
                  {isSignedIn ? (
                    <button
                      type="button"
                      onClick={handleSave}
                      disabled={saving || saved}
                      className={`flex-1 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 cursor-pointer disabled:opacity-60 border ${
                        saved
                          ? "bg-green-500/10 text-green-300 border-green-500/25"
                          : "bg-white/6 text-white/65 border-white/10 hover:bg-white/10"
                      }`}
                    >
                      {saved ? "✓ Saved" : saving ? "Saving..." : "Save opener"}
                    </button>
                  ) : (
                    <SignInButton mode="modal">
                      <button
                        type="button"
                        className="flex-1 py-2.5 rounded-xl text-sm font-semibold cursor-pointer transition-all duration-200 bg-white/6 text-white/65 border border-white/10 hover:bg-white/10"
                      >
                        Sign in to save
                      </button>
                    </SignInButton>
                  )}

                  {canShare &&
                    (isSignedIn ? (
                      <button
                        type="button"
                        onClick={handleShare}
                        disabled={sharing || shared}
                        className={`flex-1 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 cursor-pointer disabled:opacity-60 border ${
                          shared
                            ? "bg-pink-500/10 text-pink-300 border-pink-500/30"
                            : "bg-pink-500/15 text-white/80 border-pink-500/25 hover:bg-pink-500/20"
                        }`}
                      >
                        {shared
                          ? "🔥 Shared!"
                          : sharing
                            ? "Sharing..."
                            : "🔥 Share it"}
                      </button>
                    ) : (
                      <SignInButton mode="modal">
                        <button
                          type="button"
                          className="flex-1 py-2.5 rounded-xl text-sm font-semibold cursor-pointer transition-all duration-200 bg-pink-500/15 text-white/80 border border-pink-500/25 hover:brightness-125"
                        >
                          Sign in to share
                        </button>
                      </SignInButton>
                    ))}
                </div>
              )}

              {result.score < MIN_PUBLIC_SCORE && (
                <p className="text-center text-xs text-white/30 mb-3">
                  Score {MIN_PUBLIC_SCORE}+ to save or share this opener
                </p>
              )}

              <button
                type="button"
                onClick={reset}
                className="w-full py-3 rounded-xl text-sm font-semibold text-white/65 border border-white/10 hover:bg-white/10 hover:text-white/85 transition-all duration-200 cursor-pointer"
              >
                Try another opener
              </button>
            </div>
          )}
        </div>

        {error && (
          <div
            role="alert"
            className="mt-3 flex flex-col items-center gap-2 text-center"
          >
            <p className="text-red-400/90 text-sm">{error}</p>
            {insufficientCredits && (
              <button
                type="button"
                onClick={() => setBuyModalOpen(true)}
                className="px-4 py-1.5 rounded-xl text-xs font-semibold text-white cursor-pointer transition-all duration-200"
                style={{ background: "var(--accent-gradient)" }}
              >
                🔥 Buy Flames
              </button>
            )}
          </div>
        )}
      </div>

      <p className="relative z-10 mt-8 sm:mt-10 text-white/20 text-xs text-center">
        Be honest, be interesting, be yourself
      </p>

      <Link
        href="/tips"
        className="relative z-10 mt-4 text-xs text-white/50 hover:text-white/80 transition-colors text-center"
      >
        <span aria-hidden="true">💡</span> Tips &amp; Advice
      </Link>
      <BuyFlamesModal open={buyModalOpen} onOpenChange={setBuyModalOpen} />
    </div>
  );
}
