import {
  type ParsedRateResult,
  parseImproveResult,
  parseRateResult,
} from "@/lib/validation";
import { buildImproveSystemPrompt } from "@/prompts/improve";
import { buildRateSystemPrompt, readRuntimeEnv } from "@/prompts/rate";
import type {
  DatingApp,
  ImproveResponse,
  RatingMode,
  ScreenshotPayload,
} from "@/types";

const GROQ_ENDPOINT = "https://api.groq.com/openai/v1/chat/completions";
const GROQ_MODEL = "llama-3.3-70b-versatile";

const OPENROUTER_ENDPOINT = "https://openrouter.ai/api/v1/chat/completions";
const DEFAULT_OPENROUTER_MODEL = "google/gemini-2.0-flash-001";
const DEFAULT_APP_URL = "https://ratemyopener.com";

export type AiEnv = {
  groqApiKey?: string;
  openRouterApiKey?: string;
  openRouterModel?: string;
  appUrl?: string;
  systemPrompt?: string;
  improvePrompt?: string;
};

export type RateOpenerParams = {
  opener: string;
  mode: RatingMode;
  app?: DatingApp;
  screenshots?: ScreenshotPayload[];
  env?: AiEnv;
  fetchImpl?: typeof fetch;
};

export type ImproveOpenerParams = {
  opener: string;
  feedback: string;
  app?: DatingApp;
  screenshots?: ScreenshotPayload[];
  env?: AiEnv;
  fetchImpl?: typeof fetch;
};

type UserContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };

type ChatCompletionOptions = {
  useMultimodal: boolean;
  systemPrompt: string;
  userText: string;
  screenshots?: ScreenshotPayload[];
  env?: AiEnv;
  fetchImpl?: typeof fetch;
};

type ChatCompletionPayload = {
  error?: unknown;
  choices?: Array<{
    message?: {
      content?: unknown;
    };
  }>;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function extractErrorMessage(payload: unknown): string | undefined {
  if (!isRecord(payload) || payload.error === undefined) return undefined;

  const { error } = payload;
  if (typeof error === "string" && error.trim().length > 0) {
    return error.trim();
  }
  if (isRecord(error) && typeof error.message === "string") {
    return error.message.trim();
  }
  return "Unknown provider error";
}

function buildUserContent(
  text: string,
  screenshots?: ScreenshotPayload[]
): string | UserContentPart[] {
  if (!screenshots || screenshots.length === 0) {
    return text;
  }

  const parts: UserContentPart[] = [{ type: "text", text }];
  for (const shot of screenshots) {
    parts.push({
      type: "image_url",
      image_url: {
        url: `data:${shot.mimeType};base64,${shot.data}`,
      },
    });
  }
  return parts;
}

function resolveEnvValue(
  explicitValue: string | undefined,
  envKey: string
): string | undefined {
  const value = explicitValue ?? readRuntimeEnv(envKey);
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : undefined;
}

async function requestChatCompletion(
  options: ChatCompletionOptions
): Promise<string> {
  const { useMultimodal, systemPrompt, userText, screenshots, env, fetchImpl } =
    options;
  const doFetch = fetchImpl ?? fetch;

  const provider = useMultimodal ? "OpenRouter" : "Groq";
  const endpoint = useMultimodal ? OPENROUTER_ENDPOINT : GROQ_ENDPOINT;
  const apiKey = useMultimodal
    ? resolveEnvValue(env?.openRouterApiKey, "OPENROUTER_API_KEY")
    : resolveEnvValue(env?.groqApiKey, "GROQ_API_KEY");

  if (!apiKey) {
    throw new Error(`Missing ${provider} API key`);
  }

  const model = useMultimodal
    ? resolveEnvValue(env?.openRouterModel, "OPENROUTER_MODEL") ??
      DEFAULT_OPENROUTER_MODEL
    : GROQ_MODEL;

  const headers: Record<string, string> = {
    Authorization: `Bearer ${apiKey}`,
    "Content-Type": "application/json",
  };

  if (useMultimodal) {
    const appUrl =
      resolveEnvValue(env?.appUrl, "NEXT_PUBLIC_APP_URL") ?? DEFAULT_APP_URL;
    headers["HTTP-Referer"] = appUrl;
  }

  const requestBody: Record<string, unknown> = {
    model,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: buildUserContent(userText, screenshots) },
    ],
  };

  if (!useMultimodal) {
    requestBody.response_format = { type: "json_object" };
  }

  const response = await doFetch(endpoint, {
    method: "POST",
    headers,
    body: JSON.stringify(requestBody),
  });

  const payload: unknown = await response.json().catch(() => null);
  const providerError = extractErrorMessage(payload);

  if (!response.ok) {
    const detail = providerError ? `: ${providerError}` : "";
    throw new Error(`${provider} API error (${response.status})${detail}`);
  }

  if (providerError) {
    throw new Error(`${provider} error: ${providerError}`);
  }

  const typedPayload = isRecord(payload)
    ? (payload as ChatCompletionPayload)
    : undefined;
  const content = typedPayload?.choices?.[0]?.message?.content;

  if (typeof content !== "string" || content.trim().length === 0) {
    throw new Error(`${provider} response missing choices content`);
  }

  return content;
}

/**
 * Rates a dating app opener using Groq (basic mode) or OpenRouter multimodal (full mode).
 */
export async function rateOpenerWithAI(
  params: RateOpenerParams
): Promise<ParsedRateResult> {
  const { opener, mode, app, screenshots, env, fetchImpl } = params;
  const useMultimodal = mode === "full";
  const hasScreenshots = Boolean(screenshots && screenshots.length > 0);

  const systemPrompt = buildRateSystemPrompt({
    basePrompt: env?.systemPrompt,
    app,
    hasScreenshots,
  });

  const rawContent = await requestChatCompletion({
    useMultimodal,
    systemPrompt,
    userText: `Rate this dating app opener:\n${opener}`,
    screenshots: useMultimodal ? screenshots : undefined,
    env,
    fetchImpl,
  });

  return parseRateResult(rawContent);
}

/**
 * Generates 2-3 improved opener variants using Groq (text-only) or OpenRouter (when screenshots are attached).
 */
export async function improveOpenerWithAI(
  params: ImproveOpenerParams
): Promise<ImproveResponse> {
  const { opener, feedback, app, screenshots, env, fetchImpl } = params;
  const hasScreenshots = Boolean(screenshots && screenshots.length > 0);

  const systemPrompt = buildImproveSystemPrompt({
    basePrompt: env?.improvePrompt,
    app,
    hasScreenshots,
  });

  const userText = `Original opener: ${opener}\nFeedback: ${feedback}`;
  const rawContent = await requestChatCompletion({
    useMultimodal: hasScreenshots,
    systemPrompt,
    userText,
    screenshots: hasScreenshots ? screenshots : undefined,
    env,
    fetchImpl,
  });

  return parseImproveResult(rawContent);
}
