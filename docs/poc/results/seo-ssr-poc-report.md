# گزارش PoC SEO/SSR — پذیرش ADR-003 (گزینه A)

- **تاریخ اجرا:** ۲۰۲۶-۱۲-۱۷
- **نتیجه:** ✅ **پذیرفته‌شده — گزینه A: React Router + Vite SSR/Prerender ایستا (SSG)**
- **دامنه:** دادهٔ واقعی کاتالوگ از API محلی (۲۹ خودرو، ۱۳ برند)؛ صفحات `/`، `/catalog`، `/about` و همهٔ ۲۹ صفحهٔ `/vehicles/:id` (جمعاً ۳۲ مسیر)
- **مرجع معیارها:** [`docs/poc/seo-ssr-poc.md`](../seo-ssr-poc.md) و [`ADR-003`](../../adr/ADR-003-seo-ssr.md)
- **دادهٔ خام:** `docs/poc/results/ssr-lighthouse/` (اجراهای ۱ تا ۳ برای خودرو/خانه/کاتالوگ + baseline و اجراهای میانی) و `docs/poc/results/ssr-verify.json`

## ۱) خلاصهٔ اجرایی

| معیار پذیرش | آستانه | نتیجه (میانهٔ ۳ اجرا) | وضعیت |
|---|---|---|---|
| Lighthouse Performance (موبایل، 4G شبیه‌سازی‌شده) — صفحهٔ خودرو | ≥ ۹۰ | **۱.۰۰** | ✅ |
| Lighthouse Performance — خانه / کاتالوگ | ≥ ۹۰ | **۰.۹۹** / **۱.۰۰** | ✅ |
| LCP — صفحهٔ خودرو | ≤ ۲.۵s | **۱.۷s** (۱۷۲۹ms) | ✅ |
| LCP — خانه / کاتالوگ | ≤ ۲.۵s | **۰.۹s** / **۰.۹s** | ✅ |
| TTFB (کش سرد، سرور پیش‌نمایش محلی) | ≤ ۸۰۰ms | **~۲ms** (curl `time_starttransfer`: ۱.۵–۲.۰ms) | ✅ محلی |
| CLS — همهٔ صفحات | < ۰.۱ | **۰** | ✅ |
| HTML اولیه شامل محتوا + JSON-LD بدون JS | بله | ۳۲ مسیر، ۶۱ بلوک JSON-LD، بدون fallback بارگذاری | ✅ |
| Sitemap + hreflang | کامل | ۶۱ URL با `fa`/`en`/`x-default` + `robots.txt` | ✅ |
| RTL/LTR بدون پرش Layout | بله | `verify-ssr` ✅؛ CLS=۰؛ اسکرین‌شات‌ها در `docs/poc/results/` | ✅ |
| بودجهٔ استقرار (ADR-009) | در بودجه | خروجی کاملاً ایستا (بدون Runtime نود)؛ هزینهٔ ماهانه وابسته به ADR-009 | ◑ نیازمند تأیید در ADR-009 |

> اندازه‌گیری‌ها با Lighthouse **13.6.0** (CLI، Chrome Headless 158، `--form-factor=mobile --throttling-method=simulate`، سه اجرا و میانه) روی همین ماشین محلی (ویندوز، GPU نرم‌افزاری) و سرور پیش‌نمایش `scripts/serve-ssg.mjs` روی `127.0.0.1:4173` با API محلی `127.0.0.1:5080` انجام شد.

## ۲) قبل و بعد

| صفحه / شاخص | Baseline (SPA) | میانی (بهینه‌سازی CSS/تصویر) | نهایی (SSG + Hydration تعویقی) |
|---|---|---|---|
| خودرو — Performance | ۰.۴۵ | ۰.۸۹ | **۱.۰۰** |
| خودرو — LCP | ۹.۲s | ۳.۳s | **۱.۷s** |
| خودرو — TBT | ۲۲۳۰ms | ۲۰۰ms | **۲۲ms** |
| خودرو — Speed Index | ۳.۶s | ۱.۵s | **۱.۰s** |
| خودرو — transfer | ۳.۲MB (۲۲ req) | ۳۵۳KB (۲۵ req) | **۲۸۲KB (۲۲ req)** |
| خانه — Performance | ۰.۹۰ | — | **۰.۹۹** |
| خانه — LCP / TBT | ۰.۹s / ۳۵۰ms | — | **۰.۹s / ۹۴ms** |
| خانه — transfer | ۲.۳MB (۱۴ req) | — | **۵۱۲KB (۱۷ req)** |
| CSS/JS | — | — | JS کل ۱۶۴.۶kB gzip (سقف ۳۸۰)، CSS ۱۷.۰kB gzip (سقف ۶۰)، بزرگ‌ترین chunk ۱۱۵.۵kB (سقف ۲۲۰) |

جدول کامل میانه‌ها:

| صفحه | Perf | A11y | Best Practices | SEO | FCP | LCP | TBT | CLS | SI | Req | KB |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `/vehicles/bmw-m5-g90-2026` | ۱.۰۰ | ۰.۹۶ | ۰.۹۶ | ۱.۰۰ | ۰.۹s | ۱.۷s | ۲۲ms | ۰ | ۱.۰s | ۲۲ | ۲۸۲ |
| `/` | ۰.۹۹ | ۱.۰۰ | ۰.۹۶ | ۱.۰۰ | ۰.۹s | ۰.۹s | ۹۴ms | ۰ | ۱.۱s | ۱۷ | ۵۱۲ |
| `/catalog` | ۱.۰۰ | ۱.۰۰ | ۰.۹۶ | ۱.۰۰ | ۰.۹s | ۰.۹s | ۹ms | ۰ | ۰.۹s | ۱۰ | ۱۴۶ |

**علت اصلی بهبود LCP (ریشه‌یابی):** در اجرای میانی، LCP مشاهده‌شدهٔ مرورگر ~۹۱۴ms بود اما Lantern (شبیه‌ساز Lighthouse) LCP را ۳.۳s تخمین می‌زد، چون گراف وابستگی، باندل ۱۲۲kB ورودی + fetchهای کلاینتی بعد از Hydration را روی مسیر LCP می‌دید. با انتقال Home به chunk تنبل، تزریق ایندکس قیمت مرجع در payload، تعویق fetchهای پایین صفحه (خودروهای مشابه/گزارش بازرسی) تا نزدیک viewport، و بارگذاری Hydration پس از LCP، مسیر بحرانی به HTML/CSS/تصویر قهرمان محدود شد.

## ۳) معماری پیاده‌سازی‌شده (گزینه A)

1. **رندر سرور با همان درخت React:** `src/entry-server.tsx` با `renderToReadableStream` و `StaticRouter` همان `App` را رندر می‌کند تا Routeهای `lazy` هم پیش از گرفتن HTML resolve شوند. Head کامل (title/description/canonical/hreflang/OG/robots/JSON-LD) با `src/ssr/seo.ts` ساخته و تزریق می‌شود.
2. **Prerender در زمان Build:** `scripts/prerender.mjs` دادهٔ واقعی را از API می‌گیرد (برندها، ۲۴ خودروی خانه، facets، همهٔ خودروها، listings قیمت مرجع و detail+seo هر خودرو)، ۳۲ مسیر را رندر و در `dist/<route>/index.html` می‌نویسد. اگر `Seo:BaseUrl` API با `SITE_ORIGIN` یکی نباشد Build با خطای صریح متوقف می‌شود.
3. **Payload بیرونی سازگار با CSP:** دادهٔ Hydration به‌صورت فایل هش‌دار `/ssg-data/<route>.<sha256-10>.js` با `defer` و پیش از Entry ماژول تزریق می‌شود؛ `check-ssr` هر اسکریپت Inline اجرایی را رد می‌کند. اسکریپت تم هم به `public/theme-init.js` بیرونی منتقل شد.
4. **Hydration تعویقی:** `src/main.tsx` (فقط ۱.۵kB gzip) در صفحات Prerenderشده تا اولین LCP Candidate (+۳۰۰ms)، اولین تعامل کاربر (pointerdown/keydown/touchstart) یا Fallback ۱.۵s پس از load صبر می‌کند و سپس `bootstrap` (React/Router/Providers) را با dynamic import بارگذاری می‌کند. نشانگر `data-hydrated` توسط `SiteLayout` ست می‌شود.
5. **دادهٔ سرور در کلاینت:** `ServerDataProvider` اسلایس‌های `home`/`catalog`/`vehicle`/`referencePrices` را در اختیار صفحات می‌گذارد؛ در نبود اسلایس (ناوبری SPA یا مسیرهای بدون Prerender) همان fetch قبلی کلاینت اجرا می‌شود. `ReferencePriceProvider` از payload مقداردهی می‌شود و در اولین بارگذاری درخواست listings نمی‌زند.
6. **تعویق کارهای پایین صفحه:** `DiscoveryRails` (خودروهای مشابه) و `InspectionReport` فقط وقتی به viewport نزدیک شوند (IntersectionObserver با `rootMargin: 400px`) درخواست می‌دهند؛ e2e مربوطه با اسکرول به‌روزرسانی شد.
7. **تصاویر واکنش‌گرا:** پلاگین Vite با `sharp` نسخه‌های WebP با کیفیت ۷۸ و عرض‌های ۳۲۰/۶۴۰/۱۰۸۰ می‌سازد (`withoutEnlargement`, `.rotate()`)؛ `src/media/media.ts` فقط مسیرهای `/media/(raw|curated)/...` را بازنویسی می‌کند و `srcset/sizes` استفاده می‌شود.
8. **B-08 و URLها:** عنوان خودرو در `VehicleTitle.Build` یکتا می‌شود («BMW M5»)، JSON-LD فقط از دادهٔ موجود ساخته می‌شود و هیچ `offers`/`price`/`VIN` ندارد. `sitemap.xml` ساخته‌شده در Build با ۶۱ URL و `hreflang` کامل است.
9. **سرویس‌دهی:** `scripts/serve-ssg.mjs` برای پیش‌نمایش محلی (نگاشت Clean URL به `index.html` هر مسیر، gzip، پروکسی `/api`، Fallback به SPA) و `docker/nginx/nginx.conf` با `try_files $uri $uri/index.html $uri/ /index.html` برای Production هم‌راستا شدند. `docker/web.Dockerfile` اکنون فقط `dist` پیش‌رندر‌شده را بسته‌بندی می‌کند و وجود `ssg-manifest.json` را اعتبارسنجی می‌کند.

## ۴) تأییدها و شواهد

| بررسی | دستور / ابزار | نتیجه |
|---|---|---|
| ساخت و Prerender | `pnpm --dir src/Clients/web run build:ssg` | ۳۲ مسیر |
| بازرسی HTML/Crawler | `pnpm ssr:check` (`tools/seo/check-ssr.mjs`) | OK — ۶۱ JSON-LD، payload، sitemap ۶۱ URL، robots |
| Hydration و RTL/LTR | `node src/Clients/web/scripts/verify-ssr.mjs` | OK — ۴ صفحه RTL، ناوبری SPA (بدون Reload)، `?lang=en` → LTR؛ بدون خطای اسکریپت |
| اسکرین‌شات‌ها | `docs/poc/results/ssr-*.png` | بازبینی شد: خودرو RTL با قیمت مرجع و برچسب «تأییدنشده»، خانه RTL/LTR، کاتالوگ، درباره |
| Lighthouse موبایل | ۳ اجرا برای هر صفحه (خودرو/خانه/کاتالوگ) | جداول بخش ۱ و ۲ |
| بودجهٔ حجم | `pnpm run web:size` | OK |
| e2e مرتبط | `playwright test e2e/discovery-rails.spec.ts e2e/inspection.spec.ts` | ۳/۳ قبول |

## ۵) محدودیت‌های شناخته‌شده و اقدام‌های بعدی

1. **زبان انگلیسی در URLهای `?lang=en`:** فقط نسخهٔ فارسی Prerender می‌شود؛ صفحه با `?lang=en` ابتدا HTML فارسی را نشان می‌دهد و پس از Hydration با `setTimeout` به انگلیسی/LTR سوییچ می‌کند. خزندهٔ بدون JS برای `?lang=en` محتوای فارسی می‌بیند. اگر SEO چندزبانهٔ کامل لازم شد، مسیرهای مستقل `/en/...` و Prerender دو‌زبانه باید اضافه شود.
2. **صفحهٔ جزئیات آگهی (`/listings/:reference`):** Prerender نمی‌شود و از Fallback پوستهٔ SPA سرو می‌شود؛ اما `sitemap.xml` ایستا (۶۱ URL) این ۲۹ مسیر را دارد، در حالی که Endpoint سitemap API فقط مسیرهای ثابت + خودروها را برمی‌گرداند. تصمیم بعدی: Prerender صفحهٔ آگهی یا حذف موقت آن از sitemap ایستا.
3. **ایستا بودن داده:** هر تغییر کاتالوگ نیازمند Build مجدد است (در CI/CD باید Build زمان‌بندی‌شده یا Trigger روی تغییر داده + Invalidate کش CDN تعریف شود). با ۲۹ خودرو زمان Build کوتاه است؛ برای کاتالوگ بزرگ نیاز به Sitemap Index و Build افزایشی/تقسیم‌شده دارد. Endpointهای پویا (جست‌وجو، فیلترها، فهرست آگهی‌ها) همچنان Runtime و کش‌پذیر می‌مانند.
4. **Hydration تعویقی:** تعامل کاربر بلافاصله Hydration را شروع می‌کند و لینک‌های واقعی `<a>` بدون JS هم کار می‌کنند، اما در فاصلهٔ کوتاه بین LCP و بارگذاری chunk، دکمه‌های وابسته به React ممکن است نخستین کلیک را از دست بدهند؛ این Trade-off برای LCP پذیرفته شد و باید در پایش INP تولید بازبینی شود.
5. **امتیازهای A11y و Best Practices = ۰.۹۶:** افت از ۱.۰ به‌خاطر یافته‌های موجود برنامه است (کنتراست رنگ در A11y؛ خطای ۴۰۱ `/api/v1/auth/me` برای کاربر مهمان در Console مرورگر) و ناشی از SSR نیست. پیگیری جداگانه لازم است.
6. **اعتبارسنجی خارجی JSON-LD:** اعتبارسنجی ساختاری به‌صورت محلی در `ssr:check` انجام شد (context/type و ممنوعیت offers/VIN)؛ اجرای Rich Results Test / Schema Validator خارجی در این محیط بدون اینترنت/ابزار خارجی انجام نشد.
7. **محیط اندازه‌گیری:** اعداد Lighthouse روی میزبان محلی با GPU نرم‌افزاری و سرور پیش‌نمایش است؛ TTFB واقعی Production به CDN/میزبانی ADR-009 وابسته است و باید در Staging بازاندازه‌گیری شود. اجرای `lhci` در CI به‌روزرسانی شد ولی به‌صورت Workflow روی GitHub در این نوبت اجرا نشد.
8. **موارد خارجی تأییدنشده:** `docker compose up`، Build ایمیج‌ها در Docker محلی (Daemon در دسترس نیست)، هزینهٔ ماهانه در بودجهٔ ADR-009، Secret Manager/IaC/PITR، دادهٔ واقعی/مجوز و Legal Gate همچنان باز هستند.

## ۶) جمع‌بندی و توصیه

گزینه A همهٔ آستانه‌های قابل‌سنجش PoC را با حاشیهٔ قابل‌توجه پاس کرد (Performance ۱.۰۰، LCP ۱.۷s، CLS ۰، HTML کامل بدون JS). چون Output کاملاً ایستا است، هیچ Runtime دوم (Node) در Production لازم نیست و هزینهٔ نگهداری حداقلی است. محدودیت‌های بند ۵ باید در ADR-003 به‌عنوان پیامدها ثبت و در برش‌های بعدی (چندزبانه، آگهی‌ها، Build خط لوله) پیگیری شوند.
