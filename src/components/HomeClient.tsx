"use client";

import {
  ALLOWED_IMAGE_MIMES,
  DATING_APPS,
  FULL_CONTEXT_COST,
  HOME_HERO_HEADING,
  HOME_HERO_VARIANT,
  IMPROVE_COST,
  INITIAL_CREDITS,
  MAX_OPENER_LENGTH,
  MAX_SCREENSHOTS,
  MIN_PUBLIC_SCORE,
} from "@/consts";
import { trackEvent } from "@/lib/analytics";
import {
  getLatestKnownCredits,
  subscribeCredits,
  syncCreditsFromServer,
} from "@/lib/credits-events";
import { compressImageFiles } from "@/lib/image-compression";
import { shareOrDownloadScoreCard } from "@/lib/share-card";
import { cn } from "@/lib/utils";
import type {
  DatingApp,
  GenerateResponse,
  ImprovedVariantItem,
  ImproveResponse,
  RateResponse,
  RatingMode,
  Result,
  ScreenshotPayload,
} from "@/types";
import { getScoreTier } from "@/utils";
import { SignInButton, useAuth, useUser } from "@clerk/nextjs";
import { Bookmark, Check, Lock, Share2, Sparkles, X } from "lucide-react";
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
  ratedMilestone?: string | null;
};

type SampleOpenerChip = {
  label: string;
  text: string;
};

const PENDING_DRAFT_STORAGE_KEY = "cmo_pending_draft";

const LOCKED_REWRITE_TEASER_SLOTS = [
  {
    angle: "Playful tease",
    score: 9,
    placeholder:
      "Sharp role-reversal hook tailored directly to your draft and match context.",
  },
  {
    angle: "Low-friction A/B bet",
    score: 8,
    placeholder:
      "Effortless four-word choice that skips small talk and sparks fast banter.",
  },
  {
    angle: "Confident invite",
    score: 9,
    placeholder:
      "Warm, self-aware line with natural romantic tension and zero clichés.",
  },
] as const;

const SAMPLE_OPENERS_BY_APP: Record<
  "default" | "Tinder" | "Hinge" | "Bumble",
  readonly [SampleOpenerChip, SampleOpenerChip]
> = {
  default: [
    {
      label: "Weak: “Hey, how’s your weekend?”",
      text: "Hey! How's your weekend going?",
    },
    {
      label: "Playful: “Guess your coffee order…”",
      text: "if I guess your go-to coffee order on the first try, first round is on you",
    },
  ],
  Tinder: [
    {
      label: "Weak: “Hey gorgeous, no bio?”",
      text: "Hey gorgeous, no bio? Guess you're a mystery",
    },
    {
      label: "Playful: “Midnight street tacos or…”",
      text: "Serious tie-breaker before we go any further: midnight street taco stand or sit-down margs?",
    },
  ],
  Hinge: [
    {
      label: "Weak: “Which one is the lie?”",
      text: "Haha no way, which one is the lie?",
    },
    {
      label: "Bold: “Complicate each other’s lives…”",
      text: "I think it's time we complicated each other's lives",
    },
  ],
  Bumble: [
    {
      label: "Weak: “Glad we matched! How’s…”",
      text: "Hey there, glad we matched! How's your week treating you?",
    },
    {
      label: "Playful: “Spontaneous or calendar…”",
      text: "Quick vibe check: spontaneous last-minute plans or calendar invite three days ahead?",
    },
  ],
};

function getSampleOpeners(app?: DatingApp): readonly [SampleOpenerChip, SampleOpenerChip] {
  if (app === "Tinder" || app === "Hinge" || app === "Bumble") {
    return SAMPLE_OPENERS_BY_APP[app];
  }
  return SAMPLE_OPENERS_BY_APP.default;
}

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

function isRestorableResult(value: unknown): value is Result {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.score === "number" &&
    typeof candidate.verdict === "string" &&
    typeof candidate.feedback === "string" &&
    (candidate.ratingToken === undefined ||
      typeof candidate.ratingToken === "string") &&
    (candidate.source === undefined ||
      candidate.source === "user" ||
      candidate.source === "ai") &&
    (candidate.hasScreenshots === undefined ||
      typeof candidate.hasScreenshots === "boolean") &&
    (candidate.canPublish === undefined ||
      typeof candidate.canPublish === "boolean")
  );
}

const FIELD_LABEL_CLASS =
  "text-[11px] font-semibold uppercase tracking-widest text-text-muted";

export default function HomeClient({
  defaultApp,
  heading,
  subtitle,
  badgeText,
  ratedMilestone,
}: HomeClientProps = {}) {
  const [opener, setOpener] = useState("");
  const [usedSample, setUsedSample] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [shared, setShared] = useState(false);
  const [improving, setImproving] = useState(false);
  const [generatingFromShots, setGeneratingFromShots] = useState(false);
  const [generatedOnly, setGeneratedOnly] = useState(false);
  const [exportingCard, setExportingCard] = useState(false);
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
  const heroVariant = heading
    ? `app_${(defaultApp ?? "custom").toLowerCase()}`
    : HOME_HERO_VARIANT;
  const sampleOpeners = getSampleOpeners(activeApp);

  const persistDraftForSignIn = useCallback(() => {
    try {
      window.sessionStorage.setItem(
        PENDING_DRAFT_STORAGE_KEY,
        JSON.stringify({
          pathname: window.location.pathname,
          opener,
          mode,
          selectedApp,
          result,
        })
      );
    } catch {
      // Ignore storage errors in restricted browsing contexts.
    }
  }, [opener, mode, selectedApp, result]);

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
    try {
      const rawDraft = window.sessionStorage.getItem(PENDING_DRAFT_STORAGE_KEY);
      if (rawDraft) {
        window.sessionStorage.removeItem(PENDING_DRAFT_STORAGE_KEY);
        const parsed = JSON.parse(rawDraft) as {
          pathname?: unknown;
          opener?: unknown;
          mode?: unknown;
          selectedApp?: unknown;
          result?: unknown;
        };
        const samePage =
          typeof parsed.pathname !== "string" ||
          parsed.pathname === window.location.pathname;
        if (samePage) {
          if (typeof parsed.opener === "string" && parsed.opener.length > 0) {
            setOpener(parsed.opener.slice(0, MAX_OPENER_LENGTH));
          }
          if (parsed.mode === "basic" || parsed.mode === "full") {
            setMode(parsed.mode);
          }
          if (
            typeof parsed.selectedApp === "string" &&
            DATING_APPS.includes(parsed.selectedApp as DatingApp)
          ) {
            setSelectedApp(parsed.selectedApp as DatingApp);
          }
          if (isRestorableResult(parsed.result)) {
            setResult(parsed.result);
          }
        }
      }
    } catch {
      // Ignore malformed or inaccessible sessionStorage drafts.
    }
    textareaRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!isLoaded) return;

    try {
      if (isSignedIn) {
        window.sessionStorage.removeItem(PENDING_DRAFT_STORAGE_KEY);
        return;
      }

      const hasGuestState =
        opener.length > 0 ||
        result !== null ||
        mode === "full" ||
        selectedApp !== (defaultApp ?? "");

      if (hasGuestState) {
        window.sessionStorage.setItem(
          PENDING_DRAFT_STORAGE_KEY,
          JSON.stringify({
            pathname: window.location.pathname,
            opener,
            mode,
            selectedApp,
            result,
          })
        );
      } else {
        window.sessionStorage.removeItem(PENDING_DRAFT_STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors in restricted browsing contexts.
    }
  }, [isLoaded, isSignedIn, opener, mode, selectedApp, result, defaultApp]);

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
    setGeneratedOnly(false);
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
          hero_variant: heroVariant,
          used_sample: usedSample,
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
            "Too many requests. Try again in a few minutes or sign in.";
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
      trackEvent(
        "rate_completed",
        { mode, score: data.score, hero_variant: heroVariant },
        user?.id
      );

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

  const handleGenerateFromScreenshots = async () => {
    if (
      mode !== "full" ||
      compressedScreenshots.length === 0 ||
      generatingFromShots ||
      loading ||
      compressing
    ) {
      return;
    }

    setGeneratingFromShots(true);
    setError("");
    setInsufficientCredits(false);
    setResult(null);
    setGeneratedOnly(false);
    setImprovedVariants(null);
    setSavingVariants({});
    setSavedVariants({});
    savedOpenerRef.current = null;

    try {
      trackEvent(
        "generate_submitted",
        {
          app: activeApp,
          screenshot_count: compressedScreenshots.length,
          hero_variant: heroVariant,
        },
        user?.id
      );

      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          app: activeApp,
          screenshots: compressedScreenshots,
        }),
      });

      const data = await readJsonSafe<GenerateResponse>(res);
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
            "Too many requests. Try again in a few minutes or sign in.";
          setError(message);
          toast.error(message);
          return;
        }
        throw new Error(data.error || "Failed to generate openers.");
      }

      void fetchCredits();

      if (data.invalidScreenshot) {
        setResult({
          score: 0,
          verdict: "Invalid Screenshot",
          feedback:
            data.feedback ||
            "That image does not look like a dating profile screenshot. Attach a real screenshot of your match's profile, photos, or bio.",
          source: "user",
          hasScreenshots: false,
          canPublish: false,
        });
        return;
      }

      const nextItems: ImprovedVariantItem[] =
        Array.isArray(data.items) && data.items.length > 0
          ? data.items
          : Array.isArray(data.variants)
            ? data.variants.map((text) => ({
                text,
                score: 9,
                feedback:
                  "Tailored directly from visual and text hooks in their profile screenshots.",
              }))
            : [];

      if (nextItems.length === 0) {
        throw new Error("No openers were generated.");
      }

      setGeneratedOnly(true);
      setImprovedVariants(nextItems);
    } catch (e: unknown) {
      const message =
        e instanceof Error ? e.message : "Failed to generate openers.";
      setError(message);
      toast.error(message);
    } finally {
      setGeneratingFromShots(false);
    }
  };

  const handleShareScoreCard = async () => {
    if (!result || result.score <= 0 || exportingCard) return;
    setExportingCard(true);
    try {
      const outcome = await shareOrDownloadScoreCard({
        opener,
        score: result.score,
        verdict: result.verdict,
        feedback: result.feedback,
      });
      trackEvent(
        "score_shared",
        { score: result.score, outcome, hero_variant: heroVariant },
        user?.id
      );
      if (outcome === "downloaded") {
        toast.success("Score card downloaded");
      }
    } catch (e: unknown) {
      if (e instanceof Error && e.name === "AbortError") {
        return;
      }
      toast.error("Could not export score card.");
    } finally {
      setExportingCard(false);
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
          hero_variant: heroVariant,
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
            "Too many requests. Try again in a few minutes or sign in.";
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
      if (mode === "full" && !isSignedIn) return;
      if (
        mode === "full" &&
        !opener.trim() &&
        compressedScreenshots.length > 0
      ) {
        void handleGenerateFromScreenshots();
        return;
      }
      void handleSubmit();
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setOpener(e.target.value);
    if (usedSample) {
      setUsedSample(false);
    }
  };

  const handleSelectSample = (sampleText: string) => {
    setOpener(sampleText);
    setUsedSample(true);
    setError("");
    textareaRef.current?.focus();
  };

  const switchToScreenshotsWithDraft = () => {
    savedOpenerRef.current = null;
    setResult(null);
    setGeneratedOnly(false);
    setSaved(false);
    setShared(false);
    setImprovedVariants(null);
    setSavingVariants({});
    setSavedVariants({});
    setError("");
    setInsufficientCredits(false);
    setMode("full");
    setTimeout(() => fileInputRef.current?.focus(), 100);
  };

  const replaceScreenshotsAndRetry = () => {
    revokeAllPreviewUrls();
    savedOpenerRef.current = null;
    setResult(null);
    setGeneratedOnly(false);
    setSaved(false);
    setShared(false);
    setImprovedVariants(null);
    setSavingVariants({});
    setSavedVariants({});
    setError("");
    setInsufficientCredits(false);
    setCompressedScreenshots([]);
    setScreenshotPreviews([]);
    setTimeout(() => fileInputRef.current?.click(), 100);
  };

  const reset = () => {
    revokeAllPreviewUrls();
    try {
      window.sessionStorage.removeItem(PENDING_DRAFT_STORAGE_KEY);
    } catch {
      // Ignore storage errors in restricted browsing contexts.
    }
    savedOpenerRef.current = null;
    setResult(null);
    setGeneratedOnly(false);
    setOpener("");
    setUsedSample(false);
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
  const canGenerateFromScreenshotsOnly =
    mode === "full" &&
    Boolean(isSignedIn) &&
    !opener.trim() &&
    compressedScreenshots.length > 0;
  const showGeneratedOnlyView =
    generatedOnly &&
    result === null &&
    improvedVariants !== null &&
    improvedVariants.length > 0;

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
              Purchase confirmed, thank you!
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
        title={heading ?? HOME_HERO_HEADING}
        subtitle={
          subtitle ?? (
            <>
              Scored and rewritten using{" "}
              <strong className="font-semibold text-text-primary">
                proven high-reply openers
              </strong>{" "}
              and{" "}
              <strong className="font-semibold text-text-primary">
                behavioral dating research
              </strong>
              , not generic ChatGPT guesswork. Built for Tinder, Hinge, and
              Bumble.
            </>
          )
        }
      >
        <div className="mt-4 flex justify-start">
          <div className="gemini-pill inline-flex items-center justify-start gap-2.5 px-3.5 py-1.5 rounded-full text-left text-xs sm:text-[13px] font-bold text-text-primary">
            <span className="w-2 h-2 rounded-full bg-score-strong ring-2 ring-white/80 animate-pulse shrink-0" />
            <span>
              {badgeText ??
                (ratedMilestone
                  ? `${ratedMilestone} openers scored · Proven high-reply data & behavioral science`
                  : "Backed by proven high-reply openers & behavioral science · Free instant check")}
            </span>
          </div>
        </div>
      </PageHeader>

      {/* Card */}
      <div className="w-full">
        <div className="rounded-2xl border border-border-subtle bg-bg-surface overflow-hidden shadow-[0_10px_26px_-16px_rgba(42,23,20,0.18)]">
          {showGeneratedOnlyView && improvedVariants ? (
            <div className="p-4 sm:p-6 space-y-4">
              <div className="space-y-1">
                <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-accent-flame">
                  <Sparkles size={13} aria-hidden="true" />
                  Tailored from their profile screenshots
                </p>
                <p className="text-xs text-text-secondary">
                  3 ready-to-send angles built from concrete visual and bio
                  hooks{activeApp ? ` for ${activeApp}` : ""}.
                </p>
              </div>

              <div className="space-y-2.5">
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
                      {item.feedback && (
                        <p className="mt-1.5 text-xs text-text-secondary leading-relaxed">
                          {item.feedback}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>

              {hasEnoughCreditsForFull ? (
                <Button
                  type="button"
                  variant="flame"
                  size="lg"
                  className="w-full"
                  onClick={() => void handleGenerateFromScreenshots()}
                  disabled={generatingFromShots}
                >
                  {generatingFromShots ? (
                    <>
                      <span className="w-3.5 h-3.5 border-2 border-bg-surface/40 border-t-bg-surface rounded-full animate-spin" />
                      Generating fresh angles...
                    </>
                  ) : (
                    <>
                      <Sparkles size={15} aria-hidden="true" />
                      Generate 3 fresh angles · {FULL_CONTEXT_COST}
                      <FlameIcon size={14} />
                    </>
                  )}
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="flame"
                  size="lg"
                  className="w-full"
                  onClick={() => setBuyModalOpen(true)}
                >
                  <FlameIcon size={15} />
                  Buy Flames for more openers
                </Button>
              )}

              <Button
                type="button"
                variant="outline"
                size="lg"
                className="w-full"
                onClick={reset}
              >
                Try another profile or opener
              </Button>
            </div>
          ) : !result ? (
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
                    Text check
                    <span className="text-text-muted font-medium">· Free</span>
                  </button>

                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === "full"}
                    onClick={() => setMode("full")}
                    className={modeTabClass(mode === "full")}
                  >
                    With screenshots
                    <span className="inline-flex items-center gap-1 text-accent-flame font-bold">
                      · {FULL_CONTEXT_COST}
                      <FlameIcon size={12} />
                    </span>
                  </button>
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

                    {!isSignedIn ? (
                      <SignInButton mode="modal">
                        <button
                          type="button"
                          onClick={persistDraftForSignIn}
                          className="w-full py-4 px-4 rounded-xl text-left border-[1.5px] border-dashed border-[#cbb69d] bg-bg-canvas hover:border-accent-flame hover:bg-accent-flame-soft/50 transition-colors cursor-pointer flex items-center justify-between gap-3"
                        >
                          <div className="space-y-0.5">
                            <p className="text-sm font-semibold text-text-primary inline-flex items-center gap-1.5">
                              <Lock
                                size={14}
                                aria-hidden="true"
                                className="text-accent-flame shrink-0"
                              />
                              <span>
                                {defaultApp
                                  ? `Sign in to upload their ${defaultApp} profile photos & bio`
                                  : "Sign in to upload their profile photos & bio"}
                              </span>
                            </p>
                            <p className="text-xs text-text-secondary">
                              Unlocks screenshot hooks +{" "}
                              <strong className="text-text-primary">
                                {INITIAL_CREDITS} free starter Flames
                              </strong>{" "}
                              (your draft text below stays saved).
                            </p>
                          </div>
                          <span className="shrink-0 text-xs font-bold text-accent-flame">
                            Sign in →
                          </span>
                        </button>
                      </SignInButton>
                    ) : (
                      <>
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
                      </>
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
                      mode === "full" && isSignedIn && screenshotPreviews.length > 0
                        ? "Optional: paste a draft to score, or leave blank to generate 3 openers from their screenshots..."
                        : defaultApp
                          ? `Paste your ${defaultApp} first message draft here...`
                          : "Paste your first message draft here..."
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

                {!opener.trim() && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-semibold text-text-muted mr-0.5">
                      Try an example:
                    </span>
                    {sampleOpeners.map((sample) => (
                      <button
                        key={sample.label}
                        type="button"
                        onClick={() => handleSelectSample(sample.text)}
                        className="px-2.5 py-1 rounded-lg border border-border-subtle bg-bg-canvas hover:bg-bg-subtle hover:border-[#cbb69d] text-xs font-medium text-text-secondary hover:text-text-primary transition-colors cursor-pointer text-left"
                      >
                        {sample.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 px-3 sm:px-4 pb-3 sm:pb-4">
                {submitModifierKey && (isSignedIn || mode === "basic") ? (
                  <span className="text-xs text-text-muted hidden sm:[@media(hover:hover)_and_(pointer:fine)]:block">
                    {submitModifierKey} + Enter to submit
                  </span>
                ) : mode === "full" && !isSignedIn ? (
                  <span className="text-xs text-text-secondary">
                    New accounts get{" "}
                    <strong className="text-text-primary">
                      {INITIAL_CREDITS} free Flames
                    </strong>
                    , enough to run this check free.
                  </span>
                ) : (
                  <span />
                )}

                {mode === "full" && !isSignedIn ? (
                  <SignInButton mode="modal">
                    <Button
                      type="button"
                      variant="flame"
                      size="lg"
                      className="ml-auto"
                      onClick={persistDraftForSignIn}
                      disabled={compressing}
                    >
                      Sign in &amp; check · {INITIAL_CREDITS} free
                      <FlameIcon size={14} />
                    </Button>
                  </SignInButton>
                ) : mode === "full" && !hasEnoughCreditsForFull ? (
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
                ) : canGenerateFromScreenshotsOnly ? (
                  <Button
                    type="button"
                    variant="flame"
                    size="lg"
                    className="ml-auto"
                    onClick={() => void handleGenerateFromScreenshots()}
                    disabled={generatingFromShots || loading || compressing}
                  >
                    {generatingFromShots ? (
                      <>
                        <span className="w-3.5 h-3.5 border-2 border-bg-surface/40 border-t-bg-surface rounded-full animate-spin" />
                        Crafting 3 openers...
                      </>
                    ) : (
                      <>
                        <Sparkles size={15} aria-hidden="true" />
                        Generate 3 openers · {FULL_CONTEXT_COST}
                        <FlameIcon size={14} />
                      </>
                    )}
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
                        Check with screenshots · {FULL_CONTEXT_COST}
                        <FlameIcon size={14} />
                      </>
                    ) : (
                      <>Check my opener →</>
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
                {mode === "basic" &&
                  !improvedVariants &&
                  result.score > 0 &&
                  result.score < MIN_PUBLIC_SCORE && (
                    <div className="mt-3 pt-2.5 border-t border-border-subtle flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="text-text-muted">
                        Want hooks tied to their actual photos &amp; bio?
                      </span>
                      <button
                        type="button"
                        onClick={switchToScreenshotsWithDraft}
                        className="font-semibold text-accent-flame hover:text-accent-flame-hover transition-colors cursor-pointer"
                      >
                        Add profile screenshots →
                      </button>
                    </div>
                  )}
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
                        {item.feedback && (
                          <p className="mt-1.5 text-xs text-text-secondary leading-relaxed">
                            {item.feedback}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Improve button */}
              {result.score > 0 &&
                !improvedVariants &&
                (isSignedIn ? (
                  !hasEnoughCreditsForImprove ? (
                    <div className="rounded-xl border border-accent-flame-border bg-accent-flame-soft/65 p-3.5 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-accent-flame">
                          <Lock size={12} aria-hidden="true" />
                          3 tailored rewrites ready to unlock
                        </p>
                        <span className="text-[11px] font-semibold text-text-secondary">
                          8–9/10 calibrated
                        </span>
                      </div>

                      <div
                        aria-hidden="true"
                        className="space-y-1.5 select-none pointer-events-none"
                      >
                        {LOCKED_REWRITE_TEASER_SLOTS.map((slot, idx) => (
                          <div
                            key={slot.angle}
                            className="rounded-lg border border-accent-flame-border/70 bg-bg-surface/90 px-3 py-2 flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-accent-flame mr-2">
                                Option {idx + 1} · {slot.angle}
                              </span>
                              <p className="text-xs text-text-primary truncate blur-[4.5px]">
                                {slot.placeholder}
                              </p>
                            </div>
                            <span className="shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold bg-score-strong-soft border border-score-strong-border text-score-strong-text">
                              {slot.score}/10
                            </span>
                          </div>
                        ))}
                      </div>

                      <Button
                        type="button"
                        variant="flame"
                        size="lg"
                        className="w-full"
                        onClick={() => setBuyModalOpen(true)}
                      >
                        <FlameIcon size={15} />
                        Unlock 3 rewrites · Get Flames from $3.99
                      </Button>
                      <p className="text-center text-[11px] text-text-secondary">
                        One-time pack · No subscription · Flames never expire
                      </p>
                    </div>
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
                          Rewriting...
                        </>
                      ) : (
                        <>
                          <Sparkles size={15} aria-hidden="true" />
                          Rewrite into 3 sharper options · {IMPROVE_COST}
                          <FlameIcon size={14} />
                        </>
                      )}
                    </Button>
                  )
                ) : (
                  <div className="space-y-1.5">
                    <SignInButton mode="modal">
                      <Button
                        type="button"
                        variant="flame"
                        size="lg"
                        className="w-full"
                        onClick={persistDraftForSignIn}
                      >
                        <Sparkles size={15} aria-hidden="true" />
                        Rewrite into 3 sharper options · {IMPROVE_COST}
                        <FlameIcon size={14} />
                      </Button>
                    </SignInButton>
                    <p className="text-center text-xs text-text-secondary">
                      Free to try: new accounts get{" "}
                      <strong className="text-text-primary">
                        {INITIAL_CREDITS} free Flames
                      </strong>{" "}
                      on sign-in (no card needed).
                    </p>
                  </div>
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

              {result.score > 0 && result.score < MIN_PUBLIC_SCORE && (
                <p className="text-center text-xs text-text-muted">
                  Score {MIN_PUBLIC_SCORE}+ to save or publish this opener
                </p>
              )}

              {result.score === 0 && mode === "full" && (
                <Button
                  type="button"
                  variant="flame"
                  size="lg"
                  className="w-full"
                  onClick={replaceScreenshotsAndRetry}
                >
                  Replace screenshots &amp; try again
                </Button>
              )}

              {result.score > 0 && (
                <Button
                  type="button"
                  variant="secondary"
                  size="lg"
                  className="w-full"
                  onClick={() => void handleShareScoreCard()}
                  disabled={exportingCard}
                >
                  <Share2 size={15} aria-hidden="true" />
                  {exportingCard ? "Preparing card..." : "Share score card"}
                </Button>
              )}

              <Button
                type="button"
                variant="outline"
                size="lg"
                className="w-full"
                onClick={reset}
              >
                {result.score === 0 ? "Start over" : "Try another opener"}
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
