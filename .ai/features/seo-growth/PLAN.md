# SEO Growth Plan: App Tool Pages, `/blog` & Backlinks (`Check My Opener`)

> **Статус:** **LIVE IN PRODUCTION** (Фази 1, 2.1–2.2, стаття Тижня 1, 3.1 та Фаза 4 вже в проді; триває щотижнева публікація статей 2.3 та подача в каталоги 3.2).  
> **Контекст перед стартом:** у новому чаті спочатку прочитати `AGENTS.md`, `.ai/ArchitectureMap.md`, `.ai/DesignSystem.md` та цей файл.  
> **Порядок виконання:** суворо покроково — **ОДИН КРОК ЗА РАЗ**. Пам'ятати правило `AGENTS.md`: `npm run dev`, `git` та деплой запускає тільки користувач; агент запускає `npx tsc --noEmit`, `npm run lint`, `npm test`.

---

## Мета та SEO-стратегія

Головний канал залучення користувачів на старті — **органічний пошук Google**. Технічний фундамент (`canonical`, `robots.txt`, `sitemap.xml`, `JSON-LD`, Google Search Console, Core Web Vitals на Cloudflare Workers) уже готовий.

Щоб масштабувати охоплення в Google без ризику потрапити під фільтри за дублікати або AI-слоп, комбінуємо 3 елементи:
1. **3 унікальні сторінки-інструменти під головні додатки** (`/hinge-opener-checker`, `/tinder-opener-checker`, `/bumble-opener-checker`) — ловлять гарячий інтент людей, які шукають саме чекер під свій додаток (де великі журнали типу *GQ*/*Cosmopolitan* не мають інтерактивного інструменту).
2. **Статичний `/blog` на старті з 4 глибоких практичних статей** із реальними розборами `Weak (2/10) vs Strong (9/10)` — будує *Topical Authority* домену й передає внутрішню вагу чекерам.
3. **8–10 перших безкоштовних зовнішніх посилань (беклінків)** із каталогів стартапів та AI-інструментів — виводять новий домен `checkmyopener.com` із «пісочниці» Google у рази швидше.

---

## Фаза 1. Цільові сторінки-інструменти під додатки (`Hinge`, `Tinder`, `Bumble`)

> **Важливе SEO-правило:** Не робимо 20 сторінок-клонів. Робимо рівно **3 сторінки** з високим пошуковим попитом і **70%+ по-справжньому унікального тексту** під механіку конкретного додатку.

- [x] **1.1. Розширення `HomeClient.tsx` опціональними пропсами (без дублювання коду чекера):**
  - Додати опціональні пропси `defaultApp?: DatingApp`, `heading?: string`, `subtitle?: string`, `badgeText?: string` у `src/components/HomeClient.tsx` (на `/` усе працює як раніше без пропсів).
  - Якщо передано `defaultApp`: автоматично виставляти `selectedApp = defaultApp` та передавати `app` у `/api/rate` навіть у безкоштовному режимі `basic` (щоб гості на `/hinge-opener-checker` одразу отримували оцінку з `APP_CONTEXT.Hinge`).
- [x] **1.2. Конфігурація унікального контенту для 3 додатків (`src/lib/app-pages.ts`):**
  - Описати типізовані конфіги для:
    - **`/hinge-opener-checker`** (*Hinge Opener Checker*): фокус на відповідях на *Hinge Prompts* / *Voice Prompts*, коментарях до фото ще *до* метчу замість свайпу та виживанні під *Your Turn Limits*.
    - **`/tinder-opener-checker`** (*Tinder Opener Checker*): фокус на першому повідомленні після свайпу (та коротких *First Impressions* ~140 симв.), порожніх біо, візуальних зачіпках по фото/тегах та живому грайливому флірті.
    - **`/bumble-opener-checker`** (*Bumble Opener Checker*): актуальні правила Bumble — писати першим може будь-хто (без старих *Opening Moves*), **72-годинний таймер** на перший меседж і на відповідь та ліміт на **1 стартове повідомлення** до розблокування чату.
  - Для кожної сторінки задати компактний SEO `<title>` (~53–55 симв. із брендом), `description`, `H1`, `subtitle`, `featureList`, 3 специфічні правила додатку, 3 контрастні приклади `Weak (2/10) → Strong (8–9/10)`, 4 унікальні питання FAQ у форматі *Answer-first*.
- [x] **1.3. Компонент `AppSeoSection.tsx`, JSON-LD та 3 маршрути:**
  - Створити серверний компонент `src/components/AppSeoSection.tsx` у токенах `DesignSystem.md` (контрастні картки `2/10 → 9/10`, поради додатку, акордеон FAQ `<details>`, перелінковка на 2 інші додатки та `/tips` / `/pricing`).
  - Додати білдер `buildAppPageJsonLd(config)` (`WebApplication` із `featureList` + `BreadcrumbList` + `FAQPage`) у `src/lib/seo.ts`.
  - Створити сторінки `src/app/hinge-opener-checker/page.tsx`, `src/app/tinder-opener-checker/page.tsx`, `src/app/bumble-opener-checker/page.tsx` із `buildPublicPageMetadata`.
- [x] **1.4. Внутрішня перелінковка, `sitemap.ts`, `robots.ts` і тести:**
  - У `src/components/HomeSeoSection.tsx` перетворити плашки `Tinder`, `Hinge`, `Bumble` на клікабельні `<Link>` до відповідних сторінок-чекерів.
  - Додати 3 нові URL у `src/app/sitemap.ts` та список `allow` у `src/app/robots.ts`.
  - Додати/оновити unit-тести (`site.test.ts`, `seo.test.ts`, `app-pages.test.ts`) і прогнати `npx tsc --noEmit`, `npm run lint`, `npm test`.

---

## Фаза 2. Статичний SEO-блог (`/blog` та `/blog/[slug]`)

- [x] **2.1. Модуль даних блогу та JSON-LD (`src/lib/blog.ts` + `src/lib/seo.ts`):**
  - Описати статичну структуру статей у коді (SSG, 0 звернень до БД, миттєва віддача з Cloudflare edge): `slug`, `title`, `description`, `publishedAt`, `updatedAt`, `readingTimeMinutes`, `relatedAppSlug`, структуровані секції контенту та блоки порівняння `Weak (2/10) vs Strong (9/10)`.
  - Додати генератор `Article` + `BreadcrumbList` JSON-LD у `src/lib/seo.ts`.
- [x] **2.2. Сторінки `/blog` і `/blog/[slug]` + навігація:**
  - Створити `src/app/blog/page.tsx` (список статей із часом читання, тегом додатку та коротким описом) і `src/app/blog/[slug]/page.tsx` (`generateStaticParams`, `generateMetadata` через `buildPublicPageMetadata`, хлібні крихти, нативний вбудований CTA-блок посеред і в кінці статті: *"Check your own opener before you hit send →"*).
  - Додати пункт `Blog` у глобальну навігацію (`src/components/AppHeader.tsx` та `src/components/AppFooter.tsx` після редизайну Фази 5; початково `AppSidebar.tsx`).
  - Автоматично підключити `/blog` та всі `/blog/${slug}` у `src/app/sitemap.ts` і дозволити `/blog` у `src/app/robots.ts`.
- [ ] **2.3. Публікація практичних статей — каденція 1 стаття на тиждень (живий людський тон, без AI-кліше):**
  - [x] **Тиждень 1 (`2026-12-25`):** `/blog/bumble-first-message-examples` — *Bumble First Message Examples That Actually Get Replies (Under the 72-Hour Rule)* (лінкує на `/bumble-opener-checker`; актуальні правила 72h + 1 opening message для обох).
  - [x] **Тиждень 2 (`2026-12-28`):** `/blog/what-to-say-instead-of-hey-on-tinder` — *What to Say Instead of "Hey" on Tinder (Scored Examples)* (лінкує на `/tinder-opener-checker`, компактний формат 4 min read без довгих тире).
  - [x] **Тиждень 3 (`2026-12-31`):** `/blog/best-hinge-openers-that-actually-get-replies` — *Best Hinge Openers for Prompts & Photos (With Real 8+/10 Examples)* (лінкує на `/hinge-opener-checker`).
  - [ ] **Тиждень 4 (`2027-01-15`):** `/blog/how-to-start-a-conversation-with-no-bio` — *What to Message When Their Profile Has No Bio (Photo Hook Guide)* (лінкує на `/` і нативно показує цінність режиму `Full Context` по скріншотах).
- [x] **2.4. Фінальна перевірка, деплой та індексація в Google Search Console:**
  - Прогнати `npx tsc --noEmit`, `npm run lint`, `npm test`.
  - Після деплою користувачем — перевірити оновлений `https://checkmyopener.com/sitemap.xml` і запросити індексацію нових ключових URL у Google Search Console.

---

## Фаза 3. Перші безкоштовні беклінки (Domain Authority Kickstart)

- [x] **3.1. Зібрати готовий Launch Copy Kit** (в `.ai/features/seo-growth/LAUNCH_COPY.md`):
  - Готові англомовні тексти для копіпасту в каталоги: tagline (60 символів), short description (160 символів), full description, перелік фіч, категорії/теги.
- [ ] **3.2. Подати `https://checkmyopener.com` у 8–10 безкоштовних каталогів** *(подано 2/10 станом на `2026-12-31`: ✅ AlternativeTo, ✅ SaaSHub)*:
  - *Product Hunt*, ~~*AlternativeTo*~~, ~~*SaaSHub*~~, *Uneed*, *TinyLaunch*, *Fazier*, *SideProjectors*, безкоштовні AI-директорії + за бажанням *Show HN* / `r/SideProject`.

---

## Фаза 4. Наповнення платного розділу `Top Openers` (`/explore`) — КРИТИЧНО ПЕРЕД ПРОМО

> **Чому критично:** доступ до `/explore` уже продається за реальні гроші через Paddle Live (`PADDLE_PRICE_TOP_OPENERS`). Покупець не повинен потрапити на порожній екран `🏜️ No public openers yet` (ризик розчарування та рефандів).

- [x] **4.1. Підготувати ідемпотентну SQL-міграцію стартової бази (`supabase/migrations/0003_seed_top_openers.sql`):**
  - Створити системного автора-куратора в `public.users` (`id = 'system_curated'`, `credits = 0`, `is_premium = false`), щоб усі реальні користувачі (включно з власником акаунту) бачили картки без бейджа `yours` і могли повноцінно додавати їх у закладки (`/saved?tab=bookmarked`).
  - Додано **29 затверджених універсальних plug-and-play опенерів** (`7/10–9/10`, `is_public = true`, без прив'язки до специфічних деталей профілю чи `[name]`, рознесені по `created_at` на 2 сторінки `/explore`).
  - Захищено від дублів (`where not exists` + детерміновані `uuid` + `on conflict do nothing`) та покрито тестом цілісності `seed-top-openers.test.ts`.
- [x] **4.2. Застосування в проді та перевірка `/explore`:**
  - Накотити міграцію в Supabase (`npm run db:push` або через SQL Editor користувачем) і перевірити відображення сторінок `/explore`, `/explore?page=2` та роботу кнопки закладки (`Save` → `/saved?tab=bookmarked`).
