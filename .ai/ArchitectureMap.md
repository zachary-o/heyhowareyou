# Architecture Map (Check My Opener / `heyhowareyou`)

> Статус: **LIVE IN PRODUCTION** (`https://checkmyopener.com`, оновлено після завершення Go-Live Фаз 1–4 та Фази 5 — повного редизайну UI «Espresso & Apricot»).

## 1. Загальний огляд та стек
- **Фреймворк:** Next.js `16.2.1` (App Router, React `19.2.3`, TypeScript `5` у `strict` режимі).
- **Стилізація та UI:** Tailwind CSS v4 (`@tailwindcss/postcss`), дизайн-система v2 **«Espresso & Apricot»** (`Fraunces` + `DM Sans` через `next/font/google`, семантичні CSS-токени в `src/app/globals.css`), `shadcn` (`radix-nova` стиль), `sonner` (`Toaster` у світлій темі), `lucide-react`, `tw-animate-css`.
- **Автентифікація:** Clerk (`@clerk/nextjs` `^7.0.1`) — middleware (`src/middleware.ts`), `ClerkProvider` (світла тема `Espresso & Apricot`), `auth()` / `currentUser()` на сервері, `useUser()` / `useAuth().getToken()` / `useClerk()` / `<SignInButton>` на клієнті, синхронізація нових користувачів через Svix webhook (`/api/webhook/clerk`, стартовий баланс `5 Flames`) + ідемпотентна lazy-страховка `ensureUserExists` (`GET /api/credits`, `RootLayout`, `deductUserCredits`).
- **База даних:** Supabase (`@supabase/supabase-js` `^2.98.0`) + Supabase CLI (`supabase/`):
  - `src/lib/supabase-server.ts` — серверний клієнт через `SUPABASE_SERVICE_ROLE_KEY` (обходить RLS).
  - `supabase/migrations/0001_initial_schema.sql` — ідемпотентна SQL-міграція таблиць, RLS та атомарних RPC.
- **Rate Limiting:** Upstash Redis (`@upstash/ratelimit`, `@upstash/redis`) — sliding window (`10/1h` для гостей по IP, `30/1h` для авторизованих, fail-closed у `production`).
- **AI-провайдери:**
  - **Groq API** (`process.env.GROQ_MODEL`, напр. `qwen/qwen3.8-27b`) — для безкоштовної `basic` оцінки (`/api/rate`) під Upstash Redis rate limit.
  - **OpenRouter API** (`AI_MULTIMODAL_PROVIDER=openrouter`, `OPENROUTER_MODEL=anthropic/claude-sonnet-4.6`) або **Google Gemini API** (`gemini-2.5-flash` зі строгою `responseSchema`) — для **всіх платних дій за Flames**: `full` оцінки (3🔥, `text` + до 3 стиснених скріншотів) та `improve` (2🔥, з або без скріншотів).
  - **Dev Mock (`AI_MOCK=true`)** — режим розробки без реальних викликів AI API (ігнорується в `production`).
- **Платежі:** Paddle Billing v2 Live API (`PADDLE_ENV=production`, `/transactions` + Paddle.js v2 Light Overlay через `src/lib/paddle-client.ts`, вебхуки `transaction.completed` із підтримкою `quantity` та рефанди `adjustment.created` / `adjustment.updated` / `transaction.adjusted` із constant-time HMAC SHA-256, timestamp replay check та idempotency через `processed_transactions`).
- **Аналітика:** Cloudflare Web Analytics (автоін'єкція на `checkmyopener.com`, 0 cookies) + PostHog cookieless HTTP Capture API (`src/lib/analytics.ts`, `$pageview` + воронка `rate_submitted`, `rate_completed`, `improve_clicked`, `opener_saved`, `opener_shared`, `checkout_started`, серверна `purchase_completed` у Paddle webhook).
- **Деплой:** Cloudflare Workers через `@opennextjs/cloudflare`, `open-next.config.ts` та `wrangler.toml` (`ratemyopener`, кастомний домен `https://checkmyopener.com`, Cloudflare Email Routing `support@checkmyopener.com`, `compatibility_date = "2025-05-05"`, `nodejs_compat`, `nodejs_compat_populate_process_env`, `global_fetch_strictly_public`, `keep_vars = true`, `[observability.logs]`).
- **Тестування:** Vitest (`npm test` / `vitest.config.mts`).

---

## 2. Структура директорій (`src/` та `supabase/`)
```text
supabase/
├── config.jsonc                  # Конфігурація Supabase CLI
└── migrations/
    ├── 0001_initial_schema.sql   # Таблиці, індекси, RLS та атомарні RPC
    ├── 0002_saved_openers_query.sql # Індекс та RPC пошуку/сортування закладок
    ├── 0003_seed_top_openers.sql # Ідемпотентний seed 29 універсальних Top Openers (/explore)
    └── 0004_opener_source_and_publish_rules.sql # source ('user'|'ai'), has_screenshots, normalized_text, CHECK та unique public index

src/
├── middleware.ts                 # Clerk middleware для App Router та /api
├── app/
│   ├── layout.tsx                # RootLayout (ClerkProvider зі світлим appearance, Fraunces + DM Sans, AppHeader, AppFooter, AnalyticsPageview, Toaster, SITE metadata)
│   ├── globals.css               # Tailwind v4 + семантичні токени «Espresso & Apricot»
│   ├── page.tsx                  # Головна (JSON-LD WebApplication+FAQPage, HomeClient, HomeSeoSection)
│   ├── hinge-opener-checker/     # Цільова SEO-сторінка чекера під Hinge Prompts & коментарі до метчу
│   ├── tinder-opener-checker/    # Цільова SEO-сторінка чекера під Tinder first messages & фото-гачки
│   ├── bumble-opener-checker/    # Цільова SEO-сторінка чекера під Bumble (72h таймер, 1 opening message)
│   ├── blog/
│   │   ├── page.tsx              # Список статей блогу + хаб інтерактивних чекерів
│   │   └── [slug]/page.tsx       # SSG-сторінка статті (JSON-LD Article+BreadcrumbList, 2/10→9/10, mid/end CTA)
│   ├── explore/page.tsx          # Top Openers (auth + is_premium, score >= 7, пагінація)
│   ├── saved/
│   │   ├── page.tsx              # Мої збережені та закладки (вкладки, пошук, сортування, пагінація)
│   │   └── loading.tsx           # Skeleton стан завантаження /saved
│   ├── pricing/page.tsx          # Тарифи (рендерить PricingClient)
│   ├── tips/page.tsx             # Статична сторінка порад
│   ├── sign-in/[[...sign-in]]/   # Clerk SignIn
│   ├── privacy/page.tsx          # Privacy Policy
│   ├── terms-and-conditions/     # Terms & Conditions (+ #refunds під Paddle Live)
│   ├── robots.ts / sitemap.ts    # SEO конфіг (robots.ts автоматично блокує *.workers.dev / localhost)
│   ├── opengraph-image.tsx       # Брендована OG-картка (1200x630 PNG) із BrandLogo та лінійками 2/10 → 9/10
│   ├── icon.svg / favicon.ico    # Векторний favicon та мультирозмірний ICO (16–64px, включно з 48x48 для Google Search)
│   ├── apple-icon.tsx / manifest.ts # iOS touch icon (180x180) та Web App Manifest (+ public/icon-192.png, icon-512.png)
│   └── api/
│       ├── __tests__/            # Інтеграційні тести API маршрутів (Vitest)
│       ├── rate/route.ts         # POST: оцінка + rate limit + підписаний ratingToken
│       ├── improve/route.ts      # POST: 2–3 варіанти з оцінкою 7–10, контекстом app/screenshots та підписаним ratingToken для збереження в My Openers
│       ├── save/route.ts         # POST: збереження з перевіркою ratingToken
│       ├── opener/route.ts       # PATCH (is_public >= 7) / DELETE (видалення свого опенера)
│       ├── bookmark/route.ts     # POST / DELETE: атомарні RPC закладки + earn-back
│       ├── credits/route.ts      # GET: баланс Flames
│       ├── me/route.ts           # GET: статус isPremium
│       ├── checkout/route.ts     # POST: створення Paddle transaction
│       └── webhook/
│           ├── clerk/route.ts    # POST: Svix webhook user.created (+5 Flames)
│           └── paddle/route.ts   # POST: Paddle webhook completed & refund adjustments
├── prompts/
│   ├── rate.ts                   # Версіонований промпт оцінки та APP_CONTEXT
│   └── improve.ts                # Версіонований промпт покращення (2–3 варіанти)
├── services/
│   ├── ai.ts                     # Інкапсуляція Groq / Gemini / OpenRouter API та AI_MOCK викликів
│   └── saved.ts                  # Сервіс вибірки, пошуку, сортування та пагінації /saved
├── lib/
│   ├── __tests__/                # Unit-тести утиліт і бібліотек (Vitest)
│   ├── analytics.ts              # Cookieless PostHog HTTP Capture API (клієнт + серверні події)
│   ├── api-helpers.ts            # Спільні хелпери auth, JSON, rateLimit, credits
│   ├── credits-events.ts         # Реактивний стор балансу Flames (useSyncExternalStore), дедуплікований syncCreditsFromServer(getToken) та FLAMES_UPDATED_EVENT
│   ├── loading-events.ts         # Кастомні події глобального прогрес-бару start/stopGlobalLoading
│   ├── crypto.ts                 # timingSafeEqual, ratingToken HMAC (+ provenance flags source/hasScreenshots), Paddle/Clerk signatures
│   ├── opener-fingerprint.ts     # Нормалізація тексту, 30d Redis-відбитки AI/скріншотів та триграмна перевірка дублікатів
│   ├── image-compression.ts      # Клієнтське стиснення скріншотів (<= 1024px JPEG)
│   ├── paddle-client.ts          # Lazy-завантаження Paddle.js v2 і відкриття світлого Overlay Checkout
│   ├── ratelimit.ts              # Upstash Redis rate limiter + IP extraction
│   ├── app-pages.ts              # Типізовані SEO-конфіги сторінок додатків (Hinge, Tinder, Bumble)
│   ├── blog.ts                   # Статичний контент і хелпери SEO-блогу (каденція 1 стаття/тиждень)
│   ├── seo.ts                    # HOME_FAQ_ITEMS, JSON-LD білдери (Home: WebSite+Organization+WebApplication+FAQPage, AppPage, BlogPost)
│   ├── site.ts                   # Єдине джерело бренду (Check My Opener), email, canonical helper, isNonIndexableHost
│   ├── supabase.ts               # Публічний клієнт Supabase
│   ├── supabase-server.ts        # Серверний клієнт Supabase (Service Role)
│   ├── utils.ts                  # cn() helper
│   └── validation.ts             # Валідація DTO та безпечний парсинг JSON від LLM
├── components/
│   ├── ui/                       # shadcn-примітиви
│   ├── AnalyticsPageview.tsx     # Клієнтський трекінг $pageview у PostHog
│   ├── AppHeader.tsx             # Sticky журнальна шапка: BrandLogo + назва (веде на /), навігація (Top Openers, My Openers, Pricing, Blog), клікабельний баланс Flames, Clerk вхід/вихід, Sheet-меню (mobile)
│   ├── AppFooter.tsx             # Редакційний підвал: BrandLogo, чекери додатків, Blog/Tips/Pricing, Legal (Terms, Refund, Privacy)
│   ├── BrandLogo.tsx             # Фірмовий векторний знак «Flame Speech Bubble» (#E5481E + #FFFDF9)
│   ├── PageHeader.tsx            # Єдиний лівосторонній заголовок сторінок (h1 + subtitle) для стабільної сітки max-w-2xl
│   ├── FlameIcon.tsx             # Векторна іконка полум'я (currentColor) замість емодзі 🔥
│   ├── ScoreRuler.tsx            # 10-дільна шкала-лінійка оцінки (full / compact), однорідний колір рівня
│   ├── DatingAppIcon.tsx         # Монохромні filled SVG-іконки (Tinder, Hinge, Bumble, OkCupid, Other)
│   ├── HomeClient.tsx            # Основний флоу оцінки, скріншотів, improve (із оцінкою 7–10 та кнопкою Save для кожного рерайту), save/publish (+ опціональні пропси додатків)
│   ├── HomeSeoSection.tsx        # Серверний SEO-блок головної below the fold (How it works, Supported apps links, FAQ)
│   ├── AppSeoSection.tsx         # Серверний SEO-блок сторінок додатків (хлібні крихти, правила, 2/10→9/10, FAQ, перелінковка)
│   ├── PricingClient.tsx         # Сторінка тарифів (3-колонковий каталог FLAME_PACKS + блок Top Openers Vault)
│   ├── BuyFlamesModal.tsx        # Модалка купівлі пакетів Flames
│   ├── ExploreUnlockPending.tsx  # Стан очікування + polling /api/me на /explore?success=true до приходу Paddle webhook
│   ├── SavedClient.tsx           # Клієнт /saved: 3 вкладки (My Own / AI / Bookmarked), пошук, сортування, пагінація, модалки видалення
│   ├── SavedOpener.tsx           # Картка опенера в /saved (публічність лише для user без скріншотів, бейджі AI/Private, earn-back, видалення)
│   ├── TopLoadingBar.tsx         # Глобальна верхня смужка прогресу переходів/перезавантажень
│   ├── TopOpener.tsx             # Картка публічного опенера в /explore
│   └── CopyToClipboard.tsx       # Кнопка копіювання тексту
├── consts/index.ts               # FLAME_PACKS (15/35/100) та всі бізнес-константи
├── types/index.ts                # Типи домену та API DTO
└── utils/index.ts                # getScoreTier() / getScoreColor() через CSS-змінні
```

---

## 3. Модель даних (Supabase — `supabase/migrations/0001_initial_schema.sql`)
- **`users`:** `id` (PK), `credits` (default `5`), `is_premium` (`false`), `created_at`.
- **`openers`:** `id` (uuid PK), `user_id` (FK -> `users.id`), `text` (`<= 500`), `score` (`1..10`), `feedback`, `is_public`, `bookmark_count`, `earn_back_high_water`, `created_at`.
- **`saved_openers`:** `(user_id, opener_id)` composite PK + unique index.
- **`processed_transactions`:** `transaction_id` (PK idempotency key), `event_type`, `user_id`, `item`, `processed_at`.
- **RLS:** увімкнено на всіх 4 таблицях.
- **RPC-функції:** `deduct_credits`, `increment_user_credits`, `adjust_user_credits_floor`, `add_public_bookmark`, `remove_public_bookmark`, `list_user_bookmarked_openers`.

---

## 4. Зовнішні змінні оточення (див. `.env.example`)
- **Supabase:** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- **Clerk:** `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, `CLERK_WEBHOOK_SECRET`
- **AI:** `GROQ_API_KEY`, `GROQ_MODEL`, `AI_MULTIMODAL_PROVIDER` (`gemini` | `openrouter`), `GEMINI_API_KEY`, `GEMINI_MODEL`, `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`, `AI_MOCK` (+ опціональні `SYSTEM_PROMPT`, `IMPROVE_PROMPT`)
- **Security & Rate Limiting:** `RATING_SIGNING_SECRET`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`
- **Paddle:** `PADDLE_ENV`, `NEXT_PUBLIC_PADDLE_CLIENT_TOKEN`, `PADDLE_API_KEY`, `PADDLE_WEBHOOK_SECRET`, `PADDLE_PRICE_TOP_OPENERS`, `PADDLE_PRICE_FLAMES_15`, `PADDLE_PRICE_FLAMES_35`, `PADDLE_PRICE_FLAMES_100`
- **App URL & Analytics:** `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_POSTHOG_KEY`, `NEXT_PUBLIC_POSTHOG_HOST`
