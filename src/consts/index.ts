import type { AllowedImageMime, DatingApp } from "@/types";

export const FULL_CONTEXT_COST = 3;
export const IMPROVE_COST = 2;
export const INITIAL_CREDITS = 5;
export const MIN_PUBLIC_SCORE = 7;
export const EARN_BACK_THRESHOLD = 5;
export const MAX_OPENER_LENGTH = 500;
export const MAX_FEEDBACK_LENGTH = 2000;
export const MAX_SCREENSHOTS = 3;
export const MAX_SCREENSHOT_BASE64_LENGTH = 2_000_000;
export const MAX_TOTAL_SCREENSHOTS_BASE64_LENGTH = 4_500_000;
export const SAVED_PAGE_SIZE = 20;
export const MAX_SAVED_SEARCH_LENGTH = 100;
export const OPENER_FINGERPRINT_TTL_SECONDS = 30 * 24 * 60 * 60;
export const MIN_FINGERPRINT_LENGTH = 12;
export const NEAR_DUPLICATE_SIMILARITY_THRESHOLD = 0.85;
export const PUBLIC_STATS_DISPLAY_THRESHOLD = 500;
export const HOME_HERO_HEADING =
  "Upgrade your dating app opener before you hit send.";
export const HOME_HERO_VARIANT = "upgrade_before_send";

export const DATING_APPS: readonly DatingApp[] = [
  "Tinder",
  "Hinge",
  "Bumble",
  "OkCupid",
  "Other",
];

export const ALLOWED_IMAGE_MIMES: readonly AllowedImageMime[] = [
  "image/jpeg",
  "image/png",
  "image/webp",
];

export type FlamePack = {
  id: "flames_15" | "flames_35" | "flames_100";
  label: string;
  price: string;
  flames: number;
  fullUses: number;
  improveUses: number;
  popular?: boolean;
};

export const FLAME_PACKS: FlamePack[] = [
  {
    id: "flames_15",
    label: "15 Flames",
    price: "$3.99",
    flames: 15,
    fullUses: Math.floor(15 / FULL_CONTEXT_COST),
    improveUses: Math.floor(15 / IMPROVE_COST),
  },
  {
    id: "flames_35",
    label: "35 Flames",
    price: "$6.99",
    flames: 35,
    fullUses: Math.floor(35 / FULL_CONTEXT_COST),
    improveUses: Math.floor(35 / IMPROVE_COST),
    popular: true,
  },
  {
    id: "flames_100",
    label: "100 Flames",
    price: "$14.99",
    flames: 100,
    fullUses: Math.floor(100 / FULL_CONTEXT_COST),
    improveUses: Math.floor(100 / IMPROVE_COST),
  },
];

export const FLAMES_BY_ITEM: Record<string, number> = Object.fromEntries(
  FLAME_PACKS.map((pack) => [pack.id, pack.flames])
);
