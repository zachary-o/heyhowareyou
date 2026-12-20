# Tasks: Production Hardening (`production-hardening`)

Декомпозиція реалізації на атомарні, ізольовані задачі відповідно до [PRD.md](file:///Users/zach/React/heyhowareyou/.ai/features/production-hardening/PRD.md), [UX_FLOW.md](file:///Users/zach/React/heyhowareyou/.ai/features/production-hardening/UX_FLOW.md), [CONTRACTS.md](file:///Users/zach/React/heyhowareyou/.ai/features/production-hardening/CONTRACTS.md) та [DesignSystem.md](file:///Users/zach/React/heyhowareyou/.ai/DesignSystem.md).

---

## Граф залежностей
```text
Task 1 (Vitest, типи, константи, .env.example)
 ├── Task 2 (SQL-міграція Supabase)
 ├── Task 3 (crypto.ts + validation.ts — TDD)
 │    └── Task 4 (ratelimit.ts + prompts/ + services/ai.ts — TDD)
 │         ├── Task 5 (API: rate, improve, save, opener, bookmark — TDD)
 │         └── Task 6 (API: checkout, webhook/paddle, webhook/clerk — TDD)
 ├── Task 7 (image-compression.ts + HomeClient + CSS токени — TDD)
 └── Task 8 (PricingClient, BuyFlamesModal, explore, saved, TopOpener, layout/sidebar)
      └── Task 9 (SEO, Legal, tips lint fixes, очищення @vercel/*, фінальний build)
```

---

## Task 1: Налаштування Vitest, спільних констант, типів та `.env.example` — `[x] Виконано`
- **Ціль і AC:** Підготувати тест-раннер, оновити тарифи та спільні бізнес-константи й DTO-типи як єдине джерело правди (AC-8, AC-11).
- **Файли:**
  - `package.json` (додати `vitest`, `@upstash/ratelimit`, `@upstash/redis`, скрипти `test`, `test:watch`)
  - `vitest.config.ts` (новий, із `@/*` path alias)
  - `src/types/index.ts` (додати `AllowedImageMime`, `ScreenshotPayload`, `RateResponse`, `ImproveResponse`, оновити `OpenerType`)
  - `src/consts/index.ts` (оновити `FLAME_PACKS`: `flames_15` \$3.99, `flames_35` \$6.99, `flames_100` \$14.99; додати `FULL_CONTEXT_COST = 3`, `IMPROVE_COST = 2`, `INITIAL_CREDITS = 5`, `MIN_PUBLIC_SCORE = 7`, `EARN_BACK_THRESHOLD = 5`, `MAX_OPENER_LENGTH = 500`, `MAX_SCREENSHOTS = 3`, `DATING_APPS`)
  - `.env.example` (новий, з переліком усіх потрібних ключів без секретів)
- **Контракти:**
  - `FLAME_PACKS` (`flames_15`, `flames_35`, `flames_100`), `ScreenshotPayload`, `RateResponse`, `ImproveResponse` з `CONTRACTS.md §2`.
- **Definition of Done (DoD):**
  - Залежності встановлені, `vitest.config.ts` резолвить `@/*`.
  - `npx tsc --noEmit` проходить без помилок.
  - `npm test -- --run` успішно запускає тест-раннер.

---

## Task 2: Ідемпотентна SQL-міграція Supabase — `[x] Виконано`
- **Ціль і AC:** Зафіксувати схему таблиць, індекси, RLS та атомарні RPC-функції в репозиторії з урахуванням безпечного оновлення існуючої БД (AC-7, AC-9, AC-11).
- **Файли:**
  - `supabase/migrations/0001_initial_schema.sql` (новий)
- **Контракти:**
  - Таблиці `users`, `openers` (включно з `earn_back_high_water`), `saved_openers` (`PRIMARY KEY (user_id, opener_id)`), `processed_transactions`.
  - Індекси для `/explore` (`is_public, score, created_at desc`) та `/saved` (`user_id, created_at desc`).
  - RLS на всіх таблицях.
  - RPC `deduct_credits`, `increment_user_credits`, `add_public_bookmark`, `remove_public_bookmark`, `adjust_user_credits_floor` з `CONTRACTS.md §4, §6`.
- **Definition of Done (DoD):**
  - Міграція ідемпотентна (`IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`, `CREATE OR REPLACE FUNCTION`).
  - Містить backfill `earn_back_high_water = GREATEST(earn_back_high_water, bookmark_count)` для існуючих рядків.

---

## Task 3: Криптографія вебхуків/токенів та валідація даних (`crypto.ts`, `validation.ts`) — TDD — `[x] Виконано`
- **Ціль і AC:** Реалізувати чисті, 100% тестовані функції підпису `ratingToken`, перевірки підписів Paddle/Clerk із захистом від replay-атак, валідацію вхідних DTO та безпечний парсинг LLM JSON (AC-1, AC-3, AC-4, AC-9).
- **Файли:**
  - `src/lib/crypto.ts` (новий)
  - `src/lib/validation.ts` (новий)
  - `src/lib/__tests__/crypto.test.ts` (новий)
  - `src/lib/__tests__/validation.test.ts` (новий)
- **Контракти:**
  - `signRatingToken(payload, secret)` / `verifyRatingToken(token, expectedPayload, secret)` (перевірка HMAC-SHA256 та `exp`).
  - `verifyPaddleSignature(rawBody, signature, secret, nowMs)` (constant-time + `ts` в межах ±5 хв).
  - `verifyClerkSignature(rawBody, svixId, svixTimestamp, svixSignature, secret, nowMs)` (constant-time + `svix-timestamp` в межах ±5 хв).
  - `validateRateRequest`, `validateImproveRequest`, `validateSaveRequest`, `parseRateResult`, `parseImproveResult` (зняття `` ```json `` огортки, перевірка `score` integer `1..10`, `variants` масив 2–3 рядків).
- **Definition of Done (DoD):**
  - Субагент-тестувальник створює тести (Red phase) → субагент-розробник реалізує модулі (Green phase).
  - Усі unit-тести в `src/lib/__tests__/` проходять; `npx tsc --noEmit` без помилок.

---

## Task 4: Rate Limiting (`ratelimit.ts`), Промпти (`prompts/`) та AI-сервіс (`services/ai.ts`) — TDD — `[x] Виконано`
- **Ціль і AC:** Інкапсулювати Upstash Redis rate limiting, перенести системні промпти в код із eval-тестами структури та виділити роботу з Groq/OpenRouter у єдиний сервіс (AC-1, AC-3, AC-5, AC-11).
- **Файли:**
  - `src/lib/ratelimit.ts` (новий)
  - `src/prompts/rate.ts` (новий)
  - `src/prompts/improve.ts` (новий)
  - `src/services/ai.ts` (новий)
  - `src/services/__tests__/ai.test.ts` (новий)
  - `src/prompts/__tests__/prompts.test.ts` (новий)
- **Контракти:**
  - `checkRateLimit({ identifier, tier: "guest" | "user" })` → `{ allowed: boolean, retryAfterSeconds?: number }`.
  - `buildRateSystemPrompt(app?, hasScreenshots?)`, `buildImproveSystemPrompt(app?, hasScreenshots?)`.
  - `rateOpenerWithAI(...)` та `improveOpenerWithAI(...)` з `CONTRACTS.md §1, §3.1, §3.2`.
- **Definition of Done (DoD):**
  - Тести мокують `fetch` і перевіряють як Groq, так і OpenRouter гілки (включно з `Improve` зі скріншотами та без них).
  - Усі тести проходять; `npx tsc --noEmit` без помилок.

---

## Task 5: Безпечні API-маршрути оцінки, покращення, збереження та закладок — TDD — `[x] Виконано`
- **Ціль і AC:** Оновити `/api/rate`, `/api/improve`, `/api/save`, `/api/opener`, `/api/bookmark` згідно з контрактами безпеки, повернення кредитів та чесного earn-back (AC-1, AC-2, AC-3, AC-4, AC-5, AC-7).
- **Файли:**
  - `src/app/api/rate/route.ts`
  - `src/app/api/improve/route.ts`
  - `src/app/api/save/route.ts`
  - `src/app/api/opener/route.ts`
  - `src/app/api/bookmark/route.ts`
  - `src/app/api/__tests__/content-routes.test.ts` (новий)
- **Контракти:**
  - Статуси `400`, `401`, `402`, `403`, `404`, `413`, `429`, `502` з `CONTRACTS.md §3.1–§3.5`.
  - Повернення `ratingToken` у `/api/rate` та обов'язкова верифікація в `/api/save`.
  - Атомарні RPC `add_public_bookmark` / `remove_public_bookmark` у `/api/bookmark`.
- **Definition of Done (DoD):**
  - Тести маршрутів перевіряють усі граничні випадки (rate limit, невалідний `ratingToken`, `score < 7`, відкат кредитів при збої AI, заборону букумарку власного/приватного опенера).
  - `npm test` і `npx tsc --noEmit` зелені.

---

## Task 6: Платіжні API та Вебхуки (`/api/checkout`, `/api/webhook/paddle`, `/api/webhook/clerk`) — TDD — `[x] Виконано`
- **Ціль і AC:** Виправити редіректи чекауту, додати idempotency і рефанди в Paddle webhook, підвищити `INITIAL_CREDITS` до `5` у Clerk webhook (AC-8, AC-9).
- **Файли:**
  - `src/app/api/checkout/route.ts`
  - `src/app/api/webhook/paddle/route.ts`
  - `src/app/api/webhook/clerk/route.ts`
  - `src/app/api/__tests__/webhooks.test.ts` (новий)
- **Контракти:**
  - `CONTRACTS.md §3.6, §3.7`.
  - `checkout.url`: `/?purchased=true` для `flames_*`, `/explore?success=true` для `top_openers`.
- **Definition of Done (DoD):**
  - Тести покривають: дублікат `transaction_id`, прострочений timestamp, невалідний підпис, `transaction.completed` для Flames та `top_openers`, `transaction.adjusted` (refund), `user.created` з `5` кредитами.
  - `npm test` і `npx tsc --noEmit` зелені.

---

## Task 7: Клієнтське стиснення зображень, CSS-токени та оновлення `HomeClient` — `[x] Виконано`
- **Ціль і AC:** Забезпечити Mobile-First роботу зі скріншотами (стиснення до `1024px`, мініатюри прев'ю, дисклеймер), передачу контексту в `Improve` з рендером 2–3 варіантів, фікс дублікату `Save → Share` та банер покупки (AC-2, AC-5, AC-6, AC-9).
- **Файли:**
  - `src/lib/image-compression.ts` (новий)
  - `src/lib/__tests__/image-compression.test.ts` (новий)
  - `src/app/globals.css` (додати семантичні змінні з `DesignSystem.md`)
  - `src/components/HomeClient.tsx`
- **Контракти & DesignSystem:**
  - `UX_FLOW.md §2.1, §3` + `CONTRACTS.md §2.2, §3.1–§3.3`.
  - `savedOpenerRef.current` зберігається у `handleSave`; у `handleSubmit` зберігається `ratingToken` для передачі в `/api/save`.
- **Definition of Done (DoD):**
  - Тести для утиліт обробки зображень та формування payload проходять.
  - Мініатюри коректно звільняють `URL.revokeObjectURL`.
  - `npx tsc --noEmit` та `npm run lint` для змінених файлів без помилок.

---

## Task 8: Виправлення `PricingClient`, `BuyFlamesModal`, `/explore`, `/saved`, `TopOpener` та `layout`/`AppSidebar` — `[x] Виконано`
- **Ціль і AC:** Вирішити баги авторизації/помилок у чекауті, узгодити `7+`, виправити `/explore` та `/saved`, зафіксувати `SidebarTrigger` і прибрати Vercel-аналітику (AC-8, AC-9, AC-10, AC-11).
- **Файли:**
  - `src/components/PricingClient.tsx` (замінити `window.location.href` мутацію для сумісності з `react-hooks/immutability`, перевіряти `isSignedIn` та `!res.ok`, показувати баланс, оновити текст на `7+`)
  - `src/components/BuyFlamesModal.tsx` (перевіряти `isSignedIn` та `!res.ok`, показувати помилки)
  - `src/app/explore/page.tsx` (фільтр `score >= 7`, пагінація `.limit(20)`, передача `savedOpenerIds`, банер `?success=true`)
  - `src/components/TopOpener.tsx` (приймає `initialSaved: boolean`, `aria-label` на кнопках, можливість зняти/поставити закладку без 500 помилки)
  - `src/app/saved/page.tsx` (пропускати `.in()` для порожнього масиву, фільтрувати `is_public = true` для закладок)
  - `src/app/layout.tsx` (`fixed` для `SidebarTrigger`, прибрати `@vercel/analytics` та `@vercel/speed-insights`)
  - `src/components/AppSidebar.tsx` (брендинг `Rate My Opener` + фірмовий слоган)
- **Definition of Done (DoD):**
  - `npm run lint` на цих файлах без помилок (`react-hooks/immutability` вирішено).
  - `npx tsc --noEmit` без помилок.

---

## Task 9: Уніфікація бренду, SEO, Legal, `tips/page.tsx` та фінальна верифікація — `[x] Виконано` — `[/] В роботі`
- **Ціль і AC:** Виправити 13 помилок ESLint у `tips`, оновити юридичні тексти й SEO під **Rate My Opener** + `NEXT_PUBLIC_APP_URL` + Cloudflare Workers + OpenRouter, прибрати зайві Vercel-пакети (AC-11).
- **Файли:**
  - `src/app/tips/page.tsx` (екранування сутностей, узгодження формулювання про калібрування AI)
  - `src/app/privacy/page.tsx` (OpenRouter + Cloudflare Workers + згадка про скріншоти третіх осіб, прибрати `noindex`)
  - `src/app/terms-and-conditions/page.tsx` (актуальний бренд і `NEXT_PUBLIC_APP_URL` / `Rate My Opener`, прибрати `noindex`)
  - `src/app/layout.tsx`, `src/app/robots.ts`, `src/app/sitemap.ts`, `src/app/opengraph-image.tsx` (спільний `APP_URL` helper із `NEXT_PUBLIC_APP_URL`)
  - `package.json` (видалити `@vercel/analytics` та `@vercel/speed-insights`)
- **Definition of Done (DoD):**
  - `npm test` — 100% зелені.
  - `npm run lint` — 0 помилок, 0 попереджень.
  - `npx tsc --noEmit` — 0 помилок.
  - `npm run build` — успішна збірка.
