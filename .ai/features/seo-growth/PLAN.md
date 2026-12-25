# SEO Growth Plan: App Tool Pages, `/blog` & Backlinks (`Check My Opener`)

> **Статус:** Заплановано (наступний етап після успішного Go-Live `https://checkmyopener.com`).  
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

- [ ] **1.1. Розширення `HomeClient.tsx` опціональними пропсами (без дублювання коду чекера):**
  - Додати опціональні пропси `defaultApp?: DatingApp`, `heading?: string`, `subtitle?: string`, `badgeText?: string` у `src/components/HomeClient.tsx` (на `/` усе працює як раніше без пропсів).
  - Якщо передано `defaultApp`: автоматично виставляти `selectedApp = defaultApp` та передавати `app` у `/api/rate` навіть у безкоштовному режимі `basic` (щоб гості на `/hinge-opener-checker` одразу отримували оцінку з `APP_CONTEXT.Hinge`).
- [ ] **1.2. Конфігурація унікального контенту для 3 додатків (`src/lib/app-pages.ts`):**
  - Описати типізовані конфіги для:
    - **`/hinge-opener-checker`** (*Hinge Opener Checker*): фокус на відповідях на *Hinge Prompts*, коментарях до фото/голосу та факті, що в Hinge опенер відправляється ще *до* метчу замість свайпу.
    - **`/tinder-opener-checker`** (*Tinder Opener Checker*): фокус на першому повідомленні після свайпу, коротких або порожніх біо, візуальних зачіпках по фото та живому грайливому флірті.
    - **`/bumble-opener-checker`** (*Bumble Opener Checker*): фокус на 24-годинному таймері, *Opening Moves* та теплих низькобар'єрних гачках, на які легко відповісти.
  - Для кожної сторінки задати: SEO `<title>`, `description`, `H1`, `subtitle`, 3 специфічні правила додатку, 3 контрастні приклади `Weak (2/10) → Strong (8–9/10)`, 4 унікальні питання FAQ.
- [ ] **1.3. Компонент `AppSeoSection.tsx`, JSON-LD та 3 маршрути:**
  - Створити серверний компонент `src/components/AppSeoSection.tsx` у токенах `DesignSystem.md` (контрастні картки `2/10 → 9/10`, поради додатку, акордеон FAQ `<details>`, перелінковка на 2 інші додатки та `/tips` / `/pricing`).
  - Додати білдер `buildAppPageJsonLd(config)` (`WebApplication` + `FAQPage`) у `src/lib/seo.ts`.
  - Створити сторінки `src/app/hinge-opener-checker/page.tsx`, `src/app/tinder-opener-checker/page.tsx`, `src/app/bumble-opener-checker/page.tsx` із `buildPublicPageMetadata`.
- [ ] **1.4. Внутрішня перелінковка, `sitemap.ts`, `robots.ts` і тести:**
  - У `src/components/HomeSeoSection.tsx` перетворити плашки `Tinder`, `Hinge`, `Bumble` на клікабельні `<Link>` до відповідних сторінок-чекерів.
  - Додати 3 нові URL у `src/app/sitemap.ts` та список `allow` у `src/app/robots.ts`.
  - Додати/оновити unit-тести (`site.test.ts`, `seo.test.ts`, `app-pages.test.ts`) і прогнати `npx tsc --noEmit`, `npm run lint`, `npm test`.

---

## Фаза 2. Статичний SEO-блог (`/blog` та `/blog/[slug]`)

- [ ] **2.1. Модуль даних блогу та JSON-LD (`src/lib/blog.ts` + `src/lib/seo.ts`):**
  - Описати статичну структуру статей у коді (SSG, 0 звернень до БД, миттєва віддача з Cloudflare edge): `slug`, `title`, `description`, `publishedAt`, `updatedAt`, `readingTimeMinutes`, `relatedAppSlug`, структуровані секції контенту та блоки порівняння `Weak (2/10) vs Strong (9/10)`.
  - Додати генератор `Article` + `BreadcrumbList` JSON-LD у `src/lib/seo.ts`.
- [ ] **2.2. Сторінки `/blog` і `/blog/[slug]` + навігація:**
  - Створити `src/app/blog/page.tsx` (список статей із часом читання, тегом додатку та коротким описом) і `src/app/blog/[slug]/page.tsx` (`generateStaticParams`, `generateMetadata` через `buildPublicPageMetadata`, хлібні крихти, нативний вбудований CTA-блок посеред і в кінці статті: *"Check your own opener before you hit send →"*).
  - Додати пункт `Blog` (`BookOpen` із `lucide-react`) у `src/components/AppSidebar.tsx` та посилання в `HomeSeoSection.tsx` / `AppSeoSection.tsx`.
  - Автоматично підключити `/blog` та всі `/blog/${slug}` у `src/app/sitemap.ts` і дозволити `/blog` у `src/app/robots.ts`.
- [ ] **2.3. Написання перших 4 практичних статей (живий тон, без AI-кліше):**
  1. `/blog/what-to-say-instead-of-hey-on-tinder` — *What to Say Instead of "Hey" on Tinder: 12 Openers Scored 2/10 to 9/10* (лінкує на `/tinder-opener-checker`).
  2. `/blog/best-hinge-openers-that-actually-get-replies` — *Best Hinge Openers for Prompts & Photos (With Real 8+/10 Examples)* (лінкує на `/hinge-opener-checker`).
  3. `/blog/bumble-first-message-examples` — *Bumble First Message Examples That Beat the 24-Hour Clock* (лінкує на `/bumble-opener-checker`).
  4. `/blog/how-to-start-a-conversation-with-no-bio` — *What to Message When Their Profile Has No Bio (Photo Hook Guide)* (лінкує на `/` і нативно показує цінність режиму `Full Context` по скріншотах).
- [ ] **2.4. Фінальна перевірка, деплой та індексація в Google Search Console:**
  - Прогнати `npx tsc --noEmit`, `npm run lint`, `npm test`.
  - Після деплою користувачем — перевірити оновлений `https://checkmyopener.com/sitemap.xml` і запросити індексацію нових ключових URL у Google Search Console.

---

## Фаза 3. Перші безкоштовні беклінки (Domain Authority Kickstart)

- [ ] **3.1. Зібрати готовий Launch Copy Kit** (в `.ai/features/seo-growth/LAUNCH_COPY.md`):
  - Готові англомовні тексти для копіпасту в каталоги: tagline (60 символів), short description (160 символів), full description, перелік фіч, категорії/теги.
- [ ] **3.2. Подати `https://checkmyopener.com` у 8–10 безкоштовних каталогів:**
  - *Product Hunt*, *AlternativeTo*, *SaaSHub*, *Uneed*, *TinyLaunch*, *Fazier*, *SideProjectors*, безкоштовні AI-директорії + за бажанням *Show HN* / `r/SideProject`.
