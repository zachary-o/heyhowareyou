# Code Review: Saved Openers Management (`/saved`)

**Фіча:** `saved-management`  
**Дата:** 2026-12-21  
**Рев'ювер:** Devil's Advocate Reviewer (`devil-reviewer`) + фінальні виправлення

> **Підсумок:** Усі 7 критеріїв приймання (`AC-1`..`AC-7`) реалізовані. Автотести (`9` файлів, `197 / 197`), ESLint та TypeScript проходять з кодом виходу `0`. Усі виявлені зауваження рівня Medium та ключові Low-ризики закриті до фінальної перевірки.

---

## 1. Автоматична верифікація
| Перевірка | Команда | Результат |
| :--- | :--- | :--- |
| Unit / Route тести | `npm test` (`vitest run`) | **PASS** — 9 тестових файлів, **197 / 197** тестів пройдено |
| Лінтинг | `npm run lint` | **PASS** — 0 помилок і попереджень |
| TypeScript | `npx tsc --noEmit` | **PASS** — 0 помилок |

---

## 2. Матриця Acceptance Criteria (`PRD.md`)
| AC | Опис | Статус | Перевірка / Примітки |
| :--- | :--- | :--- | :--- |
| **AC-1** | Вкладки `My Openers` ↔ `Bookmarked` + URL | **PASS** | `SavedClient.tsx` (`role="tablist"`, `aria-selected`, лічильники, окремі Empty States, `?tab=`, мобільна адаптивна назва `Bookmarked`). |
| **AC-2** | Серверний пошук по всій базі вкладки | **PASS** | `getSavedOpenersPage` (`src/services/saved.ts`), `escapeIlikePattern`, RPC `list_user_bookmarked_openers`, кнопка `Clear search`. |
| **AC-3** | Сортування (`newest`, `oldest`, `score_desc`, `score_asc`) | **PASS** | Сортування до `LIMIT/OFFSET` у БД для обох вкладок (`saved.test.ts` покриває всі 4 режими). |
| **AC-4** | Пагінація по `20` карток | **PASS** | `SAVED_PAGE_SIZE = 20`, збереження `tab/q/sort/page` в URL, серверний clamping при виході сторінки за межі. |
| **AC-5** | Безповоротне видалення власного опенера + модалка | **PASS** | `Dialog` підтвердження в `SavedClient.tsx`, `DELETE /api/opener` (`400`/`401`/`404`/`500`/`200`) із перевіркою `user_id` і каскадом `saved_openers`. |
| **AC-6** | Видалення закладки з `Bookmarked from Explore` + модалка | **PASS** | `Dialog` із застереженням для прихованих опенерів, виклик `DELETE /api/bookmark` (`remove_public_bookmark`). |
| **AC-7** | Варіант Б для `Make private` + інфо-блок автора | **PASS** | `/explore` фільтрує `is_public = true`, `list_user_bookmarked_openers` зберігає закладки на приховані опенери (бейдж `Hidden from Explore`), автор бачить інфо-банер у `My Openers`. |

---

## 3. Закриті зауваження з рев'ю (`Medium` / `Low`)
1. **[Medium — Виправлено] Обмеження доступу `EXECUTE` до `list_user_bookmarked_openers` (`0002_saved_openers_query.sql`):** додано `REVOKE ALL ... FROM PUBLIC, anon, authenticated; GRANT EXECUTE ... TO service_role;` та ліміт `least(..., 100)` на `p_limit`.
2. **[Medium — Виправлено] Синхронізація інпуту пошуку з URL (`SavedClient.tsx`):** при зовнішній зміні `data.q` (кнопки «Назад/Вперед» або перехід із сайдбара) `searchValue` синхронізується, коли інпут не у фокусі.
3. **[Medium — Виправлено] Race condition таймера пошуку (`SavedClient.tsx`):** зміна сортування та перехід по сторінках скасовують активний debounce-таймер і передають поточний `searchValue.trim()`.
4. **[Low — Виправлено] Безпека 500-відповідей, a11y та захист під час мутації:** `DELETE /api/opener` логує DB-помилку на сервері й віддає клієнту загальне `"Failed to delete opener."`; додано `focus-visible:ring-*`, `flex-wrap` на картці та блокування кнопки видалення, поки триває `PATCH`.

5. **Додаткові UI-допрацювання (`Варіант А`):** додано `TopLoadingBar` + `loading-events.ts`, виправлено `appearance-none` + `ChevronDown` із `pr-9` у селекті сортування та `Skeleton`-картки під час `isPending` на `/saved`.

---

## 4. Чеклист ручної перевірки в браузері (після `npm run db:push`)
1. Застосувати нову міграцію в Supabase:
   ```bash
   npm run db:push
   ```
2. Відкрити `/saved`:
   - Перемкнути вкладки **My Openers** та **Bookmarked from Explore**, перевірити лічильники та збереження в URL після `Cmd + R`.
   - Ввести слово в пошук (перевірити фільтрацію, очищення кнопкою `×` / `Clear search`), перевірити всі 4 варіанти сортування (`Newest first`, `Oldest first`, `Highest score`, `Lowest score`).
   - *(За наявності > 20 записів)* перевірити кнопки `← Previous` / `Next →`.
3. На вкладці **My Openers**:
   - Натиснути `Make private` на публічному опенері — перевірити інформаційний блок про Варіант Б і переконатися, що інший користувач у своїй вкладці **Bookmarked from Explore** усе ще бачить його з бейджем `Hidden from Explore`, а в `/explore` його вже немає.
   - Натиснути іконку смітника (`Delete opener`) → перевірити модалку з текстом про безповоротність → скасувати, потім підтвердити й перевірити зникнення картки.
4. На вкладці **Bookmarked from Explore**:
   - Натиснути іконку зняття закладки (`Remove bookmark`) → перевірити модалку підтвердження (і попередження, якщо опенер прихований автором) → підтвердити й перевірити зникнення.
