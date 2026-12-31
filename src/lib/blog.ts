import { FULL_CONTEXT_COST, MAX_SCREENSHOTS } from "@/consts";
import { APP_PAGE_CONFIGS, type AppPageSlug } from "@/lib/app-pages";
import type { FaqItem } from "@/lib/seo";
import type { DatingApp } from "@/types";

export const BLOG_INDEX_TITLE = "Dating Opener Guides & Scored Examples";
export const BLOG_INDEX_DESCRIPTION =
  "Practical guides for Tinder, Hinge, and Bumble first messages — real 2/10 vs. 9/10 scored opener breakdowns, photo hooks for blank bios, and current app rules.";

export type BlogComparisonItem = {
  context: string;
  weakOpener: string;
  weakScore: number;
  strongOpener: string;
  strongScore: number;
  whyItWorks: string;
};

export type BlogScoredExample = {
  label?: string;
  opener: string;
  score: number;
  note: string;
};

export type BlogCtaBlock = {
  heading: string;
  description: string;
  buttonLabel: string;
};

export type BlogSection = {
  id: string;
  heading: string;
  paragraphs: readonly string[];
  bullets?: readonly { lead: string; body: string }[];
  comparisons?: readonly BlogComparisonItem[];
  scoredExamples?: readonly BlogScoredExample[];
  callout?: {
    label: string;
    text: string;
  };
};

export type BlogPost = {
  slug: string;
  metaTitle: string;
  metaDescription: string;
  title: string;
  excerpt: string;
  publishedAt: string;
  updatedAt: string;
  readingTimeMinutes: number;
  categoryLabel: string;
  appTag?: DatingApp;
  relatedAppSlug?: AppPageSlug;
  midCta: BlogCtaBlock;
  endCta: BlogCtaBlock;
  sections: readonly BlogSection[];
  faq?: readonly FaqItem[];
};

export const BLOG_POSTS: readonly BlogPost[] = [
  {
    slug: "best-hinge-openers-that-actually-get-replies",
    metaTitle: "Best Hinge Openers for Prompts & Photos",
    metaDescription:
      "Your Hinge comment lands before you even match. See real Hinge prompt replies and photo openers scored from 2/10 to 9/10 so your Like actually gets answered.",
    title:
      "Best Hinge Openers for Prompts & Photos (With Real 8+/10 Examples)",
    excerpt:
      "On Hinge, your first message shows up attached to your Like before you even match. Here are real prompt replies and photo comments that survive inbox cleanups.",
    publishedAt: "2026-12-31",
    updatedAt: "2026-12-31",
    readingTimeMinutes: 5,
    categoryLabel: "Hinge Guide",
    appTag: "Hinge",
    relatedAppSlug: "hinge-opener-checker",
    midCta: {
      heading: "About to tap Send Like on Hinge?",
      description:
        "Paste your prompt reply into the checker first and get a free 1 to 10 score in seconds.",
      buttonLabel: "Score my Hinge comment →",
    },
    endCta: {
      heading: "Test your Hinge prompt reply before you send it",
      description: `Get a free 1 to 10 score on any Hinge draft, or upload up to ${MAX_SCREENSHOTS} profile screenshots in Full Context (${FULL_CONTEXT_COST} Flames) when their prompts give you nothing to work with.`,
      buttonLabel: "Open Hinge Opener Checker →",
    },
    sections: [
      {
        id: "why-hinge-comments-work-differently",
        heading: "Why Hinge Openers Work Differently From Swipe Apps",
        paragraphs: [
          "On Tinder or Bumble, both people swipe right first and figure out what to say afterward. On Hinge, your comment lands directly on top of the specific Prompt or photo you liked, right inside their Likes You tab before they decide whether to match.",
          "That changes what works. Because Hinge pauses new matches under Your Turn Limits once someone piles up eight unanswered threads, active users regularly clear out dry Likes. A short, specific hook that takes five seconds to answer beats both bare Likes and try-hard paragraphs.",
        ],
        bullets: [
          {
            lead: "Skip photo #1 unless it has an obvious hook:",
            body: "Most people lazily tap the very first portrait. Scrolling down to Prompt #2 or photo #4 puts your comment where far fewer Likes compete.",
          },
          {
            lead: "Play along instead of interviewing:",
            body: 'Asking "Where was this taken?" feels like small talk. Making a light guess or giving them a quick two-option choice makes replying effortless.',
          },
          {
            lead: "Keep it to one or two lines:",
            body: "Long multi-part comments look intense attached to a pre-match Like. One observation plus one easy question is plenty.",
          },
        ],
      },
      {
        id: "prompt-and-photo-upgrades",
        heading: "3 Real Hinge Prompt & Photo Upgrades (2/10 vs. 9/10)",
        paragraphs: [
          'Most ignored Hinge comments aren\'t rude. They just agree with the Prompt ("Haha same!") or ask a broad question that takes too much effort to type out on a phone.',
        ],
        comparisons: [
          {
            context:
              'Her Prompt: "The way to win me over is: ordering for the table and knowing good music"',
            weakOpener:
              "Haha I have great music taste! What kind of food do you like?",
            weakScore: 3,
            strongOpener:
              "Easy, I'll handle the table order if you trust me with one wildcard appetizer. What's the one food that's an instant veto?",
            strongScore: 9,
            whyItWorks:
              "Steps straight into the scenario she wrote instead of bragging, then asks a fun, narrow food question anyone can answer in three words.",
          },
          {
            context:
              'His Prompt: "Unusual skills: parallel parking in one try" + photo holding a slightly burnt homemade pizza',
            weakOpener: "Lol teach me how to parallel park please",
            weakScore: 2,
            strongOpener:
              "One-try parallel parking is impressive, though photo 4 suggests your oven timer skills did not get the same budget. Did you still eat that pizza?",
            strongScore: 9,
            whyItWorks:
              "Everyone replies to his parking prompt the exact same way. Connecting his brag to his funniest photo starts real banter right away.",
          },
          {
            context:
              'Her profile: Three one-word Prompts ("Tequila", "Sundays", "Travel") + photo wiping out on a snowboard',
            weakOpener:
              "Not giving me much to work with on these prompts 😅 where do you like to travel?",
            weakScore: 2,
            strongOpener:
              "Skipping the one-word prompts to ask about photo 5: did you stick the next run or spend the rest of the afternoon in the lodge?",
            strongScore: 8,
            whyItWorks:
              "Complaining about lazy prompts makes the vibe awkward before you even match. Picking her most candid action shot gives her an easy story to tell.",
          },
        ],
      },
      {
        id: "hinge-lines-to-adapt",
        heading: "7 Hinge Openers You Can Adapt Today",
        paragraphs: [
          "Swap in the exact food, hobby, or photo detail from your match's profile so it sounds written for them. Check the two low-scoring traps mixed in below to see why polite comments still get skipped.",
        ],
        scoredExamples: [
          {
            label: 'For "My simple pleasures"',
            opener:
              "Quick Sunday morning ranking based on your prompt: iced coffee walk, farmers market haul, or doing nothing till noon?",
            score: 8,
            note: "Turns a cosy, passive prompt into an easy choice they can answer on the go.",
          },
          {
            label: 'The "Haha same" agreement trap (skip)',
            opener: "Haha omg literally same, couldn't agree more!",
            score: 2,
            note: "Friendly, except even if they accept your Like, neither of you has anything natural to say next.",
          },
          {
            label: "For a wedding guest photo",
            opener:
              "Important wedding guest check on photo 3: first person on the dance floor or camped out near the late-night snacks?",
            score: 9,
            note: "Almost every Hinge profile has a wedding guest photo, and this framing gets a laugh without commenting on their looks.",
          },
          {
            label: 'For "I\'m overly competitive about..."',
            opener:
              "Fair warning before I match with a sore winner: are we talking friendly trash talk or flipping the Monopoly board?",
            score: 9,
            note: "Playful exaggeration works great on competitive prompts and sets up light teasing.",
          },
          {
            label: "The photo #1 compliment trap (skip)",
            opener: "Hey! You're gorgeous, hope your week is going well",
            score: 3,
            note: "Gets lost among ten near-identical comments sitting on their main photo.",
          },
          {
            label: "For a restaurant, drink, or travel shot",
            opener:
              "That pasta spot in photo 4 looks unreal. Are you gatekeeping it or sharing the name with good company?",
            score: 8,
            note: "Specific to their photo and casually plants the idea of grabbing food together.",
          },
          {
            label: 'When they match with "Invited you to start the chat"',
            opener:
              "Glad we matched. Before we get too serious, settle a quick debate from your profile: zero-plan beach trip or packed city itinerary?",
            score: 8,
            note: "Useful when someone accepts your bare Like without writing a message first.",
          },
        ],
        callout: {
          label: "Before you tap Send Like",
          text: "Read your comment as if it popped up on your own phone lock screen. If the only obvious reply is \"haha thanks\", swap the ending for a quick either/or question.",
        },
      },
    ],
    faq: [
      {
        question:
          "What should I message when someone matches on Hinge without replying to my comment?",
        answer:
          'When Hinge shows "Invited you to start the chat", don\'t repeat your first joke or ask why they didn\'t answer it. Often they just tapped Match quickly while busy. Pivot to one different detail from their photos or badges with a short either/or question.',
      },
      {
        question:
          "Should you write a longer opener when sending a Rose on Hinge?",
        answer:
          "No. A Rose already puts you at the top of their Likes queue, so adding a four-sentence paragraph makes it feel way too heavy. Pair a Rose with a relaxed, normal one-liner tied to a specific Prompt or candid photo so it feels confident rather than intense.",
      },
      {
        question:
          "What do you comment on Hinge when all three Prompts are one-word answers?",
        answer: `Ignore the text Prompts completely and zoom in on photos 3 to 6: a dog, a drink on the table, a concert clip, or a vacation backdrop. You can also drop up to ${MAX_SCREENSHOTS} Hinge screenshots into Check My Opener's Full Context mode to spot photo hooks automatically.`,
      },
    ],
  },
  {
    slug: "what-to-say-instead-of-hey-on-tinder",
    metaTitle: "What to Say Instead of Hey on Tinder",
    metaDescription:
      'Sending "hey" on Tinder gets buried fast. Here are real Tinder openers scored from 2/10 to 9/10 so you know what actually gets a reply.',
    title: 'What to Say Instead of "Hey" on Tinder (Scored Examples)',
    excerpt:
      '"Hey" isn\'t offensive, it just dumps all the work on the other person. Here are short, normal Tinder first messages that actually get an answer.',
    publishedAt: "2026-12-28",
    updatedAt: "2026-12-28",
    readingTimeMinutes: 4,
    categoryLabel: "Tinder Guide",
    appTag: "Tinder",
    relatedAppSlug: "tinder-opener-checker",
    midCta: {
      heading: "Already typed a draft for your match?",
      description:
        "Paste it into the checker and get a free 1 to 10 score before you send it.",
      buttonLabel: "Score my Tinder opener →",
    },
    endCta: {
      heading: "Try your own Tinder opener first",
      description: `Get a free 1 to 10 score on any text draft, or drop up to ${MAX_SCREENSHOTS} profile screenshots into Full Context (${FULL_CONTEXT_COST} Flames) when their bio is empty.`,
      buttonLabel: "Open Tinder Opener Checker →",
    },
    sections: [
      {
        id: "why-hey-gets-ignored",
        heading: 'Why "Hey" Dies in a Tinder Inbox',
        paragraphs: [
          'Nobody gets mad when you send "hey" or "how\'s your week." They just see it on their lock screen while waiting for coffee, think "I\'ll reply later," and never open the thread again.',
          'The problem isn\'t that "hey" is boring. It\'s that you\'re asking a stranger to invent a conversation topic from scratch. Give them something specific they can answer in five seconds and your reply rate jumps immediately.',
        ],
      },
      {
        id: "three-real-upgrades",
        heading: "3 Quick Fixes: From Ignored to Answered",
        paragraphs: [
          "You don't need pickup lines from Reddit or weird compliments. Usually it just takes pointing at one real thing on their profile and making a light guess.",
        ],
        comparisons: [
          {
            context:
              'Her profile: Photo holding two different iced drinks, bio says "indecisive"',
            weakOpener:
              "Hey! Haha what are you drinking in that second pic?",
            weakScore: 3,
            strongOpener:
              'Two drinks at once definitely backs up the "indecisive" bio. Are those both yours or are you holding one hostage?',
            strongScore: 9,
            whyItWorks:
              "It connects her photo to the one word in her bio and gives her an easy joke to play along with.",
          },
          {
            context:
              "His profile: Mirror gym selfie, photo cooking steak, Spotify tag for Fred again..",
            weakOpener: "Hey handsome, how's your weekend going?",
            weakScore: 2,
            strongOpener:
              "Serious question about photo 3: how did that steak turn out, and are you actually a good cook or was that a one-time flex?",
            strongScore: 8,
            whyItWorks:
              "Playful teasing beats a generic compliment every time because it gives him an excuse to brag or laugh at himself.",
          },
          {
            context:
              "Her profile: Zero text in bio, photos in Lisbon, a dachshund on a couch",
            weakOpener:
              "No bio? Guess I have to do all the work here 😅",
            weakScore: 2,
            strongOpener:
              "Since you left the bio blank, I'm interviewing the dachshund instead. Is he friendly or does he judge everyone who comes over?",
            strongScore: 9,
            whyItWorks:
              "Complaining about an empty bio sounds salty. Bringing up the dog in a funny way makes replying easy.",
          },
        ],
      },
      {
        id: "short-openers-to-steal",
        heading: "6 Short Tinder Lines You Can Adapt",
        paragraphs: [
          "Swap in one detail from your match's photos or tags so it doesn't read like a copy-paste template. Notice how the two weak ones below sound polite on paper, yet leave the chat nowhere to go.",
        ],
        scoredExamples: [
          {
            label: "For a travel photo",
            opener:
              "Wait, is photo 4 in Barcelona or am I totally off?",
            score: 8,
            note: "Short, normal, and people almost always write back to confirm or correct your guess.",
          },
          {
            label: "The polite dead end (skip)",
            opener:
              "Hey! You have a great smile, how has your day been?",
            score: 3,
            note: 'Nice enough, except the only logical answer is "thanks, good, you?" and then the chat stalls.',
          },
          {
            label: "For food or drink photos",
            opener:
              "You look like you have strong opinions on tacos. Best spot in town, go.",
            score: 8,
            note: 'Works way better than "do you like Mexican food?" and naturally sets up a first date spot.',
          },
          {
            label: "Quick either/or for sparse profiles",
            opener:
              "Quick Sunday check based on your photos: out till 2am person or farmers market at 9am person?",
            score: 8,
            note: "Takes three words to answer on a phone keyboard, even when they gave you no bio.",
          },
          {
            label: "The overused Google line (skip)",
            opener:
              "Do you have a map? Because I just got lost in your eyes.",
            score: 2,
            note: "Unless your whole profile is pure comedy, recycled pickup lines mostly get an eye-roll.",
          },
          {
            label: "Direct and relaxed",
            opener:
              "Skipping the cheesy pickup lines. You seem genuinely fun, what's been the best part of your week?",
            score: 8,
            note: "When nothing on their profile stands out, honest and normal beats trying too hard.",
          },
        ],
        callout: {
          label: "10-second rule",
          text: "Before you hit send, ask yourself what you'd type back if someone sent that exact text to you. If you'd have to stop and think, make the question simpler.",
        },
      },
    ],
    faq: [
      {
        question: 'Is "hey" ever okay on Tinder?',
        answer:
          "Sometimes it works if you're already both online right when you match and attraction is high, but most of the time it sinks under newer messages. Adding even six extra words about one of their photos gives you a much better shot.",
      },
      {
        question:
          "What if we matched days ago and neither of us said anything?",
        answer:
          'Don\'t apologize for the delay or make it weird with "sorry I\'m never on here." Just send a normal opener about something on their profile as if you matched ten minutes ago.',
      },
    ],
  },
  {
    slug: "bumble-first-message-examples",
    metaTitle: "Bumble First Message Examples (72h Rule)",
    metaDescription:
      "Anyone can message first on Bumble now, and you only get one shot on a 72-hour clock. See real Bumble first message examples scored 2/10 to 9/10.",
    title:
      "Bumble First Message Examples That Actually Get Replies (Under the 72-Hour Rule)",
    excerpt:
      "Most Bumble advice online is still stuck in 2023. Anyone can message first now, Opening Moves are gone, and you get one shot on a 72-hour timer — here is what actually gets an answer.",
    publishedAt: "2026-12-25",
    updatedAt: "2026-12-25",
    readingTimeMinutes: 6,
    categoryLabel: "Bumble Guide",
    appTag: "Bumble",
    relatedAppSlug: "bumble-opener-checker",
    midCta: {
      heading: "Got a Bumble opener sitting in your text box?",
      description:
        "You only get one message before the chat unlocks. Score your draft 1–10 for free before you spend it.",
      buttonLabel: "Check my Bumble opener →",
    },
    endCta: {
      heading: "Test your Bumble first message before you hit send",
      description: `Free 1–10 score for any draft — or upload up to ${MAX_SCREENSHOTS} Bumble screenshots in Full Context (${FULL_CONTEXT_COST} Flames) for tailored rewrites.`,
      buttonLabel: "Open Bumble Opener Checker →",
    },
    sections: [
      {
        id: "new-bumble-rules",
        heading: "How Bumble's 72-Hour & One-Message Rules Change Your Opener",
        paragraphs: [
          "If you search for Bumble opener advice right now, half the articles still tell women how to beat a 24-hour clock or tell men how to reply to Opening Moves. None of that is how Bumble works anymore.",
          "Bumble dropped the women-message-first rule and retired Opening Moves altogether. Now either person in a match can talk first — and you both get 72 hours (three full days) instead of 24. Once someone sends an opener, the other person gets a fresh 72-hour window to write back.",
          "Here is the catch people miss: you each get one opening message. Until your match replies, the chat stays locked against follow-ups. You cannot send a quick \"hey\" and then rescue it ten minutes later with an actual joke — and if you type \"hi\" or \"hey,\" Bumble literally pops up a nudge telling you to try harder.",
        ],
        bullets: [
          {
            lead: "Either person can go first:",
            body: "Guys waiting around out of old habit are losing matches to people who just say something normal and fun within the first few hours.",
          },
          {
            lead: "No double-text safety net:",
            body: "Your first line has to carry the hook by itself. If it leaves them nothing easy to reply to, your thread quietly expires three days later.",
          },
          {
            lead: "Easy beats clever:",
            body: "A 9/10 Bumble opener doesn't look like stand-up comedy. It notices one real detail on their profile and gives them a five-second question to answer.",
          },
        ],
      },
      {
        id: "weak-vs-strong-breakdowns",
        heading:
          "Why Most Bumble First Messages Die (2/10 vs. 9/10 Breakdowns)",
        paragraphs: [
          "A dead opener usually makes one of two mistakes: it gives the other person zero material to work with (\"hey how's your week\"), or it asks an HR-style question they don't feel like typing out on their phone between errands.",
          "Compare how small tweaks turn a forgettable message into an easy reply — whether you're messaging a guy or a girl first.",
        ],
        comparisons: [
          {
            context:
              'Her profile: Photo holding an iced matcha at an airport gate + Bio: "chronically early to flights"',
            weakOpener: "Haha I get to the airport early too! Where were you flying?",
            weakScore: 4,
            strongOpener:
              "Define \"chronically early\" — are we talking 2 hours with an iced matcha or sitting at the gate before the crew even shows up?",
            strongScore: 9,
            whyItWorks:
              "Skips the boring travel-itinerary question and teases the exact phrase she wrote, giving her two funny extremes to pick from.",
          },
          {
            context:
              "His profile: Golden retriever in the front seat + photo burning pancakes on a camping stove",
            weakOpener: "Hey! Cute dog 😊 how's your Sunday going?",
            weakScore: 2,
            strongOpener:
              "Be honest, did your dog eat those burnt camp pancakes out of loyalty or did even he refuse?",
            strongScore: 9,
            whyItWorks:
              "Every match compliments the dog. Connecting the dog to his funniest photo immediately sets up light banter.",
          },
          {
            context:
              'Her profile: Interest tags "Thrifting", "spicy margaritas", "indie gigs" · No written bio',
            weakOpener: "Hey gorgeous, love your vibe! What kind of music are you into?",
            weakScore: 3,
            strongOpener:
              "Quick tie-breaker based on your tags: Saturday afternoon thrift haul or front row at a tiny loud gig?",
            strongScore: 8,
            whyItWorks:
              "\"What music are you into?\" feels like a pop quiz. An either/or choice built from her own tags takes four words to answer.",
          },
          {
            context:
              'His profile: Bio says "will out-cook any Italian spot in town"',
            weakOpener: "Ooh bold claim! What do you like to cook?",
            weakScore: 4,
            strongOpener:
              "Big claim in your bio — if I show up with wine, what pasta dish are you putting your reputation on?",
            strongScore: 9,
            whyItWorks:
              "Confident, slightly flirty, and lets him brag about his signature dish while casually planting the idea of a date.",
          },
        ],
      },
      {
        id: "copy-ready-bumble-openers",
        heading:
          "8 Bumble Openers You Can Adapt Today (Scored 4/10 to 9/10)",
        paragraphs: [
          "Don't copy-paste a line that has nothing to do with their profile — anyone who dates regularly can smell a recycled template in half a second. Instead, grab the structure that fits what you see on their card and swap in one real detail.",
          "Notice the two 4/10 traps mixed in below so you can spot why \"polite\" openers often stall out.",
        ],
        scoredExamples: [
          {
            label: "For a travel or beach photo",
            opener:
              "Wait, I recognize that coastline — Amalfi or did I just embarrass myself in geography?",
            score: 8,
            note: "People love correcting a confident guess almost as much as confirming a right one. Either way, they reply.",
          },
          {
            label: "The polite interview trap (avoid)",
            opener:
              "Love your travel photos! What's your favorite place you've ever visited?",
            score: 4,
            note: "Sounds friendly, but picking one favorite trip out of their whole life takes too much effort for a first text.",
          },
          {
            label: "For a foodie or coffee photo",
            opener:
              "Serious neighborhood test: if we only get one coffee spot within walking distance, where are you taking me?",
            score: 8,
            note: "Local, specific, and naturally steers the chat toward meeting up without sounding pushy.",
          },
          {
            label: "For a pet photo (cat or dog)",
            opener:
              "Important logistics question: does your cat have veto power over Bumble matches, and how hard is she to bribe?",
            score: 9,
            note: "Playful framing that beats \"cute cat!\" ten times out of ten.",
          },
          {
            label: "When their profile is almost empty",
            opener:
              "You gave me zero bio to work with, so I'm guessing based on photo #2 alone: spontaneous weekend trip person or stay-in-till-noon person?",
            score: 8,
            note: "Acknowledges the sparse bio lightly without sounding annoyed, then hands them an easy binary choice.",
          },
          {
            label: "The generic weekend trap (avoid)",
            opener: "Hey! Glad we matched — any fun plans for the weekend?",
            score: 3,
            note: "They already got this exact sentence from four other people on Friday afternoon.",
          },
          {
            label: "Warm & direct (zero games)",
            opener:
              "I'll skip trying to invent a clever pickup line — you look genuinely fun to be around. Best highlight of your week so far?",
            score: 8,
            note: "Sincere confidence still works when it sounds relaxed and human rather than rehearsed.",
          },
          {
            label: "Playful win-win bet",
            opener:
              "If I guess your go-to karaoke song in two tries, first round of drinks is on you. Deal?",
            score: 9,
            note: "High energy, short enough to read on a lock-screen preview, and hard not to answer.",
          },
        ],
        callout: {
          label: "Quick self-check",
          text: "Read your draft out loud before sending. If the easiest honest reply to your message is just \"thanks\" or \"good, you?\", rewrite the ending into an either/or choice.",
        },
      },
      {
        id: "mistakes-that-waste-your-one-message",
        heading: "3 Habits That Quietly Waste Your 72-Hour Window",
        paragraphs: [
          "Having three days instead of 24 hours took away the old panic on Bumble, which is nice — except it created a new problem: people procrastinate until match excitement goes completely cold.",
        ],
        bullets: [
          {
            lead: "Waiting two days to look \"unbothered\":",
            body: "By hour 55, they barely remember swiping right. Sending a relaxed opener the same evening you match converts far better than playing hard to get.",
          },
          {
            lead: "Sending a pure physical compliment:",
            body: "\"You're stunning\" puts them in an awkward spot where anything beyond \"thank you!\" feels forced. Pair attraction with a real question.",
          },
          {
            lead: "Writing a five-sentence paragraph:",
            body: "Remember that Bumble locks you to one message until they answer, so some people overcompensate and cram three topics into one wall of text. Keep it to one hook and two sentences max.",
          },
        ],
      },
    ],
    faq: [
      {
        question: "Should guys message first on Bumble or wait for her?",
        answer:
          "Message first. Now that Bumble lets either person open the chat, plenty of women assume a guy who sits silent for two days just isn't that interested. If you matched and you already see a good detail on her profile, send the opener while the match is fresh.",
      },
      {
        question:
          "Can you send a second message on Bumble if they haven't replied yet?",
        answer:
          "No — Bumble gives each person one opening message, and the input box stays locked against follow-up texts until your match replies. Once both people have spoken, the chat opens into a normal back-and-forth thread.",
      },
      {
        question:
          "What is the best Bumble first message when their bio is blank?",
        answer: `Zoom in on one detail in their photos — a drink on the table, a dog leash, a concert wristband, or the backdrop of photo #3 — and make a light either/or guess about it. You can also upload up to ${MAX_SCREENSHOTS} profile screenshots in Check My Opener's Full Context mode to pull specific photo hooks automatically.`,
      },
    ],
  },
];

/**
 * Returns all published blog posts in display order (newest first).
 */
export function getAllBlogPosts(): readonly BlogPost[] {
  return BLOG_POSTS;
}

/**
 * Finds a single blog post by its URL slug.
 */
export function getBlogPostBySlug(slug: string): BlogPost | undefined {
  return BLOG_POSTS.find((post) => post.slug === slug);
}

/**
 * Returns blog posts associated with a specific app checker page.
 */
export function getBlogPostsForApp(appSlug: AppPageSlug): BlogPost[] {
  return BLOG_POSTS.filter((post) => post.relatedAppSlug === appSlug);
}

/**
 * Resolves the primary checker CTA destination for a blog post
 * (either its dedicated app checker or the universal homepage checker).
 */
export function getBlogPostCheckerPath(
  post: Pick<BlogPost, "relatedAppSlug">
): string {
  if (post.relatedAppSlug) {
    return APP_PAGE_CONFIGS[post.relatedAppSlug].path;
  }
  return "/";
}
