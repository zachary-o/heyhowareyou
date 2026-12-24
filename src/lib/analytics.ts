export type AnalyticsEventName =
  | "$pageview"
  | "rate_submitted"
  | "rate_completed"
  | "improve_clicked"
  | "opener_saved"
  | "opener_shared"
  | "checkout_started"
  | "purchase_completed";

export type AnalyticsProperties = Record<
  string,
  string | number | boolean | null | undefined
>;

const DEFAULT_POSTHOG_HOST = "https://eu.i.posthog.com";
const UTM_KEYS = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
] as const;

let cachedAnonymousId: string | null = null;

function getPostHogConfig(): { apiKey: string; host: string } | null {
  const apiKey = process.env.NEXT_PUBLIC_POSTHOG_KEY?.trim();
  if (!apiKey) return null;

  const rawHost =
    process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim() || DEFAULT_POSTHOG_HOST;
  const host = rawHost.replace(/\/+$/, "");

  return { apiKey, host };
}

/**
 * Generates an in-memory anonymous ID for the current page session (zero cookies, zero localStorage).
 */
function getAnonymousSessionId(): string {
  if (cachedAnonymousId) return cachedAnonymousId;

  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    cachedAnonymousId = `anon_${crypto.randomUUID()}`;
  } else {
    cachedAnonymousId = `anon_${Math.random().toString(36).slice(2)}_${Date.now()}`;
  }

  return cachedAnonymousId;
}

/**
 * Resets cached anonymous session ID (used in unit tests).
 */
export function _resetAnonymousSessionIdForTests(): void {
  cachedAnonymousId = null;
}

function extractUtmProperties(search: string): Record<string, string> {
  if (!search) return {};
  const params = new URLSearchParams(search);
  const utms: Record<string, string> = {};

  for (const key of UTM_KEYS) {
    const value = params.get(key)?.trim();
    if (value) utms[key] = value;
  }

  return utms;
}

function stripUndefined(
  props?: AnalyticsProperties
): Record<string, string | number | boolean | null> {
  if (!props) return {};
  const cleaned: Record<string, string | number | boolean | null> = {};
  for (const [key, value] of Object.entries(props)) {
    if (value !== undefined) {
      cleaned[key] = value;
    }
  }
  return cleaned;
}

/**
 * Fires a cookieless client-side product event to PostHog's Capture API.
 * Never throws or blocks user interactions.
 */
export function trackEvent(
  event: AnalyticsEventName,
  properties?: AnalyticsProperties,
  distinctId?: string | null
): void {
  if (typeof window === "undefined") return;
  const config = getPostHogConfig();
  if (!config) return;

  const cleanDistinctId = distinctId?.trim() || null;
  const payload = {
    api_key: config.apiKey,
    event,
    distinct_id: cleanDistinctId ?? getAnonymousSessionId(),
    properties: {
      $current_url: window.location.href,
      $pathname: window.location.pathname,
      $host: window.location.host,
      ...(typeof document !== "undefined" && document.referrer
        ? { $referrer: document.referrer }
        : {}),
      ...extractUtmProperties(window.location.search),
      $process_person_profile: Boolean(cleanDistinctId),
      ...stripUndefined(properties),
    },
  };

  try {
    void fetch(`${config.host}/capture/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      keepalive: true,
    }).catch(() => {
      // Analytics must never interrupt user flows.
    });
  } catch {
    // Ignore synchronous fetch errors in restricted environments.
  }
}

/**
 * Fires a server-side event (e.g. purchase_completed from Paddle webhook) to PostHog.
 * Bounded timeout and fail-silent so webhooks remain fast and resilient.
 */
export async function trackServerEvent(
  event: AnalyticsEventName,
  distinctId: string,
  properties?: AnalyticsProperties
): Promise<void> {
  const config = getPostHogConfig();
  const cleanDistinctId = distinctId.trim();
  if (!config || !cleanDistinctId) return;

  const payload = {
    api_key: config.apiKey,
    event,
    distinct_id: cleanDistinctId,
    properties: {
      $process_person_profile: true,
      ...stripUndefined(properties),
    },
  };

  try {
    await fetch(`${config.host}/capture/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal:
        typeof AbortSignal !== "undefined" &&
        typeof AbortSignal.timeout === "function"
          ? AbortSignal.timeout(3000)
          : undefined,
    });
  } catch {
    // Analytics must never cause webhook failures.
  }
}
