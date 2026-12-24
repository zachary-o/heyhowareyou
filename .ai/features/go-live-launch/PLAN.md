# Go-Live Launch Plan: Brand, SEO, Analytics & Production (`Rate My Opener`)

> **Статус:** Планування (створено після успішного деплою на `https://ratemyopener.zakhar-osetskyi.workers.dev/` та верифікації всіх вебхуків).  
> **Порядок виконання:** суворо по фазах, один крок за раз.

---

## Фаза 1. Бренд, Маркетинг та Домен (рішення ДО змін у коді)

Усі рішення цієї фази потрібно зафіксувати **до** фінальних правок SEO, купівлі домену й подачі в Paddle Live.

- [ ] **1.1. Остаточна назва продукту:**
  - Зафіксувати фінальну назву (поточний варіант: `Rate My Opener`; у Paddle та GitHub досі фігурує старе `heyhowareyou` — у Paddle назву продукту/акаунту потрібно синхронізувати з фінальним брендом).
  - Перевірити вільність домену (`.com` — найкраще для довіри й SEO; альтернативи: `.app`, `.ai`, `.co`).
- [ ] **1.2. Електронна адреса підтримки (`SITE_CONTACT_EMAIL`):**
  - Зараз у `src/lib/site.ts` вказано `rateyouropener@gmail.com` (різниться від `Rate My Opener` і виглядає як особиста пошта для Paddle Live review).
  - **Рекомендація:** після купівлі домену налаштувати **безкоштовний Cloudflare Email Routing** (`support@<твій-домен>` → переадресація на твій Gmail) та оновити `SITE_CONTACT_EMAIL`.
- [ ] **1.3. Позиціонування та цільові SEO-запити (Keywords):**
  - Головні пошукові запити: *rate my opener*, *dating app opener rater*, *AI Hinge opener*, *Tinder first message checker*, *Bumble opener feedback*.
  - Зафіксувати 1 головний H1/Title, підзаголовок та короткий FAQ під ці запити.
- [ ] **1.4. Соцмережі / перші канали дистрибуції (маркетинг):**
  - Визначити канали першого трафіку (Reddit, TikTok/Reels, Product Hunt, X) — від цього залежить вигляд OG-картки (`opengraph-image.tsx`) та UTM-мітки в аналітиці.

---

## Фаза 2. SEO-аудит коду та допрацювання (знахідки поточного коду)

Проведено первинний аудит `src/lib/site.ts`, `src/app/layout.tsx`, `src/app/page.tsx`, `robots.ts`, `sitemap.ts`, `opengraph-image.tsx`, `pricing/page.tsx`, `tips/page.tsx`, `privacy/page.tsx`, `terms-and-conditions/page.tsx`:

- [ ] **2.1. Баг дублювання `<title>` на головній сторінці (`/`):**
  - У `src/app/layout.tsx` задано `template: "%s | Rate My Opener"`, а в `src/app/page.tsx` задано `title: "Rate My Opener"` → у результаті Next.js рендерить **`Rate My Opener | Rate My Opener`**.
  - Виправити на `title: { absolute: "<Brand> — AI Dating App Opener Rater & Improver" }`.
- [ ] **2.2. Захист від індексації технічного домену `*.workers.dev`:**
  - У `src/app/robots.ts` зараз `allow: "/"` для будь-якого хоста. Додати автоматичну перевірку: якщо хост закінчується на `.workers.dev` або `localhost` → повертати `disallow: "/"` (щоб технічний домен не створював дублів у Google після запуску власного домену).
- [ ] **2.3. Canonical URLs та унікальні OpenGraph/Twitter метатеги:**
  - Додати `alternates: { canonical: ... }` на всі публічні сторінки (`/`, `/pricing`, `/tips`, `/privacy`, `/terms-and-conditions`).
  - Додати унікальні `openGraph` та `twitter` метадані для `/pricing` і `/tips`.
- [ ] **2.4. Structured Data (`JSON-LD`):**
  - Додати `WebApplication` / `SoftwareApplication` (із цінами/безкоштовним тарифом) та `FAQPage` JSON-LD на головній сторінці (для розширених сніпетів Google та AI-пошуковиків).
- [ ] **2.5. Єдине джерело бренду (`SITE_NAME`):**
  - Замінити захардкоджені згадки `"Rate My Opener"` у `AppSidebar.tsx`, `HomeClient.tsx`, `page.tsx` на імпорт `SITE_NAME` із `src/lib/site.ts`.
- [ ] **2.6. Контент для SEO на головній (`/`):**
  - Зараз на `/` мінімум тексту (тонкий контент для Google). Додати акуратний блок нижче картки (below the fold): *How it works (3 кроки)* + *Supported apps (Tinder, Hinge, Bumble, OkCupid)* + *FAQ* — не заважає основному інструменту, але сильно підсилює органічний пошук.
- [ ] **2.7. Іконки, Favicon, Web Manifest та OG-картка:**
  - Перевірити/додати брендовані `icon.tsx` / `apple-icon.tsx` / `manifest.ts`.
  - Оновити `opengraph-image.tsx` (візуально сильніша картка для соцмереж + перевірити сумісність без зайвого edge-ворнінгу).
- [ ] **2.8. Юридична точність (`Privacy Policy` & `Terms` для Paddle Live):**
  - У `src/app/privacy/page.tsx` замінити/доповнити згадку `OpenRouter` на **Google Gemini** (`ai.google.dev` / Google Privacy Policy), бо в проді мультимодальний провайдер — `gemini`.
  - Перевірити відповідність `Terms & Conditions` вимогам Paddle Live (назва продукту, політика повернень 14 днів, email підтримки).
- [ ] **2.9. Калібрування AI-промптів (few-shot приклади опенерів):**
  - Додати в `src/prompts/rate.ts` калібрувальні few-shot приклади по всій шкалі (`0`, `1–3` включно з банальними пікап-лайнами, `4–6`, `7–8`, `9–10`) із реальними сильними опенерами користувача, щоб стабілізувати оцінку й усунути «плавання» балів.
  - Додати в `src/prompts/improve.ts` приклади живого природного стилю + заборону на AI-кліше (`"Are you a..."`, `"I noticed you..."`, занадто довгі повідомлення) і оновити тести в `src/prompts/__tests__/prompts.test.ts`.

---

## Фаза 3. Аналітика (дані до редизайну)

- [ ] **3.1. Базова privacy-friendly веб-аналітика (0 cookie-банерів):**
  - Увімкнути **Cloudflare Web Analytics** (безкоштовно прямо в Cloudflare Dashboard — перегляди, джерела трафіку, Core Web Vitals).
- [ ] **3.2. Продуктова воронка подій (опціонально — PostHog / Plausible):**
  - Відстеження ключових подій без персональних даних текстів опенерів: `rate_submitted` (`mode: basic|full`), `improve_clicked`, `opener_saved`, `opener_shared`, `checkout_started` (`item`), `purchase_completed`.
  - Оновити `Privacy Policy`, якщо додаємо сторонній трекер.

---

## Фаза 4. Домен та перехід у Production / Live

- [ ] **4.1. Покупка домену (рекомендовано Cloudflare Registrar)** + прив'язка Custom Domain у Worker `ratemyopener`.
- [ ] **4.2. Налаштування корпоративної пошти** `support@<domain>` через безкоштовний Cloudflare Email Routing + оновлення `SITE_CONTACT_EMAIL`.
- [ ] **4.3. Оновлення `NEXT_PUBLIC_APP_URL`** у Cloudflare Build variables та Runtime Production на `https://<domain>`.
- [ ] **4.4. Clerk Production instance:** перемикання на `pk_live_*` / `sk_live_*` + налаштування Live Webhook `https://<domain>/api/webhook/clerk`.
- [ ] **4.5. Paddle Live:**
  - Перейменувати бренд/продукти з `heyhowareyou` на фінальну назву.
  - Пройти **Website Approval** для нового домену + налаштувати **Default payment link**.
  - Створити Live Price IDs (`Quantity: min 1, max 1` на всіх 4 цінах).
  - Перемкнути `PADDLE_ENV=production`, оновити Live ключі/токени/Price IDs/Webhook у Cloudflare.
  - Провести 1 реальний smoke-тест оплати й рефанда.
- [ ] **4.6. Google Search Console & індексація:** додати домен, надіслати `https://<domain>/sitemap.xml`, перевірити індексацію та OG-прев'ю.

---

## Фаза 5. Редизайн UI (після виходу в прод)

- [ ] Зафіксувати візуальну айдентику (не-шаблонний стиль, власна палітра в `src/app/globals.css`, уніфікація кнопок через `src/components/ui/button.tsx`).
- [ ] Викочувати редизайн ітеративно на вже працюючий прод, спираючись на реальні дані з аналітики.
