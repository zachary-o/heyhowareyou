import { SITE_NAME, getSiteUrl } from "@/lib/site";
import {
  type ParsedRateResult,
  parseGenerateResult,
  parseImproveResult,
  parseRateResult,
  sanitizeOpenerDashes,
} from "@/lib/validation";
import {
  buildGenerateSystemPrompt,
  buildImproveSystemPrompt,
} from "@/prompts/improve";
import { buildRateSystemPrompt, readRuntimeEnv } from "@/prompts/rate";
import type {
  DatingApp,
  GenerateResponse,
  ImproveResponse,
  RatingMode,
  ScreenshotPayload,
} from "@/types";

const GROQ_ENDPOINT = "https://api.groq.com/openai/v1/chat/completions";
const DEFAULT_GROQ_MODEL = "qwen/qwen3.8-27b";

const OPENROUTER_ENDPOINT = "https://openrouter.ai/api/v1/chat/completions";
const DEFAULT_OPENROUTER_MODEL = "anthropic/claude-sonnet-4.5";

const GEMINI_ENDPOINT_BASE =
  "https://generativelanguage.googleapis.com/v1beta/models";
const DEFAULT_GEMINI_MODEL = "gemini-2.5-flash";

export type MultimodalProvider = "openrouter" | "gemini";

export type AiEnv = {
  groqApiKey?: string;
  groqModel?: string;
  openRouterApiKey?: string;
  openRouterModel?: string;
  geminiApiKey?: string;
  geminiModel?: string;
  multimodalProvider?: MultimodalProvider;
  aiMock?: string;
  nodeEnv?: string;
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

export type GenerateOpenersParams = {
  app?: DatingApp;
  screenshots: ScreenshotPayload[];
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
  responseSchema?: Record<string, unknown>;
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

type GeminiPart =
  | { text: string }
  | { inlineData: { mimeType: string; data: string } };

type GeminiResponsePart = {
  text?: unknown;
  thought?: unknown;
};

type GeminiResponsePayload = {
  error?: unknown;
  candidates?: Array<{
    content?: {
      parts?: GeminiResponsePart[];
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

function isAiMockEnabled(env?: AiEnv): boolean {
  const nodeEnv = resolveEnvValue(env?.nodeEnv, "NODE_ENV");
  if (nodeEnv === "production") return false;

  const flag = resolveEnvValue(env?.aiMock, "AI_MOCK");
  return flag?.toLowerCase() === "true";
}

function resolveMultimodalProvider(env?: AiEnv): MultimodalProvider {
  const configured = (
    env?.multimodalProvider ?? readRuntimeEnv("AI_MULTIMODAL_PROVIDER")
  )
    ?.trim()
    .toLowerCase();

  if (configured === "gemini") return "gemini";
  if (configured === "openrouter") return "openrouter";

  const hasOpenRouter = Boolean(
    resolveEnvValue(env?.openRouterApiKey, "OPENROUTER_API_KEY")
  );
  const hasGemini = Boolean(
    resolveEnvValue(env?.geminiApiKey, "GEMINI_API_KEY")
  );

  if (!hasOpenRouter && hasGemini) return "gemini";
  return "openrouter";
}

const RATE_RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    score: { type: "INTEGER" },
    verdict: { type: "STRING" },
    feedback: { type: "STRING" },
  },
  required: ["score", "verdict", "feedback"],
};

const GENERATE_RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    invalidScreenshot: { type: "BOOLEAN" },
    feedback: { type: "STRING" },
    variants: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          text: { type: "STRING" },
          score: { type: "INTEGER" },
          feedback: { type: "STRING" },
        },
        required: ["text", "score", "feedback"],
      },
    },
  },
  required: ["invalidScreenshot", "variants"],
};

const IMPROVE_RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    variants: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          text: { type: "STRING" },
          score: { type: "INTEGER" },
          feedback: { type: "STRING" },
        },
        required: ["text", "score", "feedback"],
      },
    },
  },
  required: ["variants"],
};

async function requestGeminiCompletion(
  options: Omit<ChatCompletionOptions, "useMultimodal">
): Promise<string> {
  const {
    systemPrompt,
    userText,
    screenshots,
    responseSchema,
    env,
    fetchImpl,
  } = options;
  const doFetch = fetchImpl ?? fetch;

  const apiKey = resolveEnvValue(env?.geminiApiKey, "GEMINI_API_KEY");
  if (!apiKey) {
    throw new Error("Missing Gemini API key");
  }

  const model =
    resolveEnvValue(env?.geminiModel, "GEMINI_MODEL") ?? DEFAULT_GEMINI_MODEL;

  const parts: GeminiPart[] = [{ text: userText }];
  if (screenshots && screenshots.length > 0) {
    for (const shot of screenshots) {
      parts.push({
        inlineData: {
          mimeType: shot.mimeType,
          data: shot.data,
        },
      });
    }
  }

  const endpoint = `${GEMINI_ENDPOINT_BASE}/${encodeURIComponent(model)}:generateContent`;
  const response = await doFetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: systemPrompt }],
      },
      contents: [
        {
          role: "user",
          parts,
        },
      ],
      generationConfig: {
        responseMimeType: "application/json",
        ...(responseSchema ? { responseSchema } : {}),
      },
    }),
  });

  const payload: unknown = await response.json().catch(() => null);
  const providerError = extractErrorMessage(payload);

  if (!response.ok) {
    const detail = providerError ? `: ${providerError}` : "";
    throw new Error(`Gemini API error (${response.status})${detail}`);
  }

  if (providerError) {
    throw new Error(`Gemini error: ${providerError}`);
  }

  const typedPayload = isRecord(payload)
    ? (payload as GeminiResponsePayload)
    : undefined;
  const responseParts = typedPayload?.candidates?.[0]?.content?.parts;
  const textPart = Array.isArray(responseParts)
    ? responseParts.find(
        (part) =>
          part?.thought !== true &&
          typeof part?.text === "string" &&
          part.text.trim().length > 0
      )
    : undefined;

  if (typeof textPart?.text !== "string") {
    throw new Error("Gemini response missing candidates content");
  }

  return textPart.text;
}

async function requestChatCompletion(
  options: ChatCompletionOptions
): Promise<string> {
  const {
    useMultimodal,
    systemPrompt,
    userText,
    screenshots,
    responseSchema,
    env,
    fetchImpl,
  } = options;

  if (useMultimodal && resolveMultimodalProvider(env) === "gemini") {
    return requestGeminiCompletion({
      systemPrompt,
      userText,
      screenshots,
      responseSchema,
      env,
      fetchImpl,
    });
  }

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
    : resolveEnvValue(env?.groqModel, "GROQ_MODEL") ?? DEFAULT_GROQ_MODEL;

  const headers: Record<string, string> = {
    Authorization: `Bearer ${apiKey}`,
    "Content-Type": "application/json",
  };

  if (useMultimodal) {
    const appUrl =
      resolveEnvValue(env?.appUrl, "NEXT_PUBLIC_APP_URL") ?? getSiteUrl();
    headers["HTTP-Referer"] = appUrl;
    headers["X-Title"] = SITE_NAME;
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

function buildMockRateResult(params: RateOpenerParams): ParsedRateResult {
  const shotCount = params.screenshots?.length ?? 0;
  const appLabel = params.app ?? "General";
  const lower = params.opener.trim().toLowerCase();

  if (lower === "hi" || lower === "hey" || lower.includes("hey, how are you")) {
    return {
      score: 2,
      verdict: "Too Generic",
      feedback: `[Mock ${params.mode}/${appLabel}, ${shotCount} screenshot(s)] This blends into 100 identical messages. Reference a concrete detail instead.`,
    };
  }

  return {
    score: 8,
    verdict: "Strong Hook",
    feedback: `[Mock ${params.mode}/${appLabel}, ${shotCount} screenshot(s)] Specific and easy to reply to — keep the playful curiosity.`,
  };
}

function buildMockImproveResult(params: ImproveOpenerParams): ImproveResponse {
  const shotCount = params.screenshots?.length ?? 0;
  const appLabel = params.app ?? "General";
  const items = [
    {
      text: `[${appLabel}${shotCount > 0 ? ` + ${shotCount} photo(s)` : ""}] Bold take, are you always this adventurous, or just on weekends?`,
      score: 8,
      feedback: "Playful challenge that makes it effortless for them to reply.",
    },
    {
      text: "Okay, serious question: what's the backstory behind that second photo?",
      score: 8,
      feedback: "Direct curiosity anchored in a specific profile detail.",
    },
    {
      text: "Quick tie-breaker before I judge: coffee snob or chaos-order iced latte person?",
      score: 9,
      feedback: "Low-pressure A/B tease with instant banter potential.",
    },
  ];
  return {
    variants: items.map((item) => item.text),
    items,
  };
}

/**
 * Rates a dating app opener using Groq (basic mode) or OpenRouter/Gemini multimodal (full mode).
 */
export async function rateOpenerWithAI(
  params: RateOpenerParams
): Promise<ParsedRateResult> {
  if (isAiMockEnabled(params.env)) {
    return buildMockRateResult(params);
  }

  const { opener, mode, app, screenshots, env, fetchImpl } = params;
  const useMultimodal = mode === "full";
  const hasScreenshots = Boolean(screenshots && screenshots.length > 0);

  const systemPrompt = buildRateSystemPrompt({
    basePrompt: env?.systemPrompt,
    app,
    hasScreenshots,
  });

  const userText =
    useMultimodal && hasScreenshots
      ? `First check whether the attached image(s) actually show a dating app profile, match photo, or dating bio/prompt (if the image is an unrelated website, desktop screen, meme, or random non-profile image, return score 0 and verdict "Invalid Screenshot"). Otherwise rate this dating app opener:\n${opener}`
      : `Rate this dating app opener:\n${opener}`;

  const rawContent = await requestChatCompletion({
    useMultimodal,
    systemPrompt,
    userText,
    screenshots: useMultimodal ? screenshots : undefined,
    responseSchema: RATE_RESPONSE_SCHEMA,
    env,
    fetchImpl,
  });

  return parseRateResult(rawContent);
}

/**
 * Generates 2-3 improved opener variants using the paid premium AI provider (OpenRouter/Gemini),
 * with optional dating app and profile screenshot context.
 */
export async function improveOpenerWithAI(
  params: ImproveOpenerParams
): Promise<ImproveResponse> {
  if (isAiMockEnabled(params.env)) {
    return buildMockImproveResult(params);
  }

  const { opener, feedback, app, screenshots, env, fetchImpl } = params;
  const hasScreenshots = Boolean(screenshots && screenshots.length > 0);

  const systemPrompt = buildImproveSystemPrompt({
    basePrompt: env?.improvePrompt,
    app,
    hasScreenshots,
  });

  const deprimedFeedback = sanitizeOpenerDashes(feedback);
  const userText = `Original opener: ${opener}\nFeedback: ${deprimedFeedback}`;
  const rawContent = await requestChatCompletion({
    useMultimodal: true,
    systemPrompt,
    userText,
    screenshots: hasScreenshots ? screenshots : undefined,
    responseSchema: IMPROVE_RESPONSE_SCHEMA,
    env,
    fetchImpl,
  });

  return parseImproveResult(rawContent);
}

/**
 * Generates 3 ready-to-send openers directly from match profile screenshots without requiring a text draft.
 */
export async function generateOpenersWithAI(
  params: GenerateOpenersParams
): Promise<GenerateResponse> {
  if (isAiMockEnabled(params.env)) {
    const mocked = buildMockImproveResult({
      opener: "",
      feedback: "",
      app: params.app,
      screenshots: params.screenshots,
      env: params.env,
    });
    return {
      invalidScreenshot: false,
      variants: mocked.variants,
      items: mocked.items ?? [],
    };
  }

  const { app, screenshots, env, fetchImpl } = params;
  const systemPrompt = buildGenerateSystemPrompt({ app });
  const userText = `First check whether the attached screenshot(s) depict a real dating app profile, match photo, or dating bio/prompt. If valid, generate 3 distinct, high-reply opening messages tailored to concrete visual and text hooks in these screenshot(s)${app ? ` for ${app}` : ""}.`;

  const rawContent = await requestChatCompletion({
    useMultimodal: true,
    systemPrompt,
    userText,
    screenshots,
    responseSchema: GENERATE_RESPONSE_SCHEMA,
    env,
    fetchImpl,
  });

  return parseGenerateResult(rawContent);
}
