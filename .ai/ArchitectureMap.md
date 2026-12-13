# Architecture Map (`heyhowareyou` / Rate My Opener)

> Статус: Підтверджено.

## 1. Загальний огляд та стек
- **Фреймворк:** Next.js `16.2.1` (App Router, React `19.2.3`, TypeScript `5` у `strict` режимі).
- **Стилізація та UI:** Tailwind CSS v4 (`@tailwindcss/postcss`), `shadcn` (`radix-nova` стиль), `lucide-react`, `tw-animate-css`.
- **Автентифікація:** Clerk (`@clerk/nextjs` `^7.0.1`) — middleware (`src/middleware.ts`), `ClerkProvider`, `auth()` / `currentUser()` на сервері, `useUser()` / `useClerk()` / `<SignInButton>` на клієнті, синхронізація нових користувачів через Svix webhook (`/api/webhook/clerk`).
- **База даних:** Supabase (`@supabase/supabase-js` `^2.98.0`):
  - `src/lib/supabase-server.ts` — серверний клієнт через `SUPABASE_SERVICE_ROLE_KEY` (обходить RLS).
  - `src/lib/supabase.ts` — публічний клієнт (`NEXT_PUBLIC_SUPABASE_ANON_KEY`, наразі не використовується в маршрутах).
- **AI-провайдери:**
  - **Groq API** (`llama-3.3-70b-versatile`) — для `basic` оцінки (`/api/rate`) та переписування (`/api/improve`).
  - **OpenRouter API** (`process.env.OPENROUTER_MODEL`) — мультимодальний аналіз (`text` + до 3 зображень `base64`) для `full` режиму (`/api/rate`).
- **Платежі:** Paddle Billing API (`/transactions`, вебхук `transaction.completed` з HMAC SHA-256 перевіркою підпису).
- **Деплой / Аналітика (потребує уніфікації):**
  - Наявні `@opennextjs/cloudflare` та `wrangler.toml` (ім'я воркера `ratemyopener`, `nodejs_compat`).
  - Водночас у `src/app/layout.tsx` підключені `@vercel/analytics/next` та `@vercel/speed-insights/next`, а в `privacy/page.tsx` та `rate/route.ts` згадується Vercel (`heyhowareyou.vercel.app`).
- **Тестування:** Наразі відсутнє (потрібно налаштувати Vitest у межах Крок 4 SDLC).

---

## 2. Структура директорій (`src/`)
```text
src/
├── middleware.ts                 # Clerk middleware для App Router та /api
├── app/
│   ├── layout.tsx                # RootLayout (ClerkProvider, SidebarProvider, Analytics, Blobs)
│   ├── globals.css               # Tailwind v4 + CSS-змінні теми shadcn
│   ├── page.tsx                  # Головна (рендерить HomeClient)
│   ├── explore/page.tsx          # Top Openers (Server Component, auth + is_premium paywall)
│   ├── saved/page.tsx            # Мої збережені та закладки (Server Component, auth)
│   ├── pricing/page.tsx          # Тарифи (рендерить PricingClient)
│   ├── tips/page.tsx             # Статична сторінка порад
│   ├── sign-in/[[...sign-in]]/   # Clerk SignIn
│   ├── privacy/page.tsx          # Privacy Policy
│   ├── terms-and-conditions/     # Terms & Conditions
│   ├── robots.ts / sitemap.ts    # SEO конфіг (ratemyopener.com)
│   ├── opengraph-image.tsx       # Edge OG image
│   └── api/
│       ├── rate/route.ts         # POST: оцінка опенера (basic / full)
│       ├── improve/route.ts      # POST: покращення опенера (2 Flames)
│       ├── save/route.ts         # POST: збереження опенера в БД
│       ├── opener/route.ts       # PATCH: перемикання is_public
│       ├── bookmark/route.ts     # POST / DELETE: закладки + earn-back логіка
│       ├── credits/route.ts      # GET: баланс Flames
│       ├── me/route.ts           # GET: статус isPremium
│       ├── checkout/route.ts     # POST: створення Paddle transaction
│       └── webhook/
│           ├── clerk/route.ts    # POST: Svix webhook user.created (+3 Flames)
│           └── paddle/route.ts   # POST: Paddle webhook transaction.completed
├── components/
│   ├── ui/                       # shadcn-примітиви (button, dialog, input, separator, sheet, sidebar, skeleton, tooltip)
│   ├── AppSidebar.tsx            # Навігація та профіль користувача
│   ├── Blobs.tsx                 # Фонові декоративні градієнти та SVG noise
│   ├── HomeClient.tsx            # Основний флоу оцінки, покращення, збереження, шерингу
│   ├── PricingClient.tsx         # Сторінка тарифів
│   ├── BuyFlamesModal.tsx        # Модалка купівлі пакетів Flames
│   ├── SavedOpener.tsx           # Картка збереженого опенера + прогрес earn-back
│   ├── TopOpener.tsx             # Картка публічного опенера в /explore
│   └── CopyToClipboard.tsx       # Кнопка копіювання тексту
├── consts/index.ts               # FLAME_PACKS (10 / 30 / 100 Flames)
├── hooks/use-mobile.ts           # Хук визначення мобільного брейкпоінту (768px)
├── lib/
│   ├── supabase.ts               # Публічний клієнт Supabase
│   ├── supabase-server.ts        # Серверний клієнт Supabase (Service Role)
│   └── utils.ts                  # cn() helper (clsx + tailwind-merge)
├── types/index.ts                # OpenerType, Result, RatingMode, DatingApp
└── utils/index.ts                # getScoreColor()
```

---

## 3. Модель даних (Supabase — відновлена з коду, міграції відсутні в репо)
> **Примітка:** SQL-міграції та RLS-політики наразі не зафіксовані в репозиторії.

- **Таблиця `users`:**
  - `id` (string, Clerk `userId`, PK)
  - `credits` (number, початково `3`)
  - `is_premium` (boolean, початково `false`)
- **Таблиця `openers`:**
  - `id` (string / uuid, PK)
  - `user_id` (string, FK -> `users.id`)
  - `text` (string)
  - `score` (number)
  - `feedback` (string)
  - `is_public` (boolean)
  - `bookmark_count` (number)
  - `created_at` (timestamp)
- **Таблиця `saved_openers`:**
  - `user_id` (string)
  - `opener_id` (string)
  - `created_at` (timestamp)
- **RPC-функції в Postgres:**
  - `deduct_credits(user_id, amount)` — повертає залишок або `null`, якщо недостатньо кредитів.
  - `increment_user_credits(user_id, amount)` — нараховує або повертає кредити.

---

## 4. Зовнішні змінні оточення (без значень)
- **Supabase:** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- **Clerk:** `CLERK_WEBHOOK_SECRET` (+ стандартні ключі Clerk для `@clerk/nextjs`)
- **AI & Промпти:** `GROQ_API_KEY`, `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`, `SYSTEM_PROMPT`, `IMPROVE_PROMPT`
- **Paddle:** `PADDLE_API_KEY`, `PADDLE_WEBHOOK_SECRET`, `PADDLE_PRICE_TOP_OPENERS`, `PADDLE_PRICE_FLAMES_10`, `PADDLE_PRICE_FLAMES_30`, `PADDLE_PRICE_FLAMES_100`
- **App URL:** `NEXT_PUBLIC_APP_URL`

---

## 5. Правила архітектури для подальшої розробки
1. **Розділення шарів:**
   - UI-компоненти (`src/components/`, `src/app/**/page.tsx`) не повинні містити складної бізнес-логіки та прямих викликів зовнішніх API — HTTP-клієнти виносити в `src/services/`, валідації й чисті функції в `src/utils/` або `src/lib/`.
   - API Route Handlers (`src/app/api/`) відповідають лише за auth, rate limiting, валідацію вхідних DTO, виклик сервісів/БД та формування HTTP-відповідей.
2. **Абсолютна довіра тільки серверу:** оцінки (`score`, `feedback`), списання/нарахування кредитів, права на публікацію та платіжні статуси мають обчислюватись і перевірятись виключно на сервері.
3. **Узгодження змін:** Усі зміни схеми БД та RPC фіксуються SQL-міграціями в репозиторії (`supabase/migrations/`).
