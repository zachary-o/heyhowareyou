import {
  MIN_FINGERPRINT_LENGTH,
  NEAR_DUPLICATE_SIMILARITY_THRESHOLD,
  OPENER_FINGERPRINT_TTL_SECONDS,
} from "@/consts";
import { Redis } from "@upstash/redis";

export type RestrictedFingerprintKind = "ai" | "screenshot";

export type FingerprintRedisClient = {
  get: (key: string) => Promise<unknown>;
  set: (
    key: string,
    value: string,
    opts?: { ex?: number }
  ) => Promise<unknown>;
};

export type FingerprintOptions = {
  url?: string;
  token?: string;
  client?: FingerprintRedisClient | null;
};

const FINGERPRINT_KEY_PREFIX = "opener:fp:";
const textEncoder = new TextEncoder();

function readRuntimeEnv(key: string): string | undefined {
  return typeof process !== "undefined" ? process.env?.[key] : undefined;
}

function bytesToHex(bytes: Uint8Array): string {
  let hex = "";
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i]!.toString(16).padStart(2, "0");
  }
  return hex;
}

function resolveRedisClient(
  options?: FingerprintOptions
): FingerprintRedisClient | null {
  if (options && "client" in options) {
    return options.client ?? null;
  }

  const url =
    options?.url?.trim() || readRuntimeEnv("UPSTASH_REDIS_REST_URL")?.trim();
  const token =
    options?.token?.trim() ||
    readRuntimeEnv("UPSTASH_REDIS_REST_TOKEN")?.trim();

  if (!url || !token) {
    return null;
  }

  const redis = new Redis({ url, token });
  return {
    get: (key) => redis.get(key),
    set: (key, value, opts) =>
      opts?.ex !== undefined
        ? redis.set(key, value, { ex: opts.ex })
        : redis.set(key, value),
  };
}

/**
 * Normalizes an opener for deterministic duplicate/copy-paste comparison:
 * NFKC-normalized, lowercased, apostrophes stripped inside contractions,
 * and punctuation/emojis/extra whitespace collapsed into single spaces.
 */
export function normalizeOpenerText(text: string): string {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/['’ʼ`]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/**
 * Computes a SHA-256 hex digest of the normalized opener text.
 * Returns null when the normalized text is shorter than MIN_FINGERPRINT_LENGTH.
 */
export async function computeOpenerFingerprint(
  text: string
): Promise<string | null> {
  const normalized = normalizeOpenerText(text);
  if (normalized.length < MIN_FINGERPRINT_LENGTH) {
    return null;
  }

  const digest = await crypto.subtle.digest(
    "SHA-256",
    textEncoder.encode(normalized)
  );
  return bytesToHex(new Uint8Array(digest));
}

function extractTrigrams(normalized: string): Set<string> {
  const padded = `  ${normalized} `;
  const trigrams = new Set<string>();
  for (let i = 0; i <= padded.length - 3; i++) {
    trigrams.add(padded.slice(i, i + 3));
  }
  return trigrams;
}

/**
 * Computes Sørensen–Dice trigram similarity in [0, 1] between two opener strings.
 */
export function computeOpenerSimilarity(a: string, b: string): number {
  const normA = normalizeOpenerText(a);
  const normB = normalizeOpenerText(b);

  if (normA.length === 0 || normB.length === 0) {
    return 0;
  }

  if (normA === normB) {
    return 1;
  }

  if (
    normA.length < MIN_FINGERPRINT_LENGTH ||
    normB.length < MIN_FINGERPRINT_LENGTH
  ) {
    return 0;
  }

  const setA = extractTrigrams(normA);
  const setB = extractTrigrams(normB);
  if (setA.size === 0 || setB.size === 0) {
    return 0;
  }

  let intersection = 0;
  const [smaller, larger] =
    setA.size <= setB.size ? [setA, setB] : [setB, setA];
  for (const trigram of smaller) {
    if (larger.has(trigram)) {
      intersection += 1;
    }
  }

  return (2 * intersection) / (setA.size + setB.size);
}

/**
 * Returns true if two openers are identical after normalization or meet the trigram similarity threshold.
 */
export function areOpenersNearDuplicates(
  a: string,
  b: string,
  threshold: number = NEAR_DUPLICATE_SIMILARITY_THRESHOLD
): boolean {
  return computeOpenerSimilarity(a, b) >= threshold;
}

/**
 * Looks up whether an opener's normalized fingerprint was previously recorded as AI-generated or screenshot-based.
 * Fails open (returns null) if Redis is unconfigured or temporarily unreachable.
 */
export async function getRestrictedOpenerFingerprint(
  text: string,
  options?: FingerprintOptions
): Promise<RestrictedFingerprintKind | null> {
  const client = resolveRedisClient(options);
  if (!client) return null;

  const hash = await computeOpenerFingerprint(text);
  if (!hash) return null;

  try {
    const value = await client.get(`${FINGERPRINT_KEY_PREFIX}${hash}`);
    if (value === "ai" || value === "screenshot") {
      return value;
    }
    return null;
  } catch (err: unknown) {
    console.warn(
      "[opener-fingerprint] Redis get failed:",
      err instanceof Error ? err.message : err
    );
    return null;
  }
}

/**
 * Records an opener's normalized fingerprint in Redis with a 30-day TTL.
 * An existing "ai" classification is never downgraded to "screenshot".
 */
export async function recordRestrictedOpenerFingerprint(
  text: string,
  kind: RestrictedFingerprintKind,
  options?: FingerprintOptions
): Promise<void> {
  const client = resolveRedisClient(options);
  if (!client) return;

  const hash = await computeOpenerFingerprint(text);
  if (!hash) return;

  const key = `${FINGERPRINT_KEY_PREFIX}${hash}`;

  try {
    if (kind === "screenshot") {
      const current = await client.get(key);
      if (current === "ai") return;
    }

    await client.set(key, kind, { ex: OPENER_FINGERPRINT_TTL_SECONDS });
  } catch (err: unknown) {
    console.warn(
      "[opener-fingerprint] Redis set failed:",
      err instanceof Error ? err.message : err
    );
  }
}

/**
 * Records multiple opener fingerprints in parallel (used for AI Improve variants).
 */
export async function recordRestrictedOpenerFingerprints(
  texts: readonly string[],
  kind: RestrictedFingerprintKind,
  options?: FingerprintOptions
): Promise<void> {
  await Promise.all(
    texts.map((text) => recordRestrictedOpenerFingerprint(text, kind, options))
  );
}
