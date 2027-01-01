# کیفیت فرانت‌اند — Storybook، Visual Regression، axe، View Transitions و PWA

این سند ابزارهای کیفیت لایهٔ وب (`src/Clients/web`) را تعریف می‌کند: هر ابزار چه چیزی را
تضمین می‌کند، چطور اجرا می‌شود، و چه چیزهایی را **تضمین نمی‌کند**. همهٔ موارد زیر در همین
محیط پیاده‌سازی و اجرا شده‌اند؛ وضعیت اجرای CI/مرورگرهای دیگر در بخش «محدودیت‌ها» آمده است.

## ۱) Storybook با Vite

- پیکربندی: `src/Clients/web/.storybook/main.ts` و `.storybook/preview.tsx`.
- استوری‌ها: `src/**/*.stories.tsx` — **۱۰ فایل و ۲۳ استوری**: `src/StyleGuidePage.stories.tsx`،
  `src/components/ui/Primitives.stories.tsx` (دکمه، نشان، سطح شیشه‌ای، پله‌ها، KPI، Sparkline،
  DataGrid با حالت خالی، StepUpDialog، TextPromptDialog، FocusField، CurrencySwitcher و UploadDropzone)،
  `src/components/ui/CommandPalette.stories.tsx` (پالت باز و حالت خالی)،
  `src/components/BrandMark.stories.tsx` (لاک‌آپ افقی و عمودی/تک‌رنگ)،
  `src/components/OrderTimeline.stories.tsx` (سفارش در آماده‌سازی و تأییدشدهٔ بدون رزرو)،
  `src/components/NotFound.stories.tsx`، `src/components/ui/ErrorFallback.stories.tsx`،
  `src/components/ui/PreferencePanel.stories.tsx`، `src/i18n/LanguageSwitch.stories.tsx` و
  `src/components/ThemeStudio.stories.tsx`.
- CSF نسل بعد (Storybook 11): `preview.meta({...})` و `meta.story({...})`.
- دکوراتور `MemoryRouter` + `I18nProvider` تا کامپوننت‌های وابسته به مسیر/زبان رندر شوند.
- نوار ابزار `Theme` و `Locale` روی `<html data-theme>` و `lang/dir` اثر می‌گذارد؛ فهرست تم از
  `themeIds` (۴۲ تم) خوانده می‌شود، تم پیش‌فرض `obsidian` و زبان پیش‌فرض `fa` است.
- افزونه‌ها: `@storybook/addon-a11y` و `@storybook/addon-docs`.
- دستورها:
  - `pnpm --dir src/Clients/web run storybook` (سرور توسعه روی ۶۰۰۶)
  - `pnpm --dir src/Clients/web run build-storybook` (خروجی `storybook-static/`)

> Storybook برای مستندسازی و بازبینی کامپوننت است؛ جایگزین تست E2E مسیرهای واقعی نیست.

## ۲) Stylelint + قانون رنگ خام

- پیکربندی: `src/Clients/web/stylelint.config.mjs`
- پلاگین سفارشی: `src/Clients/web/stylelint.velora-no-raw-colors.mjs` با نام قانون
  `velora/no-raw-colors`.
- قانون، hex و `rgb()/rgba()/hsl()/hsla()/hwb()/lab()/lch()/oklab()/oklch()` و نام‌های
  رنگ CSS را بیرون از **اعلان‌های custom property** گزارش می‌کند. یعنی توکن‌ها
  (`--gold: #C8A24A`) مجازند، اما `color: #C8A24A` در کامپوننت مجاز نیست.
- استثناهای چاپ/ماسک/سواچ هم به توکن تبدیل شده‌اند (`--paper-*`, `--mask-ink`,
  `--wheel-*`, `--overlay-*`, `--ink-black`) و در `styles.css` مستندند.
- دستور: `pnpm --dir src/Clients/web run lint:css`
- گارد دوم در `pnpm quality:test` هم `styles.css` را برای رنگ خام بیرون از توکن‌ها
  اسکن می‌کند تا حتی بدون اجرای Stylelint هم شکست دیده شود.

## ۳) Visual Regression با Playwright

- پیکربندی: `src/Clients/web/playwright.quality.config.ts`
- تست: `src/Clients/web/quality-tests/visual.spec.ts`
- داده: MSW با `VITE_ENABLE_MOCKS=true` روی پورت ۵۱۷۵ (بدون PostgreSQL/API).
- تثبیت تصویر: `applyFixedTheme` در `quality-tests/support.ts` کوکی‌های صریح
  `velora_theme=obsidian`، `velora_auto_theme=0`، `velora_light=balanced`،
  `velora_finish=glass`، `velora_halo=normal` و `velora_angle=135` را ست می‌کند؛ ویوپورت
  ۱۲۸۰×۹۰۰، `reducedMotion: 'reduce'`، `animations: 'disabled'`، انتظار برای
  hydration/فونت/تصاویر eager.
- مسیرهای پایه (تم تیره): خانهٔ فارسی/انگلیسی، کاتالوگ فارسی/انگلیسی، جزئیات خودرو، جزئیات
  آگهی، درباره، Style Guide و سبد خرید.
- **بیس‌لاین‌های تم روشن:** برای هر پنج تم روشن `pearl-daylight`، `ivory-sand`، `zarrin-qalam`،
  `mah-kavir` و `firouzeh-dawn` روی پنج مسیر کلیدی `home-fa`، `catalog-en`، `vehicle-detail`،
  `styleguide` و `cart` (۲۵ بیس‌لاین اضافه؛ مجموع ۳۴). `applyFixedTheme(page, { theme: ... })`
  پالت روشن را با همان تثبیت‌ها اعمال می‌کند.
- بیس‌لاین‌ها: `quality-tests/visual.spec.ts-snapshots/*-chromium-win32.png`.
- دستورها:
  - `pnpm --dir src/Clients/web run test:quality` (مقایسهٔ کل Quality Suite، شامل visual)
  - `pnpm --dir src/Clients/web run test:quality:update` (بازتولید همهٔ بیس‌لاین‌ها)
  - `pnpm web:quality:visual` یا `pnpm --dir src/Clients/web run test:quality:visual` (فقط visual؛ گیت محلی پلتفرم)
  - `pnpm --dir src/Clients/web run test:quality:visual:update` (بازتولید فقط بیس‌لاین‌های visual)

> بیس‌لاین‌ها **مخصوص پلتفرم** هستند (پسوند `-chromium-win32.png`). تفکیک پلتفرمی از
> نام‌گذاری خودکار Playwright می‌آید؛ بیس‌لاین لینوکس/مک در صورت تولید نام جدا
> (`-chromium-linux.png`/`-chromium-darwin.png`) می‌گیرد و روی بیس‌لاین‌های ویندوز بازنویسی
> نمی‌شود. بیس‌لاین‌های فعلی ویندوزی‌اند و در CI لینوکس اجرا نمی‌شوند (گارد ایستای
> `tools/quality/lib/frontend.test.mjs` هم پوشهٔ snapshot را بررسی می‌کند)؛ تغییر آگاهانهٔ UI
> یعنی بازتولید بیس‌لاین در همان پلتفرم و بازبینی چشمی تصاویر. تولید بیس‌لاین لینوکس نیازمند
> محیط Linux/CI است و تا آن زمان visual یک گیت محلی می‌ماند.

## ۴) axe-core روی مسیرها

- تست: `quality-tests/route-a11y.spec.ts`
- مسیرها: **۲۵ مسیر** در سه گروه — عمومی/نمایشی (خانه، کاتالوگ، جزئیات خودرو، جزئیات آگهی،
  درباره، Style Guide، سبد خرید، مقایسه، علاقه‌مندی‌ها، فهرست مقالات `/articles`، خوانندهٔ مقاله
  `/articles/trim-comparison-guide`، بستهٔ آفلاین `/offline` و ۴۰۴)، احراز هویت (ورود، ثبت‌نام،
  فراموشی رمز، بازنشانی رمز، تأیید ایمیل و MFA) و مسیرهای خصوصی در حالت کاربر خارج‌شده
  (گاراژ، هشدارها، سفارش‌ها، پنل مدیریت، CRM و فروش). هر مسیر با تم پایهٔ `obsidian` و هر پنج
  تم روشن (`pearl-daylight`، `ivory-sand`، `zarrin-qalam`، `mah-kavir`، `firouzeh-dawn`) و در
  **هر دو زبان `en`/LTR و `fa`/RTL** اجرا می‌شود (**۳۰۰ تست axe** = ۲۵ × ۶ × ۲)؛ به‌علاوه
  **۱۲ تست** برای پنل باز تم/دستورهای نور روی شش تم (`obsidian` + پنج روشن) در دو زبان؛ گارد
  ایستای `tools/quality/lib/frontend.test.mjs` همهٔ مسیرهای `App.tsx` را با این فهرست تطبیق
  می‌دهد. مسیرهای محتوایی جدید با پرچم‌های mock روشن (`content.articles`/`content.offline-pack`)
  اجرا می‌شوند.
- **reflow موبایل:** شش مسیر کلیدی (خانه، کاتالوگ، جزئیات خودرو، جزئیات آگهی، سبد خرید و ورود)
  در هر دو زبان در ویوپورت ۳۲۰×۶۴۰ CSS px بررسی می‌شوند؛ نبود سرریز افقی
  (`scrollWidth <= clientWidth + 1`) و صفر نقض serious/critical axe (**۱۲ تست**).
- **تم‌های روشن:** همان مسیرها برای هر پنج تم روشن هم اجرا می‌شوند. اجرای اولیه روی شش مسیر یک
  نقض واقعی `color-contrast` را در فوتر تم‌های روشن پیدا کرد (متن تیرهٔ `--footer-text` روی
  پس‌زمینهٔ تیرهٔ `--brand-900`، نسبت ۲٫۲۴:۱)؛ مقدار `--footer-text` برای `pearl-daylight` و
  `ivory-sand` به `#c8ced8`/`#d6c8b4` و برای سه تم جدید به `#d9cdb8`/`#d8cbb8`/`#cbe2dc`
  اصلاح شد و گارد ایستا هم جفت `--footer-text`/`--brand-900` را برای همهٔ تم‌ها بررسی می‌کند.
- قاعدهٔ گیت: **صفر نقض serious/critical** با تگ‌های `wcag2a`, `wcag2aa`,
  `wcag21a`, `wcag21aa`, `wcag22aa`؛ پیام شکست شامل selector و خلاصهٔ رنگ/نسبت هر گره است.
  مجموع تست‌های `route-a11y.spec.ts` **۳۲۴ تست** است (۳۰۰ axe مسیرها + ۱۲ پنل تم + ۱۲ reflow).
- **ممیزی کنتراست محاسبه‌شده در مرورگر:** `quality-tests/contrast.spec.ts` صفحهٔ
  `/en/styleguide` را باز می‌کند، `data-theme` را روی ۴۲ تم می‌چرخاند و مقادیر محاسبه‌شدهٔ
  توکن‌ها را با `getComputedStyle` می‌خواند؛ هر شش جفت معنایی و همهٔ توقف‌های CTA باید ≥ ۴٫۵:۱
  باشند و تم‌های روشن باید `color-scheme: light` برگردانند. همین فایل رفتار اتمیک و ماندگاری
  هفت Light Recipe، پیش‌نمایش/اشتراک/اعمال دستور در Theme Studio و override گزینهٔ Reduce Effects
  را هم در مرورگر بررسی می‌کند (**۳ تست**). نسبت‌های محاسبه‌شدهٔ فعلی تم‌های روشن:
  - `pearl-daylight`: متن اصلی ۱۵٫۶۶، متن ثانویه ۹٫۱۹، متن روی سطح ۱۴٫۱۰، متن کم‌رنگ ۵٫۵۸،
    اکسنت روی سطح ۶٫۳۰، فوتر ۱۱٫۴۴ و ضعیف‌ترین توقف CTA ۵٫۷۸.
  - `ivory-sand`: متن اصلی ۱۵٫۳۹، متن ثانویه ۹٫۲۳، متن روی سطح ۱۳٫۶۳، متن کم‌رنگ ۵٫۹۱،
    اکسنت روی سطح ۷٫۴۵، فوتر ۱۱٫۲۶ و ضعیف‌ترین توقف CTA ۶٫۵۶.
  - `zarrin-qalam`: متن اصلی ۱۷٫۵۵، متن ثانویه ۱۰٫۵۸، متن روی سطح ۱۳٫۵۰، متن کم‌رنگ ۷٫۶۱،
    اکسنت روی سطح ۶٫۱۰، فوتر ۱۱٫۶۲ و ضعیف‌ترین توقف CTA ۴٫۶۵.
  - `mah-kavir`: متن اصلی ۱۶٫۵۸، متن ثانویه ۱۰٫۳۷، متن روی سطح ۱۳٫۳۳، متن کم‌رنگ ۶٫۴۸،
    اکسنت روی سطح ۴٫۹۹، فوتر ۱۰٫۹۸ و ضعیف‌ترین توقف CTA ۵٫۹۵.
  - `firouzeh-dawn`: متن اصلی ۱۷٫۱۰، متن ثانویه ۱۰٫۰۴، متن روی سطح ۱۴٫۴۴، متن کم‌رنگ ۶٫۵۱،
    اکسنت روی سطح ۴٫۹۴، فوتر ۱۱٫۸۲ و ضعیف‌ترین توقف CTA ۶٫۷۹.
- اجرا: `pnpm --dir src/Clients/web run test:quality` (همراه visual، keyboard، view-transition، contrast و print).

> axe فقط بخشی از WCAG را به‌صورت خودکار بررسی می‌کند. ناوبری با کیبورد، screen reader،
> ترتیب فوکوس، متن جایگزین محتوایی و درک متن همچنان نیاز به بازبینی دستی دارند.

## ۵) axe-core روی Storybook

- پیکربندی: `playwright.storybook.config.ts`
- تست: `quality-tests/storybook-a11y.spec.ts`
- ابتدا `build-storybook` اجرا می‌شود، سپس `index.json` خوانده و هر استوری در
  `iframe.html?id=…&viewMode=story` با axe بررسی می‌شود (صفر serious/critical).
- **سه سناریوی تم/زبان:** همهٔ ۲۳ استوری در «فارسی/Obsidian (پیش‌فرض)»، «انگلیسی/Pearl Daylight»
  و «فارسی/Ivory Sand» اجرا می‌شوند و تست وجود واقعی `data-theme`، `lang` و `dir` را روی
  `<html>` هم بررسی می‌کند (**۳ تست، ۶۹ بررسی استوری×سناریو**).
- استوری‌های جدید `CommandPalette` (باز و خالی) و `DataGrid` خالی در همین اجرا یک نقض واقعی
  پیدا کرد: در حالت خالی، `aria-controls` ورودی جست‌وجو به listbox رندرنشده اشاره می‌کرد
  (`aria-valid-attr-value`). `CommandPalette.tsx` اصلاح شد تا در حالت خالی `aria-expanded=false`
  باشد و `aria-controls`/`aria-activedescendant` حذف شوند؛ تست کیبورد هم این را گارد می‌کند.
- دستور: `pnpm --dir src/Clients/web run test:storybook`

> این تست فقط استوری‌های موجود را پوشش می‌دهد؛ استوری جدید بدون اجرای این دستور
> پوشش نمی‌گیرد.

## ۶) View Transitions در SPA

- کمکی‌ها: `src/navigation/viewTransition.ts` و `src/navigation/preloadRoute.ts`.
- `canUseViewTransitions()` فقط وقتی true است که `document.startViewTransition` وجود
  داشته باشد و `prefers-reduced-motion: reduce` فعال نباشد.
- `navigateWithViewTransition()` ابتدا چانک مسیر مقصد را preload می‌کند و سپس به‌روزرسانی
  روتر را داخل `document.startViewTransition()` با `flushSync` انجام می‌دهد؛ در نبود
  API یا با reduced motion، ناوبری ساده انجام می‌شود.
- اتصال: `LocalizedLink.tsx` (کلیک چپ ساده)، `useLocalizedNavigate.ts` و تغییر زبان در
  `I18nProvider.tsx`. `BrowserRouter` با `useTransitions={false}` رندر شده تا commit
  داخل transition قابل‌اعتماد باشد. کلیک‌های modifier، لینک خارجی، `download` و
  `target` غیر `_self` به رفتار بومی مرورگر واگذار می‌شوند.
- CSS: `::view-transition-old/new(root)` با انیمیشن ۲۲۰ms و غیرفعال‌سازی کامل در
  `prefers-reduced-motion: reduce`؛ `@view-transition { navigation: auto; }` حفظ شده است.
- تست: `quality-tests/view-transition.spec.ts` — شمارش فراخوانی
  `document.startViewTransition` در حالت عادی، صفر در reduced motion، و ناوبری موفق
  وقتی API حذف شده است.

## ۷) PWA و پوستهٔ آفلاین

- سرویس‌ورکر تولیدشده: `src/Clients/web/scripts/build-service-worker.mjs` →
  `dist/sw.js` با نسخهٔ hash کوتاه از فهرست و محتوای فایل‌ها.
- پیش‌کش: `index.html`، `offline.html`، manifest، آیکن‌ها، `theme-init.js`،
  watermark و همهٔ `assets/*.{js,css,svg,png,webp,jpg,avif,woff,woff2}`.
- **هرگز** `/api/*`، پاسخ API یا دادهٔ کاربر (اعلان/سفارش/سبد/نشست) کش یا intercept
  نمی‌شود؛ `mockServiceWorker.js` هم پیش‌کش نمی‌شود.
- ناوبری: network-first؛ در قطع شبکه ابتدا پاسخ کش‌شدهٔ همان مسیر، سپس `index.html`
  و در نهایت `offline.html` (صفحهٔ ایستای دوزبانهٔ فارسی RTL و انگلیسی LTR).
- فعال‌سازی: کش‌های نسخه‌های قدیمی (`velora-shell-*`) حذف و `clients.claim()` اجرا
  می‌شود؛ کش اختصاصی بستهٔ آفلاین (`velora-offline-pack-*`) در activate حفظ می‌شود تا محتوای
  opt-in کاربر پاک نشود. ثبت فقط در production، در secure context و پس از `load` انجام می‌شود
  (`src/pwa/registerServiceWorker.ts`).
- **بستهٔ آفلاین عمومی (C3):** فقط با اقدام صریح کاربر از صفحهٔ `/offline`
  (`components/content/OfflinePackPage.tsx` + `offline/offlinePackStore.ts`) بستهٔ عمومی
  `GET /api/v1/content/offline-pack` دریافت و در Cache Storage مجزای `velora-offline-pack-*`
  ذخیره/حذف می‌شود؛ خواندن آفلاین مقالهٔ ذخیره‌شده از همین کش و پاسخ `/api/*` همچنان هرگز
  کش نمی‌شود. ورود به صفحات محتوا با `FeatureGate` fail-closed کنترل می‌شود؛ fallback مقالهٔ
  ذخیره‌شده فقط برای مقاله‌ای است که کاربر صریحاً ذخیره کرده است.
- تولید SW به `build` و `build:ssg` وصل شده است.
- تست واحد: `tools/quality/lib/pwa.test.mjs` (فهرست پیش‌کش، نسخه‌بندی، نبود API/MSW، حفظ کش
  بستهٔ آفلاین و جدایی آن از پوسته).
- تست مرورگری: `quality-tests/pwa.spec.ts` و `playwright.pwa.config.ts` روی build
  واقعی + `vite preview`: کنترل SW، محتوای کش، ناوبری آفلاین به پوسته، حذف کش قدیمی.
- دستور: `pnpm --dir src/Clients/web run test:pwa`

> پوستهٔ آفلاین یک صفحهٔ SPA است؛ در آفلاین، داده‌های زندهٔ API در دسترس نیستند و
> صفحات وابسته به داده حالت خطای شبکه نشان می‌دهند. کش کردن دادهٔ کاربر عمداً انجام
> نمی‌شود.

## ۸) استودیوی تم، Brand Playground و کنترل‌های ظاهری

- **Theme Studio:** `src/Clients/web/src/components/ThemeStudio.tsx` در `/styleguide`؛ دو پالت
  A/B با `?a=<id>&b=<id>` در URL، پیش‌نمایش مستقل با `data-theme`، جدول کنتراست زنده از
  `src/theme/contrast.ts` (خواندن مقادیر محاسبه‌شدهٔ CSS و محاسبهٔ نسبت WCAG با برچسب AA/AAA)،
  کلیدهای Reduce Effects/High Contrast، کپی لینک و کپی توکن‌های CSS. هیچ حالت سراسری یا Web
  Storage ندارد.
- **Light Recipes:** هفت دستور در `src/theme/lightRecipes.ts` (`orosi-night`, `zarrin-qalam`,
  `abnus-silver`, `anar-yalda`, `mah-kavir`, `sahar-baran`, `firouzeh-dawn`) که هر کدام یک پالت
  و چهار ترجیح جلوه (جلای سطح، شدت نور، زاویهٔ بازتاب و سرعت هاله) را تعریف می‌کنند. در
  `ThemeSwitcher` فهرست سریع دستورها و در `ThemeStudio` کارت‌های دستور با پیش‌نمایش جلوه‌های همان
  دستور دیده می‌شود؛ انتخاب دستور در استودیو `?a=&b=&recipe=` را به‌روز می‌کند و دکمهٔ اعمال،
  پالت و چهار جلوه را در یک کنش اتمیک ذخیره می‌کند، حالت خودکار/سیستم را پاک می‌کند و همان
  کوکی‌های موجود (`velora_theme`, `velora_finish`, `velora_light`, `velora_angle`,
  `velora_halo`) را می‌نویسد. نشان «فعال» فقط وقتی دیده می‌شود که هر پنج مقدار فعلی با دستور برابر
  باشند؛ کنترل‌های مستقل بعد از اعمال همچنان قابل تغییرند و Reduce Effects پیش‌نمایش استودیو را
  به `soft`/`matte`/`off` override می‌کند. `--reflect-angle` هر پنل پیش‌نمایش صریح ست می‌شود.
- **Brand Playground:** `src/Clients/web/src/components/BrandPlayground.tsx` در `/styleguide`؛
  مقایسهٔ A–E، لاک‌آپ افقی/عمودی/تک‌رنگ با واردمارک فارسی و لاتین، گالری پنج دارایی برداری
  (`favicon-light/dark`, `monogram`, `logo-horizontal`, `logo-mono`)، پیش‌نمایش
  `email-header.png`، کیت چاپ و سربرگ A4 (`[data-brand-print-kit]`)، کیت چاپ نمایشگاهی
  (`[data-brand-exhibition-kit]` شامل برچسب QR خودرو A5، کارت ویزیت ۸۵×۴۸mm و پاکت‌نامه A4) و
  خلاصهٔ قواعد کاربرد محصول/چاپ/ایمیل. راهنمای کامل کانال‌ها، قالب ایمیل و سیستم چاپ در
  [`docs/brand/usage-guide.md`](../brand/usage-guide.md) و
  [`docs/brand/print.md`](../brand/print.md) است.
- **کنترل‌های ظاهری:** `PreferencePanel` علاوه بر شدت نور، جلای سطح (`velora_finish`)، سرعت
  هالهٔ نشان (`velora_halo`)، زاویهٔ بازتاب (`velora_angle`) و پیروی از حالت روشن/تیرهٔ سیستم
  (`velora_auto_theme=system`) را مدیریت می‌کند. همه در `theme-init.js` پیش از اولین رنگ‌آمیزی
  اعمال می‌شوند و در `tools/quality/lib/theme.test.mjs` برابری آن‌ها با `themes.ts` و
  `themeStore.ts` بررسی می‌شود. `prefers-reduced-motion` و `prefers-contrast: more` در CSS
  پشتیبانی می‌شوند.
- **تست‌ها:** گاردهای ایستا در `tools/quality/lib/theme.test.mjs` (۴۲ تم، ۷ Light Recipe، کنتراست
  AA شامل تم‌های روشن و فوتر، کنترل‌ها، نگاشت سیستم، اعمال اتمیک/پیش‌نمایش/اشتراک دستور، وجود ۲۵
  بیس‌لاین پنج تم روشن و پوشش axe/کنتراست مرورگری) و
  `brand.test.mjs` (آیکن تطبیقی، لاک‌آپ‌ها، مونوگرام، هدر ایمیل، قالب برند ایمیل، گالری دارایی‌ها)
  و تست‌های واحد `EmailDeliveryTests` (هدر، preheader، کدگذاری، fallback)؛ تست رفتاری در
  `e2e/theme.spec.ts` و `e2e/ui-components.spec.ts` (از جمله بارگذاری واقعی هر شش تصویر
  Brand Playground). پیش‌نمایش محلی روی mock با Vite و Playwright قابل اجراست؛ اجرای کامل E2E
  نیازمند API واقعی است.
- **محدودیت:** سنجش کنتراست استودیو فقط جفت‌های معنایی فهرست‌شده را می‌سنجد و جایگزین بازبینی
  دستی WCAG (فوکوس، screen reader، حرکت) نیست. سنجش از مقادیر محاسبه‌شدهٔ مرورگر می‌آید و در
  مرورگرهای غیر Chromium تست نشده است.

### سیستم چاپ اسناد (Print)

- **تست:** `quality-tests/print.spec.ts` (۵ تست) با `emulateMedia({ media: 'print' })` و
  stub کردن `window.print`؛ جداسازی بروشور/گزارش بازرسی در صفحهٔ خودرو، `data-print-target`،
  سربرگ `logo-mono.svg`، واترمارک `velora-watermark.svg`، نگاشت گزارش بازرسی روی پالت کاغذ
  روشن، برچسب نمایشگاهی A5 با دادهٔ واقعی خودرو/`shareUrl`/QR واقعی و پاک‌شدن هدف پس از
  `afterprint`، پیش‌نمایش/چاپ مستقل سه برگهٔ `[data-brand-exhibition-kit]` در `/styleguide`،
  پیش‌نمایش/چاپ کیت `[data-brand-print-kit]` و دست‌نخورده‌ماندن صفحه‌های بدون برگه را می‌سنجد.
  `playwright.quality.config.ts` الگوی `print` را شامل می‌شود؛ بنابراین `test:quality` در مجموع
  **۶۰۴ تست** در ۳۱ spec (۳۴ visual، ۳۶۰ axe/reflow/پنل تم، ۷ keyboard، ۳ contrast، ۶ View Transitions،
  ۵ print و ۱۸۹ تست سایر specهای کیفیت شامل `forms` 20، `toast` 18، `button-state` 15، `decision-tools` 13،
  `skeleton` 13، `search-command` 9، `compare-share` 7، `content-flags` 8، `admin-publication` 3،
  `admin-content` 9، `identity` 5 و…) اجرا می‌کند. جاب CI
  `web-quality` اکنون همهٔ ۳۰ spec مستقل از پلتفرم (۵۷۰ تست؛ از جمله `print`، `experience-primitives`،
  `identity`، `search-command`، `compare-share`، `content-flags`، `admin-publication`، `admin-content` و `decision-tools`) را
  اجرا می‌کند؛ فقط `visual` به‌دلیل بیس‌لاین‌های Windows/Chromium گیت محلی است، و
  `storybook-*` و `pwa` در گام‌های جداگانهٔ همان جاب اجرا می‌شوند.
- **گارد ایستا:** `tools/quality/lib/print.test.mjs` (۳ تست) وجود `@page` A4 با حاشیهٔ
  `14mm 12mm 16mm`، صفحه‌های نام‌دار `@page label` (A5) و `@page card` (۸۵×۴۸mm)، انتساب
  نام صفحه به ریشهٔ `html[data-print-target]` (نه فقط برگه)، تنها بلوک `@media print`، جداسازی
  برگه، `printDocument`، سربرگ/واترمارک/فوتر، QR درون‌خطی بدون `innerHTML`/سرویس خارجی،
  کلیدهای fa/en و مستندات را تضمین می‌کند.
- **e2e:** `e2e/brochure.spec.ts`، `e2e/inspection.spec.ts` و `e2e/theme.spec.ts` صفت‌های
  `data-print-target`/`data-print-sheet`/`data-print-default`، دارایی‌های چاپی و کیت نمایشگاهی
  Brand Playground را بررسی می‌کنند.
- **بازبینی PDF محلی:** خروجی هر شش سند با `page.pdf` (`preferCSSPageSize`, `printBackground`)
  تولید و با رندر MuPDF بررسی شد؛ بروشور، گزارش بازرسی و سربرگ A4 هر یک یک‌صفحه A4 با متن داخل
  حاشیهٔ ۱۲mm بودند و در دور کیت نمایشگاهی برچسب یک‌صفحه A5 (۱۴۸٫۲×۲۰۹٫۹mm)، کارت یک‌صفحه
  ۸۵×۴۸mm و پاکت‌نامه یک‌صفحه A4 (۲۰۹٫۹×۲۹۷mm)؛ محتوای QR برچسب خودرو و نمونهٔ نمایشگاهی با
  `zxing-cpp` از رندر PDF خوانده شد (نشانی متعارف خودرو و نشانی نمونهٔ `velora.example`). این
  بررسی دستی/محلی است، نه تست خودکار. معماری کامل در
  [`docs/brand/print.md`](../brand/print.md) است.
- **محدودیت:** خروجی فقط از پنجرهٔ چاپ مرورگر است؛ پشتیبانی صفحه‌های نام‌دار در Firefox/Safari،
  چاپگر واقعی، CMYK/ICC/bleed/crop mark، تولید PDF سمت سرور و اسکن فیزیکی QR تأییدنشده‌اند و
  تست‌های چاپ فقط روی Chromium/Playwright/Windows اجرا شده‌اند.

## ۹) رفع بدهی‌های دسترس‌پذیری و بومی‌سازی

- **لینک پرش به محتوا:** `src/components/ui/SkipLink.tsx` (کلاس `.skip-link` با توکن‌های رنگ،
  فقط با `:focus-visible` روی صفحه ظاهر می‌شود) در `SiteLayout` و `AuthLayout` پیش از هدر
  رندر می‌شود و به `#main-content` اشاره می‌کند. همهٔ ۳۳ عنصر `<main>` در صفحات به
  `id="main-content" tabIndex={-1}` مجهز شده‌اند تا پرش، فوکوس را واقعاً منتقل کند.
  `AuthLayout` نشانگر `data-hydrated="true"` را پس از mount می‌گذارد تا تست‌ها/اسکیپ‌لینک پس از
  hydration بررسی شوند.
- **بومی‌سازی سطوح خطا/۴۰۴/آفلاین:** `NotFound.tsx` و `ErrorBoundary.tsx` (با
  `DefaultErrorFallback` داخل `I18nProvider`) از کلیدهای `notFound.*` و `error.*` در
  `messages.ts` (fa/en) استفاده می‌کنند. `public/offline.html` صفحهٔ ایستای دوزبانه با دو بخش
  `lang="fa" dir="rtl"` و `lang="en" dir="ltr"` است و به‌دلیل CSP (`script-src 'self'`) هیچ
  اسکریپت درون‌خطی ندارد؛ Service Worker این فایل را پیش‌کش می‌کند.
- **تاریخ‌های وابسته به زبان:** `I18nContext`/`I18nProvider` توابع `formatDate` و
  `formatDateTime` را با `Intl.DateTimeFormat('fa-IR' | 'en-US', { dateStyle: 'medium'[,
  timeStyle: 'short'] })` ارائه می‌دهند (ورودی نامعتبر `''` برمی‌گرداند). همهٔ فراخوانی‌های
  `toLocaleString`/`toLocaleDateString` در `OrderTimeline`، `AlertsPage`،
  `NotificationCenter`، `CrmPipelinePage`، `SalesPage` و `OrderTrackingPage` به این توابع
  منتقل شدند.
- **حذف `window.prompt`:** `SalesPage` برای «دلیل از دست رفتن سرنخ» و «تخصیص مسئول» از
  `TextPromptDialog` استفاده می‌کند: دیالوگ `role="dialog"`/`aria-modal="true"` با برچسب صریح
  فیلد، تلهٔ فوکوس، بستن با Escape و بازگرداندن فوکوس به عنصر قبلی؛ مقدار اولیه از طریق prop و
  `key` ریست می‌شود (بدون `setState` همگام در effect).
- **تست‌ها:**
  - `tools/quality/lib/frontend.test.mjs`: گاردهای ایستا برای `id="main-content"` روی همهٔ
    `<main>`ها، رندر `SkipLink` در هر دو لایه، کلیدهای fa/en، دوزبانگی و نبود اسکریپت در
    `offline.html`، وجود `formatDate`/`formatDateTime`، نبود `toLocale*` بدون زبان و
    `window.prompt` در `src`، حداقل ۲۳ استوری در ۱۰ فایل، دوزبانگی پوسته/مانیفست، تنظیم
    `lang`/`dir` پیش از هیدریشن در `theme-init.js`، پوشش همهٔ مسیرهای `App.tsx` در axe در هر دو
    زبان/پالت روشن/reflow، تست کیبورد، سه سناریوی Storybook و جاب `e2e` در CI.
  - `quality-tests/route-a11y.spec.ts`: ۲۵ مسیر × ۶ تم (`obsidian` + پنج روشن) × ۲ زبان
    (۳۰۰ تست) + ۱۲ تست پنل باز تم/Light Recipes + ۱۲ تست reflow ۳۲۰px (مجموع ۳۲۴ تست).
  - `e2e/a11y.spec.ts` (نیازمند API واقعی): اسکیپ‌لینک اولین توقف Tab، ظاهرشدن با فوکوس،
    انتقال فوکوس به `main` در لایهٔ اصلی و لایهٔ احراز هویت (`/en/login` با نشانگر
    `data-hydrated`)، تنظیم `lang`/`dir` پوستهٔ ایستا پیش از هیدریشن (با مسدودکردن موقت
    `/src/main.tsx`)، و ۴۰۴ فارسی/انگلیسی (۴ تست).
- **پوستهٔ ایستا و مانیفست دوزبانه:** `<title>`، `meta description`، `og:title`،
  `og:description` و `<noscript>` در `index.html` هر دو نسخهٔ فارسی و انگلیسی را دارند؛
  `manifest.webmanifest` نیز `name` و `description` دوزبانه با `lang="fa"`، `dir="rtl"` و
  `id="/"` دارد. مسیرهای prerenderشده (fa/en) همچنان head یک‌زبانهٔ خود را از `seo.ts`
  جایگزین می‌کنند (`prerender.mjs` عنوان/توضیحات/OG قالب را strip و سپس تزریق می‌کند).
  گارد ایستای `frontend.test.mjs` هر دو زبان را در پوسته و مانیفست بررسی می‌کند.
- **زبان/جهت پیش از هیدریشن:** `public/theme-init.js` (اسکریپت بیرونی هم‌منشأ که پیش از
  اولین رنگ‌آمیزی اجرا می‌شود) علاوه بر پالت، بر اساس همان قاعدهٔ مسیر `I18nProvider`، برای
  مسیرهای `/en` و `/en/...` صفت‌های `lang="en"` و `dir="ltr"` و برای بقیهٔ مسیرها
  `lang="fa"`/`dir="rtl"` را روی `<html>` می‌گذارد؛ بنابراین حتی صفحه‌های SPAِ انگلیسی
  (مثل `/en/login` پیش از prerender) از اولین رنگ‌آمیزی انگلیسی/LTR هستند. تست E2E با
  مسدودکردن موقت `/src/main.tsx` (بدون هیدریشن) این رفتار را روی `/en/login` و `/` بررسی
  می‌کند. گارد ایستای `frontend.test.mjs` وجود این قاعده و تست را تضمین می‌کند.
- **محدودیت:** این بهبودها جایگزین بازبینی دستی صفحه‌خوان/کیبورد در همهٔ سناریوها نیستند؛
  صفحه‌های prerenderشدهٔ `/en` از ابتدا در سرور `en`/`ltr` هستند و صفحه‌های SPAِ `/en` با
  اجرای `theme-init.js` پیش از رنگ‌آمیزی انگلیسی می‌شوند؛ بدون JavaScript، سند ایستای
  `index.html` برای هر مسیر `fa`/`rtl` می‌ماند (صفحه‌های prerenderشده مستثنا هستند).

## ۱۰) کیبورد، فوکوس و لایه‌های بازشو (mock)

- تست: `quality-tests/keyboard-a11y.spec.ts` (۷ تست، بدون API/PostgreSQL، در `test:quality` و
  گام «Accessibility + keyboard…» جاب `web-quality` CI).
- **اسکیپ‌لینک:** در `/en` و `/` اولین توقف `Tab` است، با فوکوس دیده می‌شود، متن انگلیسی/فارسی
  دارد و با `Enter` فوکوس را به `#main-content` منتقل می‌کند (همین رفتار در `e2e/a11y.spec.ts`
  روی API واقعی هم پوشش دارد).
- **پالت فرمان:** باز شدن با `Ctrl+K`، فوکوس اولیه روی ورودی، تلهٔ فوکوس دوکنترلی بین ورودی و
  دکمهٔ بستن با `Tab`/`Shift+Tab`، جابه‌جایی `aria-activedescendant` با `ArrowDown`/`Home`/`End`،
  حالت خالی با `role="status"` و نبود `aria-controls` معلق، بستن با `Escape`، بازگشت فوکوس به
  دکمهٔ هدر و بازگشت `overflow` بدنه؛ پالت باز در دو سناریوی `en`/`pearl-daylight` و
  `fa`/`ivory-sand` هم با axe بدون نقض serious/critical است.
- **StepUpDialog:** در `/en/styleguide` با پالت روشن باز می‌شود، `role="dialog"`/`aria-modal`/
  `aria-describedby` دارد، فوکوس اولیه روی دکمهٔ تأیید است، `Tab`/`Shift+Tab` بین تأیید و لغو
  گیر می‌کند، در حالت باز axe را پاس می‌کند و با `Escape` بسته و فوکوس به دکمهٔ بازکننده
  برمی‌گردد.
- **گارد ایستا:** تست جدید در `frontend.test.mjs` پوشش همهٔ مسیرهای `App.tsx` در axe، هر دو زبان،
  پنج پالت روشن، reflow ۳۲۰px، مارکرهای تست کیبورد، سه سناریوی Storybook، ۱۰ فایل/۲۳ استوری و
  گام CI را تضمین می‌کند.
- **محدودیت:** این تست‌ها رفتار کیبورد و ARIA را در Chromium/Playwright تأیید می‌کنند؛ جای
  بازبینی دستی صفحه‌خوان و Firefox/Safari را نمی‌گیرند.

## ۱۱) CI و محدودیت‌های تأییدنشده

- در `.github/workflows/ci.yml`:
  - جاب `web`: `lint`، `lint:css`، `quality:test`، `typecheck`، `build` و `web:size`.
  - جاب `web-quality`: همهٔ ۳۰ spec مستقل از پلتفرم Quality Suite (۵۷۰ تست؛ axe مسیرها ۲۵ مسیر × ۶ تم ×
    ۲ زبان + ۱۲ پنل تم + ۱۲ reflow، کیبورد، چاپ، View Transitions، کنتراست ۴۲ تم و Light
    Recipes، و specهای جریان/محتوا/فرم/identity/compare-share/content-flags/admin-publication/admin-content/decision-tools)،
    سپس axe استوری‌ها (۳ سناریو تم/زبان) و PWA روی build تولیدی. `visual` در این جاب نیست و
    گیت محلی پلتفرم است. در حالت `CI=true` هر سه پیکربندی `reporter` را به `list` + `html` +
    `junit` با پوشه‌های جدا تغییر می‌دهند (`playwright-report/{quality,storybook,pwa}` و
    `test-results/{quality,storybook,pwa}/junit.xml`) و گام `Upload web-quality artifacts` با
    `if: always()` آرتیفکت `web-quality-artifacts` شامل `test-results` و `playwright-report` را
    آپلود می‌کند؛ در اجرای محلی `reporter` همان `list` می‌ماند و پوشه‌های گزارش تولید نمی‌شوند.
  - جاب `e2e`: سرویس `postgres:17`، بوت API روی `localhost:5080` با همان الگوی
    single-shell جاب lighthouse و انتظار `/health/live`، نصب Chromium و اجرای
    `pnpm --dir src/Clients/web run test:e2e` با `VITE_ENABLE_MOCKS=false`؛ در حالت `CI=true`
    پیکربندی e2e هم `list` + `html` + `junit` را با پوشه‌های `playwright-report/e2e` و
    `test-results/e2e/junit.xml` تولید می‌کند و آرتیفکت `e2e-artifacts` مسیرهای
    `test-results`/`playwright-report` را آپلود می‌کند. این جاب در دورهای قبل اضافه شده ولی
    **هنوز روی GitHub اجرا نشده**؛ اجرای موفق محلی روی API واقعی + PostgreSQL پرتابل ۱۷.۱۲
    در آخرین دور **۶۲/۶۲** بود.
  - جاب `lighthouse`: سرویس `postgres:17`، بوت API روی `localhost:5080`، `build:ssg`،
    `check-ssr`، `check-headers`/`dast-lite`، `verify-ssr` و سپس
    `node tools/perf/lighthouse/run.mjs` (۷ مسیر عمومی × fa/en × mobile/desktop = ۲۸ اجرا با
    آستانه‌های Performance ≥ 0.90، Accessibility ≥ 0.95، Best Practices ≥ 0.95، SEO ≥ 0.95 و
    بودجه‌های LCP ≤ 2.5s، CLS ≤ 0.1، TBT ≤ 200ms)؛ artifact `.lighthouseci` آپلود می‌شود.
    این جاب نیز روی GitHub اجرا نشده است.
- Visual regression در CI لینوکس اجرا نمی‌شود؛ بیس‌لاین‌های فعلی روی Windows تولید
  شده‌اند. گزارش‌های CI هر پیکربندی در پوشهٔ جدا
  (`playwright-report/{quality,storybook,pwa,e2e}` و `test-results/...`) تولید می‌شوند تا
  آرتیفکت‌ها روی هم نیفتند.
- اجرای واقعی روی مرورگرهای Firefox/Safari، دستگاه موبایل واقعی، صفحه‌خوان‌ها،
  Lighthouse روی هاست واقعی و استقرار ابری در این دور انجام/تأیید نشده است (Lighthouse محلی
  روی پیش‌نمایش `127.0.0.1:4173` با دادهٔ محلی اجرا شد؛ جای CI/هاست واقعی را نمی‌گیرد).
- PWA روی HTTPS واقعی و دامنهٔ production تست نشده؛ تست‌ها روی `127.0.0.1` (secure
  context محلی) اجرا شده‌اند.
- CI روی HEAD فعلی تأییدنشده است؛ آخرین اجرای موفق ثبت‌شده مربوط به `c5f12d2` است.
- **گزارش‌های کیفیت:** قالب و گزارش‌های واقعی با فیلدهای `commit`/`environment`/`commands`/
  `results`/`limitations`/`artifacts`/`decisions` در [`docs/quality/`](../quality/README.md)
  نگهداری می‌شوند؛ گزارش نمونهٔ اجرای محلی کد محصول `a468200` در
  [`reports/2026-12-26-a468200-local.md`](../quality/reports/2026-12-26-a468200-local.md)،
  [`reports/2026-12-27-dccbff0-local.md`](../quality/reports/2026-12-27-dccbff0-local.md)
  (بستهٔ D1/D2/D3/P1/P2/C1/C3)،
  [`reports/2026-12-27-0216e69-local.md`](../quality/reports/2026-12-27-0216e69-local.md)
  (فاز Lighthouse محلی) و آخرین گزارش محلی
  [`reports/2026-12-27-566075f-local.md`](../quality/reports/2026-12-27-566075f-local.md)
  (تکمیل Quality Suite و آماده‌سازی CI) است.
- **فاز Lighthouse محلی (۲۰۲۶-۱۲-۲۷، `0216e69`):** ۲۸ اجرا (۷ مسیر × fa/en × mobile/desktop)
  روی `preview:ssg` و API محلی همگی **PASS** شدند: Performance ۹۹–۱۰۰ (موبایل/دسکتاپ)،
  A11y ۱۰۰، BP ۹۶ (به‌خاطر ۴۰۱ عمدی `/api/v1/auth/me`)، SEO ۱۰۰؛ LCP ۲۴۲–۲۱۰۴ms،
  CLS ۰٫۰۰۰–۰٫۰۳۵، TBT ۰–۱۱۱ms. جزئیات، تاریخچهٔ شکست‌ها/رفع آن‌ها (پوستهٔ تمیز
  `app-shell.html`، پیش‌رندر محتوا/مقایسه/آفلاین، هیدریشن امن و `heading-order`) و محدودیت‌ها
  در [`reports/2026-12-27-0216e69-local.md`](../quality/reports/2026-12-27-0216e69-local.md)
  ثبت شده است.
- **بازبینی محلی SSG/SSR (۲۰۲۶-۱۲-۲۷، `0216e69`):** `build:ssg` روی API محلی با
  `Seo__BaseUrl=https://velora.example` اجرا شد (۱۳۴ مسیر prerender: ۶۷ صفحه × fa/en شامل
  مسیرهای محتوا، `/offline` و `/compare`)، `ssr:check` سبز بود (۱۳۴ URL در sitemap، ۲۵۸ بلوک
  JSON-LD، payload شامل `featureFlags`) و هیدریشن/ناوبری در بررسی‌های مرورگری محلی بدون خطای
  hydration بود. این اجرا محلی است و جای اجرای CI روی GitHub را نمی‌گیرد.