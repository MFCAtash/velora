# راهنمای کاربرد دارایی‌های برند در محصول، چاپ و ایمیل

این سند پاسخ عملی «کدام دارایی برند، در کدام کانال و با چه محدودیتی؟» است. منبع یگانهٔ حقیقت
دارایی‌ها `src/Clients/web/public/` و اسکریپت بازتولید `pnpm web:brand`
(`src/Clients/web/scripts/generate-brand-assets.mjs`) است؛ قواعد هویت در
[`logo.md`](logo.md) و [`brand-book.md`](brand-book.md) ثبت شده‌اند. قالب ایمیل تراکنشی نیز در
`src/Modules/Identity/Velora.Identity.Infrastructure/EmailTemplates.cs` پیاده‌سازی شده است.
سیستم چاپ اسناد (بروشور خودرو، گزارش بازرسی و سربرگ A4) نیز با `printDocument` و برگه‌های
`.print-sheet` پیاده‌سازی شده و جزئیات فنی آن در [`print.md`](print.md) ثبت شده است.

![هدر ایمیل VELORA](../../src/Clients/web/public/email-header.png)

## ۱) انتخاب دارایی بر اساس کانال

| کانال | دارایی / کامپوننت | مسیر | قاعدهٔ کاربرد |
|---|---|---|---|
| هدر محصول (وب) | `BrandMark` (A — Aurelia V) | `src/Clients/web/src/components/BrandMark.tsx` | نشان تعاملی کنار نام برند؛ حداقل ۳۰px؛ در `prefers-reduced-motion` و موبایل ساکن می‌شود |
| صفحهٔ درباره ما | `BrandEmblem` (B — Prism Emblem) | `AboutPage.tsx` | نشان برنامه/مهر با حلقهٔ رنگ‌تاب؛ جایگزین نشان اصلی هدر نمی‌شود |
| تب مرورگر | `favicon.svg` تطبیقی + `favicon-light.svg` / `favicon-dark.svg` | `public/` و `index.html` | B ساده‌شده برای خوانایی در ۱۶–۳۲px؛ نسخهٔ تطبیقی با `prefers-color-scheme` و دو لینک `media` پشتیبان |
| نصب PWA | `icon-192.png`، `icon-512.png` | `public/manifest.webmanifest` | B با زمینهٔ تیره؛ `purpose: any` |
| آیکن maskable | `maskable-512.png` | `public/manifest.webmanifest` | زمینهٔ کامل و نشان کوچک‌تر (۵۶٪) تا در ناحیهٔ امن برش سیستم‌عامل نماند |
| Apple touch icon | `apple-touch-icon.png` | `public/` و `index.html` | ۱۸۰×۱۸۰، گوشه‌های پر (بدون شفافیت) |
| Open Graph / شبکه‌های اجتماعی | `og-image.png` | `public/`، `index.html`، `src/ssr/seo.ts` | ۱۲۰۰×۶۳۰؛ فقط برای پیش‌نمایش وب/اجتماعی، نه چاپ |
| آواتار، مهر برنامه و PDF | مونوگرام: `monogram.svg`، `monogram-512.png` | `public/` | حلقهٔ رنگ‌تاب + V طلایی؛ برای فضای مربعی کوچک |
| سربرگ، پوستر، کاور و وب | `logo-horizontal.svg` | `public/` | A + `VELORA` + «ولورا» + شعار روی کاشی تیره؛ حداقل عرض پیشنهادی ۱۸۰px |
| پوستر/کاور عمودی | `logo-vertical.svg` | `public/` | نسخهٔ عمودی همان خانواده |
| چاپ تک‌رنگ، مهر، فکس و اسناد | `logo-mono.svg` یا `<BrandMark mono />` | `public/` | فقط `currentColor`/مشکی تأییدشده؛ بدون گرادیان و هاله |
| واترمارک PDF/چاپ | `velora-watermark.svg` | `public/` | تک‌رنگ طلایی تیره (`#8E6B22`) برای اسناد و بروشور |
| اسناد چاپی A4 (بروشور، بازرسی، سربرگ) | `.print-sheet` + `printDocument()` | `src/print/printDocument.ts`، `BrochureSection.tsx`، `InspectionReport.tsx`، `BrandPlayground.tsx` | فقط برگهٔ هدف با `data-print-target` چاپ می‌شود؛ سربرگ تک‌رنگ، واترمارک کم‌رنگ و پالت کاغذ روشن مستقل از تم |
| هدر ایمیل تراکنشی | `email-header.png` (از طریق `EmailTemplates`) | `public/` + `EmailTemplates.cs` | ۱۲۰۰×۳۰۰ (نمایش ۶۰۰×۱۵۰ روی رتینا)؛ از `PublicBaseUrl` مطلق بارگذاری می‌شود |
| کمپین/تصویرسازی | `BrandRibbon` (C — Aurora Ribbon) | `BrandMark.tsx` + `/styleguide` | فقط آلترناتیو کمپین؛ هرگز جایگزین نشان اصلی نمی‌شود |
| گالری/آزمایش | `BrandAperture` (D)، `BrandVelocity` (E) | `BrandMark.tsx` + `/styleguide` | فقط مقایسه و آزمایش؛ در محصول عمومی استفاده نمی‌شوند |

## ۲) اندازه، فضای امن و زمینه

- **حداقل اندازه در رابط:** نشان اصلی حداقل **۳۰px**؛ فاوآیکن از B ساده‌شده استفاده می‌کند
  تا در ۱۶px خوانا بماند. لاک‌آپ افقی برای خوانایی واردمارک فارسی/لاتین **حداقل ۱۸۰px** عرض
  پیشنهاد می‌شود.
- **فضای امن:** حداقل **¼ عرض نشان** در همهٔ طرف‌ها خالی بماند؛ متن، کادر یا لبهٔ تصویر وارد
  این ناحیه نشود.
- **چاپ:** حداقل‌های چاپی (مثلاً مهر حداقل ۱۵mm و لاک‌آپ تک‌رنگ حداقل ۳۵mm عرض) **پیشنهاد
  عملیاتی** هستند و پیش از تولید انبوه باید با چاپخانه و قالب نهایی تأیید شوند؛ استاندارد چاپی
  رسمی هنوز تأیید نشده است.
- **زمینه‌های روشن:** برای فاوآیکن از `favicon-light.svg` (یا `favicon.svg` تطبیقی)، برای
  لاک‌آپ از کاشی تیرهٔ داخلی `logo-horizontal.svg`/`logo-vertical.svg` یا نسخهٔ `mono` با رنگ
  تأییدشده استفاده کنید. کاشی تیرهٔ لوگو حتی در تم‌های روشن محصول حفظ می‌شود.
- **زمینه‌های تیره:** `favicon-dark.svg` یا نسخهٔ تطبیقی؛ لاک‌آپ‌های تیره بدون تغییر رنگ.
- **رنگ‌ها:** پالت نشان ثابت است (`--brand-*`: طلایی `#C8A24A`، طلایی روشن `#F6E7BB`،
  اُبسیدیان `#0B0E14`، پرتو آبی `#8ED4FF`، حلقهٔ رنگ‌تاب `#6FC3FF`/`#C9A0FF`/`#6FD9BC`).
  رنگ‌های معنایی تم (`--gold`, `--surface`, …) فقط برای رابط کاربری‌اند و نباید جای رنگ‌های
  نشان را در دارایی‌های برند بگیرند.

### نبایدها (Don't)

- کشیده یا فشرده کردن نشان، چرخش دائمی، یا افزودن سایه/هالهٔ دلخواه بیرون از کلاس‌های برند.
- تغییر رنگ نشان، گرادیان یا واردمارک‌ها؛ استفاده از لاک‌آپ رنگی روی عکس شلوغ بدون کاشی تیره.
- استفاده از `og-image.png` یا هدر ایمیل در چاپ؛ استفاده از `logo-mono.svg` برای فاوآیکن رنگی.
- بریدن فضای امن، گذاشتن متن روی نشان، یا جایگزین کردن A با C/D/E در هویت اصلی.
- استفاده از واردمارک بدون `lang="fa"`/`dir="rtl"` در HTML (کامپوننت `BrandLockup` این را
  رعایت می‌کند).

## ۳) محصول (وب، PWA و دسترس‌پذیری)

- نشان‌ها تزئینی‌اند (`aria-hidden="true"`, `focusable="false"`) و نام دسترس‌پذیر از لینک یا
  عنوان اطراف می‌آید؛ در `Header.tsx` لینک برند `aria-label` دارد.
- `prefers-reduced-motion: reduce` و نمای موبایل (`max-width: 720px`) حرکت‌های نشان را متوقف
  می‌کنند؛ حرکت (tilt/هاله/تیغه‌ها) هرگز حامل اطلاعات ضروری نیست.
- آیکن‌های نصب در `manifest.webmanifest` فهرست شده‌اند و فایل‌هایشان در `public/` وجود دارد؛
  ثبت نهایی روی HTTPS/دامنهٔ production و مرورگرهای غیر Chromium تأیید نشده است.
- Service Worker تولیدی فقط پوستهٔ برنامه را پیش‌کش می‌کند و هیچ پاسخ API یا دادهٔ کاربر را ذخیره
  نمی‌کند؛ `mockServiceWorker.js` توسعه پیش‌کش نمی‌شود.

## ۴) قالب ایمیل تراکنشی

قالب HTML در `EmailTemplates.cs` برای دو ایمیل ساخته می‌شود:

- **تأیید ایمیل:** `EmailTemplates.Verification(link, publicBaseUrl)`
- **بازیابی رمز عبور:** `EmailTemplates.PasswordReset(link, publicBaseUrl)`

`IdentityEmailNotifier` نشانی `Email:PublicBaseUrl` را به قالب می‌دهد. ساختار قالب:

- **هدر برند:** `email-header.png` با ابعاد ۱۲۰۰×۳۰۰ (نمایش ۶۰۰×۱۵۰، `width="600"
  height="150"`, `height:auto`) از نشانی مطلق `PublicBaseUrl/email-header.png`. اگر
  `PublicBaseUrl` مطلق HTTP(S) نباشد، مبدأ لینک ایمیل استفاده می‌شود؛ اگر هیچ‌کدام مطلق نباشد
  تصویر حذف و واردمارک متنی `VELORA` نمایش داده می‌شود (`BuildHeaderImageUrl`).
- **متن جایگزین:** `alt="VELORA - Premium Automotive"` تا در کلاینت‌هایی که تصویر را مسدود
  می‌کنند، هویت برند از دست نرود؛ دکمهٔ CTA و لینک متنی همیشه در دسترس‌اند.
- **Preheader:** متن کوتاه پنهان برای پیش‌نمایش صندوق ورودی، متمایز برای تأیید ایمیل و بازیابی
  رمز.
- **ساختار سازگار با کلاینت‌های ایمیل:** جدول‌های `role="presentation"`، استایل درون‌خطی،
  `lang="fa" dir="rtl"` برای بخش فارسی و `dir="ltr"` برای بخش انگلیسی، `meta color-scheme:
  dark`، بدون اسکریپت یا CSS خارجی.
- **رنگ‌های ثابت ایمیل و کنتراست AA:** پس‌زمینهٔ صفحه `#0B0E14`، کارت `#141821`، کادر
  `#2A3140`، عنوان `#F6F3EA` (۱۶٫۰۱:۱ روی کارت)، متن `#D5D0C6` (۱۱٫۵۶:۱)، متن کم‌رنگ
  `#A8B0BD` (۸٫۱۳:۱)، لینک طلایی `#D8BC7E` (۹٫۶۵:۱)، دکمه `#C8A24A` با متن `#0B0E14`
  (۸٫۰۲:۱) و فوتر `#8C95A5` روی پس‌زمینهٔ صفحه (۶٫۴۰:۱). این رنگ‌ها عمداً از پالت ثابت برند
  می‌آیند و از ۳۵ تم محصول مستقل‌اند.
- **امنیت محتوا:** تنها محتوای پویا لینک یک‌بارمصرف است؛ همهٔ مقادیر با `WebUtility.HtmlEncode`
  کدگذاری می‌شوند، هیچ متن کاربر یا توکن خامی در HTML درج نمی‌شود، و `TextBody` نسخهٔ متنی
  جایگزین (`multipart/alternative`) است.
- **اعتبارسنجی:** قالب زیر سقف `EmailMessageRules.MaxHtmlBodyLength` است و با
  `EmailMessageRules.Validate` بررسی می‌شود؛ تست‌های واحد در
  `tests/Velora.UnitTests/Identity/EmailDeliveryTests.cs` هدر، preheader، جایگزینی متن، کدگذاری
  لینک و fallback را پوشش می‌دهند.

### محدودیت‌های صادقانهٔ ایمیل

- ارسال واقعی از طریق SMTP/Mailpit و رندر دستی در Gmail/Outlook/Apple Mail در این محیط اجرا نشده
  است (Docker/Mailpit در دسترس نبود)؛ تنها ساخت قالب، اعتبارسنجی و صف ایمیل با تست واحد بررسی
  شده‌اند.
- برخی کلاینت‌ها تصاویر را به‌صورت پیش‌فرض مسدود می‌کنند؛ به همین دلیل هدر صرفاً تقویت برند است و
  هیچ اطلاعات ضروری (لینک یا کد) فقط داخل تصویر قرار نمی‌گیرد.
- هدر از دامنهٔ `PublicBaseUrl` بارگذاری می‌شود؛ باید روی HTTPS عمومی و بدون احراز هویت قابل
  دسترسی باشد. تغییر دامنه/پروکسی تصویر باید در استقرار واقعی بررسی شود.

## ۵) سیستم چاپ اسناد و کیت چاپ برند

سیستم چاپ، سه سند A4 را از طریق پنجرهٔ چاپ مرورگر (`Save as PDF` یا چاپگر) و بدون تولیدکنندهٔ
PDF سمت سرور چاپ می‌کند: بروشور خودرو (`data-print-sheet="brochure"`)، گزارش بازرسی
(`data-print-sheet="inspection"`) و سربرگ نمونهٔ Brand Playground
(`data-print-sheet="brand-sheet"`). جزئیات فنی و معماری CSS در [`print.md`](print.md) است.

- **هدف چاپ و جداسازی:** `printDocument('brochure' | 'inspection' | 'brand-sheet')`
  (`src/Clients/web/src/print/printDocument.ts`) پیش از `window.print()` صفت
  `data-print-target` را روی `<html>` می‌گذارد و پس از `afterprint` پاک می‌کند. برگهٔ دارای
  `data-print-default` (بروشور در صفحهٔ خودرو، سربرگ در `/styleguide`) با `Ctrl+P` مستقیم چاپ
  می‌شود. در چاپ، فقط برگهٔ هدف نمایش داده می‌شود، شاخه‌های غیرمرتبط DOM و ناوبری/هدر سایت پنهان
  می‌شوند و ظرف‌های والد از چیدمان صفحهٔ نمایش پاک‌سازی می‌شوند؛ صفحه‌های بدون برگهٔ چاپی
  دست‌نخورده می‌مانند.
- **صفحهٔ A4 و حاشیه:** قاعدهٔ `@page { size: A4; margin: 14mm 12mm 16mm; }` در `styles.css`
  تعریف شده و ۲mm padding داخلی برگه از چسبیدن متن RTL به لبهٔ محتوا جلوگیری می‌کند. تنها یک
  بلوک `@media print` وجود دارد که `color-scheme: light`، پالت کاغذ روشن، حذف ترنزیشن/انیمیشن،
  `content-visibility: visible` و `print-color-adjust: exact` را اعمال می‌کند.
- **سربرگ، واترمارک و فوتر:** سربرگ چاپی از لاک‌آپ تک‌رنگ `logo-mono.svg` با برچسب نوع سند
  استفاده می‌کند؛ واترمارک `velora-watermark.svg` با شفافیت کم پشت محتوا قرار می‌گیرد؛ فوتر
  یادداشت منشأ/مرجع و نشانی صفحهٔ خودرو (`shareUrl` با `dir="ltr"`) را نشان می‌دهد. این سه بخش
  در نمایش صفحه پنهان‌اند و فقط در چاپ ظاهر می‌شوند.
- **پالت کاغذ مستقل از تم:** توکن‌های `--paper-sheet`، `--paper-ink`، `--paper-muted`،
  `--paper-accent`، `--paper-rule`، `--print-paper` و رنگ‌های معنایی کاغذ
  (`--paper-success-*`، `--paper-warning-*`، `--paper-danger-text`) در `:root` تعریف شده‌اند.
  گزارش بازرسی که در نمایش از تم فعال (از جمله تم‌های تیره) استفاده می‌کند، در چاپ با
  `.inspection.print-sheet` روی همین پالت روشن و رنگ‌های AA-safe نگاشت می‌شود.
- **صفحه‌بندی:** عنوان‌ها `break-after: avoid` و ردیف‌های مشخصات/بازرسی/متادیتا
  `break-inside: avoid` دارند؛ تصویر بروشور حداکثر `78mm` ارتفاع در چاپ دارد.
- **کیت چاپ Brand Playground:** در `/styleguide` کارت `[data-brand-print-kit]` پیش‌نمایش زندهٔ
  سربرگ A4 (`.brand-print-sheet` با `data-print-default`)، دکمهٔ چاپ، لاک‌آپ
  `logo-mono.svg`، واترمارک `velora-watermark.svg`، مشخصات کاغذ/حاشیه و فوتر برند را نشان
  می‌دهد.
- **تست‌ها:** `quality-tests/print.spec.ts` با `emulateMedia({ media: 'print' })` جداسازی
  بروشور/بازرسی، کیت Brand Playground و دست‌نخورده‌ماندن صفحه‌های بدون برگه را می‌سنجد؛
  `tools/quality/lib/print.test.mjs` قواعد CSS، کامپوننت‌ها، ترجمه‌ها و مستندات را گارد می‌کند.
  تست‌های `e2e/brochure.spec.ts`، `e2e/inspection.spec.ts` و `e2e/theme.spec.ts` نیز
  `data-print-target`/`data-print-sheet` و دارایی‌های چاپی را بررسی می‌کنند.

### محدودیت‌های صادقانهٔ چاپ

- خروجی فقط از موتور چاپ مرورگر (پنجرهٔ چاپ یا `Save as PDF`) می‌آید؛ تولید PDF سمت سرور،
  امضای دیجیتال و PDF/A یا PDF-X وجود ندارد. بازبینی محلی این دور با `page.pdf` و رندر MuPDF
  نشان داد هر سه سند یک‌صفحهٔ A4 و متن‌ها داخل حاشیهٔ ۱۲mm هستند، اما این بررسی دستی است و
  بخشی از تست خودکار نیست.
- رفتار چاپ Firefox/Safari و درایور چاپگرهای واقعی تأییدنشده است؛ اندازه‌گیری‌ها روی
  Chromium/Playwright و ویندوز انجام شده‌اند.
- آماده‌سازی چاپخانه‌ای (CMYK، ICC، bleed، crop mark، تیراژ و تأیید کاغذ) انجام نشده و
  حداقل‌های چاپی همچنان پیشنهاد عملیاتی نیازمند تأیید چاپخانه‌اند.
- واترمارک کم‌رنگ ممکن است پشت تصویر یا کارت‌های پرشده کم‌رنگ/پوشیده شود؛ نمونهٔ چاپی نهایی
  باید بازبینی شود.

## ۶) Brand Playground و بازبینی زنده

مسیر داخلی `/styleguide` (کامپوننت `BrandPlayground.tsx`) مرجع بازبینی زنده است:

1. **مقایسهٔ کانسپت‌های A–E:** هر پنج نشان کنار هم با ایده و وضعیت کاربرد.
2. **لاک‌آپ‌ها:** افقی، عمودی و تک‌رنگ با واردمارک لاتین و فارسی (`BrandLockup`).
3. **گالری دارایی‌ها:** `favicon-light.svg`، `favicon-dark.svg`، مونوگرام `monogram.svg`،
   `logo-horizontal.svg` و `logo-mono.svg` با نقش هر کدام.
4. **پیش‌نمایش هدر ایمیل:** `email-header.png` با توضیح بارگذاری از `PublicBaseUrl` و متن
   جایگزین.
5. **کیت چاپ و سربرگ:** پیش‌نمایش A4 با لاک‌آپ تک‌رنگ `logo-mono.svg`، واترمارک
   `velora-watermark.svg`، مشخصات کاغذ/حاشیه و دکمهٔ چاپ فقط همین برگه.
6. **راهنمای کاربرد:** خلاصهٔ قواعد محصول، چاپ و ایمیل.

نتیجهٔ ثبت‌شده در Brand Playground و برندبوک: **Aurelia V (A) نشان اصلی می‌ماند**؛ Prism
Emblem (B) نشان برنامه/فاوآیکن/OG است؛ C فقط آلترناتیو کمپین؛ D و E در گالری می‌مانند. این مسیر
در منوی عمومی نیست و فقط برای بازبینی طراحی است.

## ۷) چک‌لیست پیش از انتشار

- [ ] دارایی درست برای کانال انتخاب شده و فضای امن ¼ عرض نشان رعایت شده است.
- [ ] روی زمینهٔ روشن/تیره خوانا است؛ در چاپ فقط نسخهٔ تک‌رنگ/واترمارک استفاده شده است.
- [ ] فاوآیکن/آیکن‌های نصب از فایل‌های `public/` و مانیفست می‌آیند، نه تصویر دلخواه.
- [ ] ایمیل تراکنشی هدر، متن جایگزین، نسخهٔ متنی و لینک کدگذاری‌شده دارد و `PublicBaseUrl`
  عمومی است.
- [ ] سند چاپی فقط برگهٔ هدف را چاپ می‌کند (`data-print-target`)، سربرگ تک‌رنگ و واترمارک دارد
  و خروجی A4 با متن داخل حاشیه‌هاست.
- [ ] تغییر بصری عمدی در `/styleguide` باعث بازتولید بیس‌لاین‌های تصویری Windows شده است.
- [ ] تست‌ها اجرا شده‌اند: `quality:test`، `dotnet test` مربوط به `EmailDeliveryTests`،
  `test:quality`، Storybook a11y و PWA.

## ۸) تست‌ها و ارجاع‌ها

- گاردهای ایستا: `tools/quality/lib/brand.test.mjs` (دارایی‌ها، قالب ایمیل، گالری
  Brand Playground و این راهنما)، `tools/quality/lib/print.test.mjs` (سیستم چاپ، کیت چاپ و
  مستندات) و `tools/quality/lib/theme.test.mjs` (تم‌ها و کنتراست).
- تست واحد بک‌اند: `tests/Velora.UnitTests/Identity/EmailDeliveryTests.cs`.
- تست رفتاری مرورگر: `src/Clients/web/e2e/ui-components.spec.ts`،
  `src/Clients/web/e2e/theme.spec.ts` (از جمله بارگذاری واقعی هر شش تصویر گالری/هدر ایمیل و
  کیت چاپ)، `e2e/brochure.spec.ts`، `e2e/inspection.spec.ts` و
  `quality-tests/print.spec.ts` (چاپ با `emulateMedia({ media: 'print' })`).
- مستندات مرتبط: [`print.md`](print.md)، [`logo.md`](logo.md)، [`brand-book.md`](brand-book.md)،
  [`design-tokens.md`](design-tokens.md)، [`components.md`](components.md)،
  [`themes.md`](themes.md) و [`docs/engineering/frontend-quality.md`](../engineering/frontend-quality.md).
