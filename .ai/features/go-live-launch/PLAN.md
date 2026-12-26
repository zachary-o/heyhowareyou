# Go-Live Launch Plan: Brand, SEO, Analytics & Production (`Check My Opener`)

> **Статус:** **LIVE IN PRODUCTION!** 🚀 Фази 1–5 завершені (`https://checkmyopener.com`, редизайн Фази 5 готовий до деплою). На черзі — Фаза 6 (Пост-лонч SEO-ріст і маркетинг).  
> **Порядок виконання:** суворо по фазах, один крок за раз.

---

## Фаза 1. Бренд, Маркетинг та Домен (рішення ДО змін у коді) ✅

Усі рішення цієї фази зафіксовані:

- [x] **1.1. Остаточна назва продукту та домен:**
  - **Назва бренду:** `Check My Opener` *(оновлено з `Rate My Opener`, оскільки `ratemyopener.com` вже зайнятий конкурентом; у Paddle Live синхронізуємо назву продукту/акаунту з `heyhowareyou` на `Check My Opener`)*.
  - **Домен:** `checkmyopener.com` (вільний `.com` на Cloudflare Registrar).
- [x] **1.2. Електронна адреса підтримки (`SITE_CONTACT_EMAIL`):**
  - `support@checkmyopener.com` через безкоштовний **Cloudflare Email Routing** із переадресацією на особистий Gmail (налаштування та оновлення в `src/lib/site.ts` — у кроці 4.2).
- [x] **1.3. Позиціонування та цільові SEO-запити (Keywords):**
  - **Кластери:** *check my opener*, *dating app opener checker*, *rate my opener*, *AI dating opener rater*, *Tinder first message checker*, *AI Hinge opener feedback*, *Bumble opener rater*, *dating opener improver*.
  - **SEO `<title>` (`/`):** `Check My Opener — AI Dating App Opener Checker & Improver`
  - **Meta `description` (`/`):** `Paste your Tinder, Hinge, or Bumble first message for instant AI scoring (1–10), honest feedback, and smarter rewrites — even with profile screenshots.`
  - **H1:** `Check My Opener`
  - **Підзаголовок (Варіант B):** `Because "Hey, how are you" isn't working — get honest feedback before you hit send.`
  - **FAQ (5 питань для below-the-fold блоку та `FAQPage` JSON-LD):**
    1. *How does Rate My Opener work?* (free 1–10 score + honest feedback; Full Context with up to 3 screenshots; 2–3 AI rewrites)
    2. *Which dating apps does it support?* (Tinder, Hinge, Bumble, OkCupid, Other; app-aware Full Context)
    3. *Is Rate My Opener free?* (Basic text rating is free with no account; 5 free Flames on sign-up; Full Context = 3 Flames, Improve = 2 Flames)
    4. *Are my screenshots stored or shared?* (No — compressed in browser, used only to generate feedback, never stored or shared publicly)
    5. *What makes an opener score 7/10 or higher?* (Natural tone, specific reference to match's profile, easy to reply, no generic greetings or clichés)
- [x] **1.4. Перші канали дистрибуції (маркетинг):**
  - **Фокус на старті:** органічний пошук (**Google SEO**) — окремі акаунти соцмереж поки не заводимо й не додаємо в метадані/футер; робимо чисту, привабливу OG-картку для шарингу посилань у месенджерах.
  - Активні канали дистрибуції (Reddit, TikTok/Reels/Shorts, Product Hunt, X) винесені у **Фазу 6** на після запуску.

---

## Фаза 2. SEO-аудит коду та допрацювання (знахідки поточного коду) ✅

Проведено первинний аудит `src/lib/site.ts`, `src/app/layout.tsx`, `src/app/page.tsx`, `robots.ts`, `sitemap.ts`, `opengraph-image.tsx`, `pricing/page.tsx`, `tips/page.tsx`, `privacy/page.tsx`, `terms-and-conditions/page.tsx`:

- [x] **2.1. Баг дублювання `<title>` на головній сторінці (`/`):**
  - У `src/lib/site.ts` додано `SITE_HOME_TITLE` та оновлено `SITE_DESCRIPTION`; у `src/app/page.tsx` використано `title: { absolute: SITE_HOME_TITLE }`, а в `src/app/layout.tsx` синхронізовано `default` title та `openGraph`/`twitter`.
- [x] **2.2. Захист від індексації технічного домену `*.workers.dev`:**
  - У `src/lib/site.ts` додано `isNonIndexableHost(host)`; у `src/app/robots.ts` перевіряється реальний `x-forwarded-host`/`host` запиту (та фолбек на `getSiteHost()`), повертаючи `disallow: "/"` без `sitemap` для `*.workers.dev`, `*.pages.dev` та `localhost`; додано тести в `src/lib/__tests__/site.test.ts`.
- [x] **2.3. Canonical URLs та унікальні OpenGraph/Twitter метатеги:**
  - Додано хелпер `buildPublicPageMetadata` у `src/lib/site.ts` та підключено `alternates.canonical`, `openGraph`, `twitter` і `description` на всіх 5 публічних сторінках (`/`, `/pricing`, `/tips`, `/privacy`, `/terms-and-conditions`); додано unit-тести в `src/lib/__tests__/site.test.ts`.
- [x] **2.4. Structured Data (`JSON-LD`):**
  - Створено `src/lib/seo.ts` (`HOME_FAQ_ITEMS`, `buildHomeJsonLd` із `@graph`: `WebApplication` + `FAQPage`, безпечна серіалізація `serializeJsonLd`); вбудовано в `src/app/page.tsx` та покрито тестами в `src/lib/__tests__/seo.test.ts`.
- [x] **2.5. Єдине джерело бренду (`SITE_NAME`):**
  - Замінено захардкоджені `"Rate My Opener"` у `src/components/AppSidebar.tsx` та `src/components/HomeClient.tsx` на імпорт `SITE_NAME` із `src/lib/site.ts`; перевірено відсутність продакшн-згадок `heyhowareyou` у `src/`.
- [x] **2.6. Контент для SEO на головній (`/`):**
  - Створено серверний компонент `src/components/HomeSeoSection.tsx` (below the fold: *How it works*, *Supported apps*, *FAQ* із `HOME_FAQ_ITEMS` + посилання на `/tips` і `/pricing`) та `src/components/DatingAppIcon.tsx` (єдині монохромні filled SVG-іконки Tinder, Hinge, Bumble, OkCupid, Other для кнопок вибору додатку в `HomeClient` та SEO-секції).
- [x] **2.7. Іконки, Favicon, Web Manifest та OG-картка:**
  - Оновлено `src/app/opengraph-image.tsx` (брендова картка `1200×630` із контрастом оцінок `2/10 → 9/10`, `alt`, `contentType`, без `runtime = "edge"`).
  - Додано `src/app/apple-icon.tsx` (`180×180`) та `src/app/manifest.ts` (Web App Manifest із темною темою `#0a0a0f`), зберігши наявний `src/app/favicon.ico`.
- [x] **2.8. Юридична точність (`Privacy Policy` & `Terms` для Paddle Live):**
  - У `src/app/privacy/page.tsx` додано **Google (Gemini API)** поруч із **OpenRouter** (обидва підтримувані мультимодальні провайдери коректно розкриті).
  - У `src/app/terms-and-conditions/page.tsx` приведено розділ `3. Payments & Refund Policy` (`#refunds`) у повну відповідність до вимог Paddle Live (14-денне повернення без `"non-refundable"`, повний перелік цін із `FLAME_PACKS` + `$4.99` Top Openers).
  - У `src/components/PricingClient.tsx` додано видимі посилання на `Terms & Conditions`, `Refund Policy` та `Privacy Policy` біля `Secure payment via Paddle`.
- [x] **2.9. Калібрування AI-промптів (few-shot приклади опенерів):**
  - У `src/prompts/rate.ts` додано few-shot калібрування по всій шкалі (`0`, `2`, `3`, `5`, `7`, `8`, `9`) із банальними пікап-лайнами та реальними сильними опенерами користувача (включно з грайливими win-win ставками, щирим теплим стилем із 1 природним емодзі та прив'язкою до деталей профілю).
  - У `src/prompts/improve.ts` додано заборону AI-кліше (`"Are you a..."`, `"I noticed you..."`, есе), ліміт 0–1 природного емодзі, вимогу 2–3 справді різних кутів і приклад трансформації; оновлено тести в `src/prompts/__tests__/prompts.test.ts`.

---

## Фаза 3. Аналітика (дані до редизайну) ✅

- [x] **3.1. Базова privacy-friendly веб-аналітика (0 cookie-банерів):**
  - **Рішення:** Варіант 1 — без змін у коді, вмикаємо автоматичну ін'єкцію **Cloudflare Web Analytics** у Cloudflare Dashboard в 1 клік одразу після прив'язки власного домену (див. крок 4.1).
- [x] **3.2. Продуктова воронка подій (PostHog — cookieless):**
  - Створено zero-dependency клієнт `src/lib/analytics.ts` (cookieless in-memory ID для гостей, UTM-параметри, `$process_person_profile`, без передачі тексту опенерів/скріншотів) і `src/components/AnalyticsPageview.tsx` (`$pageview`).
  - Підключено події воронки: `rate_submitted`, `rate_completed`, `improve_clicked`, `opener_saved`, `opener_shared` (`HomeClient`), `checkout_started` (`PricingClient`, `BuyFlamesModal`) та серверну `purchase_completed` у `/api/webhook/paddle`.
  - Оновлено `src/app/privacy/page.tsx` (додано PostHog + Cloudflare Web Analytics), `.env.example` (`NEXT_PUBLIC_POSTHOG_KEY`, `NEXT_PUBLIC_POSTHOG_HOST`) та додано тести `src/lib/__tests__/analytics.test.ts`.

---

## Фаза 4. Домен та перехід у Production / Live ✅

- [x] **4.1. Покупка домену (Cloudflare Registrar)** + прив'язка Custom Domain `checkmyopener.com` у Worker `ratemyopener` (Production) + увімкнення **Cloudflare Web Analytics**.
- [x] **4.2. Налаштування корпоративної пошти** `support@checkmyopener.com` через безкоштовний Cloudflare Email Routing (протестовано `Forwarded`) + оновлено `SITE_CONTACT_EMAIL` у `src/lib/site.ts`.
- [x] **4.3. Оновлення `NEXT_PUBLIC_APP_URL` + PostHog env:** у Cloudflare Build variables та Runtime Production задано `NEXT_PUBLIC_APP_URL=https://checkmyopener.com`, створено проєкт у PostHog і додано `NEXT_PUBLIC_POSTHOG_KEY` + `NEXT_PUBLIC_POSTHOG_HOST`, виконано деплой.
- [x] **4.4. Clerk Production instance:** створено production instance (`checkmyopener.com`), налаштовано DNS/SSL, вимкнено Facebook, підключено Google OAuth, налаштовано Live Webhook `https://checkmyopener.com/api/webhook/clerk` (`user.created`), оновлено `pk_live_*` / `sk_live_*` / `whsec_*` у Cloudflare і перевірено вхід нового користувача (+5 Flames).
- [x] **4.5. Paddle Live:**
  - Надіслано запит у `sellers@paddle.com` на перейменування Display Name (`Hey How Are You` → `Check My Opener`) та support email.
  - Пройдено **Website Approval** для `https://checkmyopener.com` + налаштовано **Default payment link** (`https://checkmyopener.com/pricing`).
  - Створено 4 Live Price IDs (`Quantity: min 1, max 1`), Live API Key, Client-side Token (`live_*`), Live Webhook (`transaction.completed`, `adjustment.created`, `adjustment.updated`) + оновлено `src/app/api/webhook/paddle/route.ts` під `adjustment.*`.
  - Перемкнено `PADDLE_ENV=production` у Cloudflare та пройдено \$0 smoke-тест через одноразовий 100% купон (+15 Flames, `200` webhook, `purchase_completed` у PostHog).
  - *(Не забути додати реквізити виводу в **Paddle → Payouts → Payout settings**, коли буде зручно.)*
- [x] **4.6. Продакшн AI для платних Flames (`OpenRouter` із топовою мультимодальною моделлю):**
  - Оновлено `src/services/ai.ts` (усі платні дії за Flames — `Full Context` 3🔥 та `Improve` 2🔥 — маршрутизуються через OpenRouter з `X-Title: Check My Opener`, безкоштовний `Basic` лишається на Groq із Upstash Redis rate limit).
  - Поповнено OpenRouter, створено API-ключ із кредитним лімітом `$5`, налаштовано `AI_MULTIMODAL_PROVIDER=openrouter` та `OPENROUTER_MODEL=anthropic/claude-sonnet-4.6` у Cloudflare Production, перевірено живий тест (-5 Flames, запити в OpenRouter Activity та події в PostHog).
- [x] **4.7. Google Search Console & індексація:** додано й верифіковано `checkmyopener.com` через Cloudflare DNS, надіслано `https://checkmyopener.com/sitemap.xml` та запрошено індексацію головної сторінки (`Indexing requested`).

---

## Фаза 5. Редизайн UI (після виходу в прод) ✅

- [x] Зафіксувати візуальну айдентику **«Espresso & Apricot»** (`Fraunces` + `DM Sans`, семантичні токени в `src/app/globals.css`, векторний `FlameIcon`, однорідна 10-дільна шкала `ScoreRuler`, кнопки Варіанту B у `src/components/ui/button.tsx`).
- [x] Перебудувати каркас на журнальний `AppHeader` + `AppFooter` та єдиний лівосторонній `PageHeader` у колонці `max-w-2xl` (видалено `AppSidebar`, `MobileHeader`, `Blobs`).
- [x] Оновити всі продуктові, контентні та SEO-екрани (`/`, чекери додатків, `/pricing` 3-колонковий каталог, `/saved`, `/explore`, `/blog`, `/tips`, `/privacy`, `/terms-and-conditions`), світлі теми `Clerk`, `Paddle Overlay`, `Sonner` та бренд-ассети (`opengraph-image.tsx`, `apple-icon.tsx`, `manifest.ts`).
- [x] Додати збереження будь-якого AI-рерайту з `Improve` прямо в `My Openers` (із каліброваною оцінкою `7–10` та HMAC `ratingToken`) і синхронізацію клієнтського балансу Flames через `useAuth().getToken()` + `useSyncExternalStore` без гонитви `401`.

---

## Фаза 6. Пост-лонч SEO-ріст, маркетинг та дистрибуція (після Go-Live)

- [ ] **SEO Content Engine (3 сторінки під додатки + `/blog` + перші беклінки):** детальний покроковий план винесено в [`.ai/features/seo-growth/PLAN.md`](../seo-growth/PLAN.md).
- [ ] **Reddit (безкоштовний органічний трафік + перші беклінки):** нативна участь і тести в `r/Tinder`, `r/hingeapp`, `r/Bumble`, `r/dating_advice`, `r/SideProject` (де люди регулярно питають «оцініть мій опенер»).
- [ ] **Короткі відео (TikTok / Instagram Reels / YouTube Shorts):** формат «тестую реальні/крінжові опенери в AI → показую оцінку 2/10 і перепис на 9/10».
- [ ] **Product Hunt / X (Twitter) / Indie Hackers:** запуск для першого сплеску трафіку, збору фідбеку та додаткових зовнішніх посилань (підсилює Google SEO).
- [ ] **Соцмережі бренду & UTM-мітки:** за потреби створити окремі акаунти `Rate My Opener`, додати посилання у футер/JSON-LD (`sameAs`) та розмічати посилання UTM-параметрами.
