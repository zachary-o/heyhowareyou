# Design System v2 (`Check My Opener` — «Espresso & Apricot»)

> Статус: **Активна дизайн-система (Фаза 5)**. Повністю замінює тимчасовий темний `pink/violet` glassmorphism baseline.

## 1. Філософія та Візуальний Характер
- **Настрій бренду:** Дотепний друг-редактор у теплій крафтовій естетиці (поєднання редакційної колонки та тактильної сірникової коробки *Match + Flames*).
- **Самобутність:** Жодних фіолетових AI-блобів чи `backdrop-blur` скла, і жодного копіювання монохромної бежево-чорної схеми Hinge. В основі — теплий мигдалево-абрикосовий папір (`#FCF5EC`), глибокий смажений еспресо (`#2A1714`), вогняний акцент (`#E5481E`) та округла харизматична антиква `Fraunces`.
- **UI-бібліотека:** `shadcn` (`radix-nova`), `lucide-react`, уніфіковані варіанти кнопок у `src/components/ui/button.tsx` та фірмові компоненти `FlameIcon` і `ScoreRuler`.
- **Адаптивність та швидкодія:** Mobile-first (`sm:` 640px, `md:` 768px), поля вводу не менше `16px` (`text-base`) для запобігання авто-зуму в iOS Safari, відсутність важких фіксованих blur/noise шарів для плавного 60fps скролу на смартфонах.

---

## 2. Палітра та Семантичні CSS-токени (`src/app/globals.css`)

Усі кольори централізовані через CSS-змінні у `:root` та `@theme inline` в `src/app/globals.css`:

| Семантичний токен | Значення | Призначення |
| :--- | :--- | :--- |
| `--bg-canvas` | `#FCF5EC` | Основний фон застосунку, `AppHeader`, `Sheet` мобільного меню |
| `--bg-surface` | `#FFFDF9` | Картки чекера, тарифів, збережених опенерів, статей блогу та модалок |
| `--bg-bubble` | `#F6EBDD` | М'який бабл поля вводу опенера та цитат повідомлень |
| `--bg-subtle` | `#F7EFE4` | Підкладка `Secondary`-кнопок (Варіант B), перемикачів режимів, FAQ |
| `--bg-subtle-hover` | `#EFE2D0` | Hover-стан `Secondary`-кнопок та інтерактивних плашок |
| `--border-subtle` | `#E4D3BC` | Контури карток (`1px`), розділювачі секцій, рамки шапки й футера |
| `--border-bubble` | `#EADBC8` | Делікатний контур бабла повідомлення |
| `--border-strong` | `#2A1714` | Контур `1.5px` для `Secondary`-кнопок (Варіант B) та активних контролів |
| `--text-primary` | `#2A1714` | Глибокий смажений еспресо — заголовки, основний текст опенерів |
| `--text-secondary` | `#5C463E` | Описи, текст AI-фідбеку, абзаци SEO-секцій і статей |
| `--text-muted` | `#8A7267` | Лічильники символів, підписи шкали, хлібні крихти, метадані |
| `--accent-flame` | `#E5481E` | Вогняний CTA (`Publish`, `Improve`, `Buy Flames`, `Get Access`) |
| `--accent-flame-hover` | `#D13E16` | Hover-стан вогняних кнопок |
| `--accent-flame-soft` | `#FDEBE4` | Світла підкладка бейджів Flames, популярного паку (`35 Flames`) та рерайтів |
| `--accent-flame-border` | `#F3C3B1` | Контур світлих бейджів Flames та карток рерайтів |
| `--score-weak` | `#E03131` | Яскравий червоний для оцінок `1–3` (усі активні поділки лінійки + цифра) |
| `--score-weak-soft` | `#FEE2E2` | Фон бейджа `1–3` (`--score-weak-border: #FECACA`, `--score-weak-text: #B91C1C`) |
| `--score-average` | `#EA7A14` | Яскравий помаранчевий для оцінок `4–6` (усі активні поділки + цифра) |
| `--score-average-soft` | `#FEF3C7` | Фон бейджа `4–6` (`--score-average-border: #FDE68A`, `--score-average-text: #B45309`) |
| `--score-strong` | `#16A34A` | Соковитий смарагдово-зелений для оцінок `7–10` (усі активні поділки + цифра) |
| `--score-strong-soft` | `#DCFCE7` | Фон бейджа `7–10` (`--score-strong-border: #BBF7D0`, `--score-strong-text: #15803D`) |
| `--score-track` | `#EAE0D2` | Незаповнені поділки 10-дільної шкали-лінійки |

---

## 3. Типографіка та Геометрія
- **Шрифтова пара (`next/font/google` у `src/app/layout.tsx`):**
  - **Display / Editorial (`--font-serif` → `Fraunces`):** логотип `Check My Opener`, заголовки `h1`/`h2`, великі цифри оцінки `1–10` та ціни пакетів (`letter-spacing: -0.02em` / `-0.03em`).
  - **UI & Message Body (`--font-sans` → `DM Sans`):** інтерфейсні елементи, навігація, **тексти опенерів у баблі вводу та картках** (`16px` мінімум в інпутах), AI-фідбек, статті блогу.
- **Геометрія та радіуси:**
  - Картки / модалки: `rounded-2xl` з теплою делікатною тінню `0 10px 26px -16px rgba(42, 23, 20, 0.12)`.
  - Поля вводу опенерів та блоки цитат/рерайтів: симетричні `rounded-xl` (концентрично вкладені у зовнішні картки `rounded-2xl`).
  - Кнопки / таби / інпути: `rounded-xl`.
  - Бейджі / пілюлі додатків та Flames: `rounded-full`.

---

## 4. Стандарти Компонентів

### 4.1. Фірмові примітиви
- **`BrandLogo` (`src/components/BrandLogo.tsx`):** фірмовий векторний знак бренду «Flame Speech Bubble» (кремовий бабл повідомлення `#FFFDF9` із вирізаним силуетом полум'я `#E5481E` на вогняному бейджі `rx="116"`). Використовується в `AppHeader`, `AppFooter`, `opengraph-image.tsx`, `apple-icon.tsx`, `src/app/icon.svg`, `src/app/favicon.ico` (`16–64px`, включно з `48×48` для Google Search) та `public/icon-192.png` / `public/icon-512.png`.
- **`FlameIcon` (`src/components/FlameIcon.tsx`):** векторна SVG-іконка полум'я (`fill="currentColor"`), що замінює системний емодзі `🔥` в UI-інтерфейсі. На вогняних кнопках (`variant="flame"`) рендериться кремово-білою (`#FFFDF9`), на світлих бейджах — вогняною (`#E5481E`).
- **`ScoreRuler` (`src/components/ScoreRuler.tsx`):** 10-дільна шкала-лінійка оцінки `1–10`. Усі активні поділки (`1..score`) фарбуються однорідно в колір свого рівня (`--score-weak`, `--score-average`, `--score-strong`). Підтримує `variant="full"` (головний екран результату) та `variant="compact"` (картки у `/saved` і `/explore`).
- **`Button` (`src/components/ui/button.tsx` — Варіант B):**
  - `flame`: вогняна кнопка `#E5481E` (hover `#D13E16`), текст та іконки `#FFFDF9` (для `Publish & Earn`, `Improve`, `Buy Flames`, `Get Access`).
  - `default`: глибокий еспресо `#2A1714` (hover `#3D231E`), текст `#FFFDF9` (для базового сабміту `Check Opener →`).
  - `secondary`: тепла підкладка `#F7EFE4` (hover `#EFE2D0`) + контур `1.5px solid #2A1714`, текст `#2A1714` (для `Save Opener`, `Try another opener`).
  - `outline`: `#FFFDF9` + бордер `1px solid #E4D3BC` (hover `#F7EFE4`) для другорядних дій та пагінації.
  - `ghost`, `destructive`, `link`.

### 4.2. Каркас навігації, сітка заголовків та сторонні поверхні
- **`PageHeader` (`src/components/PageHeader.tsx`):** єдиний лівосторонній заголовок `h1` (`Fraunces`) + підзаголовок на всіх маршрутах усередині спільної колонки `max-w-2xl` без `justify-center`, щоб при переходах між сторінками заголовок завжди стартував у тій самій координаті `(X, Y)`.
- **`AppHeader` (`src/components/AppHeader.tsx`):** єдина sticky верхня шапка (`#FCF5EC/92` з `border-b border-[#E4D3BC]`), логотип `Check My Opener` (веде на головну `/`, без дублюючого пункту `Checker`), десктопні посилання (`Top Openers`, `My Openers`, `Pricing`, `Blog`), клікабельна пілюля балансу Flames (`FLAMES_UPDATED_EVENT`, відкриває `BuyFlamesModal`), Clerk профіль/вхід та мобільне меню на базі `Sheet`.
- **`AppFooter` (`src/components/AppFooter.tsx`):** редакційний підвал із перелінковкою чекерів додатків, блогу, порад, тарифів та правових сторінок (`Terms`, `Refund Policy`, `Privacy`).
- **Сторонні оверлеї та бренд-ассети:** `Paddle.Checkout` (`theme: "light"`), `Sonner Toaster` (`theme="light"`), `ClerkProvider` (теплі світлі змінні `Espresso & Apricot`), `opengraph-image.tsx` (`1200×630` на `#FCF5EC` із двома 10-дільними лінійками `2/10 → 9/10`), `apple-icon.tsx` (`#FFFDF9` полум'я на `#E5481E`) та `manifest.ts` (`#FCF5EC`).

### 4.3. Ключові продуктові патерни
- **Hero та доказ калібрування (`HomeClient`):** під `h1` та двома реченнями підзаголовка (проблема першого повідомлення + як працює чекер) розміщується акцентний бейдж калібрування (`bg-bg-bubble`, `font-bold text-text-primary`, зелений індикатор із м'яким ореолом `ring-score-strong/20`).
- **Картки AI-рерайтів (`Sharper rewrites` у `HomeClient`):** кожен варіант відображається на підкладці `bg-accent-flame-soft` із власним бейджем оцінки (`7–10`), кнопкою `Save` → `Saved` (миттєве збереження в `My Openers` через підписаний `ratingToken`) та `CopyToClipboard`.
- **Каталог тарифів (`PricingClient`):** 3-колонкова вітрина пакетів Flames (`sm:grid-cols-3`, популярний пак виділений `border-accent-flame` + `bg-accent-flame-soft`) без дублювання балансу з шапки, плюс контрастний горизонтальний банер `Top Openers` (`bg-text-primary text-bg-surface`).
