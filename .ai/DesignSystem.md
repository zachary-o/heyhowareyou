# Design System (`heyhowareyou` / Rate My Opener)

> Статус: Підтверджено як тимчасовий baseline (зафіксовано: поточний дизайн — стандартний початковий UI і згодом буде повністю оновлений; до редизайну дотримуємось цього інвентарю та переходимо на CSS-токени без нового хардкоду hex-кодів).

## 1. Філософія та база UI
- **UI-бібліотека:** `shadcn` (`style: "radix-nova"`, `baseColor: "neutral"`, `iconLibrary: "lucide"`).
- **Тема:** Темний "glassmorphism" інтерфейс із м'якими неоновими акцентами (`pink-500` → `violet-500` / `#ec4899` → `#8b5cf6`) поверх глибокого темного фону (`#0a0a0f`).
- **Адаптивність:** Mobile-first (`sm:` 640px, `md:` 768px — `MOBILE_BREAKPOINT` у `src/hooks/use-mobile.ts`), картки обмежені `max-w-lg` або `max-w-2xl` для текстових сторінок.

---

## 2. Палітра та Токени кольорів
Семантичні CSS-токени винесені в `src/app/globals.css` (`:root` / `@theme inline`), включно з `--bg-canvas`, `--bg-surface-elevated`, `--bg-glass`, `--border-glass`, `--accent-gradient`, шкалою `--score-*`, `--font-serif` і темними `--sidebar*` токенами, та використовуються компонентами замість розрізнених hex-кодів. **Під час подальшого редизайну (заміни стандартного UI) зміни палітри виконуються централізовано через ці токени в `globals.css`.**

| Семантичний токен (рекомендовано) | Поточне значення в проєкті | Призначення |
| :--- | :--- | :--- |
| `--bg-canvas` | `#0a0a0f` | Основний фон застосунку (`main`, `AppSidebar`, внутрішнє кільце рейтингу) |
| `--bg-surface-elevated` | `#1a1a24` / `rgba(10,10,15,0.95)` | Фон вкладених елементів та модалок (`SavedOpener`, `BuyFlamesModal`) |
| `--bg-glass` | `bg-white/4`, `bg-white/5`, `bg-white/6` | Напівпрозорі картки з `backdrop-blur-xl` |
| `--border-glass` | `border-white/10`, `border-white/20` | Контури карток, кнопок, розділювачів (`bg-white/5`, `bg-white/10`) |
| `--text-primary` | `text-white`, `text-white/90`, `text-white/80` | Заголовки, основний текст опенера та фідбеку |
| `--text-secondary` | `text-white/60`, `text-white/50`, `text-white/40` | Описи, підписи, неактивні пункти меню |
| `--text-muted` | `text-white/30`, `text-white/20`, `text-white/15` | Плейсхолдери, лічильники, підказки, футер |
| `--accent-gradient` | `linear-gradient(135deg, #ec4899, #8b5cf6)` | Головні CTA (Rate, Buy Flames, Get Access, Most popular) |
| `--accent-pink` | `#ec4899` / `rgb(249,168,212)` | Виділення `Full context`, популярного паку, закладок |
| `--accent-violet` | `#8b5cf6` / `purple-500` | Бейджі `Improve`, власних карток у Explore (`violet-500/20`) |
| `--score-weak` | `#ff4d4d` (`score <= 3`) | Оцінка слабких опенерів (`getScoreColor`) |
| `--score-average` | `#f5a623` (`score 4..6`) | Оцінка середніх опенерів (`getScoreColor`) |
| `--score-strong` | `#4ade80` (`score >= 7`) | Оцінка сильних опенерів (`getScoreColor`), статус онлайн-індикаторів |
| `--status-error` | `text-red-400/80` / `text-red-400/70` | Повідомлення про помилки |

---

## 3. Типографіка, відступи та геометрія
- **Шрифти:**
  - **Sans (`--font-sans`):** `Geist` (`next/font/google`) — інтерфейсні підписи, кнопки, навігація, фідбек.
  - **Display / Editorial (`--font-serif` → `Georgia, serif`):** заголовки `h1`/`h2`, тексти опенерів у `textarea` та картках, числові значення рейтингу та ціни (з `letter-spacing: -0.03em` для великих заголовків), підключена через CSS-токен `--font-serif` у `globals.css`.
- **Радіуси (`border-radius`):**
  - Картки / модалки: `rounded-2xl`
  - Кнопки / блоки опцій: `rounded-xl`
  - Малі кнопки / теги / бейджі: `rounded-lg` або `rounded-full` (пілюлі)
- **Сітка відступів:** кратна `4px` (Tailwind scale: `p-4`, `p-5`, `p-6`, `gap-2`, `gap-3`, `gap-4`, `mb-4`, `mb-8`, `mb-10`).
- **Фон і глибина:** `Blobs.tsx` (`fixed inset-0 z-0`, три розмиті радіальні сфери `pink-600/10`, `violet-600/10`, `rose-500/5` + SVG `feTurbulence` noise з `opacity-[0.03]`).

---

## 4. Інвентар компонентів (Component Registry)

### 4.1. Базові примітиви (`src/components/ui/` — shadcn/ui)
Усі базові інтерактивні елементи мають братися з цієї директорії або додаватись через `shadcn`:
- `Button` (`src/components/ui/button.tsx`)
- `Dialog`, `DialogContent`, `DialogTitle`, `DialogDescription` (`src/components/ui/dialog.tsx`)
- `Input` (`src/components/ui/input.tsx`)
- `Separator` (`src/components/ui/separator.tsx`)
- `Sheet` (`src/components/ui/sheet.tsx`)
- `Sidebar`, `SidebarProvider`, `SidebarTrigger`, `SidebarContent`, `SidebarFooter`, `SidebarGroup`, `SidebarMenu`, `SidebarMenuButton`, `SidebarMenuItem` (`src/components/ui/sidebar.tsx`)
- `Skeleton` (`src/components/ui/skeleton.tsx`)
- `Toaster` (`src/components/ui/sonner.tsx` — глобальні toast-нотифікації на базі `sonner`)
- `Tooltip`, `TooltipProvider` (`src/components/ui/tooltip.tsx`)

> **Технічний борг UI:** Частина специфічних інтерактивних кнопок у продуктових компонентах поки стилізована під тимчасовий візуальний дизайн. Під час запланованого редизайну їх слід уніфікувати через `Button` або явні стилізовані варіанти згідно з новою дизайн-системою.

### 4.2. Доменні та спільні компоненти (`src/components/`)
- `AppSidebar` — навігаційний сайдбар (`collapsible="icon"`, на десктопі при згортанні залишає прозорий rail з іконками поверх `Blobs` через `group-data-[collapsible=icon]:bg-transparent`; посилання на `/`, `/saved`, `/explore`, `/pricing`, `/tips`, футер із Clerk sign-in/out та правовими сторінками).
- `MobileHeader` — sticky мобільна шапка (`md:hidden sticky top-0 z-30`): ліворуч `SidebarTrigger` + `SITE_NAME`, праворуч для авторизованих користувачів статичний індикатор `🔥 {credits}` при позитивному балансі або кнопка `🔥 Buy Flames` при `0` (синхронізується через `FLAMES_UPDATED_EVENT`), для гостей — кнопка входу.
- `Blobs` — фіксований (`fixed inset-0 z-0`) декоративний фоновий шар (`pointer-events-none`, `aria-hidden="true"`).
- `BuyFlamesModal` — модалка купівлі пакетів Flames поверх `Dialog`.
- `CopyToClipboard` — кнопка копіювання тексту з іконками `Copy` / `Check` (`lucide-react`).
- `HomeClient` — головний екран оцінки опенера (режими `basic`/`full`, вибір додатку, завантаження до 3 скріншотів, кільце оцінки, `Improve`, `Save`, `Share`).
- `PricingClient` — вітрина пакетів `FLAME_PACKS` та разового доступу `Top Openers`.
- `SavedClient` — клієнт сторінки `/saved` із вкладками (`My Openers`, `Bookmarked`), пошуком `Input`, сортуванням (кастомний шеврон `ChevronDown`), пагінацією (`20` на сторінку), інформаційним блоком для автора та модалками підтвердження на базі `Dialog`.
- `SavedOpener` — картка опенера в `/saved` із кільцем балу, тоглом публічності, прогрес-баром earn-back та діями видалення / зняття закладки.
- `TopLoadingBar` — глобальна верхня градієнтна смужка прогресу (`fixed top-0 z-50`, `--accent-gradient`) при навігації по маршрутах та транзішнах фільтрів.
- `TopOpener` — картка публічного опенера в `/explore` з бейджем `yours`, кнопкою закладки і `CopyToClipboard`.

### 4.3. Правила станів (UI States) та доступності (a11y)
- Кожен асинхронний екран/дія повинен мати явні стани: **Loading** (`Skeleton` або спінер), **Empty State** (іконка + заголовок + підказка/CTA), **Error State** (помітне повідомлення з можливістю повторити) та **Success**.
- Усі кнопки без текстової підписки (наприклад, `CopyToClipboard`, кнопка видалення скріншота, кнопка закладки в `TopOpener`) повинні мати `aria-label`.
- Інтерактивні елементи використовують семантичні `<button>` / `<a>` з коректними станами фокусу (`focus-visible`).
