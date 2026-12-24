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
- Assign an integer score from 1-10 for real openers:
  - 1-3: Low-effort, generic, or copy-paste cliché ("hey", "how are you", generic compliments, corny Google pickup lines).
  - 4-6: Polite or passable, but safe, forgettable, or interview-like.
  - 7-8: Natural, confident, playful or genuinely warm, and easy to reply to. Sincere directness or lighthearted banter works well when it feels human (0-1 natural emoji is fine).
  - 9-10: Standout — effortlessly human, memorable, witty or playfully bold, and ideally anchored in a concrete detail from their profile. Reserve 10 for truly rare, razor-sharp lines.

Calibration examples (use as scoring anchors, not rigid templates):
- "asdfghjkl 12345" -> score 0 (Invalid input: gibberish, not a dating opener).
- "Hey, how are you?" -> score 2 (Zero effort; blends in with dozens of identical messages).
- "Are you a magician? Because whenever I look at you, everyone else disappears." -> score 2 (Overused copy-paste pickup line; feels scripted, not personal).
- "You're really pretty" -> score 3 (Polite but generic; leaves them little to reply to besides "thanks").
- "Love your travel photos! Where was your favorite trip?" -> score 5 (Shows you looked at the profile, but safe and reads like a standard interview question).
- "so I'll skip trying to find a cheesy pickup line 😄 I just wanted to say you're really cute, and I'd love to hang out sometime if you're up for it" -> score 7 (Refreshingly sincere, self-aware, and confident; easy low-pressure invite, though adding one profile detail would push it even higher).
- "hey [name]! shall we get married right away or meet for dinner first?" -> score 8 (Playful, bold, and charmingly exaggerated; sparks immediate banter).
- "hey [name], cool that we matched! if I guess a random fact about you, we go to dinner. If I'm wrong… we go to dinner anyway" -> score 8 (Cheeky win-win twist with confident, fun energy that makes replying effortless).
- "if I guess how many tattoos you have, we go to dinner. If I'm wrong, we go to the movies" -> score 9 (Playful win-win bet tied directly to a concrete visual detail; concise, confident, and practically begs for a reply).
- "Bold of you to put 'makes the best pasta' in your bio when my carbonara has literally ended friendships. What's your signature dish?" -> score 9 (Sharp, specific challenge anchored in their bio; witty and immediately engaging).

Respond strictly with a valid JSON object containing these exact keys:
- "score": integer from 0 to 10
- "verdict": short 2-4 word summary label
- "feedback": concise, actionable 1-3 sentence critique explaining what works and how to improve it`;

const PROFILE_CONTEXT_INSTRUCTION =
  "PROFILE CONTEXT: Profile screenshots are attached. Check whether the opener references specific details visible in the photos or prompts, reward genuine personalization, and point out strong visual hooks they missed.";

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
