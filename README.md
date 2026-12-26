# Check My Opener (`checkmyopener.com`)

AI-powered dating app opener checker and improver for **Tinder**, **Hinge**, **Bumble**, and **OkCupid** — live at [https://checkmyopener.com](https://checkmyopener.com).

Paste a draft first message (with optional profile screenshots in **Full Context** mode) for an instant **1–10** calibrated score, honest feedback, and 2–3 sharper rewrites that can be copied or saved directly to **My Openers**.

---

## Tech Stack

- **Framework:** Next.js `16.2` (App Router, React `19`, TypeScript `strict`)
- **Design System:** Tailwind CSS v4 + `shadcn/ui` — **«Espresso & Apricot»** (`Fraunces` + `DM Sans` via `next/font/google`, semantic tokens in `src/app/globals.css`)
- **Auth:** Clerk (`@clerk/nextjs` v7, Svix `user.created` webhook granting `5` starter Flames)
- **Database:** Supabase Postgres (RLS + atomic credit & earn-back bookmark RPCs in `supabase/migrations/`)
- **AI Providers:** Groq (free `Basic` rating) + OpenRouter / Google Gemini multimodal (paid `Full Context` & `Improve` rewrites)
- **Payments:** Paddle Billing v2 Live Overlay (`src/lib/paddle-client.ts` + HMAC-verified webhook & refund adjustments)
- **Rate Limiting & Analytics:** Upstash Redis sliding-window rate limiter, Cloudflare Web Analytics, cookieless PostHog funnel events
- **Deployment:** Cloudflare Workers via `@opennextjs/cloudflare` (`wrangler.toml`)

---

## Scripts

```bash
# Local development (user-managed)
npm run dev

# Verification & tests
npx tsc --noEmit
npm run lint
npm test

# Cloudflare Workers preview & deploy (user-managed)
npm run preview
npm run deploy
```

---

## Project Documentation

- [`AGENTS.md`](./AGENTS.md) — workspace command & workflow rules
- [`.ai/ArchitectureMap.md`](./.ai/ArchitectureMap.md) — full directory map, data model, API routes, and environment variables
- [`.ai/DesignSystem.md`](./.ai/DesignSystem.md) — Design System v2 («Espresso & Apricot») tokens, typography, and component standards
- [`.ai/features/go-live-launch/PLAN.md`](./.ai/features/go-live-launch/PLAN.md) — Go-Live & Phase 5 UI Redesign roadmap
- [`.ai/features/seo-growth/PLAN.md`](./.ai/features/seo-growth/PLAN.md) — SEO app pages, `/blog` cadence, and growth plan
