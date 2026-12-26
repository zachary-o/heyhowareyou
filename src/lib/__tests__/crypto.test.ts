import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  signRatingToken,
  timingSafeEqual,
  verifyAndExtractRatingToken,
  verifyClerkSignature,
  verifyPaddleSignature,
  verifyRatingToken,
} from "@/lib/crypto";

describe("timingSafeEqual", () => {
  it("returns true for identical non-empty strings", () => {
    expect(timingSafeEqual("abc123", "abc123")).toBe(true);
    expect(timingSafeEqual("a", "a")).toBe(true);
  });

  it("returns false for different strings of equal length", () => {
    expect(timingSafeEqual("abc123", "abc124")).toBe(false);
    expect(timingSafeEqual("hello", "world")).toBe(false);
  });

  it("returns false for strings of different lengths", () => {
    expect(timingSafeEqual("abc", "abcd")).toBe(false);
    expect(timingSafeEqual("abcd", "abc")).toBe(false);
  });

  it("returns false when either or both strings are empty", () => {
    expect(timingSafeEqual("", "")).toBe(false);
    expect(timingSafeEqual("abc", "")).toBe(false);
    expect(timingSafeEqual("", "abc")).toBe(false);
  });
});

describe("signRatingToken & verifyRatingToken", () => {
  const secret = "super-secret-rating-key";
  const payload = {
    opener: "Is your dog single or just emotionally unavailable?",
    score: 8,
    feedback: "Playful and easy to reply to.",
  };

  it("signs and verifies a valid token within the default 24h TTL", async () => {
    const now = 1_700_000_000_000;
    const token = await signRatingToken(payload, secret, now);

    expect(typeof token).toBe("string");
    expect(token.length).toBeGreaterThan(0);

    await expect(
      verifyRatingToken(token, payload, secret, now + 60_000)
    ).resolves.toBe(true);

    // Still valid just before 24h expires
    const almost24h = 24 * 60 * 60 * 1000 - 1;
    await expect(
      verifyRatingToken(token, payload, secret, now + almost24h)
    ).resolves.toBe(true);
  });

  it("returns false when token is expired", async () => {
    const now = 1_700_000_000_000;
    const defaultTtlMs = 24 * 60 * 60 * 1000;
    const token = await signRatingToken(payload, secret, now);

    await expect(
      verifyRatingToken(token, payload, secret, now + defaultTtlMs + 1)
    ).resolves.toBe(false);

    const shortToken = await signRatingToken(payload, secret, now, 5_000);
    await expect(
      verifyRatingToken(shortToken, payload, secret, now + 5_001)
    ).resolves.toBe(false);
  });

  it("returns false if opener, score, feedback, or secret differs", async () => {
    const now = 1_700_000_000_000;
    const token = await signRatingToken(payload, secret, now);

    await expect(
      verifyRatingToken(
        token,
        { ...payload, opener: "Different opener" },
        secret,
        now + 1000
      )
    ).resolves.toBe(false);

    await expect(
      verifyRatingToken(token, { ...payload, score: 9 }, secret, now + 1000)
    ).resolves.toBe(false);

    await expect(
      verifyRatingToken(
        token,
        { ...payload, feedback: "Tampered feedback" },
        secret,
        now + 1000
      )
    ).resolves.toBe(false);

    await expect(
      verifyRatingToken(token, payload, "wrong-secret", now + 1000)
    ).resolves.toBe(false);
  });

  it("returns false for malformed or tampered tokens", async () => {
    const now = 1_700_000_000_000;
    const token = await signRatingToken(payload, secret, now);
    const flipped =
      token.slice(0, -1) + (token.at(-1) === "a" ? "b" : "a");

    await expect(verifyRatingToken("", payload, secret, now)).resolves.toBe(
      false
    );
    await expect(
      verifyRatingToken("not-a-valid-token", payload, secret, now)
    ).resolves.toBe(false);
    await expect(
      verifyRatingToken("a.b.c", payload, secret, now)
    ).resolves.toBe(false);
    await expect(verifyRatingToken(flipped, payload, secret, now)).resolves.toBe(
      false
    );
  });

  it("encodes and verifies provenance flags (source & hasScreenshots) and rejects flag tampering", async () => {
    const now = 1_700_000_000_000;

    const aiToken = await signRatingToken(
      { ...payload, source: "ai", hasScreenshots: false },
      secret,
      now
    );
    const screenshotToken = await signRatingToken(
      { ...payload, source: "user", hasScreenshots: true },
      secret,
      now
    );
    const aiScreenshotToken = await signRatingToken(
      { ...payload, source: "ai", hasScreenshots: true },
      secret,
      now
    );

    await expect(
      verifyAndExtractRatingToken(aiToken, payload, secret, now + 1000)
    ).resolves.toEqual({
      valid: true,
      source: "ai",
      hasScreenshots: false,
    });

    await expect(
      verifyAndExtractRatingToken(screenshotToken, payload, secret, now + 1000)
    ).resolves.toEqual({
      valid: true,
      source: "user",
      hasScreenshots: true,
    });

    await expect(
      verifyAndExtractRatingToken(aiScreenshotToken, payload, secret, now + 1000)
    ).resolves.toEqual({
      valid: true,
      source: "ai",
      hasScreenshots: true,
    });

    // Cannot verify an AI token as a plain user token
    await expect(
      verifyRatingToken(aiToken, payload, secret, now + 1000)
    ).resolves.toBe(false);
    await expect(
      verifyRatingToken(
        aiToken,
        { ...payload, source: "ai", hasScreenshots: false },
        secret,
        now + 1000
      )
    ).resolves.toBe(true);

    // Stripping or swapping the middle flag invalidates the HMAC signature
    const [exp, , sig] = aiToken.split(".");
    await expect(
      verifyAndExtractRatingToken(`${exp}.${sig}`, payload, secret, now + 1000)
    ).resolves.toEqual({ valid: false });
    await expect(
      verifyAndExtractRatingToken(`${exp}.u1.${sig}`, payload, secret, now + 1000)
    ).resolves.toEqual({ valid: false });
  });
});

describe("verifyPaddleSignature", () => {
  const secret = "pdl_ntfset_test_secret_123";
  const rawBody = JSON.stringify({ event_type: "transaction.completed", id: "txn_1" });

  function buildPaddleHeader(
    ts: number,
    body: string,
    signingSecret: string,
    options?: { uppercase?: boolean; spaceAfterSemi?: boolean }
  ): string {
    const h1 = createHmac("sha256", signingSecret)
      .update(`${ts}:${body}`)
      .digest("hex");
    const sig = options?.uppercase ? h1.toUpperCase() : h1;
    const sep = options?.spaceAfterSemi ? "; " : ";";
    return `ts=${ts}${sep}h1=${sig}`;
  }

  it("returns true for a valid signature within the 300s window", async () => {
    const nowMs = 1_700_000_500_000;
    const ts = 1_700_000_400; // 100s ago
    const header = buildPaddleHeader(ts, rawBody, secret);

    await expect(
      verifyPaddleSignature(rawBody, header, secret, nowMs)
    ).resolves.toBe(true);
  });

  it("is tolerant of spaces around semicolon and case-insensitive hex", async () => {
    const nowMs = 1_700_000_500_000;
    const ts = 1_700_000_500;
    const header = buildPaddleHeader(ts, rawBody, secret, {
      uppercase: true,
      spaceAfterSemi: true,
    });

    await expect(
      verifyPaddleSignature(rawBody, header, secret, nowMs)
    ).resolves.toBe(true);
  });

  it("returns false for invalid signature or tampered body", async () => {
    const nowMs = 1_700_000_500_000;
    const ts = 1_700_000_500;
    const header = buildPaddleHeader(ts, rawBody, secret);

    await expect(
      verifyPaddleSignature(`${rawBody} `, header, secret, nowMs)
    ).resolves.toBe(false);
    await expect(
      verifyPaddleSignature(rawBody, header, "wrong-secret", nowMs)
    ).resolves.toBe(false);
    await expect(
      verifyPaddleSignature(rawBody, `ts=${ts};h1=${"0".repeat(64)}`, secret, nowMs)
    ).resolves.toBe(false);
  });

  it("returns false for missing ts or h1 or empty header", async () => {
    const nowMs = 1_700_000_500_000;
    await expect(
      verifyPaddleSignature(rawBody, "", secret, nowMs)
    ).resolves.toBe(false);
    await expect(
      verifyPaddleSignature(rawBody, "ts=1700000500", secret, nowMs)
    ).resolves.toBe(false);
    await expect(
      verifyPaddleSignature(rawBody, "h1=abcdef", secret, nowMs)
    ).resolves.toBe(false);
    await expect(
      verifyPaddleSignature(rawBody, "ts=notanumber;h1=abcdef", secret, nowMs)
    ).resolves.toBe(false);
  });

  it("returns false for replay timestamps older or newer than 300s (or custom maxAgeSeconds)", async () => {
    const nowMs = 1_700_000_500_000;
    const nowSec = Math.floor(nowMs / 1000);

    const tooOldHeader = buildPaddleHeader(nowSec - 301, rawBody, secret);
    const tooNewHeader = buildPaddleHeader(nowSec + 301, rawBody, secret);
    const customOldHeader = buildPaddleHeader(nowSec - 61, rawBody, secret);

    await expect(
      verifyPaddleSignature(rawBody, tooOldHeader, secret, nowMs)
    ).resolves.toBe(false);
    await expect(
      verifyPaddleSignature(rawBody, tooNewHeader, secret, nowMs)
    ).resolves.toBe(false);
    await expect(
      verifyPaddleSignature(rawBody, customOldHeader, secret, nowMs, 60)
    ).resolves.toBe(false);
  });
});

describe("verifyClerkSignature", () => {
  const rawKeyBytes = Buffer.from("0123456789abcdef0123456789abcdef");
  const base64Secret = rawKeyBytes.toString("base64");
  const whsecSecret = `whsec_${base64Secret}`;
  const rawBody = JSON.stringify({ type: "user.created", data: { id: "user_123" } });
  const svixId = "msg_2abc123";

  function signSvix(id: string, ts: string, body: string, keyBytes: Buffer): string {
    const sig = createHmac("sha256", keyBytes)
      .update(`${id}.${ts}.${body}`)
      .digest("base64");
    return `v1,${sig}`;
  }

  it("returns true for a valid signature with whsec_ prefix within 300s", async () => {
    const nowMs = 1_700_000_500_000;
    const svixTimestamp = "1700000450";
    const svixSignature = signSvix(svixId, svixTimestamp, rawBody, rawKeyBytes);

    await expect(
      verifyClerkSignature(
        rawBody,
        svixId,
        svixTimestamp,
        svixSignature,
        whsecSecret,
        nowMs
      )
    ).resolves.toBe(true);
  });

  it("returns true for a valid signature without whsec_ prefix and with multiple space-separated signatures", async () => {
    const nowMs = 1_700_000_500_000;
    const svixTimestamp = "1700000500";
    const validEntry = signSvix(svixId, svixTimestamp, rawBody, rawKeyBytes);
    const header = `v1,invalidbase64== ${validEntry}`;

    await expect(
      verifyClerkSignature(
        rawBody,
        svixId,
        svixTimestamp,
        header,
        base64Secret,
        nowMs
      )
    ).resolves.toBe(true);
  });

  it("returns false if any required header or secret is empty", async () => {
    const nowMs = 1_700_000_500_000;
    const svixTimestamp = "1700000500";
    const svixSignature = signSvix(svixId, svixTimestamp, rawBody, rawKeyBytes);

    await expect(
      verifyClerkSignature(rawBody, "", svixTimestamp, svixSignature, whsecSecret, nowMs)
    ).resolves.toBe(false);
    await expect(
      verifyClerkSignature(rawBody, svixId, "", svixSignature, whsecSecret, nowMs)
    ).resolves.toBe(false);
    await expect(
      verifyClerkSignature(rawBody, svixId, svixTimestamp, "", whsecSecret, nowMs)
    ).resolves.toBe(false);
    await expect(
      verifyClerkSignature(rawBody, svixId, svixTimestamp, svixSignature, "", nowMs)
    ).resolves.toBe(false);
  });

  it("returns false when timestamp is outside the 300s window", async () => {
    const nowMs = 1_700_000_500_000;
    const nowSec = Math.floor(nowMs / 1000);

    const oldTs = String(nowSec - 301);
    const oldSig = signSvix(svixId, oldTs, rawBody, rawKeyBytes);
    await expect(
      verifyClerkSignature(rawBody, svixId, oldTs, oldSig, whsecSecret, nowMs)
    ).resolves.toBe(false);

    const futureTs = String(nowSec + 301);
    const futureSig = signSvix(svixId, futureTs, rawBody, rawKeyBytes);
    await expect(
      verifyClerkSignature(rawBody, svixId, futureTs, futureSig, whsecSecret, nowMs)
    ).resolves.toBe(false);

    await expect(
      verifyClerkSignature(rawBody, svixId, "bad-ts", oldSig, whsecSecret, nowMs)
    ).resolves.toBe(false);
  });

  it("returns false when no signature matches", async () => {
    const nowMs = 1_700_000_500_000;
    const svixTimestamp = "1700000500";
    const svixSignature = signSvix(svixId, svixTimestamp, rawBody, rawKeyBytes);

    await expect(
      verifyClerkSignature(
        `${rawBody}tampered`,
        svixId,
        svixTimestamp,
        svixSignature,
        whsecSecret,
        nowMs
      )
    ).resolves.toBe(false);

    await expect(
      verifyClerkSignature(
        rawBody,
        svixId,
        svixTimestamp,
        "v1,notmatching==",
        whsecSecret,
        nowMs
      )
    ).resolves.toBe(false);

    await expect(
      verifyClerkSignature(
        rawBody,
        svixId,
        svixTimestamp,
        svixSignature.replace("v1,", "v2,"),
        whsecSecret,
        nowMs
      )
    ).resolves.toBe(false);
  });
});
