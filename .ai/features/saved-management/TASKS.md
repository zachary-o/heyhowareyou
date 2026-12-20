# Tasks: Saved Openers Management (`/saved`)

**Фіча:** `saved-management`  
**Посилання:** [PRD.md](file:///Users/zach/React/heyhowareyou/.ai/features/saved-management/PRD.md) | [UX_FLOW.md](file:///Users/zach/React/heyhowareyou/.ai/features/saved-management/UX_FLOW.md) | [CONTRACTS.md](file:///Users/zach/React/heyhowareyou/.ai/features/saved-management/CONTRACTS.md)

---

## Граф залежностей
`Task 1 (SQL міграція)` ──┐  
`Task 2 (Типи та валідація)` ──┼──> `Task 3 (Сервіс saved + DELETE /api/opener)` ──> `Task 4 (UI: SavedOpener + SavedClient + page/loading)`

---

## Task 1: SQL-міграція для запитів закладок (`0002_saved_openers_query.sql`)
- **Статус:** `[x]` (SQL-міграція створена; застосовується через `npm run db:push`)
- **Файли:**
  - Create: `supabase/migrations/0002_saved_openers_query.sql`
- **Контракти:** Індекс `idx_saved_openers_user_created` і функція `public.list_user_bookmarked_openers(p_user_id, p_query, p_sort, p_limit, p_offset)` без фільтра `o.is_public = true`, з `replace()`-екрануванням `%`, `_`, `\`.
- **Definition of Done (DoD):** Міграція створена та застосована в Supabase (`npm run db:push`) без помилок і без блокувань таблиць.

---

## Task 2: Константи, типи та чисті утиліти валідації (TDD)
- **Статус:** `[x]` Виконано (TDD Green, 32 тести в `validation.test.ts`)
- **Файли:**
  - Modify: `src/consts/index.ts`, `src/types/index.ts`, `src/lib/validation.ts`
  - Modify / Test: `src/lib/__tests__/validation.test.ts`
- **Контракти:** `SAVED_PAGE_SIZE = 20`, `MAX_SAVED_SEARCH_LENGTH = 100`, `SavedTab`, `SavedSort`, `SavedQueryParams`, `SavedPageData`, `DeleteOpenerRequest`, `parseSavedSearchParams`, `escapeIlikePattern`, `validateDeleteOpenerRequest`.
- **Definition of Done (DoD):** Юніт-тести в `src/lib/__tests__/validation.test.ts` написані спочатку (Red), потім реалізація робить їх зеленими (Green); `npm test` і `npx tsc --noEmit` проходять без помилок.

---

## Task 3: Сервісний шар `src/services/saved.ts` і `DELETE /api/opener` (TDD)
- **Статус:** `[x]` Виконано (TDD Green, 11 тестів у `saved.test.ts` + 45 тестів у `content-routes.test.ts`)
- **Файли:**
  - Create: `src/services/saved.ts`, `src/services/__tests__/saved.test.ts`
  - Modify: `src/app/api/opener/route.ts`, `src/app/api/__tests__/content-routes.test.ts`
- **Контракти:** `getSavedOpenersPage(userId, rawParams)` + `DELETE /api/opener` (`200`, `400`, `401`, `404`, `500`, перевірка `.eq("user_id", userId)`).
- **Definition of Done (DoD):** Юніт/роут-тести з моками Supabase та Clerk покривають усі сценарії (успіх, чужий/неіснуючий ID, некоректний UUID, порожній/пошуковий запит, сортування, пагінація, Варіант Б); `npm test`, `npm run lint`, `npx tsc --noEmit` проходять без помилок.

---

## Task 4: UI сторінки `/saved` (`SavedOpener`, `SavedClient`, `page.tsx`, `loading.tsx`)
- **Статус:** `[x]` Виконано (`SavedOpener`, `SavedClient`, `page.tsx`, `loading.tsx`, 197/197 тестів, lint та tsc 0 помилок)
- **Файли:**
  - Modify: `src/components/SavedOpener.tsx`, `src/app/saved/page.tsx`
  - Create: `src/components/SavedClient.tsx`, `src/app/saved/loading.tsx`
- **Компоненти `DesignSystem.md`:** `Dialog`, `DialogContent`, `DialogTitle`, `DialogDescription`, `Input`, `Button`, `Skeleton`, `CopyToClipboard`.
- **Definition of Done (DoD):**
  - Вкладки, пошук (`Clear search`), сортування, пагінація (`Previous`/`Next`), інформаційний блок Варіанту Б і обидві модалки працюють за `UX_FLOW.md`.
  - Усі стани (`Loading`, `Empty`, `Error`, `Success`) присутні, доступні (`aria-label`, семантика) та використовують CSS-токени з `globals.css`.
  - `npm test`, `npm run lint`, `npx tsc --noEmit` проходять з кодом виходу `0`.
