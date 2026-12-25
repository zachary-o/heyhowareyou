import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { MAX_OPENER_LENGTH, MIN_PUBLIC_SCORE } from "@/consts";

describe("0003_seed_top_openers.sql migration integrity", () => {
  const sqlPath = path.resolve(
    import.meta.dirname,
    "../../../supabase/migrations/0003_seed_top_openers.sql"
  );
  const sql = fs.readFileSync(sqlPath, "utf8");

  it("creates system_curated author idempotently and seeds all 29 approved universal openers", () => {
    expect(sql).toContain("insert into public.users (id, credits, is_premium)");
    expect(sql).toContain("'system_curated'");
    expect(sql).toContain("on conflict (id) do nothing");

    const tupleRegex =
      /\(\s*'(00000000-0000-4000-8000-[0-9a-f]{12})'::uuid,\s*'((?:[^']|'')+)',\s*(\d+),\s*'((?:[^']|'')+)',\s*interval '[^']+'\s*\)/g;
    const matches = [...sql.matchAll(tupleRegex)];

    expect(matches).toHaveLength(29);

    const seenIds = new Set<string>();
    const seenTexts = new Set<string>();

    for (const match of matches) {
      const id = match[1]!;
      const text = match[2]!.replace(/''/g, "'");
      const score = Number.parseInt(match[3]!, 10);
      const feedback = match[4]!.replace(/''/g, "'");

      expect(seenIds.has(id)).toBe(false);
      seenIds.add(id);

      expect(seenTexts.has(text.toLowerCase())).toBe(false);
      seenTexts.add(text.toLowerCase());

      expect(text.length).toBeGreaterThan(20);
      expect(text.length).toBeLessThanOrEqual(MAX_OPENER_LENGTH);
      expect(text).not.toMatch(/\[|\]/);

      expect(score).toBeGreaterThanOrEqual(MIN_PUBLIC_SCORE);
      expect(score).toBeLessThanOrEqual(10);
      expect(feedback.length).toBeGreaterThan(15);
    }
  });
});
