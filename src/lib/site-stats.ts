import { PUBLIC_STATS_DISPLAY_THRESHOLD } from "@/consts";
import { supabaseServer } from "@/lib/supabase-server";

export const OPENERS_RATED_STAT_KEY = "openers_rated";
const CACHE_TTL_MS = 60_000;

let cachedCount: number | null = null;
let cachedAtMs = 0;

/**
 * Resets the in-memory site stats cache (used in unit tests).
 */
export function _resetSiteStatsCacheForTests(): void {
  cachedCount = null;
  cachedAtMs = 0;
}

function parseNonNegativeInt(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value) && value >= 0) {
    return Math.floor(value);
  }
  if (typeof value === "string" && /^\d+$/.test(value.trim())) {
    const parsed = Number.parseInt(value.trim(), 10);
    if (Number.isSafeInteger(parsed) && parsed >= 0) {
      return parsed;
    }
  }
  return null;
}

/**
 * Reads the total number of rated openers from `public.site_stats` with a 60s in-memory cache.
 * Fails open (returns 0) if Supabase is unreachable or the migration has not been applied yet.
 */
export async function getOpenersRatedCount(
  nowMs: number = Date.now()
): Promise<number> {
  if (cachedCount !== null && nowMs - cachedAtMs < CACHE_TTL_MS) {
    return cachedCount;
  }

  try {
    const { data, error } = await supabaseServer
      .from("site_stats")
      .select("count")
      .eq("key", OPENERS_RATED_STAT_KEY)
      .maybeSingle();

    if (error || !data) {
      return cachedCount ?? 0;
    }

    const parsed = parseNonNegativeInt(
      (data as { count?: unknown }).count
    );
    if (parsed === null) {
      return cachedCount ?? 0;
    }

    cachedCount = parsed;
    cachedAtMs = nowMs;
    return parsed;
  } catch {
    return cachedCount ?? 0;
  }
}

/**
 * Atomically increments the total rated openers counter in `public.site_stats`.
 * Fails open (never throws) so rating requests succeed even before migration rollout.
 */
export async function incrementOpenersRatedCount(): Promise<void> {
  try {
    const { data, error } = await supabaseServer.rpc("increment_site_stat", {
      p_key: OPENERS_RATED_STAT_KEY,
      p_delta: 1,
    });

    if (error) return;

    const parsed = parseNonNegativeInt(data);
    if (parsed !== null) {
      cachedCount = parsed;
      cachedAtMs = Date.now();
    } else if (cachedCount !== null) {
      cachedCount += 1;
    }
  } catch {
    // Non-critical telemetry counter; never block rating responses.
  }
}

/**
 * Formats the public openers-scored milestone once it reaches PUBLIC_STATS_DISPLAY_THRESHOLD.
 * Rounds down cleanly (e.g. 542 -> "500+", 1284 -> "1,200+") and returns null below threshold.
 */
export function formatOpenersRatedMilestone(
  count: number | null | undefined,
  threshold: number = PUBLIC_STATS_DISPLAY_THRESHOLD
): string | null {
  if (
    typeof count !== "number" ||
    !Number.isFinite(count) ||
    count < threshold
  ) {
    return null;
  }

  const step = count >= 1_000 ? 100 : 50;
  const rounded = Math.floor(count / step) * step;
  return `${rounded.toLocaleString("en-US")}+`;
}
