# ADR-003 — SEO/SSR فرانت‌اند

- **وضعیت:** **پذیرفته‌شده و تکمیل‌شده** — گزینه A: React Router + Vite SSR/Prerender ایستا (SSG)
- **تاریخ:** ۲۰۲۶-۱۲-۰۵ — **تصمیم نهایی و پذیرش:** ۲۰۲۶-۱۲-۱۷ — **تکمیل (Prerender آگهی‌ها + هم‌راستایی sitemap):** ۲۰۲۶-۱۲-۱۷
- **موعد تصمیم:** هفته‌ی ۱ فاز ۰، پیش از ساخت Routing
- **تصمیم‌گیرنده:** تیم فرانت‌اند + معماری
- **گزارش PoC:** [`docs/poc/results/seo-ssr-poc-report.md`](../poc/results/seo-ssr-poc-report.md)

## زمینه

صفحه‌ی خودرو و صفحات کاتالوگ باید برای موتور جستجو قابل‌خزش و سریع باشند (LCP، TTFB،
JSON-LD، Sitemap، RTL/i18n). گزینه‌ها: React Router + Prerender، Vike، Next.js به‌عنوان
لایه‌ی وب، یا SPA + Prerender ایستا.

## تصمیم

**گزینه A پذیرفته شد:** همان اپلیکیشن React Router با Vite در زمان Build روی سرور رندر
می‌شود (Prerender/SSG) و خروجی، HTML کامل هر مسیر عمومی است. هیچ Runtime دوم (Node) در
Production اجرا نمی‌شود و خروجی ایستا با nginx/CDN سرو می‌شود.

اجزای پیاده‌سازی‌شده:

- **رندر:** `src/entry-server.tsx` با `renderToReadableStream` و `StaticRouter` همان `App` را
  رندر می‌کند تا Routeهای `lazy` هم resolve شوند؛ Head (title، description، canonical،
  hreflang، OG، robots و JSON-LD) با `src/ssr/seo.ts` ساخته و تزریق می‌شود.
- **Prerender:** `src/Clients/web/scripts/prerender.mjs` دادهٔ واقعی را از Catalog/Commerce API
  می‌گیرد و برای `/`، `/catalog`، `/about`، هر خودرو (`/vehicles/:id`) و هر آگهی عمومی
  (`/listings/:reference`) فایل `dist/<route>/index.html` می‌سازد؛ هر صفحه در دو زبان (فارسی در
  ریشه و انگلیسی زیر `/en`) رندر می‌شود (۱۲۲ مسیر = ۶۱ صفحه × ۲: ۳ ثابت + ۲۹ خودرو + ۲۹ آگهی) و
  `dist/sitemap.xml` را از همان فهرست می‌نویسد. `Seo:BaseUrl` API باید با
  `SITE_ORIGIN` برابر باشد وگرنه Build با خطای صریح متوقف می‌شود.
- **دادهٔ Hydration:** payload به‌صورت فایل هش‌دار بیرونی `/ssg-data/<route>.<hash>.js` با
  `defer` تزریق می‌شود (سازگار با CSP `script-src 'self'`؛ هیچ اسکریپت Inline اجرایی وجود
  ندارد) و اسلایس‌های `home`، `catalog`، `vehicle`، `listing`، `referencePrices` و `origin` را
  در اختیار کلاینت می‌گذارد. در نبود اسلایس (ناوبری SPA/مسیرهای Priv) صفحات همان fetch کلاینت را
  انجام می‌دهند.
- **صفحه‌های آگهی:** `ListingDetailPage` دادهٔ سرور (DTO خام + خودروی هم‌بسته) را با همان
  `mapListing` کلاینت مصرف می‌کند و نخستین fetch آگهی/خودرو را رد می‌کند. Head آگهی با
  `buildListingSeoHead` (عنوان «برند مدل — reference | VELORA»، canonical، `fa/en/x-default`،
  OG/Twitter، JSON-LD `Vehicle` با `sku=reference` و **بدون** `offers`/`price`/VIN + `BreadcrumbList`)
  ساخته می‌شود و در ناوبری SPA با `src/ssr/clientHead.ts` همگام می‌شود. سهم JSON-LD آگهی‌ها در
  کل خروجی: ۲ بلوک برای هر آگهی (جمعاً ۲۳۸ بلوک در ۱۲۲ مسیر دوزبانه).
- **Hydration تعویقی:** Entry کوچک `src/main.tsx` ابتدا CSS/HTML را می‌دهد و بارگذاری
  React/Router/Providers (`bootstrap`) را پس از اولین LCP Candidate، اولین تعامل کاربر یا
  Fallback ۱.۵ ثانیه‌ای آغاز می‌کند. کارهای پایین صفحه (خودروهای مشابه، گزارش بازرسی) تا
  نزدیک‌شدن به viewport به تعویق می‌افتند.
- **تصاویر:** پلاگین Vite با `sharp` نسخه‌های WebP (عرض‌های ۳۲۰/۶۴۰/۱۰۸۰) می‌سازد و
  `srcset/sizes` استفاده می‌شود.
- **سرویس‌دهی:** `docker/nginx/nginx.conf` با `try_files $uri $uri/index.html $uri/ /index.html`
  و `src/Clients/web/scripts/serve-ssg.mjs` (پیش‌نمایش محلی با همان نگاشت Clean URL، gzip و
  پروکسی API). `docker/web.Dockerfile` بستهٔ `dist` پیش‌رندر‌شده را با اعتبارسنجی
  `ssg-manifest.json` بسته‌بندی می‌کند و CI پیش از Build آن `build:ssg` + `ssr:check` را اجرا
  می‌کند.

## معیار تصمیم و نتیجهٔ PoC

PoC روی «صفحه‌ی خودرو» با دادهٔ واقعی (۲۹ خودرو/۱۳ برند) و ۳ اجرای Lighthouse موبایل
(میانه) انجام شد؛ جزئیات در گزارش PoC:

| معیار | آستانه | نتیجه |
|---|---|---|
| Lighthouse Performance (موبایل، 4G شبیه‌سازی‌شده) | ≥ ۹۰ | **۱.۰۰** خودرو / ۰.۹۹ خانه / ۱.۰۰ کاتالوگ / **۱.۰۰** آگهی |
| LCP | ≤ ۲.۵ ثانیه | **۱.۷s** خودرو / ۰.۹s خانه / ۰.۹s کاتالوگ / **۱.۷s** آگهی |
| TTFB (کش سرد، سرور محلی) | ≤ ۸۰۰ میلی‌ثانیه | **~۲ms** (تولید نیازمند بازاندازه‌گیری روی CDN/میزبانی ADR-009) |
| HTML اولیه شامل محتوا و JSON-LD | بله (بدون اتکا به JS) | **بله** — ۱۲۲ مسیر (۶۱ صفحه × fa/en)، ۲۳۸ بلوک JSON-LD |
| Sitemap + hreflang | بله و هم‌راستا | **بله** — ۱۲۲ URL (۶۱ صفحه × fa/en) با `fa/en/x-default`؛ `dist`، `public` و Endpoint API یکسان (با سهم فقط‌خواندنی Commerce در sitemap API) |
| RTL/LTR بدون پرش Layout | بله (CLS < ۰.۱) | **CLS=۰**؛ `verify-ssr` تأیید کرد |
| هزینه‌ی نگهداری و تجربه‌ی تیم | ارزیابی کیفی | خروجی ایستا بدون Runtime دوم؛ هزینهٔ ماهانه وابسته به ADR-009 (باز) |

## محدودیت‌ها و پیامدها

- **مثبت:** محتوای قابل‌خزش و JSON-LD بدون JS؛ LCP/TBT پایین؛ بدون سرور SSR؛ همان کد React؛
  Endpointهای B-08 (ADR-030) منبع واحد متادیتا باقی می‌مانند.
- **چندزبانه (`/en` — پیاده‌شده ۲۰۲۶-۱۲-۱۷):** زبان از مسیر URL تعیین می‌شود؛ فارسی در ریشه
  (`/`) و انگلیسی زیر `/en` (و `/en/...`). هر صفحه در هر دو زبان به‌صورت مستقل Prerender می‌شود
  (۱۲۲ مسیر) و Head آن canonical و alternates صحیح (`fa`/`en`/`x-default`) دارد؛ بنابراین
  خزندهٔ بدون JS برای هر دو زبان محتوای درست و متفاوت می‌بیند. لینک‌های قدیمی `?lang=en` فقط
  به‌صورت کلاینتی به `/en/...` عادی‌سازی می‌شوند و در sitemap/JSON-LD وجود ندارند.
- **`/listings/:reference` (رفع شد — ۲۰۲۶-۱۲-۱۷):** هر ۲۹ آگهی عمومی Prerender می‌شوند؛ Head
  کامل، JSON-LD `Vehicle` (بدون `offers`/`price`/VIN) + `BreadcrumbList` و دادهٔ Hydration دارند و
  `sitemap.xml` ایستا/`public`/API با URLهای `lst_...` هم‌راستا شدند. آگهی‌های Draft/Archived در
  Prerender و sitemap نیستند؛ برای آگهی Concept همان رفتار قبلی صفحه حفظ شده است.
- **دادهٔ ایستا:** تغییر کاتالوگ نیازمند Build مجدد است (Build زمان‌بندی‌شده/Trigger + Invalidate
  CDN). برای کاتالوگ بزرگ، Sitemap Index و Build افزایشی لازم می‌شود؛ جست‌وجو/فیلترها همچنان
  Runtime و کش‌پذیر می‌مانند.
- **Hydration تعویقی:** تعامل کاربر Hydration را فوراً شروع می‌کند و لینک‌ها بدون JS کار
  می‌کنند، اما ممکن است نخستین کلیک روی کنترل‌های وابسته به React در فاصلهٔ کوتاه پیش از
  بارگذاری chunk از دست برود؛ در پایش INP تولید بازبینی شود.
- **موارد خارجی تأییدنشده:** اجرای `lhci`/CI روی GitHub، `docker compose up`، هزینهٔ واقعی در
  بودجهٔ ADR-009، Rich Results Test خارجی و دادهٔ واقعی/حقوقی همچنان باز هستند.
- یافته‌های موجود A11y (کنتراست در خودرو/خانه/کاتالوگ) و Best Practices (پاسخ ۴۰۱
  `/auth/me` برای مهمان) امتیاز خودرو/خانه/کاتالوگ را در A11y ۰.۹۶ و BP همهٔ صفحات را ۰.۹۶ نگه
  می‌دارد؛ صفحهٔ آگهی با `aria-label` بندانگشتی‌های گالری A11y **۱.۰۰** دارد. این یافته‌ها مستقل از
  SSR پیگیری می‌شوند.
