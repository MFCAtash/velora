# گزارش PoC SEO/SSR — پذیرش ADR-003 (گزینه A)

- **تاریخ اجرا:** ۲۰۲۶-۱۲-۱۷
- **نتیجه:** ✅ **پذیرفته‌شده — گزینه A: React Router + Vite SSR/Prerender ایستا (SSG)**
- **دامنه:** دادهٔ واقعی کاتالوگ و آگهی از API محلی (۲۹ خودرو، ۱۳ برند، ۲۹ آگهی مرجع)؛ صفحات `/`، `/catalog`، `/about`، همهٔ ۲۹ صفحهٔ `/vehicles/:id` و همهٔ ۲۹ صفحهٔ `/listings/:reference` — **دوزبانه** در ریشهٔ فارسی (`/...`) و `/en/...` (جمعاً ۶۱ صفحه × ۲ زبان = **۱۲۲ مسیر**) — **تکمیل‌شده در ۲۰۲۶-۱۲-۱۷** (پیش‌تر ۳۲ مسیر بدون آگهی‌ها)
- **مرجع معیارها:** [`docs/poc/seo-ssr-poc.md`](../seo-ssr-poc.md) و [`ADR-003`](../../adr/ADR-003-seo-ssr.md)
- **دادهٔ خام:** `docs/poc/results/ssr-lighthouse/` (اجراهای ۱ تا ۳ برای خودرو/خانه/کاتالوگ/آگهی + baseline و اجراهای میانی)، `docs/poc/results/ssr-verify.json` و اسکرین‌شات‌ها (`ssr-*.png` از جمله `ssr-listing-rtl.png`)

## ۱) خلاصهٔ اجرایی

| معیار پذیرش | آستانه | نتیجه (میانهٔ ۳ اجرا) | وضعیت |
|---|---|---|---|
| Lighthouse Performance (موبایل، 4G شبیه‌سازی‌شده) — صفحهٔ خودرو | ≥ ۹۰ | **۱.۰۰** | ✅ |
| Lighthouse Performance — خانه / کاتالوگ | ≥ ۹۰ | **۰.۹۹** / **۱.۰۰** | ✅ |
| Lighthouse Performance — صفحهٔ آگهی (موبایل) | ≥ ۹۰ | **۱.۰۰** | ✅ |
| LCP — صفحهٔ خودرو | ≤ ۲.۵s | **۱.۷s** (۱۷۲۹ms) | ✅ |
| LCP — خانه / کاتالوگ / آگهی | ≤ ۲.۵s | **۰.۹s** / **۰.۹s** / **۱.۷s** (۱۷۲۸ms) | ✅ |
| TTFB (کش سرد، سرور پیش‌نمایش محلی) | ≤ ۸۰۰ms | **~۲ms** (curl `time_starttransfer`: ۱.۶–۲.۰ms) | ✅ محلی |
| CLS — همهٔ صفحات | < ۰.۱ | **۰** | ✅ |
| HTML اولیه شامل محتوا + JSON-LD بدون JS | بله | **۱۲۲ مسیر (۶۱ صفحه × fa/en)، ۲۳۸ بلوک JSON-LD** (۲ بلوک برای هر خودرو/آگهی در هر زبان)، بدون fallback بارگذاری | ✅ |
| Sitemap + hreflang | کامل و هم‌راستا | ۱۲۲ URL (۶۱ صفحه × fa/en) با `fa`/`en`/`x-default` در `dist`، `public` و API — هر سه فهرست یکسان + `robots.txt` | ✅ |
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
| آگهی — Performance | — | — | **۱.۰۰** |
| آگهی — LCP / TBT | — | — | **۱.۷s / ۳۸ms** |
| آگهی — A11y / BP / SEO | — | — | **۱.۰۰ / ۰.۹۶ / ۱.۰۰** |
| آگهی — transfer | — | — | **۲۶۲KB (۲۱ req)** |
| خانه — Performance | ۰.۹۰ | — | **۰.۹۹** |
| خانه — LCP / TBT | ۰.۹s / ۳۵۰ms | — | **۰.۹s / ۹۴ms** |
| خانه — transfer | ۲.۳MB (۱۴ req) | — | **۵۱۲KB (۱۷ req)** |
| CSS/JS | — | — | JS کل ۱۶۶.۲kB gzip (سقف ۳۸۰)، CSS ۱۷.۰kB gzip (سقف ۶۰)، بزرگ‌ترین chunk ۱۱۵.۷kB (سقف ۲۲۰) |

جدول کامل میانه‌ها:

| صفحه | Perf | A11y | Best Practices | SEO | FCP | LCP | TBT | CLS | SI | Req | KB |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `/vehicles/bmw-m5-g90-2026` | ۱.۰۰ | ۰.۹۶ | ۰.۹۶ | ۱.۰۰ | ۰.۹s | ۱.۷s | ۲۲ms | ۰ | ۱.۰s | ۲۲ | ۲۸۲ |
| `/listings/lst_bmw-m5-g90-2026` | ۱.۰۰ | ۱.۰۰ | ۰.۹۶ | ۱.۰۰ | ۰.۹s | ۱.۷s | ۳۸ms | ۰ | ۱.۱s | ۲۱ | ۲۶۲ |
| `/` | ۰.۹۹ | ۱.۰۰ | ۰.۹۶ | ۱.۰۰ | ۰.۹s | ۰.۹s | ۹۴ms | ۰ | ۱.۱s | ۱۷ | ۵۱۲ |
| `/catalog` | ۱.۰۰ | ۱.۰۰ | ۰.۹۶ | ۱.۰۰ | ۰.۹s | ۰.۹s | ۹ms | ۰ | ۰.۹s | ۱۰ | ۱۴۶ |

**علت اصلی بهبود LCP (ریشه‌یابی):** در اجرای میانی، LCP مشاهده‌شدهٔ مرورگر ~۹۱۴ms بود اما Lantern (شبیه‌ساز Lighthouse) LCP را ۳.۳s تخمین می‌زد، چون گراف وابستگی، باندل ۱۲۲kB ورودی + fetchهای کلاینتی بعد از Hydration را روی مسیر LCP می‌دید. با انتقال Home به chunk تنبل، تزریق ایندکس قیمت مرجع در payload، تعویق fetchهای پایین صفحه (خودروهای مشابه/گزارش بازرسی) تا نزدیک viewport، و بارگذاری Hydration پس از LCP، مسیر بحرانی به HTML/CSS/تصویر قهرمان محدود شد.

## ۳) معماری پیاده‌سازی‌شده (گزینه A)

1. **رندر سرور با همان درخت React:** `src/entry-server.tsx` با `renderToReadableStream` و `StaticRouter` همان `App` را رندر می‌کند تا Routeهای `lazy` هم پیش از گرفتن HTML resolve شوند. Head کامل (title/description/canonical/hreflang/OG/robots/JSON-LD) با `src/ssr/seo.ts` ساخته و تزریق می‌شود.
2. **Prerender در زمان Build:** `scripts/prerender.mjs` دادهٔ واقعی را از API می‌گیرد (برندها، ۲۴ خودروی خانه، facets، همهٔ خودروها، listings قیمت مرجع، detail+seo هر خودرو و **۲۹ آگهی عمومی** همراه خودروی هم‌بسته)، **۱۲۲ مسیر** (۶۱ صفحه × fa/en) را رندر و در `dist/<route>/index.html` می‌نویسد و `dist/sitemap.xml` را از همان فهرست مسیرها تولید می‌کند. اگر `Seo:BaseUrl` API با `SITE_ORIGIN` یکی نباشد Build با خطای صریح متوقف می‌شود.
3. **Payload بیرونی سازگار با CSP:** دادهٔ Hydration به‌صورت فایل هش‌دار `/ssg-data/<route>.<sha256-10>.js` با `defer` و پیش از Entry ماژول تزریق می‌شود؛ `check-ssr` هر اسکریپت Inline اجرایی را رد می‌کند. اسکریپت تم هم به `public/theme-init.js` بیرونی منتقل شد.
4. **Hydration تعویقی:** `src/main.tsx` (فقط ۱.۵kB gzip) در صفحات Prerenderشده تا اولین LCP Candidate (+۳۰۰ms)، اولین تعامل کاربر (pointerdown/keydown/touchstart) یا Fallback ۱.۵s پس از load صبر می‌کند و سپس `bootstrap` (React/Router/Providers) را با dynamic import بارگذاری می‌کند. نشانگر `data-hydrated` توسط `SiteLayout` ست می‌شود.
5. **دادهٔ سرور در کلاینت:** `ServerDataProvider` اسلایس‌های `home`/`catalog`/`vehicle`/`listing`/`referencePrices` و `origin` را در اختیار صفحات می‌گذارد؛ در نبود اسلایس (ناوبری SPA یا مسیرهای بدون Prerender) همان fetch قبلی کلاینت اجرا می‌شود. `ReferencePriceProvider` از payload مقداردهی می‌شود و در اولین بارگذاری درخواست listings نمی‌زند.
6. **تعویق کارهای پایین صفحه:** `DiscoveryRails` (خودروهای مشابه) و `InspectionReport` فقط وقتی به viewport نزدیک شوند (IntersectionObserver با `rootMargin: 400px`) درخواست می‌دهند؛ e2e مربوطه با اسکرول به‌روزرسانی شد.
7. **تصاویر واکنش‌گرا:** پلاگین Vite با `sharp` نسخه‌های WebP با کیفیت ۷۸ و عرض‌های ۳۲۰/۶۴۰/۱۰۸۰ می‌سازد (`withoutEnlargement`, `.rotate()`)؛ `src/media/media.ts` فقط مسیرهای `/media/(raw|curated)/...` را بازنویسی می‌کند و `srcset/sizes` استفاده می‌شود.
8. **B-08 و URLها:** عنوان خودرو در `VehicleTitle.Build` یکتا می‌شود («BMW M5»)، JSON-LD فقط از دادهٔ موجود ساخته می‌شود و هیچ `offers`/`price`/`VIN` ندارد. `sitemap.xml` ساخته‌شده در Build از همان فهرست ۱۲۲ مسیر با `hreflang` کامل است؛ Endpoint API نیز با منبع فقط‌خواندنی Commerce (`IPublicListingSitemapSource` که در Host با `CommerceListingSitemapSource` جایگزین می‌شود) همان ۱۲۲ URL را برمی‌گرداند (فقط آگهی‌های `Active`/`Reference`، هرگز Draft/Archived). `public/sitemap.xml` هم با `listing_id` واقعی (`lst_...`) بازتولید شد.
9. **سرویس‌دهی:** `scripts/serve-ssg.mjs` برای پیش‌نمایش محلی (نگاشت Clean URL به `index.html` هر مسیر، gzip، پروکسی `/api`، Fallback به SPA) و `docker/nginx/nginx.conf` با `try_files $uri $uri/index.html $uri/ /index.html` برای Production هم‌راستا شدند. `docker/web.Dockerfile` اکنون فقط `dist` پیش‌رندر‌شده را بسته‌بندی می‌کند و وجود `ssg-manifest.json` را اعتبارسنجی می‌کند.
10. **صفحه‌های آگهی (تکمیل ۲۰۲۶-۱۲-۱۷):** `ListingDetailPage` دادهٔ سرور را با همان `mapListing` کلاینت مصرف می‌کند و نخستین fetch آگهی/خودرو و بازنویسی head را رد می‌کند. Head آگهی در `src/ssr/seo.ts` (`buildListingSeoHead`) با عنوان «برند مدل — reference | VELORA»، canonical، alternates، OG/Twitter، JSON-LD `Vehicle` (`sku=reference` و **بدون** `offers`/`price`/VIN) و `BreadcrumbList` ساخته می‌شود؛ در ناوبری SPA، `src/ssr/clientHead.ts` همان head را روی document همگام می‌کند. عنوان خودرو/آگهی، وضعیت `Reference` و تصاویر همه از دادهٔ واقعی آمده‌اند.

## ۴) تأییدها و شواهد

| بررسی | دستور / ابزار | نتیجه |
|---|---|---|
| ساخت و Prerender | `pnpm --dir src/Clients/web run build:ssg` | **۱۲۲ مسیر** (۶۱ صفحه × fa/en: ۳ ثابت + ۲۹ خودرو + ۲۹ آگهی) |
| بازرسی HTML/Crawler | `pnpm ssr:check` (`tools/seo/check-ssr.mjs`) | OK — **۲۳۸ JSON-LD** (۳ صفحهٔ ثابت × ۱ + ۲۹ خودرو × ۲ + ۲۹ آگهی × ۲، در دو زبان)، payload، sitemap ۱۲۲ URL هم‌راستا با routes، robots؛ آگهی‌ها بدون offers/price/VIN |
| Hydration و RTL/LTR | `node src/Clients/web/scripts/verify-ssr.mjs` | OK — صفحات RTL فارسی و LTR انگلیسی (`/en/...`)، ناوبری SPA دوزبانه (بدون Reload)، سوییچ زبان، عادی‌سازی `?lang=en` → `/en`؛ آگهی بدون fetch مجدد آگهی/خودرو؛ بدون خطای اسکریپت |
| اسکرین‌شات‌ها | `docs/poc/results/ssr-*.png` | بازبینی شد: خودرو RTL با قیمت مرجع و برچسب «تأییدنشده»، آگهی RTL، خانه RTL/LTR، کاتالوگ، درباره |
| Lighthouse موبایل | ۳ اجرا برای هر صفحه (خودرو/خانه/کاتالوگ/آگهی) | جداول بخش ۱ و ۲ |
| هم‌راستایی Sitemap | مقایسهٔ `dist/sitemap.xml`، `public/sitemap.xml` و `GET /api/v1/catalog/seo/sitemap.xml?lang=fa` | هر سه ۱۲۲ URL یکسان؛ صفر URL آگهی با شناسهٔ خودرو (`/listings/<vehicleId>`) |
| بودجهٔ حجم | `pnpm run web:size` | OK — JS ۱۶۶.۲/۳۸۰kB، CSS ۱۷.۰/۶۰kB، بزرگ‌ترین ۱۱۵.۷/۲۲۰kB |
| e2e | `playwright test` (کل، شامل `i18n.spec.ts` دوزبانه) و `e2e/listing-detail.spec.ts` | ۴۱/۴۱ قبول |
| تست‌های Backend | `dotnet test` (Unit/Architecture/Integration SEO) | ۳۷۷/۳۷۷ unit، ۸/۸ architecture، ۳/۳ `CatalogVehicleSeoApiTests` |

## ۵) محدودیت‌های شناخته‌شده و اقدام‌های بعدی

1. **چندزبانه (`/en`) — پیاده‌شده (۲۰۲۶-۱۲-۱۷):** زبان از مسیر URL تعیین می‌شود؛ فارسی در ریشه (`/`) و انگلیسی زیر `/en` (`/en/...`). هر صفحه در هر دو زبان مستقل Prerender می‌شود (۱۲۲ مسیر) و Head آن canonical/alternates صحیح (`fa`/`en`/`x-default`) دارد؛ خزندهٔ بدون JS برای هر زبان محتوای درست می‌بیند. لینک قدیمی `?lang=en` فقط کلاینتی به `/en/...` عادی‌سازی می‌شود و در sitemap/JSON-LD نیست. (پیش‌تر فقط نسخهٔ فارسی Prerender می‌شد.)
2. **صفحهٔ جزئیات آگهی (`/listings/:reference`) — رفع شد (۲۰۲۶-۱۲-۱۷):** هر ۲۹ آگهی عمومی Prerender می‌شوند و Head کامل (title/description/canonical/hreflang/OG/Twitter)، JSON-LD `Vehicle` + `BreadcrumbList` و دادهٔ Hydration دارند؛ `sitemap.xml` ایستا، `public/sitemap.xml` و Endpoint API هر سه ۱۲۲ URL یکسان برمی‌گردانند و دیگر URL اشتباه `/listings/<vehicleId>` وجود ندارد. آگهی‌های Draft/Archived در Prerender و sitemap نیستند؛ Concept هم طبق دادهٔ فعلی وجود ندارد و منطق صفحه برای آن دست‌نخورده باقی است.
3. **ایستا بودن داده:** هر تغییر کاتالوگ نیازمند Build مجدد است (در CI/CD باید Build زمان‌بندی‌شده یا Trigger روی تغییر داده + Invalidate کش CDN تعریف شود). با ۲۹ خودرو زمان Build کوتاه است؛ برای کاتالوگ بزرگ نیاز به Sitemap Index و Build افزایشی/تقسیم‌شده دارد. Endpointهای پویا (جست‌وجو، فیلترها، فهرست آگهی‌ها) همچنان Runtime و کش‌پذیر می‌مانند.
4. **Hydration تعویقی:** تعامل کاربر بلافاصله Hydration را شروع می‌کند و لینک‌های واقعی `<a>` بدون JS هم کار می‌کنند، اما در فاصلهٔ کوتاه بین LCP و بارگذاری chunk، دکمه‌های وابسته به React ممکن است نخستین کلیک را از دست بدهند؛ این Trade-off برای LCP پذیرفته شد و باید در پایش INP تولید بازبینی شود.
5. **امتیازهای A11y و Best Practices:** صفحهٔ آگهی پس از افزودن `aria-label` به بندانگشتی‌های گالری به A11y **۱.۰۰** رسید؛ خودرو/خانه/کاتالوگ همچنان A11y ۰.۹۶ دارند (کنتراست رنگ موجود) و Best Practices همهٔ صفحات ۰.۹۶ است (پاسخ ۴۰۱ `/api/v1/auth/me` برای کاربر مهمان در Console مرورگر). این یافته‌ها مستقل از SSR هستند و پیگیری جداگانه لازم دارند.
6. **اعتبارسنجی خارجی JSON-LD:** اعتبارسنجی ساختاری به‌صورت محلی در `ssr:check` انجام شد (context/type و ممنوعیت offers/VIN)؛ اجرای Rich Results Test / Schema Validator خارجی در این محیط بدون اینترنت/ابزار خارجی انجام نشد.
7. **محیط اندازه‌گیری:** اعداد Lighthouse روی میزبان محلی با GPU نرم‌افزاری و سرور پیش‌نمایش است؛ TTFB واقعی Production به CDN/میزبانی ADR-009 وابسته است و باید در Staging بازاندازه‌گیری شود. اجرای `lhci` در CI به‌روزرسانی شد ولی به‌صورت Workflow روی GitHub در این نوبت اجرا نشد.
8. **موارد خارجی تأییدنشده:** `docker compose up`، Build ایمیج‌ها در Docker محلی (Daemon در دسترس نیست)، هزینهٔ ماهانه در بودجهٔ ADR-009، Secret Manager/IaC/PITR، دادهٔ واقعی/مجوز و Legal Gate همچنان باز هستند.

## ۶) جمع‌بندی و توصیه

گزینه A همهٔ آستانه‌های قابل‌سنجش PoC را با حاشیهٔ قابل‌توجه پاس کرد (Performance ۱.۰۰، LCP ۱.۷s برای خودرو و آگهی، CLS ۰، HTML کامل بدون JS در ۱۲۲ مسیر دوزبانه). چون Output کاملاً ایستا است، هیچ Runtime دوم (Node) در Production لازم نیست و هزینهٔ نگهداری حداقلی است. محدودیت آگهی‌ها و SEO چندزبانه (`/en`) در برش‌های تکمیلی ۲۰۲۶-۱۲-۱۷ بسته شدند؛ محدودیت‌های باقی‌مانده (دادهٔ ایستا/Build خط لوله، اعتبارسنجی خارجی JSON-LD) باید در برش‌های بعدی پیگیری شوند.
