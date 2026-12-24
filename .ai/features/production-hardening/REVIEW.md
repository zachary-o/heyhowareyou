# Code Review & Verification Report: `production-hardening`

> **Роль:** Principal Security & Software Architect (Devil's Advocate)  
> **Статус перевірки:** Завершено та верифіковано на Cloudflare Workers (`https://ratemyopener.zakhar-osetskyi.workers.dev/`)  
> **Підсумок:** Фіча `production-hardening` повністю завершена та перевірена вживу на Cloudflare Workers. Усі 11 критеріїв приймання (`AC-1` .. `AC-11`) і всі пункти чеклисту Секції 6 виконані, тести (`202/202`), ESLint та TypeScript проходять з кодом виходу `0`. Додатково під час фінальної верифікації виправлено Paddle v2 Overlay Checkout, гонку редіректу `/explore?success=true` (`ExploreUnlockPending`), витік сирих `502`, додано глобальні toast-нотифікації `sonner` та lazy-ініціалізацію користувачів (`ensureUserExists`).

---

## 1. Результати автоматичних перевірок (Live Verification)

| Перевірка | Команда | Результат |
| :--- | :--- | :--- |
| Unit / Route тести | `npm test` (`vitest run`) | **PASS** — 9 тестових файлів, **202 / 202** тестів пройдено |
| ESLint | `npm run lint` (`eslint`) | **PASS** — 0 помилок, 0 попереджень |
| TypeScript check | `npx tsc --noEmit` | **PASS** — 0 помилок типізації |
| Cloudflare Workers Build | `npm run preview` + live deploy | **PASS** — `.open-next/worker.js` + живий сайт і вебхуки на `*.workers.dev` |

> **Застереження щодо покриття тестів:** Усі 168 тестів — unit та mocked route handler тести (Supabase, Upstash Redis, Clerk `auth()` та `fetch` замокані). Інтеграційні тести проти живої БД Postgres/Supabase (RPC-функції та RLS) і UI/E2E тести React-компонентів наразі відсутні та потребують перевірки за чеклистом нижче.

---

## 2. Перевірка Acceptance Criteria (`AC-1` .. `AC-11`)

| AC | Назва | Статус | Докази у коді та зауваження |
| :--- | :--- | :--- | :--- |
| **AC-1** | Rate Limiting та валідація `/api/rate` | **PASS** | `src/app/api/rate/route.ts` валідує вхід через `validateRateRequest` (`src/lib/validation.ts`), обмежує `opener` (`1..500`), `mode`, `app`, `screenshots`, повертає `400`/`413` або `429` з `Retry-After` через `checkRateLimit` (`src/lib/ratelimit.ts`) до списання Flames і виклику AI. |
| **AC-2** | Клієнтське стиснення скріншотів і контекст у `Full context` | **PASS** | `src/lib/image-compression.ts` стискає до `1024px` / JPEG `0.8`. `src/components/HomeClient.tsx` (рядки 160–202, 617–680) показує мініатюри прев'ю, індикатор `Compressing...`, кнопку видалення з `aria-label="Remove screenshot"`, дисклеймер приватності та звільняє object URLs через `URL.revokeObjectURL`. Сервер обмежує до 3 файлів (`400`/`413`). |
| **AC-3** | Надійний парсинг LLM-відповідей і повернення кредитів при збої | **PASS** (**WARN — [Виправлено]**) | `extractJsonString`, `parseRateResult`, `parseImproveResult` (`src/lib/validation.ts`) коректно обробляють markdown-блоки `` ```json ``. При збої AI/парсингу `rate/route.ts` і `improve/route.ts` повертають `502` та викликають `refundUserCredits` (`src/lib/api-helpers.ts`). **[Виправлено]:** `refundUserCredits` тепер перевіряє та логує `{ error }` від `supabaseServer.rpc(...)`. |
| **AC-4** | Захист від підробки оцінки та публікація `7+` | **PASS** | `src/app/api/rate/route.ts` підписує `{ opener, score, feedback }` через `signRatingToken` (`src/lib/crypto.ts`, TTL 24 год). `src/app/api/save/route.ts` перевіряє `score >= 7` (`400`) і `verifyRatingToken` (`403`). `src/app/api/opener/route.ts` перевіряє `user_id` (`404`) та `score >= MIN_PUBLIC_SCORE` (`403`). *(Примітка: `ratingToken` не одноразовий — див. п. 3).* |
| **AC-5** | Покращений `Improve` із контекстом профілю та 2–3 варіантами | **PASS** | `HomeClient.tsx` (рядки 360–412, 822–848) передає `opener`, `feedback`, `app` і стиснені `screenshots` (у `full` режимі) в `POST /api/improve`, який списує `2 Flames`, маршрутизує на OpenRouter при наявності скріншотів або Groq без них (`src/services/ai.ts`), і рендерить варіанти з `<CopyToClipboard>` на кожен. *(Дрібниця: `parseImproveResult` приймає мінімум 1 варіант, хоча промпт просить 2–3).* |
| **AC-6** | Відсутність дублікатів при `Save → Share` | **PASS** | `HomeClient.tsx` (`savedOpenerRef`, рядки 78, 279–358): `handleSave` зберігає `id` у `savedOpenerRef.current`; `handleShare` перевикористовує цей `id` або спочатку зберігає і записує `id` у `savedOpenerRef.current`, а потім викликає `PATCH /api/opener` (`is_public: true`). |
| **AC-7** | Чесний `Earn-back` без можливості накрутки | **PASS** | `supabase/migrations/0001_initial_schema.sql`: `add_public_bookmark` блокує рядок `FOR UPDATE`, забороняє приватні та власні опенери, ігнорує повторний букумарк (`ON CONFLICT DO NOTHING`), нараховує `+1 Flame` лише при `(new_count > earn_back_high_water) and (new_count % 5 = 0)`. `remove_public_bookmark` зменшує `bookmark_count` (`GREATEST(bookmark_count - 1, 0)`), не зменшуючи `earn_back_high_water`. *(Дрібна UI-розбіжність у `SavedOpener.tsx` — див. п. 5).* |
| **AC-8** | Стартові кредити та оновлені пакети Flames | **PASS** | `INITIAL_CREDITS = 5` у `src/consts/index.ts`, `src/app/api/webhook/clerk/route.ts` та `0001_initial_schema.sql`. `FLAME_PACKS` оновлено (`15/$3.99`, `35/$6.99`, `100/$14.99`). `PricingClient.tsx` та `BuyFlamesModal.tsx` описують `Top Openers` як `rated 7+` і обгортають кнопки для гостей у `<SignInButton mode="modal">`. |
| **AC-9** | Безпека, Idempotency та коректний редірект Paddle | **PASS** (**WARN — [Виправлено]**) | `src/app/api/checkout/route.ts` редіректить на `/explore?success=true` для `top_openers` і `/?purchased=true` для `flames_*`. `src/app/api/webhook/paddle/route.ts` перевіряє `ts` (±300 с) і constant-time HMAC, записує `processed_transactions` (`23505` → `duplicate: true`), обробляє `transaction.completed` та рефанди `transaction.adjusted`. **[Виправлено]:** додано `PADDLE_ENV` (`sandbox` / `production`) та rollback `processed_transactions` при помилці оновлення БД. |
| **AC-10** | Коректність `/explore` та `/saved` | **PASS** | `src/app/explore/page.tsx` фільтрує `is_public = true` і `score >= 7`, має пагінацію по 20 записів (`.range(offset, offset + 20)`), передає `initialSaved` у `TopOpener.tsx`. `src/app/saved/page.tsx` перевіряє `if (openerIds.length > 0)` перед `.in()` і фільтрує закладки по `.eq("is_public", true)`. |
| **AC-11** | Уніфікація бренду, інфраструктури, БД, лінтера та тестів | **PASS** | Пакети `@vercel/*` і згадки `heyhowareyou.vercel.app` відсутні; метадані, `privacy`, `terms-and-conditions`, `robots.ts`, `sitemap.ts`, `opengraph-image.tsx` уніфіковані через `src/lib/site.ts`; міграція `supabase/migrations/0001_initial_schema.sql` зафіксована; `npm test`, `npm run lint`, `npx tsc --noEmit` успішні. |

---

## 3. Аудит безпеки (Security Audit)

### Сильні сторони
- **Автентифікація та авторизація:** Усі приватні/мутуючі API-маршрути (`/api/improve`, `/api/save`, `/api/opener`, `/api/bookmark`, `/api/checkout`, `/api/credits`, `/api/me`) перевіряють сесію Clerk (`requireAuth()` / `auth()`) та повертають `401`. `PATCH /api/opener` додатково обмежує вибірку по `.eq("user_id", userId)` (захист від IDOR). `/explore` і `/saved` захищені на сервері.
- **SQL Injection та RLS:** Усі запити використовують параметризований Supabase Query Builder або типізовані параметри PL/pgSQL RPC. Усі 4 таблиці мають `ENABLE ROW LEVEL SECURITY` без публічних політик для `anon`, а `security definer` функції фіксують `set search_path = public`.
- **XSS:** У коді відсутні `dangerouslySetInnerHTML`, `innerHTML`, `eval()` та прямі маніпуляції DOM з користувацьким вводом.
- **Криптографія та Replay Protection:** `src/lib/crypto.ts` реалізує constant-time `timingSafeEqual`, HMAC-SHA256 через Web Crypto API (сумісно з Cloudflare Workers), перевірку часового вікна `±300s` для вебхуків Paddle (`verifyPaddleSignature`) і Clerk/Svix (`verifyClerkSignature`), а також TTL 24 год для `ratingToken`.
- **Гонки кредитів (Race Conditions):** `deduct_credits` і `add_public_bookmark` виконуються атомарно в Postgres (`UPDATE ... WHERE credits >= amount`, `SELECT ... FOR UPDATE`).
- **Rate Limiting:** Upstash sliding window (`10/1h` для гостей за IP із пріоритетом `cf-connecting-ip`, `30/1h` для юзерів за `userId`), fail-closed у `production`, якщо відсутні ключі Upstash.

### Зауваження безпеки (Medium / Minor)
1. **[Medium — [Виправлено]] Неатомарна idempotency у `src/app/api/webhook/paddle/route.ts`:**
   Спочатку виконується `INSERT` у `processed_transactions`, і лише потім `users.upsert` або `increment_user_credits`.
   *Виправлення:* додано `rollbackProcessedTransaction`, який видаляє ключ із `processed_transactions` у гілці помилки БД, щоб повторний webhook від Paddle зміг коректно виконати нарахування.
2. **[Minor] Багаторазове використання `ratingToken` протягом 24 год (`src/app/api/save/route.ts`):**
   `ratingToken` не прив'язаний до `userId` (це усвідомлений компроміс для флоу «гість оцінив → увійшов → зберіг») і не має одноразового `jti`. Протягом 24 годин авторизований користувач може викликати `/api/save` повторно з тим самим токеном і створити кілька дублікатів одного опенера в `openers`.
3. **[Minor — [Виправлено]] Повернення сирого `error.message` у `502` відповідях (`src/app/api/rate/route.ts:77`, `src/app/api/improve/route.ts:49`):**
   *Виправлення:* детальна помилка провайдера тепер логується на сервері через `console.error`, а клієнту повертається уніфіковане повідомлення `"AI service is temporarily unavailable. Please try again in a moment."`.
4. **[Minor] Спільний bucket rate limit для `/api/rate` і `/api/improve` та fallback `"unknown"`:**
   - Обидва маршрути використовують однаковий префікс `ratelimit:user`, тому витрачають один спільний ліміт `30/год`.
   - За відсутності IP-заголовків (`cf-connecting-ip`, `x-forwarded-for`, `x-real-ip`) `getClientIp` повертає `"unknown"`, об'єднуючи таких гостей в один bucket (на Cloudflare Workers за проксі `cf-connecting-ip` присутній, але локально або за іншим проксі це варто враховувати).
5. **[Minor — [Виправлено]] Незареєстрований рядок у `users`, якщо пропущено Clerk webhook:**
   *Виправлення:* додано ідемпотентний `ensureUserExists` (`ON CONFLICT DO NOTHING` із `INITIAL_CREDITS = 5`) у `src/lib/api-helpers.ts`, який викликається при відсутньому рядку користувача у `GET /api/credits`, `RootLayout` та `deductUserCredits`.

---

## 4. Аудит DesignSystem та Архітектури

### DesignSystem (`DesignSystem.md` & `UX_FLOW.md`)
- **Токени кольорів і типографіка:** Усі нові та оновлені сторінки/компоненти використовують CSS-змінні з `src/app/globals.css` (`--bg-canvas`, `--bg-surface-elevated`, `--bg-glass`, `--border-glass`, `--accent-gradient`, `--score-weak`, `--score-average`, `--score-strong`, `--font-serif`). Сирі hex-коди прибрані з компонентів (залишився лише `#0a0a0f` у `src/app/opengraph-image.tsx`, що виправдано для `next/og` Edge `ImageResponse`).
- **A11y та стани UI:** Присутні `role="status"` / `role="alert"`, `aria-label` на іконкових кнопках (`Remove screenshot`, `Dismiss purchase confirmation`, `CopyToClipboard`, `TopOpener`), `Skeleton` у `HomeClient` при `Improve`, коректні Empty/Error/Loading стани на `/explore`, `/saved`, `/pricing` та в `BuyFlamesModal`.
- **Технічний борг baseline (як зафіксовано в `DesignSystem.md`):** Кнопки у `HomeClient`, `PricingClient`, `BuyFlamesModal`, `SavedOpener` поки лишаються нативними `<button>` замість `<Button>` з `src/components/ui/button.tsx`, а частина напівпрозорих акцентів задана через `rgba(...)` inline (напр. `PricingClient.tsx:144`, `SavedOpener.tsx:96-98`).

### Архітектура та продуктивність
- **Separation of Concerns:** Дотримано чітке розділення шарів: `src/prompts/`, `src/lib/validation.ts`, `src/lib/crypto.ts`, `src/lib/ratelimit.ts`, `src/lib/image-compression.ts`, `src/lib/api-helpers.ts`, `src/services/ai.ts`, `src/consts/index.ts`.
- **N+1 запити:** Відсутні. І `/explore`, і `/saved` роблять batch-вибірку через `.in("opener_id", ...)` / `.in("id", ...)` із перевіркою непорожнього масиву.
- **Витоки пам'яті та таймери:**
  - `URL.createObjectURL` у `src/lib/image-compression.ts` та `HomeClient.tsx` скрізь парно закривається через `URL.revokeObjectURL` (при видаленні, скиданні та unmount).
  - Polling-таймери у `HomeClient.tsx` (рядки 136–157) коректно очищуються в `cleanup` ефекту.
  - **Дрібне зауваження (`CopyToClipboard.tsx`) — [Виправлено]:** `setTimeout` очищується через `ref` при повторному кліку/unmount, а `navigator.clipboard.writeText(text)` обгорнутий у `try/catch`.
  - **Дрібне зауваження (`src/lib/ratelimit.ts:95-101`):** `new Redis(...)` і `new Ratelimit(...)` створюються на кожен виклик `checkRateLimit` замість мемоізації (прийнятно для Workers/serverless, але зайві алокації).

---

## 5. Edge Cases та Попередження перед деплоєм

1. **[Виправлено] Paddle Sandbox перенесено на змінну `PADDLE_ENV` (`src/app/api/checkout/route.ts`):**
   Замість прив'язки до `NODE_ENV === "development"` використовується `PADDLE_ENV=sandbox`, тож Cloudflare staging/preview може працювати з Paddle Sandbox без ризику піти в live checkout.
2. **Обов'язкові змінні оточення в Cloudflare Workers:**
   - `UPSTASH_REDIS_REST_URL` та `UPSTASH_REDIS_REST_TOKEN` — **критично обов'язкові** в production (без них `checkRateLimit` переходить у fail-closed режим і всі запити до `/api/rate` та `/api/improve` отримуватимуть `429`).
   - `RATING_SIGNING_SECRET` — **критично обов'язковий** (без нього `/api/rate` і `/api/save` повертатимуть `500`).
   - `NEXT_PUBLIC_APP_URL` — має бути встановлений у реальний домен (`https://ratemyopener.com`), бо в `src/app/api/checkout/route.ts:42` fallback вказує на `http://localhost:3000`.
   - `OPENROUTER_MODEL` — у `.env.example` зазначено `google/gemini-2.5-flash`, а дефолтний fallback у `src/services/ai.ts:20` — `google/gemini-2.0-flash-001`. Переконайтеся, що потрібна модель задана у змінних оточення.
   - `SYSTEM_PROMPT` / `IMPROVE_PROMPT` — якщо в середовищі деплою залишились старі значення цих змінних, вони перекриють дефолтні промпти з `src/prompts/` (`src/prompts/rate.ts:55`). Перевірте, щоб вони були видалені або оновлені.
3. **Застосування SQL-міграції перед деплоєм:**
   Перед запуском нового коду потрібно накатити `supabase/migrations/0001_initial_schema.sql` (`npm run db:push` або через Supabase SQL Editor), інакше виклики `add_public_bookmark`, `remove_public_bookmark`, `adjust_user_credits_floor` та таблиця `processed_transactions` будуть відсутні.
4. **Дрібні UI edge cases:**
   - **[Виправлено]** `SavedOpener.tsx`: прогрес earn-back тепер рахується через `Math.max(bookmarkCount, earn_back_high_water)`.
   - **[Виправлено]** `saved/page.tsx`: перевірка порожнього стану оновлена на `!myOpeners || myOpeners.length === 0`.
   - `PricingClient.tsx`: ціну `Top Openers` у JSX варто синхронізувати з константою з `src/consts/index.ts` під час редизайну або перед наступною зміною прайсу.

---

## 6. Чеклист ручної перевірки (Browser + API / Paddle)

### A. База даних та Cloudflare середовище
- [x] Виконати `supabase/migrations/0001_initial_schema.sql` на БД Supabase (`npm run db:push` виконано) і перевірити наявність таблиць (`users`, `openers`, `saved_openers`, `processed_transactions`), RLS та 5 RPC-функцій.
- [x] Заповнити всі змінні з `.env.example` у Cloudflare Workers Secrets/Vars (усі 23 Production Runtime змінні/секрети та Build змінні додано, `wrangler.toml` оновлено з `keep_vars = true`, `nodejs_compat_populate_process_env` і `[observability.logs]`, задеплоєно на `https://ratemyopener.zakhar-osetskyi.workers.dev/`).
- [x] Перевірити збірку під Cloudflare: `npm run preview` (збірка `.open-next/worker.js` успішна, `http://localhost:8787/` відкривається без помилок; додано `open-next.config.ts`, оновлено `.gitignore` та `eslint.config.mjs`).

### B. Основний флоу в браузері (Desktop + Mobile viewport)
- [x] **Навігація та сайдбар (Desktop + Mobile):** перевірено Gemini-style згортання сайдбара в іконки поверх прозорого rail (`collapsible="icon"`) на десктопі та sticky `MobileHeader` (з `SidebarTrigger`, `SITE_NAME` і живим індикатором `🔥 {credits}` / `🔥 Buy Flames`) на мобільному екрані.
- [x] **Реєстрація нового юзера (Clerk Webhook):** перевірено `POST /api/webhook/clerk` проти живого Supabase (відсутні/невалідні/прострочені Svix-заголовки → `400`, валідний `user.created` → створює користувача з `5 Flames` і `is_premium = false`, повторний `user.created` не затирає існуючий баланс/преміум).
- [x] **Basic rating:** оцінити опенер (перевірено з реальним Groq API), перевірено валідацію порожнього / >500 символів (`400`) і `429` + `Retry-After` при перевищенні rate limit (Upstash Redis).
- [x] **Full context зі скріншотами (Mobile/Desktop):** вибрано `App`, завантажено 1–3 стиснених скріншоти, перевірено мініатюри, дисклеймер приватності, видалення та відповідь Gemini (`gemini-2.5-flash`).
- [x] **Improve:** перевірено генерацію 3 персоналізованих варіантів зі скріншотами (`Option 1..3`) і копіюванням у буфер обміну.
- [x] **Save → Share та `/saved`:** перевірено збереження та публікацію `Save opener` → `Share it` та `Make private` у `/saved`.
- [x] **Анти-підробка рейтингу (API):** перевірено `POST /api/save` із підміненим `score` при валідному `ratingToken` → `403`, та `PATCH /api/opener` (`is_public: true`) для опенера зі `score < 7` → `403`.

### C. `/explore`, `/saved` та Earn-back
- [x] **Paywall `/explore`:** неавторизований → редірект на `/sign-in`; авторизований без `is_premium` → редірект на `/pricing` (перевірено з преміум і без).
- [x] **Закладки (`POST` / `DELETE /api/bookmark`):**
  - Преміум-юзер А додає публічний опенер юзера Б у закладки, перезавантажує `/explore` → картка одразу показує `✓ Saved`.
  - Зняти закладку, перевірити в БД зменшення `bookmark_count`, а при `POST → DELETE → POST` на межі `5` закладок не нараховується повторний Flame.
  - Оновлене правило (Варіант Б, див. `saved-management/PRD.md`): `Make private` прибирає опенер із `/explore`, але залишає вже збережену закладку в користувача Б (`Hidden from Explore`); з чужих закладок він зникає після повного видалення автором (`Delete`).

### D. Оплата та вебхуки Paddle
- [x] **Гість на `/pricing` та `/`:** клік по кнопці купівлі відкриває модалку входу Clerk (перевірено на `/pricing`; на `/` усі платні точки входу для гостя ведуть у `<SignInButton mode="modal">`).
- [x] **Покупка Flames (`flames_15` / `35` / `100`):** переведено на Paddle.js v2 Overlay (`src/lib/paddle-client.ts`); після оплати в Paddle Sandbox редірект веде на `/?purchased=true`, з'являється банер підтвердження (`Purchase confirmed`), а `POST /api/webhook/paddle` реально нараховує Flames у Supabase (`+15` та `qty*15`).
- [x] **Покупка `Top Openers` (`$4.99`):** після оплати редірект веде на `/explore?success=true` із екраном очікування `ExploreUnlockPending` (polling `GET /api/me` до приходу вебхука, без передчасного редіректу на `/pricing`), а `POST /api/webhook/paddle` відкриває `is_premium = true`.
- [x] **Idempotency, підпис & Refund (`POST /api/webhook/paddle` проти живого Supabase):**
  - Відсутній/невалідний підпис та replay `>300s` → `400`.
  - Повторний `transaction.completed` → `200 { received: true, duplicate: true }`, баланс/`is_premium` не дублюються.
  - `transaction.adjusted` (`pending_approval` ігнорується; `action: "refund"`, `status: "approved"`) → `is_premium` стає `false` або списуються Flames із floor `0` (не нижче нуля), дублікат рефанда → `duplicate: true`.
- [x] **Жива перевірка на Cloudflare Workers (`https://ratemyopener.zakhar-osetskyi.workers.dev/`):** реальні вебхуки Paddle Sandbox (`15 Flames` 0→15 за 2с, `Top Openers` авто-розблокування за 2с), Clerk (`user.created` → `200 OK`, `5 Flames`), `basic` rating та `full` context зі скріншотами в інкогніто.

---

## 7. Go-Live Checklist (коли купиш власний домен і переходиш на Live)
- [ ] Прив'язати Custom Domain у Cloudflare Workers (`Settings → Domains & Routes`).
- [ ] Оновити `NEXT_PUBLIC_APP_URL` на новий домен у **Build variables** та **Runtime Production**.
- [ ] Перемкнути Clerk на **Production instance** (нові `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, `CLERK_WEBHOOK_SECRET` і webhook URL `https://<domain>/api/webhook/clerk`).
- [ ] Перемкнути Paddle на **Live**: `PADDLE_ENV=production`, Live ключі/Price IDs (`Quantity: min 1, max 1` на всіх 4 цінах), схвалення домену + Default payment link + Live webhook URL `https://<domain>/api/webhook/paddle`.
- [ ] Зробити ребілд/деплой і прогнати 1 smoke-тест на власному домені.
