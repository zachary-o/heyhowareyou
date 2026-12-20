import {
  type PromptContextOptions,
  appendPromptContext,
  resolveBasePrompt,
} from "@/prompts/rate";

export const DEFAULT_IMPROVE_SYSTEM_PROMPT = `You are a sharp, modern dating coach rewriting dating app openers so they feel natural, witty, and easy to reply to.
Use the original opener and critique to craft fresh alternatives that avoid clichés and keep the tone effortless.`;

const IMPROVE_FORMAT_INSTRUCTION =
  'Return 2-3 distinct, ready-to-send opener variants in valid JSON format with a "variants" array of strings: {"variants": ["...", "..."]}.';

/**
 * Builds the system prompt for rewriting and improving a dating app opener.
 */
export function buildImproveSystemPrompt(
  options?: PromptContextOptions
): string {
  const base = resolveBasePrompt(
    options?.basePrompt,
    "IMPROVE_PROMPT",
    DEFAULT_IMPROVE_SYSTEM_PROMPT
  );

  return appendPromptContext(
    [base, IMPROVE_FORMAT_INSTRUCTION],
    options?.app,
    options?.hasScreenshots
  );
}
