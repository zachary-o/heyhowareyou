# UX Flow: Production Hardening (`production-hardening`)

Цей документ описує оновлені користувацькі сценарії, стани інтерфейсу та компоненти з [DesignSystem.md](file:///Users/zach/React/heyhowareyou/.ai/DesignSystem.md) для мобільно-орієнтованого досвіду (**Mobile-First**).

---

## 1. Загальна навігація та переходи

```mermaid
flowchart TD
    Home["/ (HomeClient — Rate Opener)"] -->|Mode: Basic| RateBasic["POST /api/rate (basic)"]
    Home -->|Mode: Full Context - Guest| ClerkModal["Clerk SignInButton Modal"]
    Home -->|Mode: Full Context - Auth| FullOptions["Вибір App + до 3 стиснених скріншотів"]
    FullOptions -->|Credits >= 3| RateFull["POST /api/rate (full)"]
    FullOptions -->|Credits < 3| BuyModal["BuyFlamesModal"]

    RateBasic --> ResultView["Результат: Score + Verdict + Feedback"]
    RateFull --> ResultView

    ResultView -->|Improve · 2 Flames| ImproveAction["POST /api/improve (з app + screenshots)"]
    ImproveAction --> VariantsView["2–3 варіанти + CopyToClipboard на кожен"]

    ResultView -->|Score >= 7: Save| SaveAction["POST /api/save (з ratingToken)"]
    SaveAction -->|Зберігає ID у savedOpenerRef| SavedDone["✓ Saved"]
    ResultView -->|Score >= 7: Share| ShareCheck{"Вже збережено?"}
    ShareCheck -->|Ні| SaveFirst["POST /api/save → зберегти ID"]
    SaveFirst --> PatchPublic["PATCH /api/opener (is_public: true)"]
    ShareCheck -->|Так| PatchPublic

    BuyModal -->|Flames pack| PaddleCheckout["Paddle Checkout"]
    Pricing["/pricing (PricingClient)"] -->|Flames pack| PaddleCheckout
    Pricing -->|Top Openers $4.99| PaddleCheckout
    Pricing -->|Гість клікає Buy/Access| ClerkModal

    PaddleCheckout -->|Flames куплено| HomeSuccess["/?purchased=true (банер + оновлення балансу)"]
    PaddleCheckout -->|Top Openers куплено| ExploreSuccess["/explore?success=true"]

    Explore["/explore (Top Openers 7+)"] -->|Bookmark| BookmarkAPI["POST / DELETE /api/bookmark"]
    Saved["/saved (My Openers + Bookmarks)"] -->|Toggle public| PatchPublic
```

---

## 2. Екрани та обов'язкові стани UI

### 2.1. Головний екран (`/` — `HomeClient`)
- **Брендинг і хук:** Заголовок `Rate My Opener`, підзаголовок із фірмовою відсилкою (*«Because "Hey, how are you" isn't working»*).
- **Мобільна навігація:** `SidebarTrigger` фіксований (`fixed top-4 left-4 z-50`), щоб не губитися при скролі.
- **Стан завантаження скріншотів:**
  - Замість лише тексту імені файлу — **мініатюри прев'ю** (thumbnail grid, наприклад 3 картки з кнопкою видалення `aria-label="Remove screenshot"`).
  - Під блоком завантаження — чіткий дисклеймер приватності: *«Screenshots are compressed on your device and never stored on our servers.»*
  - При стисненні фото на клієнті показується короткий індикатор обробки (`Compressing...`).
- **Стани результату (`Result`):**
  - **Loading (`Rate` / `Improve`):** блокування кнопки + спінер; для `Improve` — `Skeleton` картки очікування 2–3 варіантів.
  - **Validation / Rate Limit Error (`400` / `429`):** зрозуміле повідомлення під карткою (наприклад, *«Too many requests — try again in a few minutes or sign in»*) зі збереженням введеного тексту (кнопка повторної спроби доступна без скидання форми).
  - **Insufficient Credits (`402`):** автоматичне відкриття `BuyFlamesModal` або чіткий CTA `Buy Flames`.
  - **Success (`Improve`):** рендер списку з 2–3 пронумерованих/підписаних варіантів, біля кожного — кнопка `CopyToClipboard`.
  - **Purchase Return (`/?purchased=true`):** банер/повідомлення подяки, очищення query-параметра та примусовий рефетч `/api/credits` (якщо вебхук ще в дорозі — короткий показ *«Updating your Flames balance...»* з повторним опитуванням 2–3 рази).

### 2.2. Сторінка тарифів (`/pricing` — `PricingClient`) та `BuyFlamesModal`
- **Поточний баланс:** відображення поточного балансу Flames (для авторизованих).
- **Гостьовий стан:** якщо користувач не увійшов (`!isSignedIn`), кнопки купівлі обгорнуті в `SignInButton` або відкривають вхід замість неактивного спінера.
- **Loading:** індикатор на вибраному пакеті, решта кнопок тимчасово заблоковані.
- **Error State:** якщо `/api/checkout` повернув помилку (`!res.ok`), спінер знімається і відображається повідомлення про помилку.
- **Копірайтинг:** `Top Openers` описується як *"openers rated 7+"*.

### 2.3. `/explore` (`Top Openers`)
- **Paywall:** неавторизовані → `/sign-in`; без `is_premium` → `/pricing`.
- **Success Return (`/explore?success=true`):** банер підтвердження відкриття доступу.
- **Empty State:** якщо немає публічних опенерів із `score >= 7` — іконка + текст + кнопка переходу на `/`.
- **Saved State (`TopOpener`):** сервер передає `savedOpenerIds`, тому вже збережені картки одразу відображають стан `✓ Saved` (із можливістю зняти закладку або залишити як `Saved` без помилок при повторному кліку).
- **Пагінація:** обмежена вибірка (наприклад, по 20 записів із кнопкою завантаження наступної сторінки або query `?page=`).

### 2.4. `/saved` (`My Openers` + `Bookmarked from Explore`)
- **Empty State (My Openers):** підказка оцінити та зберегти перший оперенер.
- **Empty State (Bookmarks):** підказка та посилання на `/explore`.
- **Фільтрація закладок:** відображаються лише актуальні публічні опенери (`is_public = true`); якщо автор приховав оперенер, він не світиться в чужих закладках.

---

## 3. Використання компонентів із `DesignSystem.md`
- Використовуються наявні компоненти: `AppSidebar`, `SidebarTrigger`, `Dialog` (`BuyFlamesModal`), `Skeleton`, `CopyToClipboard`, `SavedOpener`, `TopOpener`, `HomeClient`, `PricingClient`.
- **Новий елемент (розширення інтерфейсу, потребує твого підтвердження разом із цим документом):**
  - **Банер статусу оплати** (вбудований inline-блок у `HomeClient` та `/explore` поверх стилів `--bg-glass` / `--accent-gradient` без створення окремої зовнішньої бібліотеки тостів) для `?purchased=true` та `?success=true`.
  - **Сітка мініатюр скріншотів** у `HomeClient` на базі стандартних Tailwind-класів та `<img>` з `URL.createObjectURL()` (обов'язково звільняється через `URL.revokeObjectURL` для уникнення витоку пам'яті).
