# سیستم چاپ اسناد VELORA

این سند معماری و قواعد «چاپ اسناد برند» را ثبت می‌کند: بروشور خودرو، گزارش بازرسی و سربرگ A4
در Brand Playground. خروجی چاپ از پنجرهٔ چاپ مرورگر (`Save as PDF` یا چاپگر) گرفته می‌شود و
هیچ تولیدکنندهٔ PDF سمت سرور یا کتابخانهٔ PDF در محصول وجود ندارد. قواعد کانال و دارایی‌ها در
[`usage-guide.md`](usage-guide.md)، هویت نشان در [`logo.md`](logo.md) و خلاصهٔ برند در
[`brand-book.md`](brand-book.md) ثبت شده‌اند.

## ۱) فایل‌ها و مسئولیت‌ها

| فایل | مسئولیت |
|---|---|
| `src/Clients/web/src/print/printDocument.ts` | کمکی `printDocument(sheet)` برای علامت‌گذاری هدف چاپ و پاک‌سازی پس از `afterprint` |
| `src/Clients/web/src/components/BrochureSection.tsx` | برگهٔ بروشور خودرو (`data-print-sheet="brochure"`) با سربرگ، واترمارک و فوتر چاپی |
| `src/Clients/web/src/components/InspectionReport.tsx` | گزارش بازرسی (`data-print-sheet="inspection"`) با سربرگ، واترمارک، فوتر و نشانی صفحه |
| `src/Clients/web/src/components/VehicleDetailPage.tsx` | عبور دادن `shareUrl` به گزارش بازرسی برای درج در فوتر چاپ |
| `src/Clients/web/src/components/BrandPlayground.tsx` | کیت چاپ در `/styleguide`: پیش‌نمایش A4 و دکمهٔ چاپ سربرگ نمونه (`brand-sheet`) |
| `src/Clients/web/src/styles.css` | بلوک `@page` و تنها بلوک `@media print` (جداسازی برگه، پالت کاغذ، صفحه‌بندی) |
| `src/Clients/web/public/logo-mono.svg` | لاک‌آپ تک‌رنگ سربرگ چاپی |
| `src/Clients/web/public/velora-watermark.svg` | واترمارک کم‌رنگ اسناد چاپی |
| `src/Clients/web/quality-tests/print.spec.ts` | تست رفتاری چاپ با `emulateMedia({ media: 'print' })` |
| `tools/quality/lib/print.test.mjs` | گاردهای ایستای CSS، کامپوننت‌ها، ترجمه‌ها، تست‌ها و مستندات |

## ۲) اسناد چاپی و هدف چاپ

| هدف (`PrintSheet`) | `data-print-sheet` | پیش‌فرض صفحه (`data-print-default`) | فعال‌کننده |
|---|---|---|---|
| `brochure` | `brochure` | بله، در صفحهٔ جزئیات خودرو | دکمهٔ دانلود PDF بروشور (`BrochureSection`) |
| `inspection` | `inspection` | خیر | دکمهٔ دانلود PDF گزارش بازرسی (`InspectionReport`) |
| `brand-sheet` | `brand-sheet` | بله، در `/styleguide` | دکمهٔ «چاپ نمونهٔ سربرگ» در کیت چاپ Brand Playground |

- صفحهٔ جزئیات خودرو دو برگهٔ چاپی دارد؛ `brochure` پیش‌فرض است تا `Ctrl+P` مستقیم همان برگه را
  چاپ کند. با کلیک روی دکمهٔ گزارش بازرسی، هدف به `inspection` تغییر می‌کند و فقط همان برگه
  چاپ می‌شود.
- صفحه‌هایی که هیچ `.print-sheet` ندارند در حالت چاپ دست‌نخورده می‌مانند و محتوای معمولی صفحه
  چاپ می‌شود.

### جریان `printDocument`

```ts
printDocument('brochure' | 'inspection' | 'brand-sheet');
```

1. `printDocument` مقدار `data-print-target` را روی `<html>` قرار می‌دهد.
2. `window.print()` پنجرهٔ چاپ مرورگر را باز می‌کند.
3. CSS چاپ بر اساس `html[data-print-target="…"]` فقط برگهٔ هدف را نشان می‌دهد و برگه‌های دیگر
   `.print-sheet` را با `display: none !important` پنهان می‌کند.
4. پس از بسته‌شدن پنجرهٔ چاپ (`afterprint`)، صفت `data-print-target` پاک می‌شود تا حالت چاپ
   روی تعامل‌های بعدی صفحه اثر نگذارد.
5. اگر هیچ هدفی ثبت نشده باشد (مثلاً `Ctrl+P` مستقیم)، برگهٔ دارای `data-print-default` چاپ
   می‌شود. صفحات بدون برگهٔ چاپی اصلاً وارد شاخهٔ جداسازی نمی‌شوند.

## ۳) معماری CSS چاپ

- **صفحه و حاشیه:** `@page { size: A4; margin: 14mm 12mm 16mm; }` در `styles.css` تعریف شده
  است. برگهٔ چاپی `.print-sheet` در چاپ `width: auto`، `margin: 0` و `padding: 0 2mm` دارد تا
  متن RTL به لبهٔ ناحیهٔ محتوا نچسبد. شیت چاپی A4 با رنگ کاغذ روشن مستقل از تم فعال رندر
  می‌شود.
- **یک بلوک `@media print`:** همهٔ قواعد چاپ در یک بلوک تجمیع شده‌اند تا ترتیب و اولویت با
  قواعد پراکندهٔ قبلی تداخل نکند. `color-scheme: light` و پالت کاغذ روشن روی `body` اعمال
  می‌شود.
- **جداسازی برگه:** با `body:has(.print-sheet)` شاخه‌های DOM که به برگهٔ چاپی نمی‌رسند از جریان
  چاپ حذف می‌شوند. ظرف‌های والدِ برگه نیز در چاپ به `position: static`، `display: block`،
  عرض خودکار، بدون margin/padding/سایه/ترنسفورم و با `content-visibility: visible` و
  `contain: none` بازنشانی می‌شوند تا هیچ فضای خالی یا برش از چیدمان صفحهٔ نمایش باقی نماند.
- **جلوگیری از مقادیر کهنه:** روی `.print-sheet`، والدها و فرزندان آن‌ها `transition: none
  !important` و `animation: none !important` اعمال می‌شود؛ ترنزیشن‌های صفحهٔ نمایش می‌توانند
  مقادیر `!important` را در لحظهٔ گرفتن عکس چاپ بازنویسی کنند.
- **پالت کاغذ:** توکن‌های `--paper-sheet`، `--paper-ink`، `--paper-muted`، `--paper-accent`،
  `--paper-rule`، `--print-paper` و رنگ‌های معنایی کاغذ (`--paper-success-*`،
  `--paper-warning-*`، `--paper-danger-text`) در `:root` تعریف شده‌اند. گزارش بازرسی که در
  نمایش از توکن‌های تم تیره استفاده می‌کند، در چاپ با `.inspection.print-sheet` روی همین
  پالت کاغذ و رنگ‌های AA-safe نگاشت می‌شود.
- **سربرگ، واترمارک و فوتر:** `.print-brand-head` لاک‌آپ تک‌رنگ `logo-mono.svg` را در سمت
  شروع و برچسب سند را در سمت دیگر نشان می‌دهد؛ `.print-watermark` تصویر `velora-watermark.svg`
  را با شفافیت کم پشت محتوا قرار می‌دهد؛ `.print-brand-foot` یادداشت منشأ/مرجع و نشانی
  `shareUrl` (با `dir="ltr"`) را چاپ می‌کند. این سه بخش در نمایش `display: none` هستند و فقط
  در چاپ ظاهر می‌شوند.
- **صفحه‌بندی:** عنوان‌ها `break-after: avoid` و ردیف‌های مشخصات/بازرسی/متادیتا
  `break-inside: avoid` دارند؛ تصویر بروشور در چاپ حداکثر ارتفاع `78mm` دارد.
- **کیفیت رنگ:** `print-color-adjust: exact` روی `.print-sheet` تضمین می‌کند زمینه‌ها و رنگ‌های
  برند در خروجی PDF حفظ شوند.

## ۴) کیت چاپ Brand Playground

در `/styleguide` کارت `[data-brand-print-kit]` نمونهٔ زندهٔ سربرگ A4 را نشان می‌دهد:

- پیش‌نمایش `.brand-print-sheet` با `data-print-sheet="brand-sheet"` و `data-print-default`؛
- دکمهٔ «چاپ نمونهٔ سربرگ» که `printDocument('brand-sheet')` را صدا می‌زند؛
- لاک‌آپ `logo-mono.svg` (`data-brand-print-lockup`)، واترمارک `velora-watermark.svg`، مشخصات
  کاغذ A4، حاشیهٔ `@page` (۱۴mm بالا / ۱۲mm کنار) و فوتر برند؛
- در حالت چاپ فقط همین برگه چاپ می‌شود و سربرگ کارت و سایر بخش‌های `/styleguide` پنهان
  می‌شوند.

## ۵) افزودن یک سند چاپی جدید

1. یک شناسهٔ جدید به `PrintSheet` در `printDocument.ts` اضافه کنید.
2. روی عنصر ریشهٔ سند کلاس `print-sheet`، صفت `data-print-sheet="<id>"` و در صورت نیاز
   `data-print-default` بگذارید.
3. در `styles.css` یک قاعدهٔ پنهان‌سازی برای `html[data-print-target='<id>']` اضافه کنید تا
   برگه‌های دیگر در این هدف پنهان شوند.
4. در صورت نیاز سربرگ/واترمارک/فوتر چاپی با کلاس‌های `.print-brand-*` و `.print-watermark`
   اضافه کنید و رنگ‌ها را فقط از توکن‌های `--paper-*`/`--print-paper` بگیرید.
5. تست `print.spec.ts`، گارد `print.test.mjs` و مستندات این سند/راهنمای کاربرد را به‌روز کنید.

## ۶) تست‌ها و اعتبارسنجی

- `src/Clients/web/quality-tests/print.spec.ts` (۳ تست):
  - جداسازی بروشور/گزارش بازرسی در صفحهٔ جزئیات خودرو با `emulateMedia({ media: 'print' })`،
    بررسی `data-print-target`، سربرگ/واترمارک/فوتر و نگاشت پالت کاغذ گزارش بازرسی؛
  - پیش‌نمایش و چاپ کیت Brand Playground با `logo-mono.svg` و `velora-watermark.svg`؛
  - دست‌نخورده‌ماندن صفحه‌های بدون برگهٔ چاپی در حالت چاپ.
- `tools/quality/lib/print.test.mjs` (۳ گارد ایستا): وجود `@page`/`@media print` واحد و
  جداسازی، استفاده از `printDocument` و سربرگ برند در سه سند، و هم‌گامی کلیدهای ترجمهٔ fa/en،
  تست‌ها و مستندات.
- `e2e/brochure.spec.ts`، `e2e/inspection.spec.ts` و `e2e/theme.spec.ts`: بررسی
  `data-print-target`، `data-print-sheet`، `data-print-default` و دارایی‌های چاپی.
- دستورها:
  - `pnpm --dir src/Clients/web run test:quality` (شامل `print.spec.ts` روی mock)؛
  - `pnpm run quality:test` (شامل `print.test.mjs`)؛
  - `pnpm --dir src/Clients/web run typecheck`، `lint` و `lint:css`؛
  - e2e هدفمند روی سرور mock محلی.
- **بازبینی PDF محلی:** در این دور خروجی هر سه سند با `page.pdf` (Playwright، `preferCSSPageSize`
  و `printBackground`) تولید شد و با رندر MuPDF بررسی شد: هر سه یک‌صفحهٔ A4، با متن داخل حاشیهٔ
  ۱۲mm و بدون بریدگی بودند. این بررسی دستی/محلی است و بخشی از تست خودکار مخزن نیست.

## ۷) محدودیت‌های صادقانه

- خروجی چاپ فقط از موتور چاپ مرورگر (پنجرهٔ چاپ یا `Save as PDF`) می‌آید؛ تولید PDF سمت سرور،
  امضای دیجیتال، PDF/A یا PDF-X وجود ندارد.
- اندازه‌گیری‌ها روی Chromium/Playwright و ویندوز انجام شده است؛ رفتار چاپ Firefox/Safari و
  تفاوت درایور چاپگرها تأییدنشده است.
- آماده‌سازی چاپخانه‌ای (CMYK، ICC، bleed، crop mark، تیراژ و تأیید کاغذ) انجام نشده و
  حداقل‌های چاپی همچنان «پیشنهاد عملیاتی» نیازمند تأیید چاپخانه‌اند.
- واترمارک کم‌رنگ است و ممکن است پشت تصاویر یا کارت‌های پرشده کم‌رنگ یا پوشیده شود؛ برای اسناد
  رسمی نهایی باید نمونهٔ چاپی بازبینی شود.
- اجرای CI روی HEAD فعلی تأییدنشده است؛ تست‌های چاپ به `web-quality` در گردش‌کار CI اضافه
  شده‌اند اما اجرای GitHub Actions در این محیط بررسی نشده است.

## ۸) ارجاع‌ها

- [`usage-guide.md`](usage-guide.md) — انتخاب دارایی بر اساس کانال، قواعد ایمیل و چاپ.
- [`logo.md`](logo.md) — نشان‌ها، لاک‌آپ‌ها و دارایی‌های برداری.
- [`brand-book.md`](brand-book.md) — خلاصهٔ اجرایی برند و محدوده‌های تحویل‌نشده.
- [`design-tokens.md`](design-tokens.md) — توکن‌های کاغذ چاپ.
- [`docs/engineering/frontend-quality.md`](../engineering/frontend-quality.md) — تست‌های کیفیت و CI.
