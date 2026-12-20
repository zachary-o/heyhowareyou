# UX Flow: Saved Openers Management (`/saved`)

**Фіча:** `saved-management`  
**Посилання:** [PRD.md](file:///Users/zach/React/heyhowareyou/.ai/features/saved-management/PRD.md) | [DesignSystem.md](file:///Users/zach/React/heyhowareyou/.ai/DesignSystem.md)

---

## 1. Діаграма переходів користувача

```mermaid
flowchart TD
    Start["Перехід на /saved"] --> Auth{"Авторизований?"}
    Auth -- "Ні" --> SignIn["Редірект на /sign-in"]
    Auth -- "Так" --> LoadData["SSR-завантаження вкладки, пошуку, сортування, сторінки (20/стор.)"]

    LoadData --> LoadErr{"Помилка БД?"}
    LoadErr -- "Так" --> ErrorBanner["Error State + кнопка Try again"]
    LoadErr -- "Ні" --> MainView["Відображення Tabs + Controls + Cards / Empty State"]

    MainView --> SwitchTab["Клік по вкладці: My Openers / Bookmarked from Explore"]
    SwitchTab -->|"URL ?tab=...&sort=...&page=1 (очищує q)"| LoadData

    MainView --> SearchOrSort["Введення пошуку або зміна сортування"]
    SearchOrSort -->|"URL ?tab=...&q=...&sort=...&page=1"| LoadData

    MainView --> Paginate["Клік Previous / Next"]
    Paginate -->|"URL ?tab=...&q=...&sort=...&page=N"| LoadData

    MainView -->|"Вкладка My Openers: Share / Make private"| TogglePublic["PATCH /api/opener"]
    TogglePublic -- "Успіх" --> Notice["Оновлення картки + підказка про Варіант Б"]
    TogglePublic -- "Помилка" --> CardErr["Inline помилка на картці"]

    MainView -->|"Вкладка My Openers: Delete"| ModalDeleteOpener["Модалка: Безповоротне видалення"]
    ModalDeleteOpener -- "Скасувати" --> MainView
    ModalDeleteOpener -- "Підтвердити" --> CallDeleteOpener["DELETE /api/opener"]
    CallDeleteOpener -- "Успіх" --> RefreshAfterDelete["Закрити модалку + router.refresh()"]
    CallDeleteOpener -- "Помилка" --> ModalErr1["Помилка всередині модалки (можна повторити)"]

    MainView -->|"Вкладка Bookmarked: Remove"| ModalRemoveBookmark["Модалка: Видалення закладки (+ застереження якщо private)"]
    ModalRemoveBookmark -- "Скасувати" --> MainView
    ModalRemoveBookmark -- "Підтвердити" --> CallRemoveBookmark["DELETE /api/bookmark"]
    CallRemoveBookmark -- "Успіх" --> RefreshAfterRemove["Закрити модалку + router.refresh()"]
    CallRemoveBookmark -- "Помилка" --> ModalErr2["Помилка всередині модалки (можна повторити)"]
```

---

## 2. Обов'язкові стани інтерфейсу

### 2.1. Loading State
- **Початкове завантаження маршруту (`src/app/saved/loading.tsx`):** відображення `Skeleton` блоків (таби, рядок пошуку/сортування та 3 скелетони карток).
- **Перемикання вкладок / пошук / сортування / пагінація (`useTransition`):** контрол пагінації або список отримує м'яку індикацію оновлення (`opacity-60` + невеликий спінер біля контролів), без втрати фокусу в полі пошуку.
- **Мутації (`Share/Make private`, `Delete`, `Remove bookmark`):** кнопки в картці або модалці блокуються (`disabled`), на кнопці дії відображається спінер.

### 2.2. Empty States
1. **Порожня вкладка `My Openers` (коли `myCount === 0` і немає пошуку):**
   - Іконка `📭`, заголовок `"No saved openers yet"`, опис `"Rate an opener and save the good ones here."`, посилання-кнопка на `/`.
2. **Порожня вкладка `Bookmarked from Explore` (коли `bookmarkedCount === 0` і немає пошуку):**
   - Іконка `🔖`, заголовок `"No bookmarks yet"`, опис `"Browse top openers and save the ones you like."`, посилання-кнопка на `/explore`.
3. **Порожній результат пошуку (на будь-якій вкладці, коли `q !== ""` і `totalCount === 0`):**
   - Іконка пошуку, заголовок `"No matching openers found"`, опис `"Try a different keyword or clear the search filter."`, кнопка `"Clear search"`.

### 2.3. Error States
- **Помилка завантаження сторінки `/saved`:** блок помилки з іконкою попередження, описом і кнопкою `"Try again"` (`router.refresh()`).
- **Помилка видалення в модалці:** модалка залишається відкритою, показує текст помилки (`text-red-400/80`) і дає користувачу повторити підтвердження або закрити модалку.
- **Помилка перемикання `Share it` / `Make private`:** відкочується оптимістичний стан на картці й показується повідомлення внизу картки.

### 2.4. Success / Validation / Info States
- **Інформаційний блок автора (Варіант Б) у `My Openers`:**
  - Акуратний інформаційний банер (видимий на вкладці `My Openers`, особливо зрозумілий біля публічних/прихованих карток):
    *"Sharing lets Top Openers members bookmark your opener. Making it private hides it from Explore, while users who already bookmarked it keep access unless you delete the opener."*
- **Модалка видалення власного опенера (`Delete`):**
  - Заголовок: `"Delete opener permanently?"`
  - Текст: попередження, що це **безповоротна дія** — опенер, його статистика та всі закладки на нього в інших користувачів будуть видалені назавжди (вже зароблені Flames при цьому збережуться).
- **Модалка видалення закладки (`Remove bookmark`):**
  - Заголовок: `"Remove from bookmarks?"`
  - Текст: підтвердження видалення закладки; якщо `!opener.is_public`, додаткове попередження, що автор уже приховав цей опенер з `/explore` і знайти його там повторно не вийде.

---

## 3. Компоненти з `DesignSystem.md` та розширення
- **Існуючі примітиви (`src/components/ui/`):**
  - `Dialog`, `DialogContent`, `DialogTitle`, `DialogDescription` — основа для обох модалок підтвердження (за тим же візуальним патерном, що й `BuyFlamesModal`, на `--bg-surface-elevated` і `--border-glass`).
  - `Input` — пошуковий інпут на `/saved`.
  - `Button` — кнопки пагінації, скасування/підтвердження в модалках та CTA.
  - `Skeleton` — стан завантаження (`src/app/saved/loading.tsx`).
- **Оновлювані доменні компоненти:**
  - `SavedOpener` (`src/components/SavedOpener.tsx`) — отримує кнопки дії: для `My Openers` — `Share/Make private` + іконка/кнопка `Delete`; для `Bookmarked from Explore` — `CopyToClipboard` + кнопка `Remove bookmark`.
- **Новий компонент (розширення інвентарю):**
  - `SavedClient` (`src/components/SavedClient.tsx`) — клієнтська оболонка для `/saved`, що керує вкладками, пошуком (debounce + submit), селектом сортування, пагінацією, інформаційним блоком і модалками підтвердження. *Обґрунтування:* жоден наявний компонент не інкапсулює спільні контролі фільтрації, вкладок і модалок підтвердження для `/saved`.
