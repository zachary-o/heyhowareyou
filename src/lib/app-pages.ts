import {
  FULL_CONTEXT_COST,
  IMPROVE_COST,
  MAX_SCREENSHOTS,
  MIN_PUBLIC_SCORE,
} from "@/consts";
import type { FaqItem } from "@/lib/seo";
import { SITE_NAME } from "@/lib/site";
import type { DatingApp } from "@/types";

export type SupportedAppPageApp = "Hinge" | "Tinder" | "Bumble";

export type AppPageSlug =
  | "hinge-opener-checker"
  | "tinder-opener-checker"
  | "bumble-opener-checker";

export type AppRuleItem = {
  number: "01" | "02" | "03";
  title: string;
  description: string;
};

export type AppContrastExample = {
  context: string;
  weakOpener: string;
  weakScore: number;
  strongOpener: string;
  strongScore: number;
  whyItWorks: string;
};

export type AppPageConfig = {
  slug: AppPageSlug;
  path: `/${AppPageSlug}`;
  app: SupportedAppPageApp;
  metaTitle: string;
  metaDescription: string;
  badgeText: string;
  heading: string;
  subtitle: string;
  featureList: readonly string[];
  rulesEyebrow: string;
  rulesHeading: string;
  rulesIntro: string;
  rules: readonly [AppRuleItem, AppRuleItem, AppRuleItem];
  examplesEyebrow: string;
  examplesHeading: string;
  examplesIntro: string;
  examples: readonly [
    AppContrastExample,
    AppContrastExample,
    AppContrastExample,
  ];
  faqHeading: string;
  faq: readonly [FaqItem, FaqItem, FaqItem, FaqItem];
};

export const APP_PAGE_SLUGS: readonly AppPageSlug[] = [
  "hinge-opener-checker",
  "tinder-opener-checker",
  "bumble-opener-checker",
];

export const APP_PAGE_CONFIGS: Record<AppPageSlug, AppPageConfig> = {
  "hinge-opener-checker": {
    slug: "hinge-opener-checker",
    path: "/hinge-opener-checker",
    app: "Hinge",
    metaTitle: "Hinge Opener & Prompt Reply Checker",
    metaDescription:
      "Test your Hinge prompt reply or photo comment before sending. Get a free 1–10 AI score, honest critique, and sharper rewrites from profile screenshots.",
    badgeText: "Tuned for pre-match Hinge prompt replies & photo comments",
    heading: "Hinge Opener Checker",
    subtitle:
      "On Hinge, your comment is your audition before the match even happens — test your prompt reply before you tap Send Like.",
    featureList: [
      "Free 1–10 AI scoring calibrated specifically for Hinge prompt replies and photo comments",
      `Full Context analysis with up to ${MAX_SCREENSHOTS} Hinge profile screenshots`,
      "2–3 natural AI opener rewrites tailored to Hinge's conversational tone",
    ],
    rulesEyebrow: "Hinge mechanics",
    rulesHeading: "What makes a Hinge prompt comment get accepted",
    rulesIntro:
      "Hinge isn't a blind swipe feed — your opening line lands right on top of the specific Prompt or photo you liked, before they even decide to match.",
    rules: [
      {
        number: "01",
        title: "Your comment happens before the match",
        description:
          "Unlike swipe-first apps, your Hinge comment arrives attached to your Like. It has to earn the match and start a real thread in a single move.",
      },
      {
        number: "02",
        title: "Twist the Prompt — don't interview them",
        description:
          'Hinge data shows Likes with comments are twice as likely to lead to a date, yet dry questions ("Where was this?") stall fast. Make a playful guess or quick A/B tease instead.',
      },
      {
        number: "03",
        title: "Stand out under Your Turn Limits",
        description:
          "Hinge pauses new Likes when daters pile up too many unanswered chats, forcing them to reply or clear weak matches. Easy-to-answer hooks survive the inbox cleanup.",
      },
    ],
    examplesEyebrow: "Calibration benchmarks",
    examplesHeading: "Weak (2/10) vs. strong (9/10) Hinge openers",
    examplesIntro:
      "See how our AI separates forgettable Hinge comments from prompt replies that actually turn a Like into a conversation.",
    examples: [
      {
        context:
          'Prompt: "Two truths and a lie — broken 4 bones, met Pedro Pascal, hate iced coffee"',
        weakOpener: "Haha no way, which one is the lie?",
        weakScore: 2,
        strongOpener:
          "Hating iced coffee is 100% the lie — nobody survives July without cold brew. How random was the Pedro Pascal run-in?",
        strongScore: 9,
        whyItWorks:
          "Commits to a playful guess instead of handing all the effort back to them, then opens a natural story hook.",
      },
      {
        context:
          "Voice Prompt (20s clip defending pineapple on tacos) + golden retriever photo",
        weakOpener: "Cute voice and adorable dog! How's your week going?",
        weakScore: 3,
        strongOpener:
          "Came for the golden retriever, stayed for the passionate pineapple-taco defense. Does your dog co-sign these culinary takes?",
        strongScore: 8,
        whyItWorks:
          "Proves you actually listened to their Voice Prompt and links two profile details into one light, specific question.",
      },
      {
        context:
          'Prompt: "Together, we could… find the best pistachio croissant in the city"',
        weakOpener: "I love croissants too! Have you tried many places?",
        weakScore: 2,
        strongOpener:
          "Bold mission — I already have a reigning #1 spot, so prepare to have your rankings ruined. Flaky bakery run Saturday or Sunday?",
        strongScore: 9,
        whyItWorks:
          'Steps straight into the "Together, we could" premise with confident banter and floats an effortless first date.',
      },
    ],
    faqHeading: "Hinge opener FAQ",
    faq: [
      {
        question: "Should I always send a comment with a Like on Hinge?",
        answer:
          'Yes — Hinge\'s own relationship research shows Likes sent with a tailored comment are roughly twice as likely to lead to a date as a bare Like. Attaching a 1–2 sentence hook to a specific written Prompt or lifestyle photo lets them feel your humor before deciding to match, skipping the awkward post-match "hey" stage.',
      },
      {
        question: `How is ${SITE_NAME} different from Hinge's built-in Convo Starters?`,
        answer: `Hinge's Convo Starters only suggest broad topic nudges like "ask about their favorite restaurant," whereas ${SITE_NAME} scores your exact draft 1–10 and explains why it lands or falls flat. In Full Context mode (${FULL_CONTEXT_COST} Flames) or Improve (${IMPROVE_COST} Flames), our AI reads up to ${MAX_SCREENSHOTS} profile screenshots to craft 2–3 ready-to-send lines.`,
      },
      {
        question: "Is it better to comment on a Hinge Prompt or a photo?",
        answer:
          "Written Prompts and Voice Prompts convert best when they share a clear opinion or story, while candid hobby or travel photos win when their text answers are one-word clichés. Skip generic compliments on their main portrait and comment on photo 3–6 or a specific Prompt where fewer people compete.",
      },
      {
        question: "Can I send a Voice Note as my first message on Hinge?",
        answer:
          "No — on Hinge, private Voice Notes only unlock inside the chat after both people match, though you can leave a written comment reacting to their public Voice Prompt before matching. Quote a funny detail or tone from their 30-second audio clip in text so they instantly know you listened.",
      },
    ],
  },

  "tinder-opener-checker": {
    slug: "tinder-opener-checker",
    path: "/tinder-opener-checker",
    app: "Tinder",
    metaTitle: "Tinder Opener & First Message Checker",
    metaDescription:
      "Rate your Tinder first message 1–10 for free before you send it. Get blunt AI feedback and playful rewrites — even for short or blank bios using photos.",
    badgeText: "Tuned for fast-paced Tinder first messages & photo hooks",
    heading: "Tinder Opener Checker",
    subtitle:
      "Stand out in a crowded match queue — score your Tinder opener 1–10 and turn dry greetings into real replies before you hit send.",
    featureList: [
      "Instant free 1–10 AI score calibrated for Tinder's fast-paced match inbox",
      `Photo-hook extraction from up to ${MAX_SCREENSHOTS} Tinder screenshots when bios are short or blank`,
      "2–3 punchy, non-cringe AI opener rewrites under 180 characters",
    ],
    rulesEyebrow: "Tinder mechanics",
    rulesHeading: "How to get replies in a fast-swipe Tinder inbox",
    rulesIntro:
      "Tinder moves faster than any other dating app — your first message is competing against a stack of notifications on a phone screen.",
    rules: [
      {
        number: "01",
        title: "Win the 3-second notification preview",
        description:
          'Long paragraphs feel like homework, while a bare "hey" sinks straight to the bottom. Lead with one sharp observation and an effortless question in 1–2 short lines.',
      },
      {
        number: "02",
        title: "Mine photos, tags, and Prompts when the bio is blank",
        description:
          "Plenty of Tinder profiles skip a bio and rely on photos, interest tags, or Profile Prompts. Spot a pet, background location, or music tag instead of pointing out their empty bio.",
      },
      {
        number: "03",
        title: "Keep First Impressions punchy and human",
        description:
          "Whether you message after a mutual swipe or send a ~140-character First Impression note before matching, playful curiosity beats recycled Google pickup lines every time.",
      },
    ],
    examplesEyebrow: "Calibration benchmarks",
    examplesHeading: "Weak (2/10) vs. strong (9/10) Tinder openers",
    examplesIntro:
      "Real side-by-side examples showing why generic Tinder greetings get left on read — and what sparks instant banter instead.",
    examples: [
      {
        context:
          "Blank bio · 4 photos (rooftop Aperol spritz, blurry concert clip, black cat)",
        weakOpener: "Hey gorgeous, no bio? Guess you're a mystery 😉",
        weakScore: 2,
        strongOpener:
          "Zero bio, one very judgmental black cat, and a rooftop spritz — be honest, does the cat approve your Tinder dates first?",
        strongScore: 9,
        whyItWorks:
          "Never nags them about having no bio; instead turns two visual details from their photos into a fun, low-pressure question.",
      },
      {
        context:
          'Tinder Profile Prompt: "The key to my heart is… late-night street tacos"',
        weakOpener: "Ooh I love tacos too, what kind are your favorite?",
        weakScore: 3,
        strongOpener:
          "Serious tie-breaker before we go any further: midnight street taco stand or sit-down margs and queso?",
        strongScore: 8,
        whyItWorks:
          "Swaps a bland interview question for a quick either/or choice they can answer in four words between errands.",
      },
      {
        context:
          'Short bio: "competitive Mario Kart player · recovering iced-matcha addict"',
        weakOpener:
          "Are you a parking ticket? Because you've got fine written all over you.",
        weakScore: 2,
        strongOpener:
          "If I beat you on Rainbow Road, first round of iced matchas is on you. Who's your go-to Mario Kart character?",
        strongScore: 9,
        whyItWorks:
          "Ditches the copy-paste pickup line for a cheeky win-win bet anchored directly in two specifics from their bio.",
      },
    ],
    faqHeading: "Tinder opener FAQ",
    faq: [
      {
        question:
          "What should I message on Tinder when their profile has no bio?",
        answer: `Pick one concrete visual cue from their photos or interest tags — a pet, travel backdrop, drink in hand, or concert clip — and attach a playful either/or guess. If you're stuck, switch to Full Context mode (${FULL_CONTEXT_COST} Flames) and upload up to ${MAX_SCREENSHOTS} screenshots so our AI spots the best visual hooks for you.`,
      },
      {
        question: "Do cheesy pickup lines still work on Tinder?",
        answer:
          "Almost never when they look copied from Google or Reddit, because active Tinder users have already seen them dozens of times. Light, self-aware banter or a cheeky bet tied to a real detail on their profile consistently outperforms scripted one-liners.",
      },
      {
        question:
          "How long should a Tinder first message or First Impression note be?",
        answer:
          "One to two short sentences — roughly 60 to 140 characters — is the sweet spot for regular Tinder DMs and fits cleanly inside Tinder Platinum's ~140-character pre-match First Impressions limit. If your draft wraps past three lines on mobile, cut the warm-up and lead with the hook.",
      },
      {
        question:
          "How soon after matching on Tinder should I send the first message?",
        answer:
          'Within the first few hours — or the same evening — while the mutual swipe is still fresh, especially if you catch an instant "It\'s a Match" while you are both active. Waiting days doesn\'t build mystery on Tinder; it just buries your thread under newer matches.',
      },
    ],
  },

  "bumble-opener-checker": {
    slug: "bumble-opener-checker",
    path: "/bumble-opener-checker",
    app: "Bumble",
    metaTitle: "Bumble Opener & First Message Checker",
    metaDescription:
      "Anyone can message first on Bumble, and you get one opening message on a 72-hour clock. Score your Bumble opener 1–10 for free and unlock the chat.",
    badgeText:
      "Tuned for Bumble's 72-hour clock & single-shot opening message",
    heading: "Bumble Opener Checker",
    subtitle:
      "Anyone can message first on Bumble — and you only get one opening message before they reply. Make your shot count inside the 72-hour window.",
    featureList: [
      "Free 1–10 AI rating calibrated for Bumble's single-opening-message format and 72-hour window",
      `Screenshot-aware Full Context scoring (up to ${MAX_SCREENSHOTS} Bumble profile screenshots)`,
      "2–3 warm, low-friction AI opener rewrites designed to unlock the chat fast",
    ],
    rulesEyebrow: "Bumble's current rules",
    rulesHeading: "How Bumble openers work under the 72-hour clock",
    rulesIntro:
      "Bumble overhauled how conversations start — the old 24-hour women-only rule and Opening Moves are gone, making your first message more decisive than ever.",
    rules: [
      {
        number: "01",
        title: "Anyone in the match can message first",
        description:
          "Bumble retired its mandatory women-message-first rule and phased out Opening Moves. Either person can send the opener right away — waiting around just burns momentum.",
      },
      {
        number: "02",
        title: "You only get one opening message until they reply",
        description:
          'Each person gets a single opening message, and the chat stays locked from follow-ups until the other replies. You can\'t double-text to rescue a lazy "hey" (which Bumble itself nudges against).',
      },
      {
        number: "03",
        title: "Beat both 72-hour timers with low-friction hooks",
        description:
          "You have 72 hours after matching to send an opener, and your match gets 72 hours to reply once you do. Warm, specific questions that take five seconds to answer unlock the chat fastest.",
      },
    ],
    examplesEyebrow: "Calibration benchmarks",
    examplesHeading: "Weak (2/10) vs. strong (9/10) Bumble openers",
    examplesIntro:
      "When you only get one message before the chat unlocks, small talk wastes your shot. Compare low-effort lines against openers that earn a quick reply.",
    examples: [
      {
        context:
          'Bio: "Sunday farmers market regular, amateur potter, trying every ramen spot downtown"',
        weakOpener: "Hey! Happy Thursday, how's your week treating you?",
        weakScore: 2,
        strongOpener:
          "Crucial downtown ramen ruling before I trust your taste: rich tonkotsu broth or spicy miso?",
        strongScore: 9,
        whyItWorks:
          "Spends your single pre-reply Bumble message on an instant, opinionated food choice instead of small talk Bumble flags as low-effort.",
      },
      {
        context:
          'Hiking photo in the Dolomites + Interest badges: "Live music", "Espresso", "Dogs"',
        weakOpener: "Wow amazing mountain pics! Do you go hiking a lot?",
        weakScore: 3,
        strongOpener:
          "That ridge view looks unreal — are you an 'up at 5am for the summit' hiker or a 'bribed with post-hike espresso' hiker?",
        strongScore: 8,
        whyItWorks:
          "Connects a photo with an interest badge in a light, self-aware A/B question anyone can answer in seconds.",
      },
      {
        context:
          "Minimal bio · Photos browsing a vinyl record shop and making homemade pizza",
        weakOpener: "Hey there 👋 glad we matched!",
        weakScore: 2,
        strongOpener:
          "Homemade pizza + record-shop browsing is an elite Sunday combo. What album is spinning while the dough rises?",
        strongScore: 9,
        whyItWorks:
          "Warm, observant, and natural — gives them an effortless personal prompt to reply to well before the 72-hour clock runs down.",
      },
    ],
    faqHeading: "Bumble opener FAQ",
    faq: [
      {
        question:
          "Can men message first on Bumble now, and what happened to Opening Moves?",
        answer:
          "Yes — anyone in a Bumble match can send the first message now, since Bumble retired its women-message-first requirement along with the old Opening Moves prompt feature. Instead of waiting on a preset prompt, either person can jump in right away with a custom opener tied to their match's photos or bio.",
      },
      {
        question:
          "How does Bumble's 72-hour timer and one-message limit work?",
        answer:
          "Once you match on Bumble, you both have 72 hours (3 days) for either person to send an opening message before the match expires, and once sent, the other person gets a fresh 72-hour window to reply. Until they respond, each person gets just one opening message — so you cannot double-text to recover from a flat opener.",
      },
      {
        question: 'Why does Bumble warn against sending "hey" or "hi"?',
        answer: `Bumble nudges daters away from one-word greetings like "hey" because generic lines rarely earn a reply before the 72-hour timer expires. Checking your draft in ${SITE_NAME} first helps make sure your single opening message scores ${MIN_PUBLIC_SCORE}/10+ and gives your match an obvious hook to answer.`,
      },
      {
        question: "What tone works best for a Bumble first message?",
        answer:
          "Warm, observant, and lightly playful openers consistently outperform stiff compliments or overly aggressive lines on Bumble. Reference one concrete detail from their bio, interest badges, or photos, and wrap up with an easy choice or curious question.",
      },
    ],
  },
};

export const APP_PAGES_LIST: readonly AppPageConfig[] = APP_PAGE_SLUGS.map(
  (slug) => APP_PAGE_CONFIGS[slug]
);

const APP_TO_SLUG: Partial<Record<DatingApp, AppPageSlug>> = {
  Hinge: "hinge-opener-checker",
  Tinder: "tinder-opener-checker",
  Bumble: "bumble-opener-checker",
};

/**
 * Returns the dedicated SEO tool page configuration for a dating app when one exists.
 */
export function getAppPageConfigByApp(
  app: DatingApp
): AppPageConfig | undefined {
  const slug = APP_TO_SLUG[app];
  return slug ? APP_PAGE_CONFIGS[slug] : undefined;
}

/**
 * Returns the dedicated tool page path (e.g. "/hinge-opener-checker") for supported apps.
 */
export function getAppPagePath(
  app: DatingApp
): `/${AppPageSlug}` | undefined {
  return getAppPageConfigByApp(app)?.path;
}
