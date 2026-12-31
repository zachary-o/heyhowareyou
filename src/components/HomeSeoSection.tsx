import {
  DATING_APPS,
  INITIAL_CREDITS,
  MAX_SCREENSHOTS,
  MIN_PUBLIC_SCORE,
} from "@/consts";
import { getAppPagePath } from "@/lib/app-pages";
import { HOME_FAQ_ITEMS } from "@/lib/seo";
import { SITE_NAME } from "@/lib/site";
import { getScoreTier } from "@/utils";
import { ChevronDown } from "lucide-react";
import Link from "next/link";
import CopyToClipboard from "./CopyToClipboard";
import { DatingAppIcon } from "./DatingAppIcon";

const STEPS = [
  {
    number: "01",
    title: "Paste or tap an example",
    description:
      "Drop your draft first message for an instant, free 1–10 score and blunt critique. No sign-up required.",
  },
  {
    number: "02",
    title: "Add profile screenshots",
    description: `Switch to "With screenshots" to upload up to ${MAX_SCREENSHOTS} photos of their profile and bio, or generate 3 openers from scratch without a draft.`,
  },
  {
    number: "03",
    title: "Rewrite & send",
    description: `Use your ${INITIAL_CREDITS} free starter Flames for 3 natural AI rewrites, or publish your own ${MIN_PUBLIC_SCORE}+ winners to earn bonus Flames.`,
  },
] as const;

const WHY_NOT_CHATGPT_POINTS = [
  {
    title: "Trained on reply psychology, not flattery",
    description:
      "ChatGPT is built to be polite, so it praises weak drafts and suggests safe interview questions that get left on read. We grade and rewrite using proven high-reply patterns and behavioral dating research.",
  },
  {
    title: "Reads visual hooks from screenshots",
    description:
      "Upload their photos, prompts, and bio to spot subtle visual details, pets, and playful angles you can hijack, even when their bio is completely blank.",
  },
  {
    title: "Built for each app's exact rules",
    description:
      "Tuned for Hinge pre-match prompt replies, Bumble's single-message 72-hour clock, and Tinder's 3-second lock-screen preview.",
  },
] as const;

const HOME_CONTRAST_EXAMPLES = [
  {
    context:
      'Prompt: "Way too competitive about… Sunday pancakes & Mario Kart"',
    weakLabel: "Polite ChatGPT question",
    weakOpener:
      "Hey! I saw you love Sunday pancakes and Mario Kart. Which Mario Kart track is your all-time favorite, and what toppings do you put on your pancakes?",
    weakScore: 3,
    strongLabel: "Behavioral rewrite",
    strongOpener:
      "Serious Sunday stakes, loser of Rainbow Road makes the pancakes. Who's your go-to Mario Kart character?",
    strongScore: 9,
    whyItWorks:
      "Replaces double-question interview homework with playful tension and a 4-word answer that sparks an instant first-date premise.",
  },
  {
    context:
      "Blank bio · Golden retriever photo + rooftop iced coffee pic",
    weakLabel: "Typical small-talk opener",
    weakOpener:
      "Hey! Cute dog and great photos, how's your week going so far?",
    weakScore: 2,
    strongLabel: "Screenshot-aware rewrite",
    strongOpener:
      "Be honest, does the golden retriever approve your matches first or are you just bribing everyone with iced coffee?",
    strongScore: 9,
    whyItWorks:
      "Connects two visual details from their photos into effortless banter instead of dumping small-talk homework on them.",
  },
] as const;

const FEATURED_APPS = DATING_APPS.filter((app) => app !== "Other");

export default function HomeSeoSection() {
  return (
    <section
      aria-label={`How ${SITE_NAME} works, live examples, and frequently asked questions`}
      className="w-full mt-14 sm:mt-20 pt-10 border-t border-border-subtle space-y-14 text-left"
    >
      {/* Why not ChatGPT + Before/After proof */}
      <div>
        <p className="text-[11px] uppercase tracking-widest text-text-muted mb-2">
          Why not just ask ChatGPT?
        </p>
        <h2
          className="text-2xl sm:text-3xl font-bold text-text-primary mb-2"
          style={{ fontFamily: "var(--font-serif)", letterSpacing: "-0.02em" }}
        >
          Built on dating reply data, not polite chatbot guesswork
        </h2>
        <p className="text-xs sm:text-sm text-text-secondary leading-relaxed mb-5">
          General chatbots try to be helpful assistants, which produces overly
          safe, interview-style messages that kill attraction. {SITE_NAME}{" "}
          applies real dating-app reply patterns and behavioral science to spark
          effortless replies.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5">
          {WHY_NOT_CHATGPT_POINTS.map((point) => (
            <div
              key={point.title}
              className="rounded-2xl border border-border-subtle bg-bg-surface p-4"
            >
              <h3 className="text-sm font-semibold text-text-primary mb-1">
                {point.title}
              </h3>
              <p className="text-xs text-text-secondary leading-relaxed">
                {point.description}
              </p>
            </div>
          ))}
        </div>

        <div className="space-y-4">
          {HOME_CONTRAST_EXAMPLES.map((example) => {
            const weakTier = getScoreTier(example.weakScore);
            const strongTier = getScoreTier(example.strongScore);

            return (
              <div
                key={example.context}
                className="rounded-2xl border border-border-subtle bg-bg-surface p-4 sm:p-5 space-y-3"
              >
                <div className="text-xs text-text-secondary">
                  <span className="uppercase tracking-widest text-[10px] font-semibold text-text-muted mr-2">
                    Profile context
                  </span>
                  <span>{example.context}</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-xl border border-border-subtle bg-bg-canvas p-3.5 flex flex-col justify-between gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-widest text-text-muted">
                        {example.weakLabel}
                      </span>
                      <span
                        className="px-2 py-0.5 rounded-full text-xs font-bold border"
                        style={{
                          backgroundColor: weakTier.softBg,
                          borderColor: weakTier.softBorder,
                          color: weakTier.softText,
                        }}
                      >
                        {example.weakScore}/10
                      </span>
                    </div>
                    <p className="text-sm text-text-secondary leading-relaxed">
                      &ldquo;{example.weakOpener}&rdquo;
                    </p>
                  </div>

                  <div className="rounded-xl border border-border-bubble bg-bg-bubble p-3.5 flex flex-col justify-between gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-widest text-text-primary">
                          {example.strongLabel}
                        </span>
                        <span
                          className="px-2 py-0.5 rounded-full text-xs font-bold border"
                          style={{
                            backgroundColor: strongTier.softBg,
                            borderColor: strongTier.softBorder,
                            color: strongTier.softText,
                          }}
                        >
                          {example.strongScore}/10
                        </span>
                      </div>
                      <CopyToClipboard text={example.strongOpener} />
                    </div>
                    <p className="text-sm text-text-primary leading-relaxed">
                      &ldquo;{example.strongOpener}&rdquo;
                    </p>
                  </div>
                </div>

                <p className="text-xs text-text-secondary leading-relaxed pt-0.5">
                  <span className="font-semibold text-text-primary">
                    Why it wins:{" "}
                  </span>
                  {example.whyItWorks}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* How it works */}
      <div>
        <p className="text-[11px] uppercase tracking-widest text-text-muted mb-2">
          How it works
        </p>
        <h2
          className="text-2xl sm:text-3xl font-bold text-text-primary mb-5"
          style={{ fontFamily: "var(--font-serif)", letterSpacing: "-0.02em" }}
        >
          Test your first message in 3 quick steps
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {STEPS.map((step) => (
            <div
              key={step.number}
              className="rounded-2xl border border-border-subtle bg-bg-surface p-4 sm:p-5"
            >
              <span className="inline-block text-[11px] font-semibold tracking-widest text-accent-flame mb-2">
                {step.number}
              </span>
              <h3 className="text-sm font-semibold text-text-primary mb-1.5">
                {step.title}
              </h3>
              <p className="text-xs text-text-secondary leading-relaxed">
                {step.description}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Supported apps */}
      <div className="rounded-2xl border border-border-subtle bg-bg-surface p-5 sm:p-6">
        <p className="text-[11px] uppercase tracking-widest text-text-muted mb-2">
          Supported dating apps
        </p>
        <h2
          className="text-xl sm:text-2xl font-bold text-text-primary mb-2"
          style={{ fontFamily: "var(--font-serif)", letterSpacing: "-0.02em" }}
        >
          Tailored feedback for every app&apos;s vibe
        </h2>
        <p className="text-xs sm:text-sm text-text-secondary leading-relaxed mb-4">
          A great Hinge prompt reply reads differently from a playful Tinder
          opener or a single-shot Bumble opening message. Open a dedicated app
          checker below or select your app in Full Context mode so the AI scores
          and rewrites with the right tone.
        </p>

        <div className="flex flex-wrap gap-2">
          {FEATURED_APPS.map((app) => {
            const appPath = getAppPagePath(app);

            if (appPath) {
              return (
                <Link
                  key={app}
                  href={appPath}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border-subtle bg-bg-canvas hover:border-[#cbb69d] hover:bg-bg-subtle text-xs font-semibold text-text-primary transition-all"
                >
                  <DatingAppIcon app={app} />
                  <span>{app} Opener Checker</span>
                  <span aria-hidden="true" className="text-text-muted">
                    →
                  </span>
                </Link>
              );
            }

            return (
              <span
                key={app}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border-subtle bg-bg-subtle text-xs font-medium text-text-secondary"
              >
                <DatingAppIcon app={app} />
                {app}
              </span>
            );
          })}
        </div>

        <p className="mt-4 text-[11px] text-text-muted">
          Independent AI tool, not affiliated with Tinder, Hinge, Bumble, or
          OkCupid.
        </p>
      </div>

      {/* FAQ */}
      <div>
        <p className="text-[11px] uppercase tracking-widest text-text-muted mb-2">
          FAQ
        </p>
        <h2
          className="text-2xl sm:text-3xl font-bold text-text-primary mb-5"
          style={{ fontFamily: "var(--font-serif)", letterSpacing: "-0.02em" }}
        >
          Frequently asked questions
        </h2>

        <div className="space-y-2.5">
          {HOME_FAQ_ITEMS.map((item) => (
            <details
              key={item.question}
              className="group rounded-2xl border border-border-subtle bg-bg-surface transition-colors open:border-[#cbb69d] open:bg-bg-bubble"
            >
              <summary className="flex items-center justify-between gap-4 px-5 py-4 cursor-pointer list-none text-sm font-semibold text-text-primary transition-colors [&::-webkit-details-marker]:hidden">
                <span>{item.question}</span>
                <ChevronDown
                  aria-hidden="true"
                  className="w-4 h-4 shrink-0 text-text-muted transition-transform duration-200 group-open:rotate-180"
                />
              </summary>
              <p className="px-5 pb-4 text-xs sm:text-sm text-text-secondary leading-relaxed">
                {item.answer}
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
