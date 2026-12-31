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
import type {
  AllowedImageMime,
  DatingApp,
  DeleteOpenerRequest,
  GenerateResponse,
  ImprovedVariantItem,
  ImproveResponse,
  RatingMode,
  SavedQueryParams,
  SavedSort,
  SavedTab,
  ScreenshotPayload,
} from "@/types";

export type ValidationSuccess<T> = { ok: true; data: T };
export type ValidationFailure = { ok: false; error: string; status: 400 | 413 };
export type ValidationResult<T> = ValidationSuccess<T> | ValidationFailure;

export type RateRequest = {
  opener: string;
  mode: RatingMode;
  app: DatingApp | undefined;
  screenshots: ScreenshotPayload[];
};

export type ImproveRequest = {
  opener: string;
  feedback: string;
  app: DatingApp | undefined;
  screenshots: ScreenshotPayload[];
};

export type GenerateRequest = {
  app: DatingApp | undefined;
  screenshots: ScreenshotPayload[];
};

export type SaveRequest = {
  opener: string;
  score: number;
  feedback: string;
  ratingToken: string;
};

export type PatchOpenerRequest = {
  id: string;
  is_public: boolean;
};

export type BookmarkRequest = {
  opener_id: string;
};

export type ParsedRateResult = {
  score: number;
  verdict: string;
  feedback: string;
};

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BASE64_REGEX = /^[A-Za-z0-9+/]+={0,2}$/;
const SAVED_SORTS: readonly SavedSort[] = [
  "newest",
  "oldest",
  "score_desc",
  "score_asc",
];

function fail(error: string, status: 400 | 413 = 400): ValidationFailure {
  return { ok: false, error, status };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validateBodyUuidField(
  body: unknown,
  field: string,
  errorMessage: string
): ValidationResult<{ record: Record<string, unknown>; uuid: string }> {
  if (!isRecord(body)) {
    return fail("Invalid request body");
  }

  const uuid = body[field];
  if (typeof uuid !== "string" || !UUID_REGEX.test(uuid)) {
    return fail(errorMessage);
  }

  return { ok: true, data: { record: body, uuid } };
}

function validateTrimmedText(
  value: unknown,
  fieldName: string,
  maxLength: number
): ValidationResult<string> {
  if (typeof value !== "string") {
    return fail(`${fieldName} must be a string`);
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return fail(`${fieldName} is required`);
  }
  if (trimmed.length > maxLength) {
    return fail(`${fieldName} must be at most ${maxLength} characters`);
  }
  return { ok: true, data: trimmed };
}

function validateOptionalApp(
  value: unknown
): ValidationResult<DatingApp | undefined> {
  if (value === undefined) {
    return { ok: true, data: undefined };
  }
  if (
    typeof value !== "string" ||
    !DATING_APPS.includes(value as DatingApp)
  ) {
    return fail("Invalid dating app");
  }
  return { ok: true, data: value as DatingApp };
}

function validateScreenshots(
  value: unknown
): ValidationResult<ScreenshotPayload[]> {
  if (value === undefined) {
    return { ok: true, data: [] };
  }
  if (!Array.isArray(value)) {
    return fail("screenshots must be an array");
  }
  if (value.length > MAX_SCREENSHOTS) {
    return fail(`At most ${MAX_SCREENSHOTS} screenshots are allowed`);
  }

  let totalLength = 0;
  const screenshots: ScreenshotPayload[] = [];

  for (const item of value) {
    if (!isRecord(item)) {
      return fail("Each screenshot must be an object");
    }

    const { data, mimeType } = item;
    if (
      typeof mimeType !== "string" ||
      !ALLOWED_IMAGE_MIMES.includes(mimeType as AllowedImageMime)
    ) {
      return fail("Invalid screenshot mimeType");
    }

    if (typeof data !== "string" || data.length === 0) {
      return fail("Screenshot data must be a non-empty base64 string");
    }

    if (data.length > MAX_SCREENSHOT_BASE64_LENGTH) {
      return fail("Screenshot exceeds maximum allowed size", 413);
    }

    if (data.length % 4 !== 0 || !BASE64_REGEX.test(data)) {
      return fail("Screenshot data is not valid base64");
    }

    totalLength += data.length;
    if (totalLength > MAX_TOTAL_SCREENSHOTS_BASE64_LENGTH) {
      return fail("Total screenshots exceed maximum allowed size", 413);
    }

    screenshots.push({
      data,
      mimeType: mimeType as AllowedImageMime,
    });
  }

  return { ok: true, data: screenshots };
}

/**
 * Validates and normalizes the request body for POST /api/rate.
 */
export function validateRateRequest(
  body: unknown
): ValidationResult<RateRequest> {
  if (!isRecord(body)) {
    return fail("Invalid request body");
  }

  const openerResult = validateTrimmedText(
    body.opener,
    "opener",
    MAX_OPENER_LENGTH
  );
  if (!openerResult.ok) return openerResult;

  let mode: RatingMode = "basic";
  if (body.mode !== undefined) {
    if (body.mode !== "basic" && body.mode !== "full") {
      return fail("Invalid mode");
    }
    mode = body.mode;
  }

  const appResult = validateOptionalApp(body.app);
  if (!appResult.ok) return appResult;

  const screenshotsResult = validateScreenshots(body.screenshots);
  if (!screenshotsResult.ok) return screenshotsResult;

  if (mode === "basic" && screenshotsResult.data.length > 0) {
    return fail("Screenshots are only allowed in full mode");
  }

  return {
    ok: true,
    data: {
      opener: openerResult.data,
      mode,
      app: appResult.data,
      screenshots: screenshotsResult.data,
    },
  };
}

/**
 * Validates and normalizes the request body for POST /api/improve.
 */
export function validateImproveRequest(
  body: unknown
): ValidationResult<ImproveRequest> {
  if (!isRecord(body)) {
    return fail("Invalid request body");
  }

  const openerResult = validateTrimmedText(
    body.opener,
    "opener",
    MAX_OPENER_LENGTH
  );
  if (!openerResult.ok) return openerResult;

  const feedbackResult = validateTrimmedText(
    body.feedback,
    "feedback",
    MAX_FEEDBACK_LENGTH
  );
  if (!feedbackResult.ok) return feedbackResult;

  const appResult = validateOptionalApp(body.app);
  if (!appResult.ok) return appResult;

  const screenshotsResult = validateScreenshots(body.screenshots);
  if (!screenshotsResult.ok) return screenshotsResult;

  return {
    ok: true,
    data: {
      opener: openerResult.data,
      feedback: feedbackResult.data,
      app: appResult.data,
      screenshots: screenshotsResult.data,
    },
  };
}

/**
 * Validates and normalizes the request body for POST /api/generate (1-step screenshot generation).
 */
export function validateGenerateRequest(
  body: unknown
): ValidationResult<GenerateRequest> {
  if (!isRecord(body)) {
    return fail("Invalid request body");
  }

  const appResult = validateOptionalApp(body.app);
  if (!appResult.ok) return appResult;

  const screenshotsResult = validateScreenshots(body.screenshots);
  if (!screenshotsResult.ok) return screenshotsResult;

  if (screenshotsResult.data.length === 0) {
    return fail("At least 1 profile screenshot is required");
  }

  return {
    ok: true,
    data: {
      app: appResult.data,
      screenshots: screenshotsResult.data,
    },
  };
}

/**
 * Validates and normalizes the request body for POST /api/save.
 */
export function validateSaveRequest(
  body: unknown
): ValidationResult<SaveRequest> {
  if (!isRecord(body)) {
    return fail("Invalid request body");
  }

  const openerResult = validateTrimmedText(
    body.opener,
    "opener",
    MAX_OPENER_LENGTH
  );
  if (!openerResult.ok) return openerResult;

  const { score, ratingToken } = body;
  if (
    typeof score !== "number" ||
    !Number.isInteger(score) ||
    score < MIN_PUBLIC_SCORE ||
    score > 10
  ) {
    return fail(`score must be an integer between ${MIN_PUBLIC_SCORE} and 10`);
  }

  const feedbackResult = validateTrimmedText(
    body.feedback,
    "feedback",
    MAX_FEEDBACK_LENGTH
  );
  if (!feedbackResult.ok) return feedbackResult;

  if (typeof ratingToken !== "string" || ratingToken.trim().length === 0) {
    return fail("ratingToken is required");
  }

  return {
    ok: true,
    data: {
      opener: openerResult.data,
      score,
      feedback: feedbackResult.data,
      ratingToken: ratingToken.trim(),
    },
  };
}

/**
 * Validates the request body for PATCH /api/opener.
 */
export function validatePatchOpenerRequest(
  body: unknown
): ValidationResult<PatchOpenerRequest> {
  const base = validateBodyUuidField(body, "id", "Invalid opener id");
  if (!base.ok) return base;

  if (typeof base.data.record.is_public !== "boolean") {
    return fail("is_public must be a boolean");
  }

  return {
    ok: true,
    data: {
      id: base.data.uuid,
      is_public: base.data.record.is_public,
    },
  };
}

/**
 * Validates the request body for DELETE /api/opener.
 */
export function validateDeleteOpenerRequest(
  body: unknown
): ValidationResult<DeleteOpenerRequest> {
  const base = validateBodyUuidField(body, "id", "Invalid opener id");
  if (!base.ok) return base;

  return {
    ok: true,
    data: {
      id: base.data.uuid,
    },
  };
}

/**
 * Validates the request body for POST /api/bookmark.
 */
export function validateBookmarkRequest(
  body: unknown
): ValidationResult<BookmarkRequest> {
  const base = validateBodyUuidField(body, "opener_id", "Invalid opener_id");
  if (!base.ok) return base;

  return {
    ok: true,
    data: {
      opener_id: base.data.uuid,
    },
  };
}

/**
 * Normalizes and validates query parameters for the /saved page.
 */
export function parseSavedSearchParams(raw: {
  tab?: string;
  q?: string;
  sort?: string;
  page?: string;
}): SavedQueryParams {
  const tab: SavedTab =
    raw.tab === "bookmarked"
      ? "bookmarked"
      : raw.tab === "ai"
        ? "ai"
        : "my";
  const sort: SavedSort =
    typeof raw.sort === "string" && SAVED_SORTS.includes(raw.sort as SavedSort)
      ? (raw.sort as SavedSort)
      : "newest";
  const q = typeof raw.q === "string"
    ? raw.q.trim().slice(0, MAX_SAVED_SEARCH_LENGTH)
    : "";
  const parsedPage =
    typeof raw.page === "string" ? Number.parseInt(raw.page, 10) : NaN;
  const page = Number.isInteger(parsedPage) && parsedPage >= 1 ? parsedPage : 1;

  return { tab, q, sort, page };
}

/**
 * Escapes SQL ILIKE wildcards and escape characters for safe substring matching.
 */
export function escapeIlikePattern(input: string): string {
  return input.replace(/[\\%_]/g, "\\$&");
}

/**
 * Extracts a JSON object string from raw LLM output, stripping markdown code fences or prose.
 */
export function extractJsonString(raw: string): string {
  const trimmed = raw.trim();
  const fencedMatch = /```(?:json)?\s*([\s\S]*?)```/i.exec(trimmed);
  const candidate = fencedMatch ? fencedMatch[1]!.trim() : trimmed;

  const firstBrace = candidate.indexOf("{");
  const lastBrace = candidate.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return candidate.slice(firstBrace, lastBrace + 1);
  }

  return candidate;
}

/**
 * Parses and validates the AI rating JSON output.
 */
export function parseRateResult(raw: string): ParsedRateResult {
  const parsed: unknown = JSON.parse(extractJsonString(raw));
  if (!isRecord(parsed)) {
    throw new Error("Rate result must be a JSON object");
  }

  const { score, verdict, feedback } = parsed;
  if (
    typeof score !== "number" ||
    !Number.isInteger(score) ||
    score < 0 ||
    score > 10
  ) {
    throw new Error("Rate result score must be an integer between 0 and 10");
  }

  if (typeof verdict !== "string" || verdict.trim().length === 0) {
    throw new Error("Rate result verdict must be a non-empty string");
  }

  if (typeof feedback !== "string" || feedback.trim().length === 0) {
    throw new Error("Rate result feedback must be a non-empty string");
  }

  return {
    score,
    verdict: verdict.trim(),
    feedback: feedback.trim(),
  };
}

const DEFAULT_IMPROVED_VARIANT_SCORE = 8;
const DEFAULT_IMPROVED_VARIANT_FEEDBACK =
  "AI-improved opener tailored from your draft.";

/**
 * Strips LLM-tell em-dashes (—), en-dashes (–), horizontal bars (―), and double hyphens (--)
 * from generated opener text while preserving normal single hyphens (e.g. "win-win", "7-8").
 */
export function sanitizeOpenerDashes(input: string): string {
  return input
    .replace(/(\d)[ \t]*[—–―]+[ \t]*(\d)/g, "$1-$2")
    .replace(/(^|\n)[ \t]*(?:[—–―]+|--+)[ \t]*/g, "$1")
    .replace(/[ \t]*(?:[—–―]+|--+)[ \t]*(?=\n|$)/g, "")
    .replace(/([.!?:;,])[ \t]*(?:[—–―]+|--+)[ \t]*/g, "$1 ")
    .replace(/[ \t]*(?:[—–―]+|--+)[ \t]*([,.;:!?])/g, "$1")
    .replace(/[ \t]*(?:[—–―]+|--+)[ \t]*/g, ", ")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

/**
 * Parses and validates the AI opener improvement JSON output, capping at 3 variants.
 * Supports both structured `{ text, score, feedback }` items and plain string fallbacks.
 */
export function parseImproveResult(raw: string): ImproveResponse {
  const parsed: unknown = JSON.parse(extractJsonString(raw));
  if (!isRecord(parsed) || !Array.isArray(parsed.variants)) {
    throw new Error("Improve result must include a variants array");
  }

  const items: ImprovedVariantItem[] = [];

  for (const entry of parsed.variants) {
    if (typeof entry === "string") {
      const text = sanitizeOpenerDashes(entry).slice(0, MAX_OPENER_LENGTH).trim();
      if (text.length === 0) continue;

      items.push({
        text,
        score: DEFAULT_IMPROVED_VARIANT_SCORE,
        feedback: DEFAULT_IMPROVED_VARIANT_FEEDBACK,
      });
    } else if (isRecord(entry) && typeof entry.text === "string") {
      const text = sanitizeOpenerDashes(entry.text)
        .slice(0, MAX_OPENER_LENGTH)
        .trim();
      if (text.length === 0) continue;

      const rawScore =
        typeof entry.score === "number" && Number.isFinite(entry.score)
          ? Math.round(entry.score)
          : DEFAULT_IMPROVED_VARIANT_SCORE;
      const score = Math.max(MIN_PUBLIC_SCORE, Math.min(10, rawScore));

      const rawFeedback =
        typeof entry.feedback === "string" && entry.feedback.trim().length > 0
          ? entry.feedback.trim()
          : DEFAULT_IMPROVED_VARIANT_FEEDBACK;
      const feedback = rawFeedback.slice(0, MAX_FEEDBACK_LENGTH);

      items.push({ text, score, feedback });
    }

    if (items.length >= 3) break;
  }

  if (items.length === 0) {
    throw new Error(
      "Improve result must include at least one non-empty variant"
    );
  }

  return {
    variants: items.map((item) => item.text),
    items,
  };
}

/**
 * Parses and validates the AI 1-step screenshot opener generation JSON output.
 * Supports `{ invalidScreenshot: true, feedback }` rejection when images are not dating profiles.
 */
export function parseGenerateResult(raw: string): GenerateResponse {
  const parsed: unknown = JSON.parse(extractJsonString(raw));
  if (!isRecord(parsed)) {
    throw new Error("Generate result must be a JSON object");
  }

  if (parsed.invalidScreenshot === true) {
    const rawFeedback =
      typeof parsed.feedback === "string" && parsed.feedback.trim().length > 0
        ? parsed.feedback.trim()
        : "That image does not look like a dating profile screenshot. Upload a real screenshot of your match's profile, photos, or bio.";
    return {
      invalidScreenshot: true,
      feedback: rawFeedback.slice(0, MAX_FEEDBACK_LENGTH),
      variants: [],
      items: [],
    };
  }

  const improved = parseImproveResult(raw);
  return {
    invalidScreenshot: false,
    variants: improved.variants,
    items: improved.items ?? [],
  };
}
