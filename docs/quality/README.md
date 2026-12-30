# گزارش‌های کیفیت (Quality Reports)

این پوشه محل نگهداری **قالب** و **گزارش‌های واقعی** کیفیت VELORA است. هر گزارش فقط برای
همان `commit`، محیط و دستورهایی معتبر است که در خود گزارش ثبت شده‌اند؛ «طراحی‌شده» با
«پیاده‌شده»، «تست محلی»، «CI سبز» و «تأیید staging/production» یکی نیست.

## ۱. ساختار پوشه

| مسیر | کاربرد |
|---|---|
| [`quality-report-template.md`](quality-report-template.md) | قالب استاندارد گزارش؛ برای هر گزارش جدید کپی شود |
| [`reports/`](reports/) | گزارش‌های واقعی با نام‌گذاری `YYYY-MM-DD-<shortsha>-<environment>.md` |
| [`reports/2026-12-26-a468200-local.md`](reports/2026-12-26-a468200-local.md) | گزارش نمونهٔ واقعی اجرای محلی روی کد محصول `a468200` |

قالب و فیلدهای اجباری بر اساس
[`premium-web-experience-master-roadmap.md` §۸.۵](../roadmap/premium-web-experience-master-roadmap.md#۸۵-قالب-گزارش-کیفیت-quality-report)
و
[`premium-web-experience-implementation-guide.md` §۷.۳](../roadmap/premium-web-experience-implementation-guide.md)
هستند.

## ۲. فیلدهای اجباری هر گزارش

| فیلد | حداقل محتوا |
|---|---|
| `commit` | هش کامل و کوتاه commit مورد سنجش؛ اگر commitهای مستندات پس از آن آمده‌اند، صریحاً تفکیک شوند |
| `environment` | سیستم‌عامل، ابزارها/نسخه‌ها، سرویس‌های محلی (مثلاً PostgreSQL پرتابل)، و اینکه CI/staging/production بوده یا نه |
| `commands` | دستورهای واقعی اجراشده با همان پرچم‌ها/متغیرهای محیطی مؤثر |
| `results` | خروجی، تعداد موفق/ناموفق/ردشده، مدت در صورت ثبت، آستانه‌ها و مقایسه با آن‌ها |
| `limitations` | چیزهایی که اجرا نشد یا در دسترس نبود (Docker/WSL، S3 واقعی، SMTP، CI، e2e، مرورگر/دستگاه، staging و…) |
| `artifacts` | مسیر/لینک فایل‌های شاهد پایدار در repo (تست، بیس‌لاین، snapshot، سند) و توضیح دربارهٔ خروجی‌های خام کامیت‌نشده |
| `decisions` | انحراف/استثنا با ADR، مالک و تاریخ بازبینی؛ در نبود استثنا صریحاً «بدون استثنا/بدون کاهش آستانه» |

## ۳. قواعد صداقت و نگارش

- هر ادعا فقط برای همان `commit`/محیط/سناریو نوشته می‌شود؛ نتیجهٔ CI قدیمی به `HEAD` جدید
  نسبت داده نمی‌شود. آخرین CI سبز مستندشده `c5f12d2` (run `48981884915`) است و `e2e` هرگز
  روی GitHub اجرا نشده است.
- «موفق»، «ناموفق»، «ردشده» و «اجرا نشده» جدا ثبت می‌شوند؛ ردیف اجرانشده نباید در جمع
  موفق‌ها بیاید.
- آستانه‌ها (JS ≤۳۸۰KiB gzip، CSS ≤۶۰KiB gzip، بزرگ‌ترین asset ≤۲۲۰KiB، axe صفر
  serious/critical، پوشش و Lighthouse) هرگز در گزارش کاهش نمی‌یابند؛ هر انحراف باید ADR/مالک/
  تاریخ بازبینی داشته باشد.
- در گزارش هیچ راز، توکن، رمز، PII، VIN یا خروجی خام حجیم/نشت‌دار کامیت نمی‌شود؛ به مسیر
  فایل‌های شاهد در repo یا artifact محلی (با ذکر کامیت‌نشده بودن) ارجاع داده می‌شود.
- ادعای CI/staging/production/cloud/PSP/Legal/KPI فقط با لینک اجرای واقعی همان commit/محیط
  و مالک تأیید مجاز است؛ در غیر این صورت «تأییدنشده» یا «مسدود» ثبت می‌شود.
- گزارش‌های گذشته بازنویسی نمی‌شوند؛ اصلاح فقط با یادداشت اصلاحیه و تاریخ در همان فایل یا
  گزارش جدید انجام می‌شود.
- فایل‌ها UTF-8 بدون BOM و با خط‌پایان LF نگهداری می‌شوند و پیش از commit باید
  `pnpm link-check` و `git diff --check` تمیز باشند.

## ۴. فهرست گزارش‌ها

| گزارش | Commit مبنای محصول | محیط | تاریخ | وضعیت کلی | محدودیت کلیدی |
|---|---|---|---|---|---|
| [`2026-12-26-a468200-local.md`](reports/2026-12-26-a468200-local.md) | `a468200` | محلی — Windows + PostgreSQL 17 پرتابل | ۲۰۲۶-۱۲-۲۶ | قبول محلی با محدودیت‌های ثبت‌شده | بدون CI/staging، بدون Docker/S3 واقعی، بدون Lighthouse/k6/e2e در این دور |
| [`2026-12-27-d03fbd6-local.md`](reports/2026-12-27-d03fbd6-local.md) | `d03fbd6` | محلی — Windows + PostgreSQL پرتابل ۱۷.۱۲ | ۲۰۲۶-۱۲-۲۷ | قبول محلی با محدودیت‌های ثبت‌شده (سخت‌سازی فاز ۲ امنیتی) | CI روی این commit تأییدنشده؛ بدون staging/Docker/S3 واقعی/Lighthouse/k6/e2e در این دور |
| [`2026-12-27-dccbff0-local.md`](reports/2026-12-27-dccbff0-local.md) | `dccbff0` | محلی — Windows + PostgreSQL پرتابل ۱۷.۱۲ | ۲۰۲۶-۱۲-۲۷ | قبول محلی با محدودیت‌های ثبت‌شده (بستهٔ D1/D2/D3/P1/P2/C1/C3) | CI روی این commit تأییدنشده؛ بدون staging/Docker/S3 واقعی/Lighthouse/k6/e2e کامل در این دور؛ گیت پرچم Content در UI است |
| [`2026-12-27-0216e69-local.md`](reports/2026-12-27-0216e69-local.md) | `0216e69` | محلی — Windows + Chrome 159 + Lighthouse 13.6.0 + LHCI 0.16.1 + PostgreSQL پرتابل ۱۷.۱۲ | ۲۰۲۶-۱۲-۲۷ | قبول محلی با محدودیت‌های ثبت‌شده (فاز Lighthouse محلی و اصلاح پوسته/هیدریشن) | Lighthouse محلی ۲۸/۲۸ PASS (۷ مسیر × fa/en × mobile/desktop)؛ CI روی این commit تأییدنشده؛ بدون staging/هاست واقعی/Docker/S3 واقعی/k6/e2e کامل در این دور؛ BP=96 به‌خاطر ۴۰۱ عمدی `/api/v1/auth/me` |
| [`2026-12-27-566075f-local.md`](reports/2026-12-27-566075f-local.md) | `566075f` | محلی — Windows + Node.js v24.21.0 + pnpm 9.12.0 + Playwright 1.65.2/Chromium | ۲۰۲۶-۱۲-۲۷ | قبول محلی با محدودیت‌های ثبت‌شده (تکمیل Quality Suite و آماده‌سازی CI) | مجموعهٔ CI-مانند ۴۵۱/۴۵۱ محلی (۱۴٫۷m)؛ Quality کامل ۴۸۵/۴۸۵؛ reporter/آرتیفکت CI محلی تأیید شد؛ CI روی GitHub بدون push تأییدنشده؛ بیس‌لاین Visual فقط Windows/Chromium؛ بدون staging/Docker/S3 واقعی/k6/e2e/re-run coverage/OpenAPI در این دور |
| [`2026-12-29-f6a-local.md`](reports/2026-12-29-f6a-local.md) | `2a4428c` + commit فرانت‌اند F6A | محلی — Windows + Node.js v24.21.0 + pnpm 9.12.0 + Playwright 1.65.2/Chromium + PostgreSQL پرتابل ۱۷.۱۲ | ۲۰۲۶-۱۲-۲۹ | قبول محلی با محدودیت‌های ثبت‌شده (F6A: TCO/مقایسه/گذرنامهٔ شواهد) | Quality کامل ۴۹۵/۴۹۵؛ decision-tools ۷/۷؛ بک‌اند unit ۲۰/۲۰ و integration هدفمند ۵/۵؛ UI فعلاً محاسبهٔ محلی دارد و endpointها را مصرف نمی‌کند؛ دادهٔ قیمت/انرژی واقعی کامل نیست؛ CI/Lighthouse/k6/Storybook/PWA در این دور اجرا نشد |
| [`2026-12-29-3b53f71-local.md`](reports/2026-12-29-3b53f71-local.md) | `3b53f71` | محلی — Windows + Node.js v24.21.0 + pnpm 9.12.0 + Playwright 1.65.2/Chromium + MSW | ۲۰۲۶-۱۲-۲۹ | قبول محلی با محدودیت‌های ثبت‌شده (F3 پنل مدیریت محتوای کارکنان) | Quality کامل ۵۰۲/۵۰۲؛ admin-content ۷/۷؛ تست با MSW و قرارداد آینه‌ای endpointهای واقعی، نه API زنده در این دور؛ بدون CI/staging/Lighthouse/k6/Storybook/PWA؛ دلیل رد ساخت‌یافته/retention نسخه‌ها/تأیید چندمرورگری باقی است |
| [`2026-12-29-e71c8a6-local.md`](reports/2026-12-29-e71c8a6-local.md) | `e71c8a6` | محلی — Windows + .NET SDK 10.0.101 + Node.js v24.21.0 + pnpm 9.12.0 + Playwright/Chromium + MSW | ۲۰۲۶-۱۲-۲۹ | قبول محلی با محدودیت‌های ثبت‌شده (I-13 جست‌وجوی ساخت‌یافته‌ی فارسی) | unit ۶۶۷/۶۶۷، architecture ۱۵/۱۵، structured-search+search-command ۲۰/۲۰، route-a11y خانه ۱۴/۱۴، quality:test ۷۰/۷۰؛ UI با MSW نه API واقعی؛ PostgreSQL محلی `28P01`؛ OpenAPI/CI/staging/Lighthouse/k6/Storybook/PWA/web:quality کامل اجرا نشد |
| [`2026-12-29-9d40198-local.md`](reports/2026-12-29-9d40198-local.md) | `9d40198` + تست‌های `ee1cb39` | محلی — Windows + .NET SDK 10.0.101 + Node.js v24.21.0 + pnpm 9.12.0 + Playwright/Chromium + MSW + PostgreSQL پرتابل ۱۷.۱۲ | ۲۰۲۶-۱۲-۲۹ | قبول محلی با محدودیت‌های ثبت‌شده (پیش‌نویس سرور فرم‌ها، Privacy Center، integration واقعی) | Quality کامل ۵۴۷/۵۴۷؛ forms ۱۹/۱۹؛ integration PG واقعی `SellerSubmission` ۳/۳ و Catalog/Platform ۹/۹؛ OpenAPI ۱۴۹ path/۱۶۲ schema؛ e2e قدیمی ۳۶/۶۵؛ CI/staging/Lighthouse/k6/ZAP/Storybook/PWA/visual اجرا نشد |
| [`2026-12-29-e1513a8-local.md`](reports/2026-12-29-e1513a8-local.md) | `e1513a8` | محلی — Windows + Node.js v24.21.0 + pnpm 9.12.0 + Playwright/Chromium + MSW | ۲۰۲۶-۱۲-۲۹ | قبول محلی با محدودیت‌های ثبت‌شده (پیش‌فرض calm و density spacious) | experience ۱۴/۱۴؛ identity+view-transition ۱۱/۱۱؛ palette-guard ۵/۵؛ typecheck/lint/lint:css/build/size/lint:i18n/lint:forbidden سبز؛ Quality کامل/CI/staging/Lighthouse/k6/Storybook/PWA در این دور اجرا نشد |
| [`2026-12-29-de55603-local.md`](reports/2026-12-29-de55603-local.md) | `de55603` | محلی — Windows + .NET SDK 10.0.101 + Node.js v24.21.0 + pnpm 9.12.0 + Playwright/Chromium + MSW + PostgreSQL پرتابل ۱۷.۱۲ | ۲۰۲۶-۱۲-۲۹ | قبول محلی با محدودیت‌های ثبت‌شده (اعلان فروشنده Commerce، درگاه S3 عکس، رفع drift تست‌ها) | unit ۶۷۲/۶۷۲؛ architecture ۱۵/۱۵؛ integration هدفمند ۵/۵ (SellerSubmission ۳/۳ + offline-pack ۱/۱ + deferred outbox ۱/۱)؛ seller.spec ۷/۷؛ openapi ۱۵۲ path/۱۶۳ schema؛ CI/staging/S3 واقعی/Quality کامل/اجرای کامل integration در این دور تأییدنشده |
| [`2026-12-30-224e7bf-local.md`](reports/2026-12-30-224e7bf-local.md) | `224e7bf` | محلی — Windows + .NET SDK 10.0.101 + Node.js v24.21.0 + pnpm 9.12.0 + Playwright/Chromium + MSW + PostgreSQL پرتابل ۱۷.۱۲ | ۲۰۲۶-۱۲-۳۰ | قبول محلی با محدودیت‌های ثبت‌شده (نبض بازار عمومی k=10 + صداقت کنسول ادمین) | unit ۶۷۹/۶۷۹؛ architecture ۱۵/۱۵؛ CatalogDecisionApiTests ۷/۷ روی PostgreSQL؛ market-pulse ۷/۷ + content-flags ۸/۸ + admin-console ۲/۲ + contrast ۳/۳ + route-a11y ۳۳۶/۳۳۶؛ openapi ۱۵۳ path/۱۶۵ schema؛ CI/staging/Lighthouse/k6/ZAP/Quality کامل/نمای staff نبض بازار/تاریخچهٔ واقعی قیمت/مرورگرهای غیر Chromium در این دور تأییدنشده |
| [`2026-12-30-0a73743-local.md`](reports/2026-12-30-0a73743-local.md) | `0a73743` | محلی — Windows + .NET SDK 10.0.101 + Node.js v24.21.0 + pnpm 9.12.0 + Playwright/Chromium + MSW + PostgreSQL پرتابل ۱۷.۱۲ + API زندهٔ محلی | ۲۰۲۶-۱۲-۳۰ | قبول محلی با محدودیت‌های ثبت‌شده (نمای تجمیعی staff نبض بازار، رفع گیت‌های CI/Quality و race تست فروشنده، e2e زنده) | unit ۶۷۹/۶۷۹؛ architecture ۱۵/۱۵؛ CatalogDecisionApiTests ۷/۷؛ integration کامل ۱۶۹/۱۷۰ + rerun مستقل خطای گذرای transport ۱/۱ PASS؛ Quality کامل ۵۶۲/۵۶۲ (۳٫۲m)؛ market-pulse ۱۰/۱۰؛ seller ۷/۷؛ e2e زنده ۶۵/۶۵؛ quality:test ۷۰/۷۰؛ openapi ۱۵۴ path/۱۶۵ schema؛ CI/staging/Lighthouse/k6/ZAP/Storybook/PWA/مرورگرهای غیر Chromium/تاریخچهٔ واقعی قیمت تأییدنشده |

## ۵. پیوندهای مرتبط

- [`docs/roadmap/premium-web-experience-master-roadmap.md`](../roadmap/premium-web-experience-master-roadmap.md) — §۸.۵ قالب و قواعد صداقت
- [`docs/roadmap/premium-web-experience-implementation-guide.md`](../roadmap/premium-web-experience-implementation-guide.md) — §۷.۲ بودجه‌ها و §۷.۳ قالب
- [`docs/roadmap/reality-matrix.md`](../roadmap/reality-matrix.md) — ماتریس واقعیت ۱۲۷ قابلیت و ۲۰ ایده
- [`docs/engineering/frontend-quality.md`](../engineering/frontend-quality.md) — ابزارهای کیفیت فرانت‌اند و محدودیت‌ها
- [`docs/security/quality-gates.md`](../security/quality-gates.md) — گیت‌های پوشش، هدرها و DAST-lite
- [`docs/adr/README.md`](../adr/README.md) — ADRهای حاکمیتی از جمله ADR-033 تا ADR-039
