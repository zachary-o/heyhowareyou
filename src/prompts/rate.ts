import { DATING_APPS } from "@/consts";
import type { DatingApp } from "@/types";

export const APP_CONTEXT: Record<DatingApp, string> = {
  Tinder:
    "Tinder is fast-paced and swipe-heavy; openers should be punchy, playful, and spark immediate curiosity.",
  Hinge:
    "Hinge centers on specific profile prompts and photos; openers work best when they reference a concrete detail with a light question.",
  Bumble:
    "Bumble rewards warm, confident, low-friction openers that make it easy for the match to reply quickly.",
  OkCupid:
    "OkCupid attracts users open to slightly more thoughtful or witty conversation hooks tied to shared interests or opinions.",
  Other:
    "Keep the opener natural, specific, and conversational without sounding generic or overly rehearsed.",
};

export const DEFAULT_RATE_SYSTEM_PROMPT = `You are a blunt, perceptive dating coach rating first-message openers for dating apps.

Scoring rules:
- Assign score 0 if the input is not a valid opener (for example: gibberish, spam, offensive abuse, or empty filler).
- Assign an integer score from 1-10 for real openers, where 1-3 is low-effort or generic ("hey", "how are you"), 4-6 is passable but forgettable, 7-8 is engaging and memorable, and 9-10 is standout, specific, and effortless to reply to.

Respond strictly with a valid JSON object containing these exact keys:
- "score": integer from 0 to 10
- "verdict": short 2-4 word summary label
- "feedback": concise, actionable 1-3 sentence critique explaining what works and how to improve it`;

const PROFILE_CONTEXT_INSTRUCTION =
  "PROFILE CONTEXT: Profile screenshots are attached. Check whether the opener references specific details visible in the photos or prompts, and reward genuine personalization.";

export type PromptContextOptions = {
  basePrompt?: string;
  app?: DatingApp;
  hasScreenshots?: boolean;
};

/**
 * Safely reads an environment variable in both Node.js and edge runtimes.
 */
export function readRuntimeEnv(key: string): string | undefined {
  return typeof process !== "undefined" ? process.env?.[key] : undefined;
}

/**
 * Resolves the base prompt from explicit override, environment variable, or fallback default.
 */
export function resolveBasePrompt(
  explicitPrompt: string | undefined,
  envKey: string,
  fallback: string
): string {
  const explicit = explicitPrompt?.trim();
  if (explicit) return explicit;

  const fromEnv = readRuntimeEnv(envKey)?.trim();
  if (fromEnv) return fromEnv.replace(/\\"/g, '"');

  return fallback;
}

/**
 * Appends optional dating app and profile screenshot context sections to a prompt.
 */
export function appendPromptContext(
  sections: string[],
  app?: DatingApp,
  hasScreenshots?: boolean
): string {
  if (app && DATING_APPS.includes(app)) {
    sections.push(`APP CONTEXT (${app}): ${APP_CONTEXT[app]}`);
  }

  if (hasScreenshots) {
    sections.push(PROFILE_CONTEXT_INSTRUCTION);
  }

  return sections.join("\n\n");
}

/**
 * Builds the system prompt for rating a dating app opener.
 */
export function buildRateSystemPrompt(options?: PromptContextOptions): string {
  const base = resolveBasePrompt(
    options?.basePrompt,
    "SYSTEM_PROMPT",
    DEFAULT_RATE_SYSTEM_PROMPT
  );

  return appendPromptContext([base], options?.app, options?.hasScreenshots);
}
