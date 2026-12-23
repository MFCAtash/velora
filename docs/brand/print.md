# سیستم چاپ اسناد VELORA

این سند معماری و قواعد «چاپ اسناد برند» را ثبت می‌کند: بروشور خودرو، گزارش بازرسی،
برچسب نمایشگاهی QR خودرو (A5)، کارت ویزیت (۸۵×۴۸ میلی‌متر)، پاکت‌نامه/سربرگ A4 و سربرگ
نمونهٔ Brand Playground. خروجی چاپ از پنجرهٔ چاپ مرورگر (`Save as PDF` یا چاپگر) گرفته می‌شود
و هیچ تولیدکنندهٔ PDF سمت سرور یا کتابخانهٔ PDF در محصول وجود ندارد. قواعد کانال و دارایی‌ها
در [`usage-guide.md`](usage-guide.md)، هویت نشان در [`logo.md`](logo.md) و خلاصهٔ برند در
[`brand-book.md`](brand-book.md) ثبت شده‌اند.

## ۱) فایل‌ها و مسئولیت‌ها

| فایل | مسئولیت |
|---|---|
| `src/Clients/web/src/print/printDocument.ts` | کمکی `printDocument(sheet)` برای علامت‌گذاری هدف چاپ و پاک‌سازی پس از `afterprint` |
| `src/Clients/web/src/components/BrochureSection.tsx` | برگهٔ بروشور خودرو (`data-print-sheet="brochure"`) با سربرگ، واترمارک و فوتر چاپی |
| `src/Clients/web/src/components/InspectionReport.tsx` | گزارش بازرسی (`data-print-sheet="inspection"`) با سربرگ، واترمارک، فوتر و نشانی صفحه |
| `src/Clients/web/src/components/print/QrCode.tsx` | تولید QR واقعی به‌صورت SVG درون‌خطی از ماتریس `qrcode-generator` (بدون سرویس خارجی) |
| `src/Clients/web/src/components/print/VehicleLabel.tsx` | برگهٔ برچسب نمایشگاهی (`vehicle-label`) و بخش «برچسب نمایشگاهی» در صفحهٔ جزئیات خودرو |
| `src/Clients/web/src/components/print/StationerySheets.tsx` | برگه‌های کارت ویزیت (`business-card`) و پاکت‌نامه/سربرگ A4 (`envelope`) با فیلدهای خالی |
| `src/Clients/web/src/components/VehicleDetailPage.tsx` | عبور دادن `shareUrl` به گزارش بازرسی و بخش برچسب نمایشگاهی؛ برچسب از دادهٔ واقعی خودرو استفاده می‌کند |
| `src/Clients/web/src/components/BrandPlayground.tsx` | کیت چاپ در `/styleguide`: سربرگ A4 (`brand-sheet`، پیش‌فرض) و کیت چاپ نمایشگاهی (`vehicle-label`، `business-card`، `envelope`) |
| `src/Clients/web/src/styles.css` | قواعد `@page` و تنها بلوک `@media print` (جداسازی برگه، پالت کاغذ، صفحه‌های نام‌دار، صفحه‌بندی) |
| `src/Clients/web/public/logo-mono.svg` | لاک‌آپ تک‌رنگ سربرگ چاپی |
| `src/Clients/web/public/velora-watermark.svg` | واترمارک کم‌رنگ اسناد چاپی |
| `src/Clients/web/quality-tests/print.spec.ts` | تست رفتاری چاپ با `emulateMedia({ media: 'print' })` |
| `tools/quality/lib/print.test.mjs` | گاردهای ایستای CSS، کامپوننت‌ها، QR، ترجمه‌ها، تست‌ها و مستندات |

## ۲) اسناد چاپی و هدف چاپ

| هدف (`PrintSheet`) | `data-print-sheet` | صفحه | پیش‌فرض صفحه (`data-print-default`) | فعال‌کننده |
|---|---|---|---|---|
| `brochure` | `brochure` | A4 | بله، در صفحهٔ جزئیات خودرو | دکمهٔ دانلود PDF بروشور (`BrochureSection`) |
| `inspection` | `inspection` | A4 | خیر | دکمهٔ دانلود PDF گزارش بازرسی (`InspectionReport`) |
| `brand-sheet` | `brand-sheet` | A4 | بله، در `/styleguide` | دکمهٔ «چاپ نمونهٔ سربرگ» در کیت چاپ Brand Playground |
| `vehicle-label` | `vehicle-label` | A5 (صفحهٔ نام‌دار `label`) | خیر | دکمهٔ «چاپ برچسب نمایشگاهی» در صفحهٔ خودرو و کیت نمایشگاهی Brand Playground |
| `business-card` | `business-card` | ۸۵×۴۸mm (صفحهٔ نام‌دار `card`) | خیر | دکمهٔ «چاپ کارت ویزیت» در کیت نمایشگاهی Brand Playground |
| `envelope` | `envelope` | A4 | خیر | دکمهٔ «چاپ پاکت‌نامه» در کیت نمایشگاهی Brand Playground |

- صفحهٔ جزئیات خودرو سه برگهٔ چاپی دارد؛ `brochure` پیش‌فرض است تا `Ctrl+P` مستقیم همان برگه را
  چاپ کند. با کلیک روی دکمهٔ گزارش بازرسی یا برچسب نمایشگاهی، هدف به `inspection` یا
  `vehicle-label` تغییر می‌کند و فقط همان برگه چاپ می‌شود.
- صفحه‌هایی که هیچ `.print-sheet` ندارند در حالت چاپ دست‌نخورده می‌مانند و محتوای معمولی صفحه
  چاپ می‌شود.

### جریان `printDocument`

```ts
printDocument(
  'brochure' | 'inspection' | 'brand-sheet' | 'vehicle-label' | 'business-card' | 'envelope'
);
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

- **صفحه‌های کاغذ:** `@page { size: A4; margin: 14mm 12mm 16mm; }` پیش‌فرض همهٔ اسناد A4 است.
  دو صفحهٔ نام‌دار نیز وجود دارد: `@page label { size: A5; margin: 10mm; }` برای برچسب
  نمایشگاهی و `@page card { size: 85mm 48mm; margin: 0; }` برای کارت ویزیت. برگهٔ چاپی
  `.print-sheet` در چاپ `width: auto`، `margin: 0` و `padding: 0 2mm` دارد تا متن RTL به لبهٔ
  ناحیهٔ محتوا نچسبد. شیت چاپی با رنگ کاغذ روشن مستقل از تم فعال رندر می‌شود.
- **انتساب صفحهٔ نام‌دار:** نام صفحه (`page: label` یا `page: card`) روی ریشهٔ سند
  (`html[data-print-target='…']`) گذاشته می‌شود، نه فقط روی برگه؛ چون در Chromium اگر نام
  صفحه تنها روی برگه باشد، صفحهٔ خودکار A4 خالی پیش از (و گاهی پس از) برگه تولید می‌شود.
  اندازه‌های چاپی برگه‌ها: برچسب `min-height: 186mm` در ناحیهٔ محتوای A5، کارت با ابعاد ثابت
  `85mm × 48mm` و `padding: 4mm` و `overflow: hidden`، پاکت‌نامه/سربرگ `min-height: 258mm`
  در A4.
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
  در چاپ ظاهر می‌شوند. برچسب نمایشگاهی، پاکت‌نامه و Brand Playground نیز از سربرگ تک‌رنگ و
  واترمارک استفاده می‌کنند؛ کارت ویزیت فقط لاک‌آپ تک‌رنگ را در سربرگ کارت دارد.
- **صفحه‌بندی:** عنوان‌ها `break-after: avoid` و ردیف‌های مشخصات/بازرسی/متادیتا/فیلدها
  `break-inside: avoid` دارند؛ تصویر بروشور در چاپ حداکثر ارتفاع `78mm` دارد.
- **کیفیت رنگ:** `print-color-adjust: exact` روی `.print-sheet` تضمین می‌کند زمینه‌ها و رنگ‌های
  برند در خروجی PDF حفظ شوند.

## ۴) کیت چاپ نمایشگاهی

### برچسب QR و مشخصات خودرو (`vehicle-label`)

- کامپوننت `VehicleLabelSheet` در `VehicleLabel.tsx` یک برگهٔ A5 با سربرگ `logo-mono.svg`،
  واترمارک `velora-watermark.svg`، عنوان خودرو، مشخصات کلیدی (قدرت، شتاب، سوخت)، قیمت و QR
  صفحهٔ خودرو است. بخش `VehicleLabelSection` در صفحهٔ جزئیات خودرو آن را با دادهٔ واقعی
  (`brochureTitle`، `brochureSpecs`، `priceText`، `priceIsReference`، `shareUrl`) نمایش
  می‌دهد و دکمهٔ چاپ آن `printDocument('vehicle-label')` را صدا می‌زند.
- **QR واقعی بدون سرویس خارجی:** `QrCode.tsx` از بستهٔ `qrcode-generator@2.0.4` (مجوز MIT،
  وابستگی runtime در `package.json`) استفاده می‌کند؛ ماتریس ماژول‌ها با سطح تصحیح خطای `M`
  و ناحیهٔ آرام ۴ ماژول ساخته و به‌صورت `<svg>` درون‌خطی با `<rect>` رندر می‌شود
  (`shape-rendering="crispEdges"`، `role="img"` و `aria-label`). هیچ فراخوانی شبکه،
  `dangerouslySetInnerHTML` یا `innerHTML` وجود ندارد. زمینهٔ QR در چاپ با
  `var(--print-paper)` و ماژول‌ها با `currentColor` (`--paper-ink`) رنگ می‌شوند.
- مقدار QR همان `shareUrl` متعارف صفحهٔ خودرو است (نشانی قابل اشتراک‌گذاری که در بروشور و
  گزارش بازرسی هم استفاده می‌شود) و نشانی آن به‌صورت متنی با `dir="ltr"` زیر QR چاپ می‌شود.

### کارت ویزیت (`business-card`)

- قالب تک‌روی ۸۵×۴۸ میلی‌متری با لاک‌آپ `logo-mono.svg`، شعار برند و سه فیلد خط‌دار خالی
  برای نام/سمت، تلفن و ایمیل/وب‌سایت. هیچ اطلاعات تماس واقعی در نمونه ساخته نشده است.
- در چاپ ابعاد ثابت `85mm × 48mm`، حاشیهٔ صفحه صفر و padding داخلی `4mm` دارد تا محتوا داخل
  ناحیهٔ امن بماند.

### پاکت‌نامه/سربرگ A4 (`envelope`)

- برگهٔ A4 با سربرگ برند، واترمارک، فیلدهای شماره نامه/تاریخ، گیرنده/نشانی/موضوع، خطوط
  نگارش متن نامه، محل امضا و مهر و فوتر برند. فیلدها خالی‌اند و برای درج دستی/تایپ طراحی
  شده‌اند؛ نشانی یا اطلاعات ساختگی ندارد.

### کیت چاپ Brand Playground (`/styleguide`)

در `/styleguide` کارت `[data-brand-print-kit]` نمونهٔ زندهٔ سربرگ A4 را نشان می‌دهد:

- پیش‌نمایش `.brand-print-sheet` با `data-print-sheet="brand-sheet"` و `data-print-default`؛
- دکمهٔ «چاپ نمونهٔ سربرگ» که `printDocument('brand-sheet')` را صدا می‌زند؛
- لاک‌آپ `logo-mono.svg` (`data-brand-print-lockup`)، واترمارک `velora-watermark.svg`، مشخصات
  کاغذ A4، حاشیهٔ `@page` (۱۴mm بالا / ۱۲mm کنار) و فوتر برند.

زیر آن، کارت `[data-brand-exhibition-kit]` سه نمونهٔ نمایشگاهی را با دکمهٔ چاپ مستقل نشان
می‌دهد:

- `[data-brand-exhibition="vehicle-label"]` با برچسب نمونهٔ A5 و QR نمونه
  (`https://velora.example/vehicles/sample-gt` — دادهٔ نمایشی، نه خودروی واقعی)؛
- `[data-brand-exhibition="business-card"]` با کارت نمونه؛
- `[data-brand-exhibition="envelope"]` با پاکت‌نامهٔ A4 نمونه.

در حالت چاپ، از هر کارت فقط برگهٔ `.print-sheet` همان هدف چاپ می‌شود و عنوان/توضیح/دکمه‌های
کیت پنهان می‌شوند.

## ۵) افزودن یک سند چاپی جدید

1. یک شناسهٔ جدید به `PrintSheet` در `printDocument.ts` اضافه کنید.
2. روی عنصر ریشهٔ سند کلاس `print-sheet`، صفت `data-print-sheet="<id>"` و در صورت نیاز
   `data-print-default` بگذارید.
3. در `styles.css` یک قاعدهٔ پنهان‌سازی برای `html[data-print-target='<id>']` اضافه کنید تا
   برگه‌های دیگر در این هدف پنهان شوند.
4. در صورت نیاز سربرگ/واترمارک/فوتر چاپی با کلاس‌های `.print-brand-*` و `.print-watermark`
   اضافه کنید و رنگ‌ها را فقط از توکن‌های `--paper-*`/`--print-paper` بگیرید.
5. برای اندازهٔ غیر A4، یک `@page` نام‌دار تعریف و نام صفحه را روی ریشهٔ `html` در حالت هدف
   چاپ اعمال کنید (نه فقط روی برگه).
6. تست `print.spec.ts`، گارد `print.test.mjs` و مستندات این سند/راهنمای کاربرد را به‌روز کنید.

## ۶) تست‌ها و اعتبارسنجی

- `src/Clients/web/quality-tests/print.spec.ts` (۵ تست):
  - جداسازی بروشور/گزارش بازرسی در صفحهٔ جزئیات خودرو با `emulateMedia({ media: 'print' })`،
    بررسی `data-print-target`، سربرگ/واترمارک/فوتر و نگاشت پالت کاغذ گزارش بازرسی؛
  - برچسب نمایشگاهی صفحهٔ خودرو: دادهٔ واقعی خودرو، `shareUrl`، QR با `role="img"` و
    بیش از ۲۰ ماژول، چاپ فقط همان برگه و پاک‌شدن هدف پس از `afterprint`؛
  - پیش‌نمایش و چاپ مستقل هر سه برگهٔ کیت نمایشگاهی در `/styleguide` و پنهان‌شدن برگه‌های
    دیگر و سربرگ کارت‌ها؛
  - پیش‌نمایش و چاپ کیت Brand Playground با `logo-mono.svg` و `velora-watermark.svg`؛
  - دست‌نخورده‌ماندن صفحه‌های بدون برگهٔ چاپی در حالت چاپ.
- `tools/quality/lib/print.test.mjs` (۳ گارد ایستا): وجود `@page`/`@page label`/`@page card` و
  `@media print` واحد و جداسازی، انتساب صفحهٔ نام‌دار به ریشهٔ `html`، استفاده از
  `printDocument` و سربرگ برند در همهٔ اسناد، QR بدون `innerHTML`/سرویس خارجی، و هم‌گامی
  کلیدهای ترجمهٔ fa/en، تست‌ها و مستندات.
- `e2e/brochure.spec.ts`، `e2e/inspection.spec.ts` و `e2e/theme.spec.ts`: بررسی
  `data-print-target`، `data-print-sheet`، `data-print-default`، دارایی‌های چاپی و کیت
  نمایشگاهی.
- دستورها:
  - `pnpm --dir src/Clients/web run test:quality` (شامل `print.spec.ts` روی mock)؛
  - `pnpm run quality:test` (شامل `print.test.mjs`)؛
  - `pnpm --dir src/Clients/web run typecheck`، `lint` و `lint:css`؛
  - e2e هدفمند روی سرور mock محلی.
- **بازبینی PDF محلی:** در این دور خروجی هر سه برگهٔ جدید با `page.pdf` (Playwright،
  `preferCSSPageSize` و `printBackground`) تولید و با رندر MuPDF بررسی شد: برچسب یک‌صفحه A5
  (۱۴۸٫۲×۲۰۹٫۹ میلی‌متر)، کارت یک‌صفحه ۸۵×۴۸ میلی‌متر و پاکت‌نامه یک‌صفحه A4 (۲۰۹٫۹×۲۹۷
  میلی‌متر). محتوای QR برچسب از تصویر رندرشده با `zxing-cpp` خوانده شد و نشانی متعارف خودرو
  (`/vehicles/bmw-m5-2026`) را برگرداند. این بررسی دستی/محلی است و بخشی از تست خودکار مخزن
  نیست. (بررسی دور قبل برای بروشور، گزارش بازرسی و سربرگ A4 نیز یک‌صفحه A4 و متن داخل حاشیه
  را نشان داده بود.)

## ۷) محدودیت‌های صادقانه

- خروجی چاپ فقط از موتور چاپ مرورگر (پنجرهٔ چاپ یا `Save as PDF`) می‌آید؛ تولید PDF سمت سرور،
  امضای دیجیتال، PDF/A یا PDF-X وجود ندارد.
- اندازه‌گیری‌ها روی Chromium/Playwright و ویندوز انجام شده است؛ پشتیبانی صفحه‌های نام‌دار
  (`@page label`/`@page card`) و رفتار چاپ Firefox/Safari و تفاوت درایور چاپگرها تأییدنشده است.
- آماده‌سازی چاپخانه‌ای (CMYK، ICC، bleed، crop mark، تیراژ و تأیید کاغذ) انجام نشده و
  حداقل‌های چاپی همچنان «پیشنهاد عملیاتی» نیازمند تأیید چاپخانه‌اند. کارت ۸۵×۴۸ میلی‌متری و
  برچسب A5 بدون bleed تولید می‌شوند؛ چاپ حرفه‌ای کارت/برچسب باید با فایل چاپخانه و ناحیهٔ امن
  بازبینی شود.
- QR برچسب یک نشانی متنی ثابت (بدون ردیابی/UTM یا محتوای پویا) است و درستی خوانایی آن در
  چاپگر واقعی و فاصله‌های مختلف اسکن تأیید نشده؛ فقط از رندر PDF محلی با `zxing-cpp` خوانده
  شد. مقصد QR به دامنه/نشانی استقرار واقعی وابسته است.
- کارت ویزیت و پاکت‌نامه قالب‌های خالی تک‌صفحه‌ای برای درج دستی/تایپ‌اند؛ اطلاعات تماس واقعی،
  لوگوی مشتری یا نشانی سازمانی در آن‌ها درج نشده و فرمت پاکت با ابعاد واقعی پاکت پستی (مثلاً
  DL/C5) تطبیق داده نشده است — سند A4 به‌عنوان سربرگ/پاکت‌نامهٔ تاشو طراحی شده است.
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
