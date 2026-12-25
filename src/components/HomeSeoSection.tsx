import {
  DATING_APPS,
  MAX_SCREENSHOTS,
  MIN_PUBLIC_SCORE,
} from "@/consts";
import { getAppPagePath } from "@/lib/app-pages";
import { HOME_FAQ_ITEMS } from "@/lib/seo";
import { SITE_NAME } from "@/lib/site";
import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { DatingAppIcon } from "./DatingAppIcon";

const STEPS = [
  {
    number: "01",
    title: "Paste your opener",
    description:
      "Drop your draft first message for an instant, free 1–10 score and honest AI feedback — no sign-up required.",
  },
  {
    number: "02",
    title: "Add profile context",
    description: `Switch to Full Context to pick your dating app and upload up to ${MAX_SCREENSHOTS} screenshots of their profile and bio.`,
  },
  {
    number: "03",
    title: "Improve & send",
    description: `Generate 2–3 natural rewrites tailored to their profile, or save and share your ${MIN_PUBLIC_SCORE}+ winners.`,
  },
] as const;

const FEATURED_APPS = DATING_APPS.filter((app) => app !== "Other");

export default function HomeSeoSection() {
  return (
    <section
      aria-label={`How ${SITE_NAME} works and frequently asked questions`}
      className="relative z-10 w-full max-w-2xl mt-16 sm:mt-24 pt-12 border-t border-white/10 space-y-14 text-left"
    >
      {/* How it works */}
      <div>
        <p className="text-[11px] uppercase tracking-widest text-white/35 mb-2">
          How it works
        </p>
        <h2
          className="text-2xl sm:text-3xl font-bold text-white/90 mb-5"
          style={{ fontFamily: "var(--font-serif)", letterSpacing: "-0.02em" }}
        >
          Test your first message before you hit send
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {STEPS.map((step) => (
            <div
              key={step.number}
              className="rounded-2xl border border-white/10 bg-white/4 backdrop-blur-xl p-4 sm:p-5"
            >
              <span className="inline-block text-[11px] font-semibold tracking-widest text-pink-300/80 mb-2">
                {step.number}
              </span>
              <h3 className="text-sm font-semibold text-white/85 mb-1.5">
                {step.title}
              </h3>
              <p className="text-xs text-white/50 leading-relaxed">
                {step.description}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Supported apps */}
      <div className="rounded-2xl border border-white/10 bg-white/4 backdrop-blur-xl p-5 sm:p-6">
        <p className="text-[11px] uppercase tracking-widest text-white/35 mb-2">
          Supported dating apps
        </p>
        <h2
          className="text-xl sm:text-2xl font-bold text-white/90 mb-2"
          style={{ fontFamily: "var(--font-serif)", letterSpacing: "-0.02em" }}
        >
          Tailored feedback for every app&apos;s vibe
        </h2>
        <p className="text-xs sm:text-sm text-white/50 leading-relaxed mb-4">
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
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/10 bg-white/5 hover:border-white/25 hover:bg-white/10 text-xs font-medium text-white/80 hover:text-white transition-all"
                >
                  <DatingAppIcon app={app} />
                  <span>{app} Opener Checker</span>
                  <span aria-hidden="true" className="text-white/40">
                    →
                  </span>
                </Link>
              );
            }

            return (
              <span
                key={app}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/10 bg-white/5 text-xs font-medium text-white/65"
              >
                <DatingAppIcon app={app} />
                {app}
              </span>
            );
          })}
        </div>

        <p className="mt-4 text-[11px] text-white/25">
          Independent AI tool — not affiliated with Tinder, Hinge, Bumble, or
          OkCupid.
        </p>
      </div>

      {/* FAQ */}
      <div>
        <p className="text-[11px] uppercase tracking-widest text-white/35 mb-2">
          FAQ
        </p>
        <h2
          className="text-2xl sm:text-3xl font-bold text-white/90 mb-5"
          style={{ fontFamily: "var(--font-serif)", letterSpacing: "-0.02em" }}
        >
          Frequently asked questions
        </h2>

        <div className="space-y-2.5">
          {HOME_FAQ_ITEMS.map((item) => (
            <details
              key={item.question}
              className="group rounded-2xl border border-white/10 bg-white/4 backdrop-blur-xl transition-colors open:border-white/20 open:bg-white/6"
            >
              <summary className="flex items-center justify-between gap-4 px-5 py-4 cursor-pointer list-none text-sm font-medium text-white/85 hover:text-white transition-colors [&::-webkit-details-marker]:hidden">
                <span>{item.question}</span>
                <ChevronDown
                  aria-hidden="true"
                  className="w-4 h-4 shrink-0 text-white/40 transition-transform duration-200 group-open:rotate-180"
                />
              </summary>
              <p className="px-5 pb-4 text-xs sm:text-sm text-white/55 leading-relaxed">
                {item.answer}
              </p>
            </details>
          ))}
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-white/45">
          <Link
            href="/blog"
            className="hover:text-white/80 transition-colors"
          >
            Read dating opener guides →
          </Link>
          <Link
            href="/tips"
            className="hover:text-white/80 transition-colors"
          >
            Read our dating opener tips →
          </Link>
          <Link
            href="/pricing"
            className="hover:text-white/80 transition-colors"
          >
            See Flames &amp; Top Openers pricing →
          </Link>
        </div>
      </div>
    </section>
  );
}
