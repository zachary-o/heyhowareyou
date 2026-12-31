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
import {
  getLatestKnownCredits,
  subscribeCredits,
  syncCreditsFromServer,
} from "@/lib/credits-events";
import { trackEvent } from "@/lib/analytics";
import { compressImageFiles } from "@/lib/image-compression";
import { SITE_NAME } from "@/lib/site";
import { cn } from "@/lib/utils";
import type {
  DatingApp,
  ImprovedVariantItem,
  ImproveResponse,
  RateResponse,
  RatingMode,
  Result,
  ScreenshotPayload,
} from "@/types";
import { getScoreTier } from "@/utils";
import { SignInButton, useAuth, useUser } from "@clerk/nextjs";
import { Bookmark, Check, Sparkles, X } from "lucide-react";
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
import { FlameIcon } from "./FlameIcon";
import { PageHeader } from "./PageHeader";
import { ScoreRuler } from "./ScoreRuler";
import { Button } from "./ui/button";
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

const FIELD_LABEL_CLASS =
  "text-[11px] font-semibold uppercase tracking-widest text-text-muted";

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
  const [improvedVariants, setImprovedVariants] = useState<
    ImprovedVariantItem[] | null
  >(null);
  const [savingVariants, setSavingVariants] = useState<Record<number, boolean>>(
    {}
  );
  const [savedVariants, setSavedVariants] = useState<Record<number, boolean>>(
    {}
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

  // Purchase return & modal state
  const [buyModalOpen, setBuyModalOpen] = useState(false);
  const [purchaseBanner, setPurchaseBanner] = useState(false);
  const [updatingCredits, setUpdatingCredits] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const savedOpenerRef = useRef<string | null>(null);
  const activePreviewUrlsRef = useRef<string[]>([]);
  const { getToken } = useAuth();
  const { isLoaded, isSignedIn, user } = useUser();
  const storeCredits = useSyncExternalStore(
    subscribeCredits,
    getLatestKnownCredits,
    () => null
  );
  const credits = isSignedIn ? storeCredits : null;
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

  const fetchCredits = useCallback(
    async (force = true): Promise<number | null> => {
      return syncCreditsFromServer(getToken, { force });
    },
    [getToken]
  );

  useEffect(() => {
    textareaRef.current?.focus();
  }, []);

  useEffect(() => {
    return () => {
      revokeAllPreviewUrls();
    };
  }, [revokeAllPreviewUrls]);

  useEffect(() => {
    if (!isLoaded || !isSignedIn || storeCredits !== null) return;
    void fetchCredits(false);
  }, [isLoaded, isSignedIn, storeCredits, fetchCredits]);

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
    setSavingVariants({});
    setSavedVariants({});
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

      const usedScreenshots =
        mode === "full" && compressedScreenshots.length > 0;
      const resolvedSource = data.source ?? "user";
      const resolvedHasScreenshots =
        data.hasScreenshots ?? usedScreenshots;
      const resolvedCanPublish =
        data.canPublish ??
        (data.score >= MIN_PUBLIC_SCORE &&
          resolvedSource === "user" &&
          !resolvedHasScreenshots);

      setResult({
        score: data.score,
        verdict: data.verdict,
        feedback: data.feedback,
        ratingToken: data.ratingToken,
        source: resolvedSource,
        hasScreenshots: resolvedHasScreenshots,
        canPublish: resolvedCanPublish,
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
      toast.success(
        result.source === "ai"
          ? "Saved to My Openers · AI tab"
          : "Saved to My Openers"
      );
      trackEvent(
        "opener_saved",
        { score: result.score, source: result.source ?? "user" },
        user?.id
      );
    }
    setSaving(false);
  };

  const handleShare = async () => {
    const eligibleToPublish =
      result !== null &&
      result.score >= MIN_PUBLIC_SCORE &&
      Boolean(
        result.canPublish ??
          (result.source !== "ai" && !result.hasScreenshots)
      );
    if (!result || !eligibleToPublish || sharing || shared) return;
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

      const nextItems: ImprovedVariantItem[] =
        Array.isArray(data.items) && data.items.length > 0
          ? data.items
          : Array.isArray(data.variants)
            ? data.variants.map((text) => ({
                text,
                score: 8,
                feedback: "AI-improved opener tailored from your draft.",
              }))
            : [];

      if (nextItems.length === 0) {
        throw new Error("No improved variants were returned.");
      }

      setSavingVariants({});
      setSavedVariants({});
      setImprovedVariants(nextItems);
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

  const handleSaveVariant = async (
    index: number,
    item: ImprovedVariantItem
  ) => {
    if (savingVariants[index] || savedVariants[index]) return;
    if (!item.ratingToken) {
      const message = "Missing verification token for this rewrite.";
      setError(message);
      toast.error(message);
      return;
    }

    setSavingVariants((prev) => ({ ...prev, [index]: true }));
    setError("");

    try {
      const res = await fetch("/api/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          opener: item.text,
          score: item.score,
          feedback: item.feedback,
          ratingToken: item.ratingToken,
        }),
      });
      const data = await readJsonSafe<{ id: string }>(res);
      if (!res.ok || !data.id) {
        throw new Error(data.error || "Failed to save.");
      }

      setSavedVariants((prev) => ({ ...prev, [index]: true }));
      toast.success("Saved to My Openers · AI tab");
      trackEvent(
        "opener_saved",
        { score: item.score, source: "improved_variant" },
        user?.id
      );
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : "Failed to save.";
      setError(message);
      toast.error(message);
    } finally {
      setSavingVariants((prev) => ({ ...prev, [index]: false }));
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

  const reset = () => {
    revokeAllPreviewUrls();
    savedOpenerRef.current = null;
    setResult(null);
    setOpener("");
    setSaved(false);
    setShared(false);
    setImprovedVariants(null);
    setSavingVariants({});
    setSavedVariants({});
    setError("");
    setInsufficientCredits(false);
    setMode("basic");
    setSelectedApp(defaultApp ?? "");
    setCompressedScreenshots([]);
    setScreenshotPreviews([]);
    setTimeout(() => textareaRef.current?.focus(), 100);
  };

  const canSave = result !== null && result.score >= MIN_PUBLIC_SCORE;
  const canShare =
    canSave &&
    Boolean(
      result.canPublish ?? (result.source !== "ai" && !result.hasScreenshots)
    );
  const hasEnoughCreditsForFull =
    credits === null || credits >= FULL_CONTEXT_COST;
  const hasEnoughCreditsForImprove =
    credits === null || credits >= IMPROVE_COST;

  const modeTabClass = (active: boolean) =>
    cn(
      "flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer",
      active
        ? "bg-bg-surface text-text-primary shadow-sm border border-border-subtle"
        : "text-text-secondary hover:text-text-primary border border-transparent"
    );

  return (
    <div className="w-full flex flex-col">
      {purchaseBanner && (
        <div
          role="status"
          className="mb-6 flex items-center justify-between gap-3 rounded-2xl border border-score-strong-border bg-score-strong-soft px-4 py-3 text-left text-xs sm:text-sm"
        >
          <div>
            <p className="font-semibold text-score-strong-text inline-flex items-center gap-1.5">
              <Check size={14} aria-hidden="true" />
              Purchase confirmed — thank you!
            </p>
            {updatingCredits && (
              <p className="text-xs text-text-secondary mt-0.5">
                Updating your Flames balance...
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => setPurchaseBanner(false)}
            aria-label="Dismiss purchase confirmation"
            className="shrink-0 rounded-lg p-1.5 text-text-secondary hover:text-text-primary hover:bg-bg-surface/70 transition-colors cursor-pointer"
          >
            <X size={14} aria-hidden="true" />
          </button>
        </div>
      )}

      <PageHeader
        title={heading ?? SITE_NAME}
        subtitle={
          subtitle ?? (
            <>
              Most Tinder, Hinge, and Bumble matches die on the first message —
              generic lines like &ldquo;Hey, how are you&rdquo; get buried in
              seconds. Paste your draft opener (and optional profile
              screenshots) for an instant 1–10 score, honest critique, and
              sharper rewrites before you hit send.
            </>
          )
        }
      >
        <div className="mt-5 flex justify-center">
          <div className="gemini-pill inline-flex items-center justify-center gap-2.5 px-4 py-1.5 rounded-full text-center text-xs sm:text-[13px] font-bold text-text-primary">
            <span className="w-2 h-2 rounded-full bg-score-strong ring-2 ring-white/80 animate-pulse shrink-0" />
            <span>
              {badgeText ??
                "Calibrated on real dating app openers that actually get replies"}
            </span>
          </div>
        </div>
      </PageHeader>

      {/* Card */}
      <div className="w-full">
        <div className="rounded-2xl border border-border-subtle bg-bg-surface overflow-hidden shadow-[0_10px_26px_-16px_rgba(42,23,20,0.18)]">
          {!result ? (
            <>
              {/* Mode toggle */}
              <div className="p-3 sm:p-4 pb-0">
                <div
                  role="tablist"
                  aria-label="Rating mode"
                  className="flex gap-1 p-1 rounded-xl bg-bg-subtle border border-border-bubble"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === "basic"}
                    onClick={() => setMode("basic")}
                    className={modeTabClass(mode === "basic")}
                  >
                    Basic rating
                    <span className="text-text-muted font-medium">· Free</span>
                  </button>

                  {isSignedIn ? (
                    <button
                      type="button"
                      role="tab"
                      aria-selected={mode === "full"}
                      onClick={() => setMode("full")}
                      className={modeTabClass(mode === "full")}
                    >
                      Full context
                      <span className="inline-flex items-center gap-1 text-accent-flame font-bold">
                        · {FULL_CONTEXT_COST}
                        <FlameIcon size={12} />
                      </span>
                    </button>
                  ) : (
                    <SignInButton mode="modal">
                      <button
                        type="button"
                        role="tab"
                        aria-selected={false}
                        className={modeTabClass(false)}
                      >
                        Full context
                        <span className="inline-flex items-center gap-1 text-accent-flame font-bold">
                          · Sign in
                        </span>
                      </button>
                    </SignInButton>
                  )}
                </div>
              </div>

              {/* Full context options */}
              {mode === "full" && (
                <div className="px-3 sm:px-4 pt-4 space-y-4">
                  {/* App selector (universal homepage only) */}
                  {!defaultApp && (
                    <div>
                      <p className={cn(FIELD_LABEL_CLASS, "mb-2")}>
                        Dating app
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {DATING_APPS.map((app) => (
                          <button
                            key={app}
                            type="button"
                            aria-pressed={selectedApp === app}
                            onClick={() =>
                              setSelectedApp(selectedApp === app ? "" : app)
                            }
                            className={cn(
                              "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer border",
                              selectedApp === app
                                ? "bg-text-primary text-bg-surface border-text-primary"
                                : "bg-bg-canvas text-text-secondary border-border-subtle hover:text-text-primary hover:border-[#cbb69d]"
                            )}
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
                    <p className={cn(FIELD_LABEL_CLASS, "mb-2")}>
                      {defaultApp
                        ? `${defaultApp} profile screenshots`
                        : "Profile screenshots"}{" "}
                      <span className="text-text-muted normal-case tracking-normal font-medium">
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
                        className="w-full py-4 px-3 rounded-xl text-sm font-medium text-text-secondary border-[1.5px] border-dashed border-[#cbb69d] bg-bg-canvas hover:border-text-primary hover:text-text-primary transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-wait"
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
                              className="relative aspect-square rounded-xl overflow-hidden border border-border-subtle bg-bg-subtle"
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
                                className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full flex items-center justify-center bg-text-primary text-bg-surface cursor-pointer transition-colors hover:bg-[#3d231e]"
                              >
                                <X size={14} aria-hidden="true" />
                              </button>
                            </div>
                          ))}
                        </div>

                        {compressing && (
                          <div className="flex items-center gap-2 text-xs text-text-secondary">
                            <span className="w-3 h-3 border-2 border-border-subtle border-t-accent-flame rounded-full animate-spin" />
                            Compressing...
                          </div>
                        )}

                        {screenshotPreviews.length < MAX_SCREENSHOTS && (
                          <button
                            type="button"
                            disabled={compressing}
                            onClick={() => fileInputRef.current?.click()}
                            className="text-xs font-semibold text-accent-flame hover:text-accent-flame-hover transition-colors cursor-pointer disabled:opacity-50"
                          >
                            + Add screenshot ({screenshotPreviews.length}/
                            {MAX_SCREENSHOTS})
                          </button>
                        )}
                      </div>
                    )}

                    <p className="mt-2 text-[11px] text-text-muted leading-snug">
                      Screenshots are compressed on your device and never stored
                      on our servers.
                    </p>
                  </div>
                </div>
              )}

              {/* Message bubble input */}
              <div className="p-3 sm:p-4">
                <div className="rounded-xl border border-border-bubble bg-bg-bubble focus-within:border-text-primary transition-colors">
                  <label htmlFor="opener-input" className="sr-only">
                    Your opener
                  </label>
                  <textarea
                    id="opener-input"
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
                    className="w-full bg-transparent text-text-primary placeholder:text-text-muted resize-none p-4 pb-2 text-base leading-relaxed focus:outline-none"
                  />
                  <div className="px-4 pb-3 flex items-center justify-between text-xs text-text-muted">
                    <span>First message preview</span>
                    <span>
                      {opener.length}/{MAX_OPENER_LENGTH}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 px-3 sm:px-4 pb-3 sm:pb-4">
                {submitModifierKey ? (
                  <span className="text-xs text-text-muted hidden sm:[@media(hover:hover)_and_(pointer:fine)]:block">
                    {submitModifierKey} + Enter to submit
                  </span>
                ) : (
                  <span />
                )}

                {mode === "full" && !hasEnoughCreditsForFull ? (
                  <Button
                    type="button"
                    variant="flame"
                    size="lg"
                    className="ml-auto"
                    onClick={() => setBuyModalOpen(true)}
                  >
                    <FlameIcon size={15} />
                    Buy Flames
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="default"
                    size="lg"
                    className="ml-auto"
                    onClick={handleSubmit}
                    disabled={!opener.trim() || loading || compressing}
                  >
                    {loading ? (
                      <>
                        <span className="w-3.5 h-3.5 border-2 border-bg-surface/40 border-t-bg-surface rounded-full animate-spin" />
                        Analyzing...
                      </>
                    ) : mode === "full" ? (
                      <>
                        Check opener · {FULL_CONTEXT_COST}
                        <FlameIcon size={14} />
                      </>
                    ) : (
                      <>Check opener →</>
                    )}
                  </Button>
                )}
              </div>
            </>
          ) : (
            <div className="p-4 sm:p-6 space-y-4">
              {/* Score ruler */}
              <ScoreRuler score={result.score} verdict={result.verdict} />

              {/* Original opener */}
              <div className="rounded-xl border border-border-bubble bg-bg-bubble px-4 py-3">
                <p className={cn(FIELD_LABEL_CLASS, "mb-1")}>Your opener</p>
                <p className="text-text-primary text-base leading-relaxed">
                  {opener}
                </p>
              </div>

              {/* Feedback */}
              <div className="rounded-xl border border-border-subtle bg-bg-surface px-4 py-3">
                <p className={cn(FIELD_LABEL_CLASS, "mb-1")}>Feedback</p>
                <p className="text-text-secondary text-sm leading-relaxed">
                  {result.feedback}
                </p>
              </div>

              {/* Improving skeletons */}
              {improving && (
                <div
                  className="space-y-2.5"
                  aria-label="Generating improved openers"
                >
                  {[0, 1, 2].map((item) => (
                    <div
                      key={item}
                      className="px-4 py-3 rounded-xl border border-accent-flame-border bg-accent-flame-soft space-y-2"
                    >
                      <Skeleton className="h-3 w-20 bg-accent-flame-border/60" />
                      <Skeleton className="h-4 w-full bg-accent-flame-border/60" />
                      <Skeleton className="h-4 w-4/5 bg-accent-flame-border/60" />
                    </div>
                  ))}
                </div>
              )}

              {/* Improved variants */}
              {improvedVariants && improvedVariants.length > 0 && (
                <div className="space-y-2.5">
                  <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-accent-flame px-1">
                    <Sparkles size={13} aria-hidden="true" />
                    Sharper rewrites
                  </p>
                  {improvedVariants.map((item, index) => {
                    const isVariantSaving = Boolean(savingVariants[index]);
                    const isVariantSaved = Boolean(savedVariants[index]);
                    const tier = getScoreTier(item.score);

                    return (
                      <div
                        key={`${index}-${item.text}`}
                        className="rounded-xl border border-accent-flame-border bg-accent-flame-soft px-4 py-3"
                      >
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] font-bold uppercase tracking-widest text-accent-flame">
                              Option {index + 1}
                            </span>
                            <span
                              className="px-2 py-0.5 rounded-full text-[11px] font-bold border"
                              style={{
                                backgroundColor: tier.softBg,
                                borderColor: tier.softBorder,
                                color: tier.softText,
                              }}
                            >
                              {item.score}/10
                            </span>
                          </div>

                          <div className="flex items-center gap-1">
                            {item.ratingToken && (
                              <button
                                type="button"
                                onClick={() =>
                                  void handleSaveVariant(index, item)
                                }
                                disabled={isVariantSaving || isVariantSaved}
                                aria-label={
                                  isVariantSaved
                                    ? `Option ${index + 1} saved to AI tab in My Openers`
                                    : `Save option ${index + 1} to AI tab in My Openers`
                                }
                                className={cn(
                                  "inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-lg border transition-colors cursor-pointer disabled:cursor-default",
                                  isVariantSaved
                                    ? "bg-score-strong-soft border-score-strong-border text-score-strong-text"
                                    : "bg-bg-surface border-border-subtle text-text-primary hover:bg-bg-subtle hover:border-[#cbb69d] disabled:opacity-50"
                                )}
                              >
                                {isVariantSaving ? (
                                  <>
                                    <span className="w-3 h-3 border-2 border-current/30 border-t-current rounded-full animate-spin" />
                                    <span>Saving...</span>
                                  </>
                                ) : isVariantSaved ? (
                                  <>
                                    <Check size={13} aria-hidden="true" />
                                    <span>Saved</span>
                                  </>
                                ) : (
                                  <>
                                    <Bookmark size={13} aria-hidden="true" />
                                    <span>Save</span>
                                  </>
                                )}
                              </button>
                            )}
                            <CopyToClipboard text={item.text} />
                          </div>
                        </div>
                        <p className="text-text-primary text-base leading-relaxed">
                          {item.text}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Improve button */}
              {!improvedVariants &&
                (isSignedIn ? (
                  !hasEnoughCreditsForImprove ? (
                    <Button
                      type="button"
                      variant="flame"
                      size="lg"
                      className="w-full"
                      onClick={() => setBuyModalOpen(true)}
                    >
                      <FlameIcon size={15} />
                      Buy Flames to improve
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      variant="flame"
                      size="lg"
                      className="w-full"
                      onClick={handleImprove}
                      disabled={improving}
                    >
                      {improving ? (
                        <>
                          <span className="w-3.5 h-3.5 border-2 border-bg-surface/40 border-t-bg-surface rounded-full animate-spin" />
                          Improving...
                        </>
                      ) : (
                        <>
                          <Sparkles size={15} aria-hidden="true" />
                          Improve this opener · {IMPROVE_COST}
                          <FlameIcon size={14} />
                        </>
                      )}
                    </Button>
                  )
                ) : (
                  <SignInButton mode="modal">
                    <Button
                      type="button"
                      variant="flame"
                      size="lg"
                      className="w-full"
                    >
                      <Sparkles size={15} aria-hidden="true" />
                      Sign in to improve · {IMPROVE_COST}
                      <FlameIcon size={14} />
                    </Button>
                  </SignInButton>
                ))}

              {/* Save + Share row */}
              {canSave && (
                <div className="space-y-2">
                  <div
                    className={cn(
                      "grid gap-2",
                      canShare ? "grid-cols-2" : "grid-cols-1"
                    )}
                  >
                    {isSignedIn ? (
                      <Button
                        type="button"
                        variant="secondary"
                        size="lg"
                        onClick={handleSave}
                        disabled={saving || saved}
                      >
                        {saved ? (
                          <>
                            <Check size={15} aria-hidden="true" />
                            Saved
                          </>
                        ) : (
                          <>
                            <Bookmark size={15} aria-hidden="true" />
                            {saving ? "Saving..." : "Save Opener"}
                          </>
                        )}
                      </Button>
                    ) : (
                      <SignInButton mode="modal">
                        <Button type="button" variant="secondary" size="lg">
                          <Bookmark size={15} aria-hidden="true" />
                          Sign in to save
                        </Button>
                      </SignInButton>
                    )}

                    {canShare &&
                      (isSignedIn ? (
                        <Button
                          type="button"
                          variant="flame"
                          size="lg"
                          onClick={handleShare}
                          disabled={sharing || shared}
                        >
                          <FlameIcon size={15} />
                          {shared
                            ? "Published!"
                            : sharing
                              ? "Publishing..."
                              : "Publish & Earn"}
                        </Button>
                      ) : (
                        <SignInButton mode="modal">
                          <Button type="button" variant="flame" size="lg">
                            <FlameIcon size={15} />
                            Sign in to publish
                          </Button>
                        </SignInButton>
                      ))}
                  </div>

                  {!canShare && result && (
                    <p className="text-center text-xs text-text-muted leading-relaxed">
                      {result.source === "ai"
                        ? "AI-generated rewrites save privately to your AI tab and aren’t eligible for Top Openers."
                        : "Openers checked with profile screenshots stay private to protect context and privacy."}
                    </p>
                  )}
                </div>
              )}

              {result.score < MIN_PUBLIC_SCORE && (
                <p className="text-center text-xs text-text-muted">
                  Score {MIN_PUBLIC_SCORE}+ to save or publish this opener
                </p>
              )}

              <Button
                type="button"
                variant="outline"
                size="lg"
                className="w-full"
                onClick={reset}
              >
                Try another opener
              </Button>
            </div>
          )}
        </div>

        {error && (
          <div
            role="alert"
            className="mt-3 flex flex-col items-center gap-2 text-center"
          >
            <p className="text-score-weak-text text-sm font-medium">{error}</p>
            {insufficientCredits && (
              <Button
                type="button"
                variant="flame"
                size="sm"
                onClick={() => setBuyModalOpen(true)}
              >
                <FlameIcon size={13} />
                Buy Flames
              </Button>
            )}
          </div>
        )}
      </div>

      <BuyFlamesModal open={buyModalOpen} onOpenChange={setBuyModalOpen} />
    </div>
  );
}
