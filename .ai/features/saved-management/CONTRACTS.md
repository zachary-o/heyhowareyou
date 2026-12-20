# Architecture & Contracts: Saved Openers Management (`/saved`)

**Фіча:** `saved-management`  
**Посилання:** [ArchitectureMap.md](file:///Users/zach/React/heyhowareyou/.ai/ArchitectureMap.md) | [PRD.md](file:///Users/zach/React/heyhowareyou/.ai/features/saved-management/PRD.md)

---

## 1. Архітектурні рішення
1. **URL-driven SSR + оновлення через `router.replace`/`router.refresh`:**
   - Стан сторінки `/saved` зберігається у `searchParams` (`tab`, `q`, `sort`, `page`), завдяки чому пошук/сортування/пагінація працюють на сервері (`src/services/saved.ts`), переживають перезавантаження сторінки та працюють із кнопками браузера «Назад/Вперед».
2. **Розділення шарів (UI ↔ Service ↔ DB):**
   - `src/app/saved/page.tsx` викликає сервісну функцію `getSavedOpenersPage(userId, rawParams)` із `src/services/saved.ts` — UI не містить сирих SQL/Supabase-запитів.
   - `src/lib/validation.ts` інкапсулює чисті функції нормалізації `parseSavedSearchParams`, екранування `ILIKE` та валідацію `DELETE /api/opener`.
3. **Політика `Make private` (Варіант Б) + Видалення:**
   - `list_user_bookmarked_openers` не фільтрує за `is_public = true`, тож прихований автором опенер лишається в того, хто вже додав його в закладки.
   - `DELETE /api/bookmark` (`remove_public_bookmark`) уже дозволяє видаляти закладку незалежно від `is_public`.
   - `DELETE /api/opener` видаляє запис із `public.openers` (перевіряючи `.eq("user_id", userId)`), а FK `saved_openers.opener_id references public.openers(id) on delete cascade` автоматично прибирає всі закладки на цей опенер.

---

## 2. Типи та моделі даних (`src/consts/index.ts`, `src/types/index.ts`)

```ts
// src/consts/index.ts
export const SAVED_PAGE_SIZE = 20;
export const MAX_SAVED_SEARCH_LENGTH = 100;

// src/types/index.ts
export type SavedTab = "my" | "bookmarked";
export type SavedSort = "newest" | "oldest" | "score_desc" | "score_asc";

export type SavedQueryParams = {
  tab: SavedTab;
  q: string;
  sort: SavedSort;
  page: number;
};

export type SavedPageData = {
  tab: SavedTab;
  q: string;
  sort: SavedSort;
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  myCount: number;
  bookmarkedCount: number;
  items: OpenerType[];
  error?: string;
};

export type DeleteOpenerRequest = {
  id: string;
};
```

### Чисті утиліти валідації (`src/lib/validation.ts`)
- `parseSavedSearchParams(raw: { tab?: string; q?: string; sort?: string; page?: string }): SavedQueryParams`
  - `tab`: `"bookmarked"` → `"bookmarked"`, будь-що інше → `"my"`.
  - `sort`: одне з `"newest" | "oldest" | "score_desc" | "score_asc"`, інакше `"newest"`.
  - `q`: `trim()`, обрізається до `MAX_SAVED_SEARCH_LENGTH` (`100`).
  - `page`: ціле число `>= 1`, інакше `1`.
- `escapeIlikePattern(input: string): string`
  - Екранує `\`, `%`, `_` (`input.replace(/[\\%_]/g, "\\$&")`) для безпечного пошуку в `ILIKE`.
- `validateDeleteOpenerRequest(body: unknown): ValidationResult<DeleteOpenerRequest>`
  - Перевіряє, що `body` — об'єкт із валідним UUID у полі `id`.

---

## 3. API Контракти

### `DELETE /api/opener` (`src/app/api/opener/route.ts`)
Видаляє власний збережений опенер користувача назавжди (разом із каскадним видаленням чужих закладок).

- **Auth:** обов'язковий (`requireAuth()`).
- **Request Body:**
  ```json
  {
    "id": "550e8400-e29b-41d4-a716-446655440000"
  }
  ```
- **Responses:**
  - `200 OK`: `{ "success": true }`
  - `400 Bad Request`: `{ "error": "Invalid opener id" }` або `{ "error": "Invalid JSON body" }`
  - `401 Unauthorized`: `{ "error": "Unauthorized" }`
  - `404 Not Found`: `{ "error": "Opener not found." }` (запис не існує або належить іншому користувачу)
  - `500 Internal Server Error`: `{ "error": "..." }`

### `PATCH /api/opener` (`src/app/api/opener/route.ts`)
Без змін контракту: оновлює `is_public`, вимагає `score >= MIN_PUBLIC_SCORE` (`7`) для `is_public: true`.

### `DELETE /api/bookmark` (`src/app/api/bookmark/route.ts`)
Використовується для видалення закладки з вкладки `Bookmarked from Explore` (викликає `remove_public_bookmark`, коректно працює навіть якщо `is_public = false`).

---

## 4. Схема БД та безпечна міграція (`supabase/migrations/0002_saved_openers_query.sql`)

Міграція **не змінює і не блокує жодної таблиці** — лише додає індекс і одну SQL-функцію для пошуку, сортування та пагінації закладок в один запит:

```sql
create index if not exists idx_saved_openers_user_created
  on public.saved_openers (user_id, created_at desc);

create or replace function public.list_user_bookmarked_openers(
  p_user_id text,
  p_query text default '',
  p_sort text default 'newest',
  p_limit integer default 20,
  p_offset integer default 0
)
returns table (
  id uuid,
  user_id text,
  text text,
  score integer,
  feedback text,
  is_public boolean,
  bookmark_count integer,
  earn_back_high_water integer,
  created_at timestamptz,
  total_count bigint
)
language sql
security definer
set search_path = public
as $$
  with matched as (
    select
      o.id,
      o.user_id,
      o.text,
      o.score,
      o.feedback,
      o.is_public,
      o.bookmark_count,
      o.earn_back_high_water,
      o.created_at,
      b.created_at as bookmarked_at
    from public.saved_openers b
    join public.openers o on o.id = b.opener_id
    where b.user_id = p_user_id
      and (
        coalesce(p_query, '') = ''
        or o.text ilike ('%' || replace(replace(replace(p_query, '\', '\\'), '%', '\%'), '_', '\_') || '%') escape '\'
      )
  )
  select
    m.id,
    m.user_id,
    m.text,
    m.score,
    m.feedback,
    m.is_public,
    m.bookmark_count,
    m.earn_back_high_water,
    m.created_at,
    count(*) over () as total_count
  from matched m
  order by
    case when p_sort = 'oldest' then m.bookmarked_at end asc,
    case when p_sort = 'score_desc' then m.score end desc,
    case when p_sort = 'score_asc' then m.score end asc,
    m.bookmarked_at desc
  limit greatest(coalesce(p_limit, 20), 1)
  offset greatest(coalesce(p_offset, 0), 0);
$$;
```

---

## 5. Sequence Diagrams

### Видалення власного опенера (`My Openers`)
```mermaid
sequenceDiagram
    participant U as User (Browser)
    participant C as SavedClient (Modal)
    participant API as DELETE /api/opener
    participant DB as Supabase Postgres

    U->>C: Clicks "Delete" on own opener
    C-->>U: Opens irreversible confirmation Dialog
    U->>C: Clicks "Delete permanently"
    C->>API: DELETE /api/opener { id }
    API->>API: requireAuth() + validateDeleteOpenerRequest()
    API->>DB: DELETE FROM openers WHERE id=$1 AND user_id=$2 RETURNING id
    alt Not found or not owner
        DB-->>API: empty result
        API-->>C: 404 { error: "Opener not found." }
        C-->>U: Displays error inside Modal
    else Deleted (cascades saved_openers)
        DB-->>API: deleted row id
        API-->>C: 200 { success: true }
        C->>C: Closes Modal + router.refresh()
    end
```

### Видалення закладки (`Bookmarked from Explore`)
```mermaid
sequenceDiagram
    participant U as User (Browser)
    participant C as SavedClient (Modal)
    participant API as DELETE /api/bookmark
    participant RPC as remove_public_bookmark()

    U->>C: Clicks "Remove" on bookmarked card
    C-->>U: Opens confirmation Dialog (warns if !is_public)
    U->>C: Clicks "Remove bookmark"
    C->>API: DELETE /api/bookmark { opener_id }
    API->>RPC: remove_public_bookmark(userId, opener_id)
    RPC-->>API: { status: "removed", bookmark_count }
    API-->>C: 200 { success: true, bookmark_count }
    C->>C: Closes Modal + router.refresh()
```
