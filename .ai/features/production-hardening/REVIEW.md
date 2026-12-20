# Code Review & Verification Report: `production-hardening`

> **Роль:** Principal Security & Software Architect (Devil's Advocate)  
> **Статус перевірки:** Завершено  
> **Підсумок:** Фіча `production-hardening` суттєво підвищує безпеку, надійність та готовність **Rate My Opener** до запуску на Cloudflare Workers. Усі 11 критеріїв приймання (`AC-1` .. `AC-11`) виконані, тести (`168/168`), ESLint та TypeScript проходять з кодом виходу `0`. Нижче зафіксовані виявлені попередження (WARN), edge cases та чеклист ручного тестування перед деплоєм.

---

## 1. Результати автоматичних перевірок (Live Verification)

Виконано без модифікації коду або тестів:

| Перевірка | Команда | Результат |
| :--- | :--- | :--- |
| Unit / Route тести | `npm test` (`vitest run`) | **PASS** — 8 тестових файлів, **168 / 168** тестів пройдено |
| ESLint | `npm run lint` (`eslint`) | **PASS** — 0 помилок, 0 попереджень |
| TypeScript check | `npx tsc --noEmit` | **PASS** — 0 помилок типізації |

> **Застереження щодо покриття тестів:** Усі 168 тестів — unit та mocked route handler тести (Supabase, Upstash Redis, Clerk `auth()` та `fetch` замокані). Інтеграційні тести проти живої БД Postgres/Supabase (RPC-функції та RLS) і UI/E2E тести React-компонентів наразі відсутні та потребують перевірки за чеклистом нижче.

---

## 2. Перевірка Acceptance Criteria (`AC-1` .. `AC-11`)

| AC | Назва | Статус | Докази у коді та зауваження |
| :--- | :--- | :--- | :--- |
| **AC-1** | Rate Limiting та валідація `/api/rate` | **PASS** | `src/app/api/rate/route.ts` валідує вхід через `validateRateRequest` (`src/lib/validation.ts`), обмежує `opener` (`1..500`), `mode`, `app`, `screenshots`, повертає `400`/`413` або `429` з `Retry-After` через `checkRateLimit` (`src/lib/ratelimit.ts`) до списання Flames і виклику AI. |
| **AC-2** | Клієнтське стиснення скріншотів і контекст у `Full context` | **PASS** | `src/lib/image-compression.ts` стискає до `1024px` / JPEG `0.8`. `src/components/HomeClient.tsx` (рядки 160–202, 617–680) показує мініатюри прев'ю, індикатор `Compressing...`, кнопку видалення з `aria-label="Remove screenshot"`, дисклеймер приватності та звільняє object URLs через `URL.revokeObjectURL`. Сервер обмежує до 3 файлів (`400`/`413`). |
| **AC-3** | Надійний парсинг LLM-відповідей і повернення кредитів при збої | **PASS** (з **WARN**) | `extractJsonString`, `parseRateResult`, `parseImproveResult` (`src/lib/validation.ts`) коректно обробляють markdown-блоки `` ```json ``. При збої AI/парсингу `rate/route.ts` і `improve/route.ts` повертають `502` та викликають `refundUserCredits` (`src/lib/api-helpers.ts`). **WARN:** `refundUserCredits` не перевіряє `{ error }` від `supabaseServer.rpc(...)` (Supabase RPC не кидає exception при помилці БД, а повертає `{ error }`). |
| **AC-4** | Захист від підробки оцінки та публікація `7+` | **PASS** | `src/app/api/rate/route.ts` підписує `{ opener, score, feedback }` через `signRatingToken` (`src/lib/crypto.ts`, TTL 24 год). `src/app/api/save/route.ts` перевіряє `score >= 7` (`400`) і `verifyRatingToken` (`403`). `src/app/api/opener/route.ts` перевіряє `user_id` (`404`) та `score >= MIN_PUBLIC_SCORE` (`403`). *(Примітка: `ratingToken` не одноразовий — див. п. 3).* |
| **AC-5** | Покращений `Improve` із контекстом профілю та 2–3 варіантами | **PASS** | `HomeClient.tsx` (рядки 360–412, 822–848) передає `opener`, `feedback`, `app` і стиснені `screenshots` (у `full` режимі) в `POST /api/improve`, який списує `2 Flames`, маршрутизує на OpenRouter при наявності скріншотів або Groq без них (`src/services/ai.ts`), і рендерить варіанти з `<CopyToClipboard>` на кожен. *(Дрібниця: `parseImproveResult` приймає мінімум 1 варіант, хоча промпт просить 2–3).* |
| **AC-6** | Відсутність дублікатів при `Save → Share` | **PASS** | `HomeClient.tsx` (`savedOpenerRef`, рядки 78, 279–358): `handleSave` зберігає `id` у `savedOpenerRef.current`; `handleShare` перевикористовує цей `id` або спочатку зберігає і записує `id` у `savedOpenerRef.current`, а потім викликає `PATCH /api/opener` (`is_public: true`). |
| **AC-7** | Чесний `Earn-back` без можливості накрутки | **PASS** | `supabase/migrations/0001_initial_schema.sql`: `add_public_bookmark` блокує рядок `FOR UPDATE`, забороняє приватні та власні опенери, ігнорує повторний букумарк (`ON CONFLICT DO NOTHING`), нараховує `+1 Flame` лише при `(new_count > earn_back_high_water) and (new_count % 5 = 0)`. `remove_public_bookmark` зменшує `bookmark_count` (`GREATEST(bookmark_count - 1, 0)`), не зменшуючи `earn_back_high_water`. *(Дрібна UI-розбіжність у `SavedOpener.tsx` — див. п. 5).* |
| **AC-8** | Стартові кредити та оновлені пакети Flames | **PASS** | `INITIAL_CREDITS = 5` у `src/consts/index.ts`, `src/app/api/webhook/clerk/route.ts` та `0001_initial_schema.sql`. `FLAME_PACKS` оновлено (`15/$3.99`, `35/$6.99`, `100/$14.99`). `PricingClient.tsx` та `BuyFlamesModal.tsx` описують `Top Openers` як `rated 7+` і обгортають кнопки для гостей у `<SignInButton mode="modal">`. |
| **AC-9** | Безпека, Idempotency та коректний редірект Paddle | **PASS** (з **WARN**) | `src/app/api/checkout/route.ts` редіректить на `/explore?success=true` для `top_openers` і `/?purchased=true` для `flames_*`. `src/app/api/webhook/paddle/route.ts` перевіряє `ts` (±300 с) і constant-time HMAC, записує `processed_transactions` (`23505` → `duplicate: true`), обробляє `transaction.completed` та рефанди `transaction.adjusted`. **WARN:** `isSandbox = process.env.NODE_ENV === "development"` (ризик на CF Workers staging/preview) та неатомарний запис у `processed_transactions` перед оновленням балансу (детальніше в п. 3 і п. 5). |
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
1. **[Medium] Неатомарна idempotency у `src/app/api/webhook/paddle/route.ts` (рядки 62–95, 144–177):**
   Спочатку виконується `INSERT` у `processed_transactions`, і лише потім `users.upsert` або `increment_user_credits`. Якщо перший запит пройде, а другий впаде з транзитивною помилкою БД, роут поверне `500`, але при повторі від Paddle `processed_transactions` вже міститиме ключ і поверне `200 { received: true, duplicate: true }` без нарахування кредитів/преміуму.  
   *Рекомендація:* у наступній ітерації об'єднати перевірку idempotency та нарахування в одну Postgres RPC-транзакцію (або видаляти запис із `processed_transactions` у гілці помилки).
2. **[Minor] Багаторазове використання `ratingToken` протягом 24 год (`src/app/api/save/route.ts`):**
   `ratingToken` не прив'язаний до `userId` (це усвідомлений компроміс для флоу «гість оцінив → увійшов → зберіг») і не має одноразового `jti`. Протягом 24 годин авторизований користувач може викликати `/api/save` повторно з тим самим токеном і створити кілька дублікатів одного опенера в `openers`.
3. **[Minor] Повернення сирого `error.message` у `502` відповідях (`src/app/api/rate/route.ts:77`, `src/app/api/improve/route.ts:49`):**
   Якщо відсутній ключ провайдера (`Missing Groq API key`) або виникає мережевий збій, деталі внутрішньої конфігурації віддаються клієнту. Краще повертати уніфіковане повідомлення клієнту й логувати причину на сервері.
4. **[Minor] Спільний bucket rate limit для `/api/rate` і `/api/improve` та fallback `"unknown"`:**
   - Обидва маршрути використовують однаковий префікс `ratelimit:user`, тому витрачають один спільний ліміт `30/год`.
   - За відсутності IP-заголовків (`cf-connecting-ip`, `x-forwarded-for`, `x-real-ip`) `getClientIp` повертає `"unknown"`, об'єднуючи таких гостей в один bucket (на Cloudflare Workers за проксі `cf-connecting-ip` присутній, але локально або за іншим проксі це варто враховувати).
5. **[Minor] Незареєстрований рядок у `users`, якщо пропущено Clerk webhook:**
   Якщо при реєстрації в Clerk вебхук `user.created` не дійшов (або юзер був створений до налаштування вебхука), рядок у `users` відсутній. Тоді `GET /api/credits` повертає `0`, а `deduct_credits` повертає `null` (`402 Not enough Flames`), позбавляючи користувача 5 стартових Flames. (Допоміжний lazy-upsert із `INITIAL_CREDITS` у `/api/credits` або `deduct_credits` вирішив би це в майбутньому).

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
  - **Дрібне зауваження (`CopyToClipboard.tsx:9-13`):** `setTimeout(() => setCopied(false), 2000)` не зберігається в `ref` для очищення при повторному кліку/unmount, а `navigator.clipboard.writeText(text)` не обгорнутий у `try/catch` (може кинути помилку без дозволу або в не-HTTPS контексті).
  - **Дрібне зауваження (`src/lib/ratelimit.ts:95-101`):** `new Redis(...)` і `new Ratelimit(...)` створюються на кожен виклик `checkRateLimit` замість мемоізації (прийнятно для Workers/serverless, але зайві алокації).

---

## 5. Edge Cases та Попередження перед деплоєм

1. **Paddle Sandbox прив'язаний до `NODE_ENV === "development"` (`src/app/api/checkout/route.ts:78`):**
   На Cloudflare Workers (`npm run preview` / staging-воркери) `NODE_ENV` дорівнює `"production"`, тому чекаут піде на live `api.paddle.com` / `buy.paddle.com`. Якщо ви плануєте тестувати staging із sandbox-ключами Paddle, замініть перевірку на окрему env-змінну (напр. `PADDLE_ENV=sandbox`) або переконайтеся, що в продакшн Workers прописані саме **Live** ключі та Price ID Paddle.
2. **Обов'язкові змінні оточення в Cloudflare Workers:**
   - `UPSTASH_REDIS_REST_URL` та `UPSTASH_REDIS_REST_TOKEN` — **критично обов'язкові** в production (без них `checkRateLimit` переходить у fail-closed режим і всі запити до `/api/rate` та `/api/improve` отримуватимуть `429`).
   - `RATING_SIGNING_SECRET` — **критично обов'язковий** (без нього `/api/rate` і `/api/save` повертатимуть `500`).
   - `NEXT_PUBLIC_APP_URL` — має бути встановлений у реальний домен (`https://ratemyopener.com`), бо в `src/app/api/checkout/route.ts:42` fallback вказує на `http://localhost:3000`.
   - `OPENROUTER_MODEL` — у `.env.example` зазначено `google/gemini-2.5-flash`, а дефолтний fallback у `src/services/ai.ts:20` — `google/gemini-2.0-flash-001`. Переконайтеся, що потрібна модель задана у змінних оточення.
   - `SYSTEM_PROMPT` / `IMPROVE_PROMPT` — якщо в середовищі деплою залишились старі значення цих змінних, вони перекриють дефолтні промпти з `src/prompts/` (`src/prompts/rate.ts:55`). Перевірте, щоб вони були видалені або оновлені.
3. **Застосування SQL-міграції перед деплоєм:**
   Перед запуском нового коду потрібно накатити `supabase/migrations/0001_initial_schema.sql` (`npm run db:push` або через Supabase SQL Editor), інакше виклики `add_public_bookmark`, `remove_public_bookmark`, `adjust_user_credits_floor` та таблиця `processed_transactions` будуть відсутні.
4. **Дрібні UI edge cases:**
   - `SavedOpener.tsx:24-25`: прогрес earn-back рахується від поточного `bookmark_count`, а не `earn_back_high_water`. Якщо хтось зніме закладку після 5-ї (стане 4), картка знову покаже `4/5 to earn a Flame` замість уже заробленого `1 Flame` (хоча серверна логіка в БД чесно не дасть накрутити повторний Flame).
   - `saved/page.tsx:65`: перевірка `myOpeners?.length === 0` не спрацює як Empty State, якщо `myOpeners` поверне `null` через помилку Supabase (краще `!myOpeners || myOpeners.length === 0`).
   - `PricingClient.tsx:206`: ціна `$4.99` для `Top Openers` захардкоджена в JSX окремо від `src/consts/index.ts`.

---

## 6. Чеклист ручної перевірки (Browser + API / Paddle)

### A. База даних та Cloudflare середовище
- [ ] Виконати `supabase/migrations/0001_initial_schema.sql` на БД Supabase (`npm run db:push` або SQL Editor) і перевірити наявність таблиць (`users`, `openers`, `saved_openers`, `processed_transactions`), RLS та 5 RPC-функцій.
- [ ] Заповнити всі змінні з `.env.example` у Cloudflare Workers Secrets/Vars (особливо `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, `RATING_SIGNING_SECRET`, `NEXT_PUBLIC_APP_URL`, `OPENROUTER_MODEL`, Live/Sandbox ключі Paddle і Price IDs для `flames_15`, `flames_35`, `flames_100`, `top_openers`).
- [ ] Перевірити збірку під Cloudflare: `npm run preview`.

### B. Основний флоу в браузері (Desktop + Mobile viewport)
- [ ] **Мобільна навігація:** проскролити `/` вниз на мобільному екрані — переконатися, що кнопка меню (`SidebarTrigger`) залишається зафіксованою у верхньому лівому куті та відкриває сайдбар.
- [ ] **Реєстрація нового юзера (Clerk Webhook):** створити новий акаунт → перевірити, що в БД з'явився користувач з `5 Flames`.
- [ ] **Basic rating + Rate Limit:** оцінити опенер як гість і як авторизований юзер; перевірити валідацію порожнього / >500 символів опенера (`400`) і спрацювання `429` при перевищенні ліміту.
- [ ] **Full context зі скріншотами (Mobile/Desktop):** вибрати `App`, завантажити 1–3 фото (PNG/JPEG/WebP), переконатися, що з'явились мініатюри прев'ю, текст дисклеймера приватності, кнопка видалення працює, а в Network payload передається стиснений `image/jpeg`.
- [ ] **Improve:** натиснути `Improve this opener` (у basic та у full зі скрінами) → перевірити списання `2 Flames` і відображення 2–3 варіантів з окремими кнопками копіювання.
- [ ] **Save → Share:** для опенера з `score >= 7` натиснути `Save opener`, потім `Share it` → перевірити в таблиці `openers`, що створено **рівно один** запис і `is_public = true`.
- [ ] **Анти-підробка рейтингу (API):** надіслати `POST /api/save` через `curl`/DevTools із підміненим `score: 9` при старому `ratingToken` → очікувати `403`. Надіслати `PATCH /api/opener` (`is_public: true`) для опенера з `score < 7` → очікувати `403`.

### C. `/explore`, `/saved` та Earn-back
- [ ] **Paywall `/explore`:** неавторизований → редірект на `/sign-in`; авторизований без `is_premium` → редірект на `/pricing`.
- [ ] **Закладки (`POST` / `DELETE /api/bookmark`):**
  - Преміум-юзер А додає публічний опенер юзера Б у закладки, перезавантажує `/explore` → картка одразу показує `✓ Saved`.
  - Зняти закладку, перевірити в БД зменшення `bookmark_count`, а при `POST → DELETE → POST` на межі `5` закладок переконатися, що автору не нараховується повторний Flame.
  - Сховати свій опенер у `/saved` (`Make private`) → переконатися, що він зник зі списку закладок іншого користувача у `/saved`.

### D. Оплата та вебхуки Paddle
- [ ] **Гість на `/pricing` та в `BuyFlamesModal`:** клік по кнопці купівлі відкриває модалку входу Clerk замість нескінченного спінера.
- [ ] **Покупка Flames (`flames_15` / `35` / `100`):** після оплати в Paddle Checkout редірект веде на `/?purchased=true`, з'являється банер підтвердження і баланс Flames оновлюється.
- [ ] **Покупка `Top Openers` (`$4.99`):** після оплати редірект веде на `/explore?success=true`, відкривається доступ до `/explore` і з'являється банер.
- [ ] **Idempotency & Refund (Paddle Webhook Simulator / `curl`):**
  - Повторно відправити той самий `transaction.completed` webhook → відповідь `200 { received: true, duplicate: true }`, баланс не дублюється.
  - Відправити `transaction.adjusted` (`action: "refund"`, `status: "approved"`) → `is_premium` стає `false` або списуються Flames (не нижче `0`).
