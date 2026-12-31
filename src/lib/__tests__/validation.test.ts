import { describe, expect, it } from "vitest";
import {
  ALLOWED_IMAGE_MIMES,
  DATING_APPS,
  MAX_FEEDBACK_LENGTH,
  MAX_OPENER_LENGTH,
  MAX_SAVED_SEARCH_LENGTH,
  MAX_SCREENSHOT_BASE64_LENGTH,
  MAX_SCREENSHOTS,
  MAX_TOTAL_SCREENSHOTS_BASE64_LENGTH,
  MIN_PUBLIC_SCORE,
} from "@/consts";
import {
  escapeIlikePattern,
  extractJsonString,
  parseGenerateResult,
  parseImproveResult,
  parseRateResult,
  parseSavedSearchParams,
  sanitizeOpenerDashes,
  validateBookmarkRequest,
  validateDeleteOpenerRequest,
  validateGenerateRequest,
  validateImproveRequest,
  validatePatchOpenerRequest,
  validateRateRequest,
  validateSaveRequest,
} from "@/lib/validation";

const VALID_BASE64 = "SGVsbG8gd29ybGQ="; // "Hello world"
const VALID_UUID = "550e8400-e29b-41d4-a716-446655440000";

describe("validateRateRequest", () => {
  it("accepts a minimal opener, trims it, and defaults mode to 'basic' and screenshots to []", () => {
    const res = validateRateRequest({ opener: "  Hey, nice dog!  " });
    expect(res).toEqual({
      ok: true,
      data: {
        opener: "Hey, nice dog!",
        mode: "basic",
        app: undefined,
        screenshots: [],
      },
    });
  });

  it("accepts full mode with valid app and up to MAX_SCREENSHOTS allowed images", () => {
    for (const app of DATING_APPS) {
      const res = validateRateRequest({
        opener: "a".repeat(MAX_OPENER_LENGTH),
        mode: "full",
        app,
        screenshots: ALLOWED_IMAGE_MIMES.map((mimeType) => ({
          data: VALID_BASE64,
          mimeType,
        })),
      });
      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.data.mode).toBe("full");
        expect(res.data.app).toBe(app);
        expect(res.data.screenshots).toHaveLength(MAX_SCREENSHOTS);
      }
    }
  });

  it("rejects missing, empty, non-string, or >500 char opener with 400", () => {
    for (const body of [
      null,
      "invalid",
      {},
      { opener: "" },
      { opener: "   " },
      { opener: 123 },
      { opener: "a".repeat(MAX_OPENER_LENGTH + 1) },
    ]) {
      const res = validateRateRequest(body);
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.status).toBe(400);
        expect(res.error.length).toBeGreaterThan(0);
      }
    }
  });

  it("rejects invalid mode or invalid app with 400", () => {
    const badMode = validateRateRequest({ opener: "Hi", mode: "pro" });
    expect(badMode.ok).toBe(false);
    if (!badMode.ok) expect(badMode.status).toBe(400);

    const badApp = validateRateRequest({
      opener: "Hi",
      mode: "full",
      app: "Grindr",
    });
    expect(badApp.ok).toBe(false);
    if (!badApp.ok) expect(badApp.status).toBe(400);
  });

  it("rejects screenshots in 'basic' mode with 400", () => {
    const res = validateRateRequest({
      opener: "Hi",
      mode: "basic",
      screenshots: [{ data: VALID_BASE64, mimeType: "image/jpeg" }],
    });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.status).toBe(400);
  });

  it("rejects > 3 screenshots, invalid mimeType, or invalid/empty base64 data with 400", () => {
    const tooMany = validateRateRequest({
      opener: "Hi",
      mode: "full",
      screenshots: Array.from({ length: MAX_SCREENSHOTS + 1 }, () => ({
        data: VALID_BASE64,
        mimeType: "image/png",
      })),
    });
    expect(tooMany.ok).toBe(false);
    if (!tooMany.ok) expect(tooMany.status).toBe(400);

    const badMime = validateRateRequest({
      opener: "Hi",
      mode: "full",
      screenshots: [{ data: VALID_BASE64, mimeType: "image/gif" }],
    });
    expect(badMime.ok).toBe(false);
    if (!badMime.ok) expect(badMime.status).toBe(400);

    const emptyData = validateRateRequest({
      opener: "Hi",
      mode: "full",
      screenshots: [{ data: "", mimeType: "image/jpeg" }],
    });
    expect(emptyData.ok).toBe(false);
    if (!emptyData.ok) expect(emptyData.status).toBe(400);

    const invalidBase64 = validateRateRequest({
      opener: "Hi",
      mode: "full",
      screenshots: [{ data: "not!valid@base64###", mimeType: "image/jpeg" }],
    });
    expect(invalidBase64.ok).toBe(false);
    if (!invalidBase64.ok) expect(invalidBase64.status).toBe(400);
  });

  it("returns 413 when a single screenshot or total screenshots exceed size limits", () => {
    const singleTooLarge = validateRateRequest({
      opener: "Hi",
      mode: "full",
      screenshots: [
        {
          data: "A".repeat(MAX_SCREENSHOT_BASE64_LENGTH + 4),
          mimeType: "image/jpeg",
        },
      ],
    });
    expect(singleTooLarge.ok).toBe(false);
    if (!singleTooLarge.ok) expect(singleTooLarge.status).toBe(413);

    // 3 screenshots of 1,600,000 chars each = 4,800,000 > MAX_TOTAL_SCREENSHOTS_BASE64_LENGTH (4,500,000)
    const perFileValid = "A".repeat(1_600_000);
    expect(perFileValid.length).toBeLessThanOrEqual(MAX_SCREENSHOT_BASE64_LENGTH);
    expect(perFileValid.length * 3).toBeGreaterThan(
      MAX_TOTAL_SCREENSHOTS_BASE64_LENGTH
    );

    const totalTooLarge = validateRateRequest({
      opener: "Hi",
      mode: "full",
      screenshots: [
        { data: perFileValid, mimeType: "image/jpeg" },
        { data: perFileValid, mimeType: "image/png" },
        { data: perFileValid, mimeType: "image/webp" },
      ],
    });
    expect(totalTooLarge.ok).toBe(false);
    if (!totalTooLarge.ok) expect(totalTooLarge.status).toBe(413);
  });
});

describe("validateImproveRequest", () => {
  it("accepts valid opener, feedback, optional app, and optional screenshots", () => {
    const res = validateImproveRequest({
      opener: "  Hey there  ",
      feedback: "  Too generic  ",
      app: "Hinge",
      screenshots: [{ data: VALID_BASE64, mimeType: "image/webp" }],
    });

    expect(res).toEqual({
      ok: true,
      data: {
        opener: "Hey there",
        feedback: "Too generic",
        app: "Hinge",
        screenshots: [{ data: VALID_BASE64, mimeType: "image/webp" }],
      },
    });
  });

  it("defaults screenshots to [] when omitted", () => {
    const res = validateImproveRequest({
      opener: "Hey there",
      feedback: "Needs more personality",
    });

    expect(res).toEqual({
      ok: true,
      data: {
        opener: "Hey there",
        feedback: "Needs more personality",
        app: undefined,
        screenshots: [],
      },
    });
  });

  it("rejects missing, empty, or over-length opener or feedback with 400", () => {
    for (const body of [
      null,
      { opener: "", feedback: "Good" },
      { opener: "a".repeat(MAX_OPENER_LENGTH + 1), feedback: "Good" },
      { opener: "Hey", feedback: "" },
      { opener: "Hey", feedback: "   " },
      { opener: "Hey", feedback: "f".repeat(MAX_FEEDBACK_LENGTH + 1) },
      { opener: "Hey", feedback: "Good", app: "InvalidApp" },
    ]) {
      const res = validateImproveRequest(body);
      expect(res.ok).toBe(false);
      if (!res.ok) expect(res.status).toBe(400);
    }
  });

  it("enforces screenshot count/mime/base64 (400) and size limits (413)", () => {
    const tooMany = validateImproveRequest({
      opener: "Hey",
      feedback: "Needs work",
      screenshots: Array.from({ length: MAX_SCREENSHOTS + 1 }, () => ({
        data: VALID_BASE64,
        mimeType: "image/jpeg",
      })),
    });
    expect(tooMany.ok).toBe(false);
    if (!tooMany.ok) expect(tooMany.status).toBe(400);

    const badMime = validateImproveRequest({
      opener: "Hey",
      feedback: "Needs work",
      screenshots: [{ data: VALID_BASE64, mimeType: "image/svg+xml" }],
    });
    expect(badMime.ok).toBe(false);
    if (!badMime.ok) expect(badMime.status).toBe(400);

    const tooLarge = validateImproveRequest({
      opener: "Hey",
      feedback: "Needs work",
      screenshots: [
        {
          data: "A".repeat(MAX_SCREENSHOT_BASE64_LENGTH + 4),
          mimeType: "image/png",
        },
      ],
    });
    expect(tooLarge.ok).toBe(false);
    if (!tooLarge.ok) expect(tooLarge.status).toBe(413);
  });
});

describe("validateSaveRequest", () => {
  it("accepts valid opener, integer score in MIN_PUBLIC_SCORE..10, feedback, and ratingToken", () => {
    for (const score of [MIN_PUBLIC_SCORE, 8, 10]) {
      const res = validateSaveRequest({
        opener: "  Great opener  ",
        score,
        feedback: "  Nice hook  ",
        ratingToken: "token.sig",
      });
      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.data).toEqual({
          opener: "Great opener",
          score,
          feedback: "Nice hook",
          ratingToken: "token.sig",
        });
      }
    }
  });

  it("rejects score < MIN_PUBLIC_SCORE, > 10, non-integer, or non-number with 400", () => {
    for (const score of [MIN_PUBLIC_SCORE - 1, 0, -1, 11, 7.5, "8", NaN, null]) {
      const res = validateSaveRequest({
        opener: "Great opener",
        score,
        feedback: "Nice hook",
        ratingToken: "token.sig",
      });
      expect(res.ok).toBe(false);
      if (!res.ok) expect(res.status).toBe(400);
    }
  });

  it("rejects invalid opener, feedback, or missing/empty ratingToken with 400", () => {
    for (const body of [
      null,
      { opener: "", score: 8, feedback: "Good", ratingToken: "tok" },
      {
        opener: "a".repeat(MAX_OPENER_LENGTH + 1),
        score: 8,
        feedback: "Good",
        ratingToken: "tok",
      },
      { opener: "Hi", score: 8, feedback: "", ratingToken: "tok" },
      {
        opener: "Hi",
        score: 8,
        feedback: "f".repeat(MAX_FEEDBACK_LENGTH + 1),
        ratingToken: "tok",
      },
      { opener: "Hi", score: 8, feedback: "Good", ratingToken: "" },
      { opener: "Hi", score: 8, feedback: "Good", ratingToken: "   " },
      { opener: "Hi", score: 8, feedback: "Good" },
    ]) {
      const res = validateSaveRequest(body);
      expect(res.ok).toBe(false);
      if (!res.ok) expect(res.status).toBe(400);
    }
  });
});

describe("validatePatchOpenerRequest", () => {
  it("accepts a valid UUID id and boolean is_public", () => {
    expect(
      validatePatchOpenerRequest({ id: VALID_UUID, is_public: true })
    ).toEqual({
      ok: true,
      data: { id: VALID_UUID, is_public: true },
    });

    expect(
      validatePatchOpenerRequest({ id: VALID_UUID, is_public: false })
    ).toEqual({
      ok: true,
      data: { id: VALID_UUID, is_public: false },
    });
  });

  it("rejects invalid UUID or non-boolean is_public with 400", () => {
    for (const body of [
      null,
      {},
      { id: "not-a-uuid", is_public: true },
      { id: "", is_public: true },
      { id: VALID_UUID, is_public: "true" },
      { id: VALID_UUID, is_public: 1 },
      { id: VALID_UUID },
    ]) {
      const res = validatePatchOpenerRequest(body);
      expect(res.ok).toBe(false);
      if (!res.ok) expect(res.status).toBe(400);
    }
  });
});

describe("validateBookmarkRequest", () => {
  it("accepts a valid UUID opener_id", () => {
    expect(validateBookmarkRequest({ opener_id: VALID_UUID })).toEqual({
      ok: true,
      data: { opener_id: VALID_UUID },
    });
  });

  it("rejects missing or invalid opener_id with 400", () => {
    for (const body of [
      null,
      {},
      { opener_id: "" },
      { opener_id: "12345" },
      { opener_id: 123 },
    ]) {
      const res = validateBookmarkRequest(body);
      expect(res.ok).toBe(false);
      if (!res.ok) expect(res.status).toBe(400);
    }
  });
});

describe("extractJsonString & parseRateResult", () => {
  it("extracts JSON from plain text, markdown json fences, and surrounding prose", () => {
    const rawJson = '{"score":8,"verdict":"Solid","feedback":"Good hook."}';
    expect(JSON.parse(extractJsonString(rawJson))).toEqual({
      score: 8,
      verdict: "Solid",
      feedback: "Good hook.",
    });

    const fenced = "Here is the evaluation:\n```json\n" + rawJson + "\n```\nHope that helps!";
    expect(JSON.parse(extractJsonString(fenced))).toEqual({
      score: 8,
      verdict: "Solid",
      feedback: "Good hook.",
    });
  });

  it("parses valid rate results including score 0 for Invalid non-opener inputs", () => {
    expect(
      parseRateResult(
        '```json\n{"score": 0, "verdict": "Invalid", "feedback": "Not an opener."}\n```'
      )
    ).toEqual({
      score: 0,
      verdict: "Invalid",
      feedback: "Not an opener.",
    });

    expect(
      parseRateResult(
        'Sure! {"score": 10, "verdict": "  Elite  ", "feedback": "  Very clever.  "} Done.'
      )
    ).toEqual({
      score: 10,
      verdict: "Elite",
      feedback: "Very clever.",
    });
  });

  it("throws when score is out of 0..10 range or non-integer", () => {
    expect(() =>
      parseRateResult('{"score": -1, "verdict": "Bad", "feedback": "Nope"}')
    ).toThrow();
    expect(() =>
      parseRateResult('{"score": 11, "verdict": "Wow", "feedback": "Too high"}')
    ).toThrow();
    expect(() =>
      parseRateResult('{"score": 7.5, "verdict": "Mid", "feedback": "Float"}')
    ).toThrow();
  });

  it("throws when verdict/feedback are missing or empty, or JSON is unparseable", () => {
    expect(() =>
      parseRateResult('{"score": 7, "verdict": "", "feedback": "Ok"}')
    ).toThrow();
    expect(() =>
      parseRateResult('{"score": 7, "verdict": "Ok", "feedback": "   "}')
    ).toThrow();
    expect(() => parseRateResult('{"score": 7}')).toThrow();
    expect(() => parseRateResult("not json at all")).toThrow();
  });
});

describe("parseImproveResult", () => {
  it("parses structured variant objects, clamps scores into 7..10, and caps at 3 variants", () => {
    const fenced = [
      "Here are improved options:",
      "```json",
      JSON.stringify({
        variants: [
          {
            text: "  Variant one  ",
            score: 9,
            feedback: "  Playful win-win bet.  ",
          },
          {
            text: " Variant two ",
            score: 5,
            feedback: "Clamped up to 7 minimum.",
          },
          {
            text: "Variant three",
            score: 12,
            feedback: "   ",
          },
          {
            text: "Variant four",
            score: 8,
            feedback: "Ignored 4th item",
          },
        ],
      }),
      "```",
    ].join("\n");

    expect(parseImproveResult(fenced)).toEqual({
      variants: ["Variant one", "Variant two", "Variant three"],
      items: [
        {
          text: "Variant one",
          score: 9,
          feedback: "Playful win-win bet.",
        },
        {
          text: "Variant two",
          score: 7,
          feedback: "Clamped up to 7 minimum.",
        },
        {
          text: "Variant three",
          score: 10,
          feedback: "AI-improved opener tailored from your draft.",
        },
      ],
    });
  });

  it("supports plain string array fallback inside markdown fences", () => {
    const fenced = [
      "```json",
      JSON.stringify({
        variants: ["  Variant one  ", " Variant two "],
      }),
      "```",
    ].join("\n");

    expect(parseImproveResult(fenced)).toEqual({
      variants: ["Variant one", "Variant two"],
      items: [
        {
          text: "Variant one",
          score: 8,
          feedback: "AI-improved opener tailored from your draft.",
        },
        {
          text: "Variant two",
          score: 8,
          feedback: "AI-improved opener tailored from your draft.",
        },
      ],
    });
  });

  it("strips LLM em-dashes, en-dashes, horizontal bars, and double hyphens from variant text while preserving normal single hyphens", () => {
    expect(
      sanitizeOpenerDashes(
        "Bold take — are you always this adventurous, or just on weekends?"
      )
    ).toBe("Bold take, are you always this adventurous, or just on weekends?");
    expect(
      sanitizeOpenerDashes("Fair warning—I only swiped for your golden retriever")
    ).toBe("Fair warning, I only swiped for your golden retriever");
    expect(
      sanitizeOpenerDashes(
        "Your dog — easily the real CEO here — looks hard to impress"
      )
    ).toBe("Your dog, easily the real CEO here, looks hard to impress");
    expect(
      sanitizeOpenerDashes(
        "Win-win bet -- 7–8 pm Thursday or low-pressure coffee Saturday?"
      )
    ).toBe("Win-win bet, 7-8 pm Thursday or low-pressure coffee Saturday?");

    const parsed = parseImproveResult(
      JSON.stringify({
        variants: [
          {
            text: "Wait — is that Kyoto in your third photo?",
            score: 9,
            feedback: "Specific hook — works well.",
          },
          "Quick check—coffee snob or chaos iced-latte person?",
        ],
      })
    );

    expect(parsed.variants).toEqual([
      "Wait, is that Kyoto in your third photo?",
      "Quick check, coffee snob or chaos iced-latte person?",
    ]);
    expect(parsed.items?.map((item) => item.text)).toEqual(parsed.variants);
  });

  it("throws on empty array, non-array variants, or unparseable input", () => {
    expect(() => parseImproveResult('{"variants": []}')).toThrow();
    expect(() => parseImproveResult('{"variants": ["   ", ""]}')).toThrow();
    expect(() => parseImproveResult('{"variants": [" — ", "--"]}')).toThrow();
    expect(() => parseImproveResult('{"variants": [{"text": "   "}]}')).toThrow();
    expect(() => parseImproveResult('{"variants": "not-an-array"}')).toThrow();
    expect(() => parseImproveResult("{}")).toThrow();
    expect(() => parseImproveResult("invalid json")).toThrow();
  });
});

describe("parseSavedSearchParams", () => {
  it("returns default query params when given an empty object", () => {
    expect(parseSavedSearchParams({})).toEqual({
      tab: "my",
      q: "",
      sort: "newest",
      page: 1,
    });
  });

  it("accepts valid tab values ('my', 'ai', 'bookmarked') and falls back to 'my' for unknown values", () => {
    expect(parseSavedSearchParams({ tab: "my" }).tab).toBe("my");
    expect(parseSavedSearchParams({ tab: "ai" }).tab).toBe("ai");
    expect(parseSavedSearchParams({ tab: "bookmarked" }).tab).toBe("bookmarked");

    for (const invalidTab of ["", "all", "explore", "AI", "BOOKMARKED", "invalid"]) {
      expect(parseSavedSearchParams({ tab: invalidTab }).tab).toBe("my");
    }
  });

  it("accepts all valid sort values and falls back to 'newest' for invalid values", () => {
    for (const sort of ["newest", "oldest", "score_desc", "score_asc"] as const) {
      expect(parseSavedSearchParams({ sort }).sort).toBe(sort);
    }

    for (const invalidSort of ["", "popular", "SCORE_DESC", "asc", "invalid"]) {
      expect(parseSavedSearchParams({ sort: invalidSort }).sort).toBe("newest");
    }
  });

  it("trims search query, preserves casing, and caps length at MAX_SAVED_SEARCH_LENGTH", () => {
    expect(parseSavedSearchParams({ q: "  Hey Dog!  " }).q).toBe("Hey Dog!");
    expect(parseSavedSearchParams({ q: "   " }).q).toBe("");

    const paddedMax = `  ${"A".repeat(MAX_SAVED_SEARCH_LENGTH)}  `;
    expect(parseSavedSearchParams({ q: paddedMax }).q).toBe(
      "A".repeat(MAX_SAVED_SEARCH_LENGTH)
    );

    const overMax = "x".repeat(MAX_SAVED_SEARCH_LENGTH + 25);
    const parsedOverMax = parseSavedSearchParams({ q: overMax }).q;
    expect(parsedOverMax).toHaveLength(MAX_SAVED_SEARCH_LENGTH);
    expect(parsedOverMax).toBe("x".repeat(MAX_SAVED_SEARCH_LENGTH));
  });

  it("parses positive integer page strings and clamps invalid values to safe positive integers >= 1", () => {
    expect(parseSavedSearchParams({ page: "1" }).page).toBe(1);
    expect(parseSavedSearchParams({ page: "2" }).page).toBe(2);
    expect(parseSavedSearchParams({ page: "15" }).page).toBe(15);

    for (const invalidPage of ["0", "-3", "-1", "abc", "", "   ", "NaN"]) {
      expect(parseSavedSearchParams({ page: invalidPage }).page).toBe(1);
    }

    const decimalPage = parseSavedSearchParams({ page: "2.9" }).page;
    expect(Number.isInteger(decimalPage)).toBe(true);
    expect(decimalPage).toBeGreaterThanOrEqual(1);
    expect([1, 2]).toContain(decimalPage);
  });
});

describe("escapeIlikePattern", () => {
  it("escapes backslash, percent, and underscore while leaving normal text untouched", () => {
    expect(escapeIlikePattern("")).toBe("");
    expect(escapeIlikePattern("Hey, nice dog!")).toBe("Hey, nice dog!");
    expect(escapeIlikePattern("100%")).toBe("100\\%");
    expect(escapeIlikePattern("snake_case")).toBe("snake\\_case");
    expect(escapeIlikePattern("back\\slash")).toBe("back\\\\slash");
    expect(escapeIlikePattern("50%_off\\deal")).toBe("50\\%\\_off\\\\deal");
  });
});

describe("validateDeleteOpenerRequest", () => {
  it("accepts an object with a valid UUID id", () => {
    expect(validateDeleteOpenerRequest({ id: VALID_UUID })).toEqual({
      ok: true,
      data: { id: VALID_UUID },
    });
  });

  it("rejects non-object bodies, missing id, non-string id, empty id, or invalid UUID", () => {
    for (const body of [
      null,
      undefined,
      "str",
      123,
      [],
      [VALID_UUID],
      {},
      { id: 123 },
      { id: null },
      { id: "" },
      { id: "   " },
      { id: "not-a-uuid" },
      { id: "550e8400-e29b-41d4-a716-44665544000" },
    ]) {
      const res = validateDeleteOpenerRequest(body);
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.status).toBe(400);
        expect(res.error.length).toBeGreaterThan(0);
      }
    }
  });
});

describe("validateGenerateRequest & parseGenerateResult", () => {
  it("requires 1..MAX_SCREENSHOTS screenshots and validates optional app", () => {
    const okRes = validateGenerateRequest({
      app: "Bumble",
      screenshots: [{ data: VALID_BASE64, mimeType: "image/png" }],
    });
    expect(okRes).toEqual({
      ok: true,
      data: {
        app: "Bumble",
        screenshots: [{ data: VALID_BASE64, mimeType: "image/png" }],
      },
    });

    for (const invalid of [
      null,
      {},
      { screenshots: [] },
      { app: "FakeApp", screenshots: [{ data: VALID_BASE64, mimeType: "image/png" }] },
    ]) {
      const bad = validateGenerateRequest(invalid);
      expect(bad.ok).toBe(false);
      if (!bad.ok) expect(bad.status).toBe(400);
    }
  });

  it("parses both invalidScreenshot rejections and valid dash-sanitized opener variants", () => {
    const rejected = parseGenerateResult(
      '{"invalidScreenshot": true, "feedback": "That is a desktop screenshot.", "variants": []}'
    );
    expect(rejected).toEqual({
      invalidScreenshot: true,
      feedback: "That is a desktop screenshot.",
      variants: [],
      items: [],
    });

    const generated = parseGenerateResult(
      JSON.stringify({
        invalidScreenshot: false,
        variants: [
          {
            text: "Quick bet — loser of Mario Kart buys the iced matcha",
            score: 9,
            feedback: "Hooks into two profile details.",
          },
        ],
      })
    );
    expect(generated.invalidScreenshot).toBe(false);
    expect(generated.items[0]?.text).toBe(
      "Quick bet, loser of Mario Kart buys the iced matcha"
    );
  });
});
