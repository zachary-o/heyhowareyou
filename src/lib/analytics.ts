export type AnalyticsEventName =
  | "$pageview"
  | "$pageleave"
  | "$web_vitals"
  | "rate_submitted"
  | "rate_completed"
  | "improve_clicked"
  | "generate_submitted"
  | "opener_saved"
  | "opener_shared"
  | "score_shared"
  | "checkout_started"
  | "purchase_completed";

export type AnalyticsProperties = Record<
  string,
  string | number | boolean | null | undefined
>;

export interface TrackEventOptions {
  preferBeacon?: boolean;
  urlOverride?: string;
  pathnameOverride?: string;
}

interface ActivePageState {
  pageviewId: string;
  url: string;
  pathname: string;
  enteredAtMs: number;
  maxScrollPx: number;
  maxScrollPct: number;
  lastScrollPx: number;
  lastScrollPct: number;
  maxContentPx: number;
  maxContentPct: number;
  lastContentPx: number;
  lastContentPct: number;
  pageleaveSent: boolean;
}

type WebVitalName = "FCP" | "LCP" | "CLS" | "INP";

const DEFAULT_POSTHOG_HOST = "https://eu.i.posthog.com";
const CLIENT_PROXY_PATH = "/api/pulse";
const SESSION_IDLE_TIMEOUT_MS = 30 * 60 * 1000;
const WEB_VITALS_FLUSH_DELAY_MS = 4000;

const UTM_KEYS = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
] as const;

const BOT_USER_AGENT_PATTERN =
  /(?:\b(?!cubot\b)[a-z0-9_-]*bot\b|crawl|spider|slurp|mediapartners|google-safety|googleother|google-inspectiontool|apis-google|facebookexternalhit|meta-externalagent|meta-externalfetcher|lighthouse|pagespeed|gtmetrix|pingdom|uptimerobot|statuscake|datadog|headlesschrome|phantomjs|slimerjs|puppeteer|playwright|selenium|cypress|curl\/|wget\/|python-requests|axios\/|go-http-client|node-fetch|undici)/i;

/**
 * Detects known crawlers, link-moderation scanners, and synthetic headless User-Agents.
 */
export function isLikelyBotUserAgent(userAgent?: string | null): boolean {
  if (!userAgent) return false;
  const ua = userAgent.trim();
  if (!ua) return false;

  if (BOT_USER_AGENT_PATTERN.test(ua)) return true;
  // Spoofed Chrome 100+ paired with legacy 2015 EdgeHTML token (e.g. "Chrome/125... Edge/12.246")
  if (/Chrome\/1\d{2}\..*\bEdge\/12\./i.test(ua)) return true;
  // Synthetic script UA omitting "(KHTML, like Gecko)" before Chrome/
  if (/AppleWebKit\/537\.36\s+Chrome\//i.test(ua)) return true;
  // Truncated fake Safari token at end of UA (e.g. "Safari/537.3")
  if (/Safari\/537\.3$/i.test(ua)) return true;
  // Hardcoded Chrome DevTools / Lighthouse Nexus 5 Android 6.0 emulation preset
  if (/Android 6\.0;\s*Nexus 5 Build\/MRA58N\)/i.test(ua)) return true;

  return false;
}

/**
 * Detects virtual headless framebuffers that never occur on real consumer displays.
 */
export function isLikelyBotDimensions(
  dims: {
    screenWidth?: number | null;
    screenHeight?: number | null;
    viewportWidth?: number | null;
    viewportHeight?: number | null;
  },
  userAgent?: string | null
): boolean {
  const sw = dims.screenWidth;
  const sh = dims.screenHeight;
  const vw = dims.viewportWidth;
  const vh = dims.viewportHeight;

  if (typeof sw !== "number" || typeof sh !== "number" || sw <= 0 || sh <= 0) {
    return false;
  }

  // Headless Chromium / Xvfb default 800x600 virtual screen
  if (sw === 800 && sh === 600) return true;
  // Meta link-moderation sandbox virtual screen (2000x2000)
  if (sw === 2000 && sh === 2000) return true;
  // Headless square 1024x1024 virtual framebuffer
  if (sw === 1024 && sh === 1024 && vw === 1024 && vh === 1024) return true;
  // Spoofed iPhone UA running on a desktop/headless 1920x1080 or 1600x1200 screen
  if (
    userAgent &&
    /\biPhone\b/i.test(userAgent) &&
    ((sw === 1920 && sh === 1080) || (sw === 1600 && sh === 1200))
  ) {
    return true;
  }

  return false;
}

function isLikelyBotClientEnvironment(): boolean {
  if (typeof navigator !== "undefined") {
    if (navigator.webdriver === true) return true;
    if (isLikelyBotUserAgent(navigator.userAgent)) return true;
  }

  if (typeof window !== "undefined") {
    const ua = typeof navigator !== "undefined" ? navigator.userAgent : null;
    if (
      isLikelyBotDimensions(
        {
          screenWidth: window.screen?.width,
          screenHeight: window.screen?.height,
          viewportWidth: window.innerWidth,
          viewportHeight: window.innerHeight,
        },
        ua
      )
    ) {
      return true;
    }
  }

  return false;
}

let cachedAnonymousId: string | null = null;
let cachedSessionId: string | null = null;
let cachedWindowId: string | null = null;
let lastSessionActivityMs = 0;
let currentDistinctId: string | null = null;

let activePage: ActivePageState | null = null;
let pendingWebVitals: Partial<Record<WebVitalName, number>> = {};
let lastSentWebVitals: Partial<Record<WebVitalName, number>> = {};
let webVitalsTargetUrl: string | null = null;
let webVitalsTargetPathname: string | null = null;
let webVitalsFlushTimer: ReturnType<typeof setTimeout> | null = null;

let clsValue = 0;
let clsSessionValue = 0;
let clsSessionEntries: Array<{ startTime: number; value: number }> = [];
let maxInpMs = 0;
let cleanupEngagementListeners: (() => void) | null = null;

export function getPostHogConfig(): { apiKey: string; host: string } | null {
  const apiKey = process.env.NEXT_PUBLIC_POSTHOG_KEY?.trim();
  if (!apiKey) return null;

  const rawHost =
    process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim() || DEFAULT_POSTHOG_HOST;
  const host = rawHost.replace(/\/+$/, "");

  return { apiKey, host };
}

/**
 * Generates an RFC 9562 UUIDv7 with a 48-bit big-endian millisecond timestamp.
 * Required by PostHog Web Analytics for $session_id and $window_id aggregation.
 */
export function generateUuidV7(nowMs: number = Date.now()): string {
  const ts = Math.max(0, Math.floor(nowMs));
  const bytes = new Uint8Array(16);

  const high16 = Math.floor(ts / 0x1_0000_0000);
  const low32 = ts >>> 0;
  bytes[0] = (high16 >>> 8) & 0xff;
  bytes[1] = high16 & 0xff;
  bytes[2] = (low32 >>> 24) & 0xff;
  bytes[3] = (low32 >>> 16) & 0xff;
  bytes[4] = (low32 >>> 8) & 0xff;
  bytes[5] = low32 & 0xff;

  if (
    typeof crypto !== "undefined" &&
    typeof crypto.getRandomValues === "function"
  ) {
    crypto.getRandomValues(bytes.subarray(6));
  } else {
    for (let i = 6; i < 16; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }

  // Version 7 (0111xxxx) and RFC 9562 variant (10xxxxxx)
  bytes[6] = (bytes[6] & 0x0f) | 0x70;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;

  let hex = "";
  for (let i = 0; i < 16; i++) {
    hex += bytes[i].toString(16).padStart(2, "0");
  }

  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

/**
 * Generates an in-memory anonymous ID for the current page session (zero cookies, zero localStorage).
 */
function getAnonymousSessionId(): string {
  if (!cachedAnonymousId) {
    cachedAnonymousId = `anon_${generateUuidV7()}`;
  }
  return cachedAnonymousId;
}

function getSessionAndWindowIds(nowMs: number = Date.now()): {
  sessionId: string;
  windowId: string;
} {
  if (!cachedWindowId) {
    cachedWindowId = generateUuidV7(nowMs);
  }
  if (
    !cachedSessionId ||
    nowMs - lastSessionActivityMs > SESSION_IDLE_TIMEOUT_MS
  ) {
    cachedSessionId = generateUuidV7(nowMs);
  }
  lastSessionActivityMs = nowMs;

  return {
    sessionId: cachedSessionId,
    windowId: cachedWindowId,
  };
}

/**
 * Updates the known authenticated Clerk user ID for background flush events ($pageleave / $web_vitals).
 */
export function setAnalyticsDistinctId(distinctId?: string | null): void {
  currentDistinctId = distinctId?.trim() || null;
}

/**
 * Resets cached in-memory analytics state (used in unit tests).
 */
export function _resetAnonymousSessionIdForTests(): void {
  cachedAnonymousId = null;
  cachedSessionId = null;
  cachedWindowId = null;
  lastSessionActivityMs = 0;
  currentDistinctId = null;
  activePage = null;
  pendingWebVitals = {};
  lastSentWebVitals = {};
  webVitalsTargetUrl = null;
  webVitalsTargetPathname = null;
  if (webVitalsFlushTimer !== null) {
    clearTimeout(webVitalsFlushTimer);
    webVitalsFlushTimer = null;
  }
  clsValue = 0;
  clsSessionValue = 0;
  clsSessionEntries = [];
  maxInpMs = 0;
  if (cleanupEngagementListeners) {
    cleanupEngagementListeners();
    cleanupEngagementListeners = null;
  }
}

function roundMetric(value: number, decimals = 4): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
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

function extractReferrerProperties(): Record<string, string> {
  if (typeof document === "undefined" || !document.referrer) {
    return { $referring_domain: "$direct" };
  }

  const referrer = document.referrer;
  try {
    const domain = new URL(referrer).host;
    return {
      $referrer: referrer,
      $referring_domain: domain || "$direct",
    };
  } catch {
    return {
      $referrer: referrer,
      $referring_domain: "$direct",
    };
  }
}

function parseUserAgentContext(): Record<string, string> {
  if (typeof navigator === "undefined" || !navigator.userAgent) return {};
  const ua = navigator.userAgent;

  let deviceType = "Desktop";
  if (/iPad|Tablet|PlayBook|Silk/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua))) {
    deviceType = "Tablet";
  } else if (/Mobi|Android|iPhone|iPod/i.test(ua)) {
    deviceType = "Mobile";
  }

  let os = "Other";
  if (/iPhone|iPad|iPod/i.test(ua)) os = "iOS";
  else if (/Android/i.test(ua)) os = "Android";
  else if (/CrOS/i.test(ua)) os = "Chrome OS";
  else if (/Mac OS X|Macintosh/i.test(ua)) os = "Mac OS X";
  else if (/Windows/i.test(ua)) os = "Windows";
  else if (/Linux/i.test(ua)) os = "Linux";

  let browser = "Other";
  if (/SamsungBrowser/i.test(ua)) browser = "Samsung Internet";
  else if (/Edg\//i.test(ua)) browser = "Edge";
  else if (/OPR\/|Opera/i.test(ua)) browser = "Opera";
  else if (/Firefox|FxiOS/i.test(ua)) browser = "Firefox";
  else if (/Chrome|CriOS/i.test(ua)) browser = "Chrome";
  else if (/Safari/i.test(ua)) {
    browser = os === "iOS" ? "Mobile Safari" : "Safari";
  }

  return {
    $device_type: deviceType,
    $os: os,
    $browser: browser,
    $raw_user_agent: ua,
  };
}

function resolveViewportProperties(): Record<string, number> {
  if (typeof window === "undefined") return {};
  const props: Record<string, number> = {};

  if (typeof window.innerWidth === "number" && window.innerWidth > 0) {
    props.$viewport_width = Math.round(window.innerWidth);
  }
  if (typeof window.innerHeight === "number" && window.innerHeight > 0) {
    props.$viewport_height = Math.round(window.innerHeight);
  }
  if (typeof window.screen?.width === "number" && window.screen.width > 0) {
    props.$screen_width = Math.round(window.screen.width);
  }
  if (typeof window.screen?.height === "number" && window.screen.height > 0) {
    props.$screen_height = Math.round(window.screen.height);
  }

  return props;
}

function resolveCustomApiHost(): string {
  if (typeof window === "undefined") return CLIENT_PROXY_PATH;
  if (window.location.origin) {
    return `${window.location.origin}${CLIENT_PROXY_PATH}`;
  }
  try {
    return `${new URL(window.location.href).origin}${CLIENT_PROXY_PATH}`;
  } catch {
    return `https://${window.location.host}${CLIENT_PROXY_PATH}`;
  }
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
 * Fires a cookieless client-side event through our first-party reverse proxy (/api/pulse).
 * Never throws or blocks user interactions.
 */
export function trackEvent(
  event: AnalyticsEventName,
  properties?: AnalyticsProperties,
  distinctId?: string | null,
  options?: TrackEventOptions
): void {
  if (typeof window === "undefined") return;
  if (isLikelyBotClientEnvironment()) return;
  const config = getPostHogConfig();
  if (!config) return;

  const resolvedDistinctId =
    distinctId !== undefined ? distinctId?.trim() || null : currentDistinctId;
  if (distinctId !== undefined) {
    currentDistinctId = resolvedDistinctId;
  }

  const { sessionId, windowId } = getSessionAndWindowIds();

  const payload = {
    event,
    distinct_id: resolvedDistinctId ?? getAnonymousSessionId(),
    properties: {
      $lib: "web",
      $lib_custom_api_host: resolveCustomApiHost(),
      $session_id: sessionId,
      $window_id: windowId,
      $current_url: options?.urlOverride ?? window.location.href,
      $pathname: options?.pathnameOverride ?? window.location.pathname,
      $host: window.location.host,
      ...extractReferrerProperties(),
      ...extractUtmProperties(window.location.search),
      ...resolveViewportProperties(),
      ...parseUserAgentContext(),
      $process_person_profile: Boolean(resolvedDistinctId),
      ...stripUndefined(properties),
    },
  };

  const jsonBody = JSON.stringify(payload);

  if (
    options?.preferBeacon &&
    typeof navigator !== "undefined" &&
    typeof navigator.sendBeacon === "function"
  ) {
    try {
      const blob = new Blob([jsonBody], { type: "application/json" });
      if (navigator.sendBeacon(CLIENT_PROXY_PATH, blob)) {
        return;
      }
    } catch {
      // Fall back to fetch keepalive below.
    }
  }

  try {
    void fetch(CLIENT_PROXY_PATH, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: jsonBody,
      keepalive: true,
    }).catch(() => {
      // Analytics must never interrupt user flows.
    });
  } catch {
    // Ignore synchronous fetch errors in restricted environments.
  }
}

function measureScrollSnapshot(): {
  scrollPx: number;
  scrollPct: number;
  contentPx: number;
  contentPct: number;
} {
  if (typeof window === "undefined") {
    return { scrollPx: 0, scrollPct: 0, contentPx: 0, contentPct: 0 };
  }

  const scrollPx = Math.max(
    0,
    Math.round(window.scrollY ?? window.pageYOffset ?? 0)
  );
  const docEl = typeof document !== "undefined" ? document.documentElement : null;
  const body = typeof document !== "undefined" ? document.body : null;

  const viewportH = Math.max(
    0,
    Math.round(window.innerHeight || docEl?.clientHeight || 0)
  );
  const docHeight = Math.max(
    body?.scrollHeight ?? 0,
    docEl?.scrollHeight ?? 0,
    body?.offsetHeight ?? 0,
    docEl?.offsetHeight ?? 0,
    viewportH
  );

  const maxScrollHeight = Math.max(0, docHeight - viewportH);
  const scrollPct =
    maxScrollHeight > 0
      ? roundMetric(Math.min(1, Math.max(0, scrollPx / maxScrollHeight)))
      : 0;

  const contentPx = Math.min(docHeight, scrollPx + viewportH);
  const contentPct =
    docHeight > 0
      ? roundMetric(Math.min(1, Math.max(0, contentPx / docHeight)))
      : 0;

  return { scrollPx, scrollPct, contentPx, contentPct };
}

export function updateActivePageScroll(): void {
  if (!activePage) return;
  const snap = measureScrollSnapshot();

  activePage.lastScrollPx = snap.scrollPx;
  activePage.lastScrollPct = snap.scrollPct;
  activePage.lastContentPx = snap.contentPx;
  activePage.lastContentPct = snap.contentPct;

  if (snap.scrollPx > activePage.maxScrollPx) {
    activePage.maxScrollPx = snap.scrollPx;
  }
  if (snap.scrollPct > activePage.maxScrollPct) {
    activePage.maxScrollPct = snap.scrollPct;
  }
  if (snap.contentPx > activePage.maxContentPx) {
    activePage.maxContentPx = snap.contentPx;
  }
  if (snap.contentPct > activePage.maxContentPct) {
    activePage.maxContentPct = snap.contentPct;
  }
}

function buildPrevPageviewProperties(
  page: ActivePageState,
  nowMs: number
): AnalyticsProperties {
  const durationSeconds = roundMetric(
    Math.max(0, (nowMs - page.enteredAtMs) / 1000),
    2
  );

  return {
    $prev_pageview_id: page.pageviewId,
    $prev_pageview_pathname: page.pathname,
    $prev_pageview_duration: durationSeconds,
    $prev_pageview_max_scroll: page.maxScrollPx,
    $prev_pageview_max_scroll_percentage: page.maxScrollPct,
    $prev_pageview_last_scroll: page.lastScrollPx,
    $prev_pageview_last_scroll_percentage: page.lastScrollPct,
    $prev_pageview_max_content: page.maxContentPx,
    $prev_pageview_max_content_percentage: page.maxContentPct,
    $prev_pageview_last_content: page.lastContentPx,
    $prev_pageview_last_content_percentage: page.lastContentPct,
  };
}

function queueWebVital(name: WebVitalName, value: number): void {
  const rounded = name === "CLS" ? roundMetric(value, 4) : Math.round(value);
  if (lastSentWebVitals[name] === rounded) return;

  pendingWebVitals[name] = rounded;
  if (!webVitalsTargetUrl && typeof window !== "undefined") {
    webVitalsTargetUrl = activePage?.url ?? window.location.href;
    webVitalsTargetPathname = activePage?.pathname ?? window.location.pathname;
  }

  if (webVitalsFlushTimer === null && (name === "FCP" || name === "LCP")) {
    webVitalsFlushTimer = setTimeout(() => {
      webVitalsFlushTimer = null;
      flushWebVitals(false);
    }, WEB_VITALS_FLUSH_DELAY_MS);
  }
}

export function flushWebVitals(preferBeacon = false): void {
  if (webVitalsFlushTimer !== null) {
    clearTimeout(webVitalsFlushTimer);
    webVitalsFlushTimer = null;
  }

  const entries = Object.entries(pendingWebVitals) as Array<
    [WebVitalName, number]
  >;
  if (entries.length === 0) return;

  const props: AnalyticsProperties = {};
  for (const [name, val] of entries) {
    props[`$web_vitals_${name}_value`] = val;
    lastSentWebVitals[name] = val;
  }
  pendingWebVitals = {};

  trackEvent("$web_vitals", props, undefined, {
    preferBeacon,
    urlOverride: webVitalsTargetUrl ?? activePage?.url,
    pathnameOverride: webVitalsTargetPathname ?? activePage?.pathname,
  });
}

function resetPerRouteWebVitals(newUrl: string, newPathname: string): void {
  clsValue = 0;
  clsSessionValue = 0;
  clsSessionEntries = [];
  maxInpMs = 0;
  pendingWebVitals = {};
  lastSentWebVitals = {};
  webVitalsTargetUrl = newUrl;
  webVitalsTargetPathname = newPathname;
}

/**
 * Tracks a pageview while closing out the previous page's duration, scroll depth, and Web Vitals.
 */
export function trackPageview(distinctId?: string | null): void {
  if (typeof window === "undefined") return;
  setAnalyticsDistinctId(distinctId);

  const now = Date.now();
  let prevProps: AnalyticsProperties = {};

  if (activePage) {
    flushWebVitals(false);
    prevProps = buildPrevPageviewProperties(activePage, now);

    if (!activePage.pageleaveSent) {
      activePage.pageleaveSent = true;
      trackEvent("$pageleave", prevProps, distinctId, {
        preferBeacon: false,
        urlOverride: activePage.url,
        pathnameOverride: activePage.pathname,
      });
    }
  }

  const nextUrl = window.location.href;
  const nextPathname = window.location.pathname;
  if (activePage) {
    resetPerRouteWebVitals(nextUrl, nextPathname);
  } else {
    webVitalsTargetUrl = nextUrl;
    webVitalsTargetPathname = nextPathname;
  }

  const initialSnap = measureScrollSnapshot();
  activePage = {
    pageviewId: generateUuidV7(now),
    url: nextUrl,
    pathname: nextPathname,
    enteredAtMs: now,
    maxScrollPx: initialSnap.scrollPx,
    maxScrollPct: initialSnap.scrollPct,
    lastScrollPx: initialSnap.scrollPx,
    lastScrollPct: initialSnap.scrollPct,
    maxContentPx: initialSnap.contentPx,
    maxContentPct: initialSnap.contentPct,
    lastContentPx: initialSnap.contentPx,
    lastContentPct: initialSnap.contentPct,
    pageleaveSent: false,
  };

  trackEvent(
    "$pageview",
    {
      $pageview_id: activePage.pageviewId,
      ...prevProps,
    },
    distinctId
  );
}

/**
 * Flushes $web_vitals and $pageleave when the user backgrounds or closes the tab.
 */
export function flushPageleave(preferBeacon = true): void {
  if (typeof window === "undefined") return;
  updateActivePageScroll();
  flushWebVitals(preferBeacon);

  if (!activePage || activePage.pageleaveSent) return;
  activePage.pageleaveSent = true;

  const prevProps = buildPrevPageviewProperties(activePage, Date.now());
  trackEvent("$pageleave", prevProps, undefined, {
    preferBeacon,
    urlOverride: activePage.url,
    pathnameOverride: activePage.pathname,
  });
}

/**
 * Resumes active time tracking when a backgrounded tab becomes visible again,
 * preventing idle background hours from inflating time-on-page metrics.
 */
export function resumeActivePageOnVisible(): void {
  if (!activePage || !activePage.pageleaveSent) return;
  activePage.enteredAtMs = Date.now();
  activePage.pageleaveSent = false;
  updateActivePageScroll();
}

function setupWebVitalsObservers(): Array<PerformanceObserver> {
  const observers: Array<PerformanceObserver> = [];
  if (typeof PerformanceObserver === "undefined") return observers;

  // 1. First Contentful Paint (FCP)
  try {
    const paintObserver = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (entry.name === "first-contentful-paint") {
          queueWebVital("FCP", entry.startTime);
          paintObserver.disconnect();
        }
      }
    });
    paintObserver.observe({ type: "paint", buffered: true });
    observers.push(paintObserver);
  } catch {
    // Unsupported entry type in this browser.
  }

  // 2. Largest Contentful Paint (LCP)
  try {
    const lcpObserver = new PerformanceObserver((list) => {
      const entries = list.getEntries();
      const last = entries[entries.length - 1];
      if (last) {
        queueWebVital("LCP", last.startTime);
      }
    });
    lcpObserver.observe({ type: "largest-contentful-paint", buffered: true });
    observers.push(lcpObserver);
  } catch {
    // Unsupported entry type in this browser.
  }

  // 3. Cumulative Layout Shift (CLS - W3C session window algorithm)
  try {
    const clsObserver = new PerformanceObserver((list) => {
      for (const rawEntry of list.getEntries()) {
        const entry = rawEntry as PerformanceEntry & {
          hadRecentInput?: boolean;
          value?: number;
        };
        if (entry.hadRecentInput || typeof entry.value !== "number") continue;

        const firstEntry = clsSessionEntries[0];
        const prevEntry = clsSessionEntries[clsSessionEntries.length - 1];

        if (
          clsSessionValue > 0 &&
          prevEntry &&
          firstEntry &&
          entry.startTime - prevEntry.startTime < 1000 &&
          entry.startTime - firstEntry.startTime < 5000
        ) {
          clsSessionValue += entry.value;
          clsSessionEntries.push({
            startTime: entry.startTime,
            value: entry.value,
          });
        } else {
          clsSessionValue = entry.value;
          clsSessionEntries = [
            { startTime: entry.startTime, value: entry.value },
          ];
        }

        if (clsSessionValue > clsValue) {
          clsValue = clsSessionValue;
          queueWebVital("CLS", clsValue);
        }
      }
    });
    clsObserver.observe({ type: "layout-shift", buffered: true });
    observers.push(clsObserver);
  } catch {
    // Unsupported entry type in this browser.
  }

  // 4. Interaction to Next Paint (INP)
  try {
    const inpObserver = new PerformanceObserver((list) => {
      for (const rawEntry of list.getEntries()) {
        const entry = rawEntry as PerformanceEntry & {
          interactionId?: number;
        };
        if (
          typeof entry.interactionId === "number" &&
          entry.interactionId > 0 &&
          entry.duration > maxInpMs
        ) {
          maxInpMs = entry.duration;
          queueWebVital("INP", maxInpMs);
        }
      }
    });
    inpObserver.observe({
      type: "event",
      buffered: true,
      durationThreshold: 40,
    } as PerformanceObserverInit);
    observers.push(inpObserver);
  } catch {
    // Unsupported entry type in this browser.
  }

  return observers;
}

/**
 * Registers passive browser listeners for scroll depth, page leave, and Core Web Vitals.
 * Returns an unsubscribe cleanup callback.
 */
export function startPageEngagementListeners(): () => void {
  if (
    typeof window === "undefined" ||
    typeof window.addEventListener !== "function"
  ) {
    return () => {};
  }
  if (cleanupEngagementListeners) return cleanupEngagementListeners;

  let scrollTickScheduled = false;
  const onScrollOrResize = () => {
    if (scrollTickScheduled) return;
    scrollTickScheduled = true;
    const run = () => {
      scrollTickScheduled = false;
      updateActivePageScroll();
    };
    if (typeof window.requestAnimationFrame === "function") {
      window.requestAnimationFrame(run);
    } else {
      run();
    }
  };

  const onVisibilityChange = () => {
    if (typeof document === "undefined") return;
    if (document.visibilityState === "hidden") {
      flushPageleave(true);
    } else if (document.visibilityState === "visible") {
      resumeActivePageOnVisible();
    }
  };

  const onPageHide = () => {
    flushPageleave(true);
  };

  window.addEventListener("scroll", onScrollOrResize, { passive: true });
  window.addEventListener("resize", onScrollOrResize, { passive: true });
  window.addEventListener("pagehide", onPageHide);
  if (typeof document !== "undefined") {
    document.addEventListener("visibilitychange", onVisibilityChange);
  }

  const observers = setupWebVitalsObservers();

  const cleanup = () => {
    window.removeEventListener("scroll", onScrollOrResize);
    window.removeEventListener("resize", onScrollOrResize);
    window.removeEventListener("pagehide", onPageHide);
    if (typeof document !== "undefined") {
      document.removeEventListener("visibilitychange", onVisibilityChange);
    }
    for (const obs of observers) {
      try {
        obs.disconnect();
      } catch {
        // Ignore disconnect errors.
      }
    }
    cleanupEngagementListeners = null;
  };

  cleanupEngagementListeners = cleanup;
  return cleanup;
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
      $geoip_disable: true,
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
