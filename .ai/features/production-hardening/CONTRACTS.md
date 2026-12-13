# Architecture & Contracts: Production Hardening (`production-hardening`)

Цей документ визначає межі системи, моделі даних, API-контракти, схему БД та потоки взаємодії до написання коду.

---

## 1. Архітектурні межі (Separation of Concerns)
Відповідно до [ArchitectureMap.md](file:///Users/zach/React/heyhowareyou/.ai/ArchitectureMap.md) виносимо логіку з API-маршрутів та UI-компонентів у тестовані модулі:

- `src/prompts/` — версіоновані системні промпти (`rate.ts`, `improve.ts`) замість `process.env.SYSTEM_PROMPT` / `IMPROVE_PROMPT`.
- `src/lib/validation.ts` — валідація DTO (`opener`, `mode`, `app`, `screenshots`, `is_public`, парсинг JSON-відповідей LLM).
- `src/lib/crypto.ts` — HMAC-SHA256 підпис і перевірка `ratingToken`, а також constant-time порівняння підписів і перевірка свіжості timestamp для вебхуків Paddle / Clerk.
- `src/lib/ratelimit.ts` — інтеграція з Upstash Redis (`@upstash/ratelimit`, `@upstash/redis`), безпечний fallback для локальної розробки без ключів (із попередженням) і суворе блокування в production.
- `src/lib/image-compression.ts` — клієнтська утиліта стиснення зображень через `<canvas>` (`maxDimension: 1024`, `quality: 0.8`, `image/jpeg`).
- `src/services/ai.ts` — виклики Groq та OpenRouter API + нормалізація/валідація відповідей.
- `src/consts/index.ts` — єдине джерело правди для `FLAME_PACKS`, вартості операцій (`FULL_CONTEXT_COST = 3`, `IMPROVE_COST = 2`, `INITIAL_CREDITS = 5`, `MIN_PUBLIC_SCORE = 7`, `EARN_BACK_THRESHOLD = 5`).

---

## 2. Тарифи та Моделі даних (`src/types/index.ts`)

### 2.1. Оновлені пакети Flames (`FLAME_PACKS`)
Піднімаємо мінімальний чек, щоб зменшити частку комісії Paddle (~5% + \$0.50):

| Pack ID | Назва | Ціна | Кількість Flames | Env var у `.env` |
| :--- | :--- | :--- | :--- | :--- |
| `flames_15` | 15 Flames | `$3.99` | `15` (5x Full / 7x Improve) | `PADDLE_PRICE_FLAMES_15` |
| `flames_35` | 35 Flames *(Popular)* | `$6.99` | `35` (11x Full / 17x Improve) | `PADDLE_PRICE_FLAMES_35` |
| `flames_100` | 100 Flames | `$14.99` | `100` (33x Full / 50x Improve) | `PADDLE_PRICE_FLAMES_100` |
| `top_openers` | Top Openers *(One-time)* | `$4.99` | Lifetime access | `PADDLE_PRICE_TOP_OPENERS` |

### 2.2. Внутрішні та API-типи
```ts
export type RatingMode = "basic" | "full";
export type DatingApp = "Tinder" | "Hinge" | "Bumble" | "OkCupid" | "Other";
export type AllowedImageMime = "image/jpeg" | "image/png" | "image/webp";

export type ScreenshotPayload = {
  data: string; // чистий base64 без data:... префікса
  mimeType: AllowedImageMime;
};

export type RateResponse = {
  score: number;       // ціле число 1..10
  verdict: string;     // "Weak" | "Average" | "Strong" (або вердикт моделі)
  feedback: string;    // текстове пояснення
  ratingToken: string; // HMAC-підписаний токен для /api/save
};

export type ImproveResponse = {
  variants: string[]; // 2–3 персоналізовані варіанти опенера
};
```

---

## 3. API-Контракти

### 3.1. `POST /api/rate`
- **Auth:** опціонально для `mode: "basic"`; обов'язково (`401`) для `mode: "full"`.
- **Rate Limit:**
  - Гість (`basic`): `10 запитів / 1 година` за IP.
  - Авторизований (`basic` або `full`): `30 запитів / 1 година` за `userId`.
- **Request Body:**
  ```json
  {
    "opener": "string (1..500 chars after trim)",
    "mode": "basic | full",
    "app": "Tinder | Hinge | Bumble | OkCupid | Other (optional, full only)",
    "screenshots": [{ "data": "base64", "mimeType": "image/jpeg" }]
  }
  ```
  - Ліміти `screenshots`: макс. `3` елементи; для `basic` ігнорується або `400`; кожен base64 <= `2_000_000` символів (~1.5 MB), сумарно <= `4_500_000` символів.
- **Відповіді:**
  - `200`: `RateResponse` (включно з `ratingToken`).
  - `400`: невалідний `opener`, `mode`, `app` або `screenshots`.
  - `401`: неавторизований у `mode: "full"`.
  - `402`: недостатньо Flames (`< 3`).
  - `413`: перевищено розмір зображень.
  - `429`: перевищено ліміт запитів (із заголовком `Retry-After`).
  - `502` / `500`: помилка AI-провайдера або невалідний JSON від моделі (у режимі `full` кредити автоматично повертаються).

### 3.2. `POST /api/improve`
- **Auth:** обов'язкова (`401`).
- **Rate Limit:** `30 запитів / 1 година` за `userId`.
- **Вартість:** `2 Flames`.
- **Request Body:**
  ```json
  {
    "opener": "string (1..500 chars)",
    "feedback": "string (1..2000 chars)",
    "app": "DatingApp (optional)",
    "screenshots": [{ "data": "base64", "mimeType": "image/jpeg" }]
  }
  ```
  - Якщо присутні `screenshots`, запит іде через мультимодальну модель OpenRouter; якщо лише текст — через Groq.
- **Відповіді:**
  - `200`: `{ "variants": ["...", "...", "..."] }` (2–3 непусті рядки).
  - `400` / `401` / `402` / `413` / `429` / `502` (з автоматичним поверненням `2 Flames` при помилці після списання).

### 3.3. `POST /api/save`
- **Auth:** обов'язкова (`401`).
- **Request Body:** `{ "opener": string, "score": number, "feedback": string, "ratingToken": string }`.
- **Логіка:**
  1. Валідує `ratingToken` (HMAC-SHA256 на основі `opener`, `score`, `feedback`, `exp` <= 24 год). Якщо підпис невірний або прострочений → `403 Forbidden`.
  2. Перевіряє `score >= 7` → інакше `400 Bad Request`.
  3. Гарантує наявність користувача в `users` і вставляє запис у `openers` (`is_public: false`).
- **Відповіді:** `200 { "success": true, "id": "uuid" }`, `400`, `401`, `403`, `500`.

### 3.4. `PATCH /api/opener`
- **Auth:** обов'язкова (`401`).
- **Request Body:** `{ "id": "uuid", "is_public": boolean }`.
- **Логіка:** Перевіряє `typeof is_public === "boolean"` та валідність `id`. Оновлює запис тільки якщо `user_id = userId` ТА (якщо `is_public === true`) `score >= 7`. Якщо запис не знайдено або `score < 7` → `400` / `404`.

### 3.5. `POST /api/bookmark` та `DELETE /api/bookmark`
- **Auth:** обов'язкова (`401`).
- **Request Body:** `{ "opener_id": "uuid" }`.
- **Логіка:** Делегується атомарним RPC у Supabase (`add_public_bookmark`, `remove_public_bookmark`):
  - `POST`: дозволяє додати закладку лише якщо `opener.is_public === true` і `opener.user_id !== userId`. Повторний букумарк тим самим юзером ігнорується (або `200 { alreadyBookmarked: true }`). Нараховує `+1 Flame` автору тільки коли `new_count > earn_back_high_water` і `new_count % 5 === 0`.
  - `DELETE`: видаляє запис і декрементує `bookmark_count` (`GREATEST(bookmark_count - 1, 0)`), НЕ зменшуючи `earn_back_high_water`.

### 3.6. `POST /api/checkout` та `POST /api/webhook/paddle`
- **`POST /api/checkout`:**
  - `item === "top_openers"` → `checkout.url = ${APP_URL}/explore?success=true`
  - `item` у `FLAME_PACKS` → `checkout.url = ${APP_URL}/?purchased=true`
  - При відсутності `userId` → `401`.
- **`POST /api/webhook/paddle`:**
  - Перевірка `ts` (допуск ±5 хв) + constant-time порівняння HMAC SHA-256.
  - Idempotency: вставка `transaction_id` в `processed_transactions` (`ON CONFLICT DO NOTHING`); якщо вже існує — миттєво `200 { received: true, duplicate: true }`.
  - Подія `transaction.completed`:
    - `top_openers`: `upsert` у `users` (`is_premium: true`).
    - `flames_*`: `increment_user_credits` (який робить `INSERT ... ON CONFLICT DO UPDATE` у `users`, тож працює навіть без попереднього Clerk webhook).
  - Подія `transaction.adjusted` (коли `action === "refund"` і статус `approved`): якщо це `top_openers` — скидає `is_premium = false`; якщо `flames_*` — списує невикористані кредити (`GREATEST(credits - amount, 0)`).

### 3.7. `POST /api/webhook/clerk`
- Перевіряє `svix-timestamp` (допуск ±5 хв) та constant-time порівняння `v1,...` підпису.
- На `user.created`: створює рядок у `users` з `credits = 5`, `is_premium = false` (`ignoreDuplicates: true`).

---

## 4. Схема бази даних та Міграція (`supabase/migrations/0001_initial_schema.sql`)

```sql
-- Таблиця користувачів
create table if not exists public.users (
  id text primary key,
  credits integer not null default 5 check (credits >= 0),
  is_premium boolean not null default false,
  created_at timestamptz not null default now()
);

-- Таблиця збережених опенерів
create table if not exists public.openers (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references public.users(id) on delete cascade,
  text text not null check (char_length(text) <= 500),
  score integer not null check (score between 1 and 10),
  feedback text not null,
  is_public boolean not null default false,
  bookmark_count integer not null default 0 check (bookmark_count >= 0),
  earn_back_high_water integer not null default 0 check (earn_back_high_water >= 0),
  created_at timestamptz not null default now()
);

create index if not exists idx_openers_public_explore
  on public.openers (is_public, score, created_at desc)
  where is_public = true;

create index if not exists idx_openers_user_created
  on public.openers (user_id, created_at desc);

-- Закладки користувачів
create table if not exists public.saved_openers (
  user_id text not null references public.users(id) on delete cascade,
  opener_id uuid not null references public.openers(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, opener_id)
);

-- Idempotency для Paddle транзакцій
create table if not exists public.processed_transactions (
  transaction_id text primary key,
  event_type text not null,
  user_id text,
  item text,
  processed_at timestamptz not null default now()
);
```

- **RLS (Row Level Security):** вмикається на всіх 4 таблицях (`ENABLE ROW LEVEL SECURITY`). Оскільки весь доступ іде через серверний `supabaseServer` (`service_role`), публічний `anon` клієнт не матиме прямого доступу на запис або читання приватних даних.
- **Безпечні RPC-функції (PL/pgSQL):**
  - `deduct_credits(user_id text, amount integer) returns integer` — атомарний `UPDATE ... WHERE credits >= amount RETURNING credits`.
  - `increment_user_credits(user_id text, amount integer) returns integer` — атомарний `INSERT ... ON CONFLICT (id) DO UPDATE SET credits = users.credits + amount RETURNING credits`.
  - `add_public_bookmark(p_user_id text, p_opener_id uuid)` та `remove_public_bookmark(p_user_id text, p_opener_id uuid)` — атомарне управління закладками + `earn_back_high_water`.

---

## 5. Sequence Diagrams (Mermaid)

### Потік захищеної оцінки та збереження (`Rate → Save / Share`)
```mermaid
sequenceDiagram
    actor U as User (Mobile/Web)
    participant C as HomeClient
    participant R as POST /api/rate
    participant RL as Upstash Redis
    participant AI as Groq / OpenRouter
    participant S as POST /api/save
    participant DB as Supabase

    U->>C: Вводить opener (+ стискає скріни в JPEG)
    C->>R: POST { opener, mode, app, screenshots }
    R->>RL: Check rate limit (IP or userId)
    alt Limit exceeded
        RL-->>R: Blocked
        R-->>C: 429 Too Many Requests
    else Allowed
        opt mode == "full"
            R->>DB: RPC deduct_credits(userId, 3)
        end
        R->>AI: Запит на оцінку
        AI-->>R: JSON відповідь
        alt AI error or invalid JSON
            opt mode == "full"
                R->>DB: RPC increment_user_credits(userId, 3)
            end
            R-->>C: 502 Error
        else Valid rating
            R->>R: Підпис ratingToken (HMAC-SHA256)
            R-->>C: 200 { score, verdict, feedback, ratingToken }
        end
    end

    U->>C: Натискає Save (або Share)
    C->>S: POST { opener, score, feedback, ratingToken }
    S->>S: Verify HMAC ratingToken + score >= 7
    S->>DB: Insert into openers
    S-->>C: 200 { id }
```

### Потік оплати Paddle та Idempotency Webhook
```mermaid
sequenceDiagram
    actor U as User
    participant API as POST /api/checkout
    participant P as Paddle Billing
    participant WH as POST /api/webhook/paddle
    participant DB as Supabase

    U->>API: Обрав пакет (flames_15 / top_openers)
    API->>P: POST /transactions (custom_data: { userId, item }, checkout.url)
    P-->>API: transaction id
    API-->>U: Redirect на Paddle Checkout
    U->>P: Оплата успішна
    P-->>U: Redirect на /?purchased=true або /explore?success=true
    P->>WH: Webhook transaction.completed (може бути повторений)
    WH->>WH: Verify ts (<= 5m) + constant-time HMAC
    WH->>DB: INSERT processed_transactions ON CONFLICT DO NOTHING
    alt Дублікат
        WH-->>P: 200 { received: true, duplicate: true }
    else Нова транзакція
        WH->>DB: Upsert is_premium або RPC increment_user_credits
        WH-->>P: 200 { received: true }
    end
```

---

## 6. План безпечної міграції для існуючої Supabase БД
Оскільки в тебе вже є створена база Supabase, міграція `0001_initial_schema.sql` буде написана **ідемпотентно** (`CREATE TABLE IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`, `CREATE OR REPLACE FUNCTION`, `DO $$ ... END $$;`), щоб не зламати існуючі дані у `users`, `openers` та `saved_openers` (зокрема, `earn_back_high_water` заповниться поточним значенням `bookmark_count`, якщо колонки ще не було).
