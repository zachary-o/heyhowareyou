import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DATING_APPS } from "@/consts";
import {
  DEFAULT_IMPROVE_SYSTEM_PROMPT,
  buildImproveSystemPrompt,
} from "@/prompts/improve";
import {
  APP_CONTEXT,
  DEFAULT_RATE_SYSTEM_PROMPT,
  buildRateSystemPrompt,
} from "@/prompts/rate";

describe("@/prompts/rate", () => {
  let originalSystemPrompt: string | undefined;

  beforeEach(() => {
    originalSystemPrompt = process.env.SYSTEM_PROMPT;
    delete process.env.SYSTEM_PROMPT;
  });

  afterEach(() => {
    if (originalSystemPrompt === undefined) {
      delete process.env.SYSTEM_PROMPT;
    } else {
      process.env.SYSTEM_PROMPT = originalSystemPrompt;
    }
  });

  describe("APP_CONTEXT", () => {
    it("provides non-empty context strings for every app in DATING_APPS", () => {
      for (const app of DATING_APPS) {
        expect(typeof APP_CONTEXT[app]).toBe("string");
        expect(APP_CONTEXT[app].trim().length).toBeGreaterThan(0);
      }
      expect(Object.keys(APP_CONTEXT).sort()).toEqual([...DATING_APPS].sort());
    });
  });

  describe("DEFAULT_RATE_SYSTEM_PROMPT", () => {
    it("describes scoring rules (0 for invalid, 1-10 for openers) and JSON response format", () => {
      expect(typeof DEFAULT_RATE_SYSTEM_PROMPT).toBe("string");
      expect(DEFAULT_RATE_SYSTEM_PROMPT.trim().length).toBeGreaterThan(0);
      expect(DEFAULT_RATE_SYSTEM_PROMPT).toContain("0");
      expect(DEFAULT_RATE_SYSTEM_PROMPT).toMatch(/1[\s–-]+10/);
      expect(DEFAULT_RATE_SYSTEM_PROMPT.toLowerCase()).toContain("json");
      expect(DEFAULT_RATE_SYSTEM_PROMPT).toContain("score");
      expect(DEFAULT_RATE_SYSTEM_PROMPT).toContain("verdict");
      expect(DEFAULT_RATE_SYSTEM_PROMPT).toContain("feedback");
    });

    it("includes few-shot calibration anchors across the full 0-10 scale including cliché pickup lines, behavioral rules, and strong real openers", () => {
      expect(DEFAULT_RATE_SYSTEM_PROMPT).toContain("Calibration examples");
      expect(DEFAULT_RATE_SYSTEM_PROMPT).toContain("Behavioral signals to enforce");
      expect(DEFAULT_RATE_SYSTEM_PROMPT).toContain("Length sweet spot");
      expect(DEFAULT_RATE_SYSTEM_PROMPT).toContain("Cognitive ease");
      expect(DEFAULT_RATE_SYSTEM_PROMPT).toContain("score 0");
      expect(DEFAULT_RATE_SYSTEM_PROMPT).toContain("score 2");
      expect(DEFAULT_RATE_SYSTEM_PROMPT).toContain("score 5");
      expect(DEFAULT_RATE_SYSTEM_PROMPT).toContain("score 7");
      expect(DEFAULT_RATE_SYSTEM_PROMPT).toContain("score 8");
      expect(DEFAULT_RATE_SYSTEM_PROMPT).toContain("score 9");
      expect(DEFAULT_RATE_SYSTEM_PROMPT).toContain("Are you a magician?");
      expect(DEFAULT_RATE_SYSTEM_PROMPT).toContain(
        "shall we get married right away or meet for dinner first?"
      );
      expect(DEFAULT_RATE_SYSTEM_PROMPT).toContain(
        "if I guess a random fact about you, we go to dinner"
      );
      expect(DEFAULT_RATE_SYSTEM_PROMPT).toContain("how many tattoos you have");
      expect(DEFAULT_RATE_SYSTEM_PROMPT).toContain("question mark NOT required");
      expect(DEFAULT_RATE_SYSTEM_PROMPT).toContain("stop looking at me like that");
      expect(DEFAULT_RATE_SYSTEM_PROMPT).toContain("complicated each other's lives");
      expect(DEFAULT_RATE_SYSTEM_PROMPT).toContain(
        "Chatbot & AI-giveaway detection"
      );
      expect(DEFAULT_RATE_SYSTEM_PROMPT).toContain(
        "I couldn't help but notice..."
      );
    });

    it("strictly forbids leaking rewritten openers or ready-to-send sample lines in feedback", () => {
      expect(DEFAULT_RATE_SYSTEM_PROMPT).toContain("Feedback boundary");
      expect(DEFAULT_RATE_SYSTEM_PROMPT).toContain(
        "NEVER write a rewritten opener"
      );
      expect(DEFAULT_RATE_SYSTEM_PROMPT).toContain("strictly NO rewritten opener");
      expect(DEFAULT_RATE_SYSTEM_PROMPT).not.toContain("and how to improve it");
      expect(DEFAULT_RATE_SYSTEM_PROMPT).not.toContain("1-3 sentence");

      const withScreenshots = buildRateSystemPrompt({ hasScreenshots: true });
      expect(withScreenshots).toContain(
        "never draft a sample opener line for them"
      );
      expect(withScreenshots).toContain("VALIDATE SCREENSHOTS FIRST");
      expect(withScreenshots).toContain("Invalid Screenshot");

      const improveWithScreenshots = buildImproveSystemPrompt({
        hasScreenshots: true,
      });
      expect(improveWithScreenshots).not.toContain(
        "never draft a sample opener line for them"
      );
    });
  });

  describe("buildRateSystemPrompt", () => {
    it("falls back to DEFAULT_RATE_SYSTEM_PROMPT when basePrompt and SYSTEM_PROMPT env are unset", () => {
      const prompt = buildRateSystemPrompt();
      expect(prompt).toContain(DEFAULT_RATE_SYSTEM_PROMPT);
      expect(prompt).not.toContain("APP CONTEXT");
      expect(prompt).not.toContain("PROFILE CONTEXT");
    });

    it("falls back to process.env.SYSTEM_PROMPT when basePrompt is omitted", () => {
      process.env.SYSTEM_PROMPT = "Custom env rate prompt";
      const prompt = buildRateSystemPrompt();
      expect(prompt).toContain("Custom env rate prompt");
      expect(prompt).not.toContain(DEFAULT_RATE_SYSTEM_PROMPT);
    });

    it("falls back to DEFAULT_RATE_SYSTEM_PROMPT when process.env.SYSTEM_PROMPT is empty", () => {
      process.env.SYSTEM_PROMPT = "";
      const prompt = buildRateSystemPrompt();
      expect(prompt).toContain(DEFAULT_RATE_SYSTEM_PROMPT);
    });

    it("prefers options.basePrompt over process.env.SYSTEM_PROMPT and default", () => {
      process.env.SYSTEM_PROMPT = "Custom env rate prompt";
      const prompt = buildRateSystemPrompt({
        basePrompt: "Explicit override prompt",
      });
      expect(prompt).toContain("Explicit override prompt");
      expect(prompt).not.toContain("Custom env rate prompt");
      expect(prompt).not.toContain(DEFAULT_RATE_SYSTEM_PROMPT);
    });

    it("appends APP CONTEXT for each specified dating app", () => {
      for (const app of DATING_APPS) {
        const prompt = buildRateSystemPrompt({ app });
        expect(prompt).toContain("APP CONTEXT");
        expect(prompt).toContain(APP_CONTEXT[app]);
      }
    });

    it("appends PROFILE CONTEXT only when hasScreenshots is true", () => {
      const withScreenshots = buildRateSystemPrompt({ hasScreenshots: true });
      expect(withScreenshots).toContain("PROFILE CONTEXT");

      const withoutScreenshots = buildRateSystemPrompt({
        hasScreenshots: false,
      });
      expect(withoutScreenshots).not.toContain("PROFILE CONTEXT");
    });

    it("combines basePrompt, APP CONTEXT, and PROFILE CONTEXT", () => {
      const prompt = buildRateSystemPrompt({
        basePrompt: "Base prompt",
        app: "Hinge",
        hasScreenshots: true,
      });
      expect(prompt).toContain("Base prompt");
      expect(prompt).toContain("APP CONTEXT");
      expect(prompt).toContain(APP_CONTEXT.Hinge);
      expect(prompt).toContain("PROFILE CONTEXT");
    });
  });
});

describe("@/prompts/improve", () => {
  let originalImprovePrompt: string | undefined;

  beforeEach(() => {
    originalImprovePrompt = process.env.IMPROVE_PROMPT;
    delete process.env.IMPROVE_PROMPT;
  });

  afterEach(() => {
    if (originalImprovePrompt === undefined) {
      delete process.env.IMPROVE_PROMPT;
    } else {
      process.env.IMPROVE_PROMPT = originalImprovePrompt;
    }
  });

  describe("DEFAULT_IMPROVE_SYSTEM_PROMPT", () => {
    it("is a non-empty fallback prompt string with behavioral rules, anti-cliché rules, and em-dash-free style examples", () => {
      expect(typeof DEFAULT_IMPROVE_SYSTEM_PROMPT).toBe("string");
      expect(DEFAULT_IMPROVE_SYSTEM_PROMPT.trim().length).toBeGreaterThan(0);
      expect(DEFAULT_IMPROVE_SYSTEM_PROMPT).toContain("Are you a...");
      expect(DEFAULT_IMPROVE_SYSTEM_PROMPT).toContain("I noticed you...");
      expect(DEFAULT_IMPROVE_SYSTEM_PROMPT).toContain("cognitive ease");
      expect(DEFAULT_IMPROVE_SYSTEM_PROMPT).toContain("playful role-reversal");
      expect(DEFAULT_IMPROVE_SYSTEM_PROMPT).toContain("never use long em-dashes");
      expect(DEFAULT_IMPROVE_SYSTEM_PROMPT).toContain("0-1");
      expect(DEFAULT_IMPROVE_SYSTEM_PROMPT).toContain(
        "Style calibration example"
      );
      expect(DEFAULT_IMPROVE_SYSTEM_PROMPT).not.toContain("—");
    });
  });

  describe("buildImproveSystemPrompt", () => {
    it("uses DEFAULT_IMPROVE_SYSTEM_PROMPT when basePrompt and IMPROVE_PROMPT env are unset", () => {
      const prompt = buildImproveSystemPrompt();
      expect(prompt).toContain(DEFAULT_IMPROVE_SYSTEM_PROMPT);
      expect(prompt).not.toContain("APP CONTEXT");
      expect(prompt).not.toContain("PROFILE CONTEXT");
    });

    it("uses process.env.IMPROVE_PROMPT when basePrompt is omitted", () => {
      process.env.IMPROVE_PROMPT = "Custom env improve prompt";
      const prompt = buildImproveSystemPrompt();
      expect(prompt).toContain("Custom env improve prompt");
      expect(prompt).not.toContain(DEFAULT_IMPROVE_SYSTEM_PROMPT);
    });

    it("prefers options.basePrompt over process.env.IMPROVE_PROMPT and default", () => {
      process.env.IMPROVE_PROMPT = "Custom env improve prompt";
      const prompt = buildImproveSystemPrompt({
        basePrompt: "Explicit improve base",
      });
      expect(prompt).toContain("Explicit improve base");
      expect(prompt).not.toContain("Custom env improve prompt");
      expect(prompt).not.toContain(DEFAULT_IMPROVE_SYSTEM_PROMPT);
    });

    it("appends APP CONTEXT if app is provided and PROFILE CONTEXT if hasScreenshots is true", () => {
      const withBoth = buildImproveSystemPrompt({
        app: "Bumble",
        hasScreenshots: true,
      });
      expect(withBoth).toContain("APP CONTEXT");
      expect(withBoth).toContain(APP_CONTEXT.Bumble);
      expect(withBoth).toContain("PROFILE CONTEXT");

      const withoutBoth = buildImproveSystemPrompt({ hasScreenshots: false });
      expect(withoutBoth).not.toContain("APP CONTEXT");
      expect(withoutBoth).not.toContain("PROFILE CONTEXT");
    });

    it("always appends instructions to return 2-3 distinct variants in JSON format", () => {
      const scenarios = [
        buildImproveSystemPrompt(),
        buildImproveSystemPrompt({ basePrompt: "Minimal custom prompt" }),
        buildImproveSystemPrompt({ app: "Tinder", hasScreenshots: true }),
      ];

      for (const prompt of scenarios) {
        expect(prompt.toLowerCase()).toContain("json");
        expect(prompt).toContain('"variants"');
        expect(prompt).toMatch(/2[\s–-]+3/);
      }
    });
  });
});
