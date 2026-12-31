import { describe, expect, it } from "vitest";
import { buildScoreCardFilename, wrapTextLines } from "@/lib/share-card";

describe("@/lib/share-card", () => {
  it("formats score card PNG filenames and clamps scores into 0..10", () => {
    expect(buildScoreCardFilename(2)).toBe("check-my-opener-2-of-10.png");
    expect(buildScoreCardFilename(9)).toBe("check-my-opener-9-of-10.png");
    expect(buildScoreCardFilename(-4)).toBe("check-my-opener-0-of-10.png");
    expect(buildScoreCardFilename(14)).toBe("check-my-opener-10-of-10.png");
  });

  it("word-wraps lines within character budget and truncates overflow with an ellipsis", () => {
    expect(wrapTextLines("   ", 40, 3)).toEqual([]);
    expect(wrapTextLines("Hey, how are you?", 40, 3)).toEqual([
      "Hey, how are you?",
    ]);

    const wrapped = wrapTextLines(
      "Serious Sunday stakes, loser of Rainbow Road makes the pancakes and buys iced coffee.",
      28,
      2
    );
    expect(wrapped).toHaveLength(2);
    expect(wrapped[0]!.length).toBeLessThanOrEqual(28);
    expect(wrapped[1]!.endsWith("…")).toBe(true);
    expect(wrapped[1]!.length).toBeLessThanOrEqual(28);

    const longToken = wrapTextLines("supercalifragilisticexpialidocious", 12, 1);
    expect(longToken).toEqual(["supercalifr…"]);
  });
});
