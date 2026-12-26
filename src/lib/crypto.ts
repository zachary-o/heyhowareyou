import type { OpenerSource } from "@/types";

const DEFAULT_RATING_TOKEN_TTL_MS = 24 * 60 * 60 * 1000;
const DEFAULT_WEBHOOK_MAX_AGE_SECONDS = 300;
const textEncoder = new TextEncoder();

export type RatingTokenPayload = {
  opener: string;
  score: number;
  feedback: string;
  source?: OpenerSource;
  hasScreenshots?: boolean;
};

export type RatingTokenBasePayload = {
  opener: string;
  score: number;
  feedback: string;
};

export type VerifiedRatingTokenResult =
  | {
      valid: true;
      source: OpenerSource;
      hasScreenshots: boolean;
    }
  | {
      valid: false;
    };

type RestrictedTokenFlag = "u1" | "a0" | "a1";

const RESTRICTED_FLAGS: ReadonlySet<string> = new Set(["u1", "a0", "a1"]);

/**
 * Constant-time string comparison. Returns false if either string is empty or lengths differ.
 */
export function timingSafeEqual(a: string, b: string): boolean {
  if (a.length === 0 || b.length === 0) return false;

  const bytesA = textEncoder.encode(a);
  const bytesB = textEncoder.encode(b);
  if (bytesA.length !== bytesB.length) return false;

  let diff = 0;
  for (let i = 0; i < bytesA.length; i++) {
    diff |= bytesA[i]! ^ bytesB[i]!;
  }
  return diff === 0;
}

async function computeHmacSha256(
  keyBytes: Uint8Array,
  message: string
): Promise<Uint8Array> {
  if (keyBytes.length === 0) {
    throw new Error("HMAC key must not be empty");
  }

  const keyData = new Uint8Array(keyBytes);
  const key = await crypto.subtle.importKey(
    "raw",
    keyData,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    textEncoder.encode(message)
  );
  return new Uint8Array(signature);
}

function bytesToHex(bytes: Uint8Array): string {
  let hex = "";
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i]!.toString(16).padStart(2, "0");
  }
  return hex;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary);
}

function base64ToBytes(base64: string): Uint8Array | null {
  try {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

function encodeRestrictedFlag(
  source: OpenerSource,
  hasScreenshots: boolean
): RestrictedTokenFlag | null {
  if (source === "ai") {
    return hasScreenshots ? "a1" : "a0";
  }
  return hasScreenshots ? "u1" : null;
}

function decodeRestrictedFlag(flag: RestrictedTokenFlag): {
  source: OpenerSource;
  hasScreenshots: boolean;
} {
  return {
    source: flag.startsWith("a") ? "ai" : "user",
    hasScreenshots: flag.endsWith("1"),
  };
}

function buildRatingMessage(
  expiresAt: number,
  payload: RatingTokenBasePayload,
  flag: RestrictedTokenFlag | null = null
): string {
  if (flag) {
    return JSON.stringify({
      expiresAt,
      flag,
      opener: payload.opener,
      score: payload.score,
      feedback: payload.feedback,
    });
  }

  return JSON.stringify({
    expiresAt,
    opener: payload.opener,
    score: payload.score,
    feedback: payload.feedback,
  });
}

/**
 * Signs a rating payload with an expiration timestamp and provenance flags so /api/save can verify integrity.
 */
export async function signRatingToken(
  payload: RatingTokenPayload,
  secret: string,
  nowMs: number = Date.now(),
  ttlMs: number = DEFAULT_RATING_TOKEN_TTL_MS
): Promise<string> {
  const expiresAt = Math.floor(nowMs + ttlMs);
  const source: OpenerSource = payload.source ?? "user";
  const hasScreenshots = Boolean(payload.hasScreenshots);
  const flag = encodeRestrictedFlag(source, hasScreenshots);
  const message = buildRatingMessage(expiresAt, payload, flag);
  const sigBytes = await computeHmacSha256(textEncoder.encode(secret), message);
  const sigHex = bytesToHex(sigBytes);

  return flag ? `${expiresAt}.${flag}.${sigHex}` : `${expiresAt}.${sigHex}`;
}

/**
 * Verifies a signed rating token and extracts its authenticated provenance flags (`source` and `hasScreenshots`).
 */
export async function verifyAndExtractRatingToken(
  token: string,
  payload: RatingTokenBasePayload,
  secret: string,
  nowMs: number = Date.now()
): Promise<VerifiedRatingTokenResult> {
  if (!token || !secret) return { valid: false };

  const parts = token.split(".");
  if (parts.length !== 2 && parts.length !== 3) {
    return { valid: false };
  }

  let expiresAtStr: string | undefined;
  let flag: RestrictedTokenFlag | null = null;
  let providedSig: string | undefined;

  if (parts.length === 2) {
    [expiresAtStr, providedSig] = parts;
  } else {
    const rawFlag = parts[1];
    if (!rawFlag || !RESTRICTED_FLAGS.has(rawFlag)) {
      return { valid: false };
    }
    expiresAtStr = parts[0];
    flag = rawFlag as RestrictedTokenFlag;
    providedSig = parts[2];
  }

  if (!expiresAtStr || !providedSig || !/^\d+$/.test(expiresAtStr)) {
    return { valid: false };
  }

  const expiresAt = Number(expiresAtStr);
  if (!Number.isSafeInteger(expiresAt) || nowMs > expiresAt) {
    return { valid: false };
  }

  const message = buildRatingMessage(expiresAt, payload, flag);
  const expectedBytes = await computeHmacSha256(
    textEncoder.encode(secret),
    message
  );
  if (!timingSafeEqual(providedSig, bytesToHex(expectedBytes))) {
    return { valid: false };
  }

  if (!flag) {
    return {
      valid: true,
      source: "user",
      hasScreenshots: false,
    };
  }

  const decoded = decodeRestrictedFlag(flag);
  return {
    valid: true,
    source: decoded.source,
    hasScreenshots: decoded.hasScreenshots,
  };
}

/**
 * Verifies a signed rating token against its expected payload (including optional source/hasScreenshots), secret, and expiration time.
 */
export async function verifyRatingToken(
  token: string,
  payload: RatingTokenPayload,
  secret: string,
  nowMs: number = Date.now()
): Promise<boolean> {
  const result = await verifyAndExtractRatingToken(
    token,
    payload,
    secret,
    nowMs
  );
  if (!result.valid) return false;

  const expectedSource: OpenerSource = payload.source ?? "user";
  const expectedScreenshots = Boolean(payload.hasScreenshots);
  return (
    result.source === expectedSource &&
    result.hasScreenshots === expectedScreenshots
  );
}

function isTimestampWithinWindow(
  timestampSec: number,
  nowMs: number,
  maxAgeSeconds: number
): boolean {
  if (!Number.isSafeInteger(timestampSec)) return false;
  const nowSec = Math.floor(nowMs / 1000);
  return Math.abs(nowSec - timestampSec) <= maxAgeSeconds;
}

/**
 * Verifies a Paddle webhook `Paddle-Signature` header (`ts=...;h1=...`).
 */
export async function verifyPaddleSignature(
  rawBody: string,
  signatureHeader: string,
  secret: string,
  nowMs: number = Date.now(),
  maxAgeSeconds: number = DEFAULT_WEBHOOK_MAX_AGE_SECONDS
): Promise<boolean> {
  if (!signatureHeader || !secret) return false;

  let tsStr: string | null = null;
  const h1Values: string[] = [];

  for (const rawPart of signatureHeader.split(";")) {
    const part = rawPart.trim();
    const eqIdx = part.indexOf("=");
    if (eqIdx <= 0) continue;

    const key = part.slice(0, eqIdx).trim();
    const value = part.slice(eqIdx + 1).trim();
    if (key === "ts" && value.length > 0) {
      tsStr = value;
    } else if (key === "h1" && value.length > 0) {
      h1Values.push(value);
    }
  }

  if (!tsStr || !/^\d+$/.test(tsStr) || h1Values.length === 0) {
    return false;
  }

  const ts = Number(tsStr);
  if (!isTimestampWithinWindow(ts, nowMs, maxAgeSeconds)) {
    return false;
  }

  const expectedBytes = await computeHmacSha256(
    textEncoder.encode(secret),
    `${tsStr}:${rawBody}`
  );
  const expectedHex = bytesToHex(expectedBytes);

  return h1Values.some((h1) => timingSafeEqual(h1.toLowerCase(), expectedHex));
}

/**
 * Verifies a Clerk/Svix webhook signature using `svix-id`, `svix-timestamp`, and `svix-signature`.
 */
export async function verifyClerkSignature(
  rawBody: string,
  svixId: string,
  svixTimestamp: string,
  svixSignature: string,
  secret: string,
  nowMs: number = Date.now(),
  maxAgeSeconds: number = DEFAULT_WEBHOOK_MAX_AGE_SECONDS
): Promise<boolean> {
  if (!svixId || !svixTimestamp || !svixSignature || !secret) {
    return false;
  }

  if (!/^\d+$/.test(svixTimestamp)) return false;
  const ts = Number(svixTimestamp);
  if (!isTimestampWithinWindow(ts, nowMs, maxAgeSeconds)) {
    return false;
  }

  const encodedSecret = secret.startsWith("whsec_")
    ? secret.slice("whsec_".length)
    : secret;
  const keyBytes = base64ToBytes(encodedSecret);
  if (!keyBytes || keyBytes.length === 0) return false;

  const expectedBytes = await computeHmacSha256(
    keyBytes,
    `${svixId}.${svixTimestamp}.${rawBody}`
  );
  const expectedBase64 = bytesToBase64(expectedBytes);

  const entries = svixSignature.trim().split(/\s+/);
  for (const entry of entries) {
    const commaIdx = entry.indexOf(",");
    if (commaIdx <= 0) continue;

    const version = entry.slice(0, commaIdx);
    const sig = entry.slice(commaIdx + 1);
    if (version === "v1" && timingSafeEqual(sig, expectedBase64)) {
      return true;
    }
  }

  return false;
}
