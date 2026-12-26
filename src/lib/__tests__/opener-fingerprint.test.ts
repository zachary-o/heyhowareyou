import fs from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { OPENER_FINGERPRINT_TTL_SECONDS } from "@/consts";
import {
  type FingerprintRedisClient,
  areOpenersNearDuplicates,
  computeOpenerFingerprint,
  computeOpenerSimilarity,
  getRestrictedOpenerFingerprint,
  normalizeOpenerText,
  recordRestrictedOpenerFingerprint,
  recordRestrictedOpenerFingerprints,
} from "@/lib/opener-fingerprint";

function createInMemoryRedis(): {
  client: FingerprintRedisClient;
  store: Map<string, { value: string; ex?: number }>;
} {
  const store = new Map<string, { value: string; ex?: number }>();
  const client: FingerprintRedisClient = {
    get: async (key) => store.get(key)?.value ?? null,
    set: async (key, value, opts) => {
      store.set(key, { value, ex: opts?.ex });
      return "OK";
    },
  };
  return { client, store };
}

describe("normalizeOpenerText & computeOpenerFingerprint", () => {
  it("normalizes casing, apostrophes, punctuation, emojis, and extra whitespace identically", async () => {
    const a = "Your dog clearly runs the household. What's the boss's name?";
    const b = "  YOUR dog clearly runs the household!! 🔥😄 Whats the bosss name?! ";

    expect(normalizeOpenerText(a)).toBe(
      "your dog clearly runs the household whats the bosss name"
    );
    expect(normalizeOpenerText(b)).toBe(normalizeOpenerText(a));

    const hashA = await computeOpenerFingerprint(a);
    const hashB = await computeOpenerFingerprint(b);
    expect(hashA).toMatch(/^[0-9a-f]{64}$/);
    expect(hashA).toBe(hashB);
  });

  it("returns null fingerprint for very short strings to avoid greeting collisions", async () => {
    await expect(computeOpenerFingerprint("Hey!")).resolves.toBeNull();
    await expect(computeOpenerFingerprint("🔥🔥🔥")).resolves.toBeNull();
  });
});

describe("computeOpenerSimilarity & areOpenersNearDuplicates", () => {
  it("detects cosmetic 1-2 word edits as near-duplicates (>= 0.85)", () => {
    const original =
      "Quick deal: you tell me two truths and a lie, and if I spot the lie, first round is on you.";
    const tweaked =
      "Quick deal: you tell me two truths and a lie, and if I spot the lie, coffee is on you!";

    expect(computeOpenerSimilarity(original, tweaked)).toBeGreaterThanOrEqual(
      0.85
    );
    expect(areOpenersNearDuplicates(original, tweaked)).toBe(true);
  });

  it("does not flag distinct openers that merely share a topic or common phrasing", () => {
    const first =
      "Be honest — are you an 'up early getting life together' person or a 'three snoozes minimum' person?";
    const second =
      "Be honest — are you a 'window seat for the view' person or an 'aisle seat for easy escape' person?";

    expect(computeOpenerSimilarity(first, second)).toBeLessThan(0.6);
    expect(areOpenersNearDuplicates(first, second)).toBe(false);
  });
});

describe("Redis restricted opener fingerprints", () => {
  it("records AI and screenshot fingerprints with 30-day TTL and matches normalized copy-pastes", async () => {
    const { client, store } = createInMemoryRedis();
    const aiLine =
      "If I guess how many tattoos you have, we go to dinner. If I'm wrong, coffee is on me.";

    await recordRestrictedOpenerFingerprints([aiLine], "ai", { client });
    expect(store.size).toBe(1);
    const entry = [...store.values()][0];
    expect(entry?.value).toBe("ai");
    expect(entry?.ex).toBe(OPENER_FINGERPRINT_TTL_SECONDS);

    // Copy-pasted with altered punctuation and emoji
    const pasted =
      "if i guess how many tattoos you have we go to dinner!! if im wrong, coffee is on me 😄";
    await expect(
      getRestrictedOpenerFingerprint(pasted, { client })
    ).resolves.toBe("ai");

    // Screenshot fingerprint must never downgrade an existing AI classification
    await recordRestrictedOpenerFingerprint(pasted, "screenshot", { client });
    await expect(
      getRestrictedOpenerFingerprint(aiLine, { client })
    ).resolves.toBe("ai");
  });

  it("fails open safely when Redis is unconfigured or throws an error", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const brokenClient: FingerprintRedisClient = {
      get: async () => {
        throw new Error("Redis connection reset");
      },
      set: async () => {
        throw new Error("Redis connection reset");
      },
    };

    const sample = "Quick vibe check: spontaneous plans or calendar invite?";
    await expect(
      getRestrictedOpenerFingerprint(sample, { client: null })
    ).resolves.toBeNull();
    await expect(
      recordRestrictedOpenerFingerprint(sample, "ai", { client: brokenClient })
    ).resolves.toBeUndefined();
    await expect(
      getRestrictedOpenerFingerprint(sample, { client: brokenClient })
    ).resolves.toBeNull();

    warnSpy.mockRestore();
  });
});

describe("0004_opener_source_and_publish_rules.sql migration integrity", () => {
  const sqlPath = path.resolve(
    import.meta.dirname,
    "../../../supabase/migrations/0004_opener_source_and_publish_rules.sql"
  );
  const sql = fs.readFileSync(sqlPath, "utf8");

  it("adds source, has_screenshots, normalized_text, eligibility constraints, and unique public index idempotently", () => {
    expect(sql).toContain("add column if not exists source text not null default 'user'");
    expect(sql).toContain("add column if not exists has_screenshots boolean not null default false");
    expect(sql).toContain("add column if not exists normalized_text text not null default ''");
    expect(sql).toContain("openers_source_check");
    expect(sql).toContain("openers_public_eligibility_check");
    expect(sql).toContain("idx_openers_unique_public_normalized");
    expect(sql).toContain("idx_openers_user_source_created");
  });
});
