# هویت بصری و لوگوی VELORA (Brand & Logo)

**منبع یگانهٔ حقیقت کد:** `src/Clients/web/src/components/BrandMark.tsx` (نشان‌ها و رفتار تعاملی)،
`src/Clients/web/src/styles.css` (حرکت‌ها، توکن‌های `--brand-*` و بلوک چاپ)،
`src/Clients/web/public/favicon.svg` (آیکن مرورگر)،
`src/Clients/web/scripts/generate-brand-assets.mjs` (تولید قطعی آیکن‌ها و OG) و
`src/Clients/web/src/print/printDocument.ts` (هدف چاپ اسناد).

نشان‌های VELORA برداری (SVG درون‌خطی)، بدون فایل خارجی و سازگار با CSP سخت‌گیرانه هستند؛ رنگ‌ها
از پالت ثابت `--brand-*` می‌آیند تا لوگو در هر ۴۲ تم یکسان بماند و فقط هاله/نور محیط با تم
هماهنگ شود. کتاب کامل برند در [`brand-book.md`](brand-book.md) آمده است.

## ۱) پنج کانسپت ثبت‌شده

پنج «برد مفهومی» برداری در `docs/brand/concepts/` نگهداری می‌شوند:

| کانسپت | فایل | ایده | وضعیت در محصول |
|---|---|---|---|
| **A — Aurelia V** | [`concepts/concept-a-aurelia-v.svg`](concepts/concept-a-aurelia-v.svg) | «V» طلایی از دو پرتو نور همگرا با هالهٔ گرم و درخشش آبی یخی | پیاده‌سازی‌شده در `BrandMark` (هدر و صفحهٔ درباره ما) |
| **B — Prism Emblem** | [`concepts/concept-b-prism-emblem.svg`](concepts/concept-b-prism-emblem.svg) | نشان شش‌ضلعی منشوری با حلقهٔ رنگ‌تاب و «V» طلایی | پیاده‌سازی‌شده در `BrandEmblem`، `favicon.svg`، آیکن‌های PWA و OG |
| **C — Aurora Ribbon** | [`concepts/concept-c-aurora-ribbon.svg`](concepts/concept-c-aurora-ribbon.svg) | روبان پیوستهٔ کروم مایع با بازتاب شفق (فیروزه‌ای/بنفش/طلایی) | پیاده‌سازی‌شده در `BrandRibbon` و Brand Playground؛ همچنان آلترناتیو کمپین (نه هویت اصلی) |
| **D — Aperture V** | [`concepts/concept-d-aperture-v.svg`](concepts/concept-d-aperture-v.svg) | هفت تیغهٔ دیافراگم دور «V» طلایی با پرتوی نور عبوری | پیاده‌سازی‌شده در `BrandAperture` و گالری `/styleguide` |
| **E — Velocity V** | [`concepts/concept-e-velocity-v.svg`](concepts/concept-e-velocity-v.svg) | دو ردّ نور همگرا روی نگین منشوری و «V» تیره | پیاده‌سازی‌شده در `BrandVelocity` و گالری `/styleguide` |

![کانسپت A — Aurelia V](concepts/concept-a-aurelia-v.svg)

![کانسپت B — Prism Emblem](concepts/concept-b-prism-emblem.svg)

![کانسپت C — Aurora Ribbon](concepts/concept-c-aurora-ribbon.svg)

![کانسپت D — Aperture V](concepts/concept-d-aperture-v.svg)

![کانسپت E — Velocity V](concepts/concept-e-velocity-v.svg)

> کانسپت‌های برداری به‌جای تصاویر رستری تولید شدند تا در هر اندازه و در همهٔ ۴۲ تم شارپ
> بمانند و به ابزار یا مجوز خارجی وابسته نباشند.

## ۲) دارایی‌های برند (Assets)

| دارایی | مسیر | توضیح |
|---|---|---|
| آیکن مرورگر (تطبیقی) | `public/favicon.svg` | Prism Emblem برداری با `prefers-color-scheme` داخلی؛ زمینهٔ تیره/روشن خودکار |
| آیکن مرورگر روشن/تیره | `public/favicon-light.svg`، `public/favicon-dark.svg` | نسخه‌های ثابت برای لینک‌های `media` در `index.html` |
| آیکن PWA | `public/icon-192.png`، `public/icon-512.png` | PNG قطعی از B با `sharp` |
| آیکن maskable | `public/maskable-512.png` | زمینهٔ کامل برای برش سیستم‌عامل |
| Apple touch icon | `public/apple-touch-icon.png` | ۱۸۰×۱۸۰ |
| مونوگرام | `public/monogram.svg`، `public/monogram-512.png` | حلقهٔ رنگ‌تاب + «V» طلایی برای آواتار/مهر برنامه |
| تصویر Open Graph | `public/og-image.png` | ۱۲۰۰×۶۳۰، برای `og:image` و `twitter:image` |
| لاک‌آپ افقی | `public/logo-horizontal.svg` | Aurelia V + `VELORA` + «ولورا» + شعار |
| لاک‌آپ عمودی | `public/logo-vertical.svg` | نسخهٔ عمودی برای پوستر/کاور |
| چاپ تک‌رنگ | `public/logo-mono.svg` | تک‌رنگ مشکی برای چاپ/مهر/فکس و سربرگ چاپی اسناد (بدون گرادیان) |
| هدر ایمیل | `public/email-header.png` | ۱۲۰۰×۳۰۰ (نمایش ۶۰۰×۱۵۰) برای قالب ایمیل تراکنشی در `EmailTemplates.cs` |
| مانیفست | `public/manifest.webmanifest` | نام، رنگ‌ها و آیکن‌های نصب |
| واترمارک | `public/velora-watermark.svg` | تک‌رنگ طلایی تیره برای PDF/چاپ |
| اسکریپت تولید | `scripts/generate-brand-assets.mjs` | `pnpm web:brand` — خروجی قطعی و بازتولیدپذیر |

`index.html` به `favicon.svg`، `favicon-light.svg`/`favicon-dark.svg` با `media`،
`manifest.webmanifest`، `apple-touch-icon`، `icon-192` و `og-image.png` لینک می‌دهد.
`seo.ts` برای صفحات ایستا نیز `og:image` و `twitter:card=summary_large_image` را با همان تصویر
تولید می‌کند. همهٔ فایل‌های بالا با `pnpm web:brand` از یک اسکریپت قطعی بازتولید می‌شوند (به‌جز
`velora-watermark.svg` که دستی نگهداری می‌شود).

> **محدوده:** مانیفست و آیکن‌ها پیاده‌سازی شده‌اند. Service Worker تولیدی (`dist/sw.js`) پوستهٔ
> برنامه را پیش‌کش می‌کند و ناوبری آفلاین را به `index.html`/`offline.html` برمی‌گرداند؛ هیچ پاسخ
> API یا دادهٔ کاربر کش نمی‌شود و `public/mockServiceWorker.js` فقط برای MSW توسعه است. View
> Transitions در SPA با `document.startViewTransition` و پیش‌بارگذاری چانک پیاده شده و با
> `prefers-reduced-motion` غیرفعال می‌شود؛ جزئیات در
> [`docs/engineering/frontend-quality.md`](../engineering/frontend-quality.md).

## ۳) رفتار تعاملی نشان

`BrandMark`، `BrandEmblem`، `BrandAperture` و `BrandVelocity` با حرکت نشانگر روی خودشان زنده می‌شوند:

- **چرخش سه‌بعدی ملایم (tilt):** حداکثر ۱۰ درجه حول محور X و ۱۴ درجه حول محور Y از طریق
  متغیرهای محلی `--logo-tilt-x` و `--logo-tilt-y`؛ با خروج نشانگر به `0deg` برمی‌گردد.
- **نور اسپکولار دنبال‌کنندهٔ نشانگر:** دایرهٔ `.brand-spec` با گرادیان شعاعی سفید/طلایی در
  مختصات نشانگر حرکت می‌کند و با `mix-blend-mode: screen` روی نشان می‌نشیند.
- **حلقهٔ منشوری چرخان:** `.brand-orbit` و `.brand-emblem-orbit` آرام دور نشان می‌چرخند.
- **D — Aperture:** `.brand-aperture-blades` با hover/focus باز می‌شود، `.brand-aperture-beam` عبور
  نور را نشان می‌دهد و حلقهٔ نقطه‌چین می‌چرخد.
- **E — Velocity:** `.brand-velocity-trail`ها با hover/focus و حرکت نشانگر جریان می‌گیرند و
  نگین منشوری `.brand-velocity-gem` می‌درخشد.
- **C — Aurora Ribbon:** `BrandRibbon` روبان کروم مایع را با گرادیان شفق و بازتاب باریک نشان
  می‌دهد؛ در Brand Playground برای مقایسهٔ A–E نمایش داده می‌شود و هویت اصلی نیست.
- **خانوادهٔ لاک‌آپ:** `BrandLockup` نشان Aurelia V را با واردمارک لاتین `VELORA`، واردمارک فارسی
  «ولورا» و شعار ترکیب می‌کند؛ جهت `horizontal`/`vertical` و نسخهٔ `mono` دارد. لاک‌آپ‌های برداری
  معادل در `public/logo-horizontal.svg`، `logo-vertical.svg` و `logo-mono.svg` تولید می‌شوند.
  در سربرگ چاپی اسناد (بروشور، گزارش بازرسی، برچسب نمایشگاهی، کارت ویزیت، پاکت‌نامه و سربرگ
  A4 در Brand Playground) از `logo-mono.svg` روی کاغذ روشن استفاده می‌شود و
  `velora-watermark.svg` با شفافیت کم پشت محتوا قرار می‌گیرد (کارت ویزیت فقط لاک‌آپ تک‌رنگ در
  سربرگ کارت دارد).
- **حالت‌ها:** پیش‌فرض/ساکن، هاور/دنبال‌کننده (`data-lit="true"`)، فعال (`:active`) و تک‌رنگ (`mono`).
- **کنترل‌های تأثیرگذار:** `PreferencePanel` سرعت هالهٔ نشان (`data-halo` = off/slow/normal/fast) و
  جنس سطح (`data-finish` = matte/glass/chrome) را روی ریشهٔ سند تنظیم می‌کند؛ حلقه‌های برند با
  `calc(<duration> * var(--halo-speed))` کند/تند می‌شوند و `off` همه را متوقف می‌کند.

### دسترس‌پذیری و عملکرد

- همهٔ نشان‌ها تزئینی‌اند (`aria-hidden="true"` + `focusable="false"`) و نام دسترس‌پذیر از لینک یا
  عنوان اطراف می‌آید؛ در `Header.tsx` لینک برند `aria-label` دارد.
- `prefers-reduced-motion: reduce`: هم کد JS هیچ متغیر tilt/نور نمی‌نویسد و هم CSS تمام
  انیمیشن‌ها و گذارهای نشان را خاموش می‌کند.
- در نمای موبایل (`max-width: 720px`) انیمیشن‌های نشان‌ها خاموش می‌شوند.
- شناسه‌های گرادیان از `useId` ساخته می‌شوند تا چند نشان در یک صفحه بدون تداخل و با Hydration
  سازگار باشند.
- بدون جاوااسکریپت، SVG به‌صورت استاتیک کامل رندر می‌شود.

## ۴) API

```tsx
<BrandMark className="brand-glyph-svg" />           // A — Aurelia V تعاملی
<BrandMark mono className="brand-logo-mono" />       // تک‌رنگ برای مهر/چاپ
<BrandMark interactive={false} />                    // استاتیک (بدون شنوندهٔ نشانگر)
<BrandEmblem className="about-glyph-svg" />          // B — Prism Emblem
<BrandRibbon />                                      // C — Aurora Ribbon (campaign)
<BrandAperture />                                    // D — Aperture V
<BrandVelocity />                                    // E — Velocity V
<BrandLockup orientation="horizontal" wordmark="VELORA" nativeWordmark="ولورا" tagline="…" />
<BrandLockup orientation="vertical" mono />
```

| پراپ | نوع | پیش‌فرض | توضیح |
|---|---|---|---|
| `className` | `string?` | — | کلاس اندازه/جای‌گذاری از بیرون |
| `mono` | `boolean` | `false` | تک‌رنگ با `currentColor`؛ بدون هاله/پرتو/تعامل |
| `interactive` | `boolean` | `true` | فعال‌سازی tilt و نور دنبال‌کنندهٔ نشانگر |

## ۵) قواعد استفاده

- حداقل اندازهٔ نشان در رابط: ۳۰px (هدر)؛ برای آیکن برنامه/مهر از `BrandEmblem` استفاده شود.
- فضای امن دور نشان حداقل به اندازهٔ ¼ عرض نشان باشد؛ نشان را کشیده یا چرخانده (به‌جز tilt
  تعاملی) نمایش ندهید.
- روی زمینه‌های روشن از نسخهٔ رنگی با کادر `.brand-glyph`/`.brand-logo-tile` استفاده شود؛ نسخهٔ
  `mono` فقط با `color: var(--gold)` یا رنگ چاپی تأییدشده.
- صفحهٔ بازبینی زنده: `/styleguide` — بخش «نشان برند» شامل A، B، D و E و نسخهٔ تک‌رنگ، و
  **Brand Playground** شامل مقایسهٔ A–E، لاک‌آپ افقی/عمودی و لاک‌آپ تک‌رنگ. نتیجهٔ ثبت‌شده در
  Brand Playground و برندبوک: **Aurelia V نشان اصلی می‌ماند**؛ B نشان برنامه/فاوآیکن است؛ C فقط
  آلترناتیو کمپین؛ D و E در گالری/آزمایش می‌مانند.
- برای چاپ/PDF از `velora-watermark.svg` یا `logo-mono.svg` استفاده شود، نه OG رنگی.
- آیکن مرورگر با `favicon.svg` تطبیقی است و در `index.html` دو لینک `favicon-light.svg` و
  `favicon-dark.svg` با `media` نیز ثبت شده‌اند؛ هدر ایمیل از `email-header.png` استفاده می‌کند.
- **راهنمای کانال‌ها:** جدول کامل انتخاب لاک‌آپ/مونوگرام/فاوآیکن/واترمارک برای محصول، چاپ و ایمیل،
  قواعد اندازه و فضای امن، قالب ایمیل تراکنشی، سیستم چاپ اسناد و چک‌لیست انتشار در
  [`usage-guide.md`](usage-guide.md) و [`print.md`](print.md) آمده است.

## ۶) تست‌ها

- `src/Clients/web/e2e/ui-components.spec.ts`: رندر اجزای نوری، هر پنج نشان برند، هالهٔ ورودی،
  نور دنبال‌کنندهٔ سطوح شیشه‌ای و حرکت/بازگشت نشان برند با نشانگر.
- `src/Clients/web/e2e/theme.spec.ts`: وجود ۴۲ گزینهٔ تم و هفت Light Recipe، انتخاب تم نورانی
  (Solar Amber)، ماندگاری در کوکی پس از reload، اعمال اتمیک/ماندگاری دستورها، شدت نور، جلای سطح،
  سرعت هاله، زاویهٔ بازتاب، تم خودکار زمانی و سیستم، پیش‌نمایش زنده، استودیوی تم و ارز نمایشی.
- `tools/quality/lib/brand.test.mjs`: وجود فایل‌های کانسپت A–E، دارایی‌های PNG/OG/واترمارک،
  آیکن‌های تطبیقی و برداری، لاک‌آپ‌ها، مونوگرام، هدر ایمیل، ابعاد آیکن‌ها و ارجاع‌های
  `index.html`/`manifest.webmanifest`، وجود قالب برند ایمیل در `EmailTemplates.cs`، گالری
  دارایی‌ها و پیش‌نمایش هدر ایمیل در Brand Playground و مستندسازی در
  `logo.md`/`brand-book.md`/`usage-guide.md`.
- `tests/Velora.UnitTests/Identity/EmailDeliveryTests.cs`: هدر `email-header.png` از
  `PublicBaseUrl`، preheader، ساختار جدولی/دسترس‌پذیر، کدگذاری HTML لینک، fallback به واردمارک
  متنی و اعتبارسنجی پیام.
- `tools/quality/lib/theme.test.mjs`: برابری ۴۲ تم و هفت Light Recipe، کنتراست AA همهٔ پالت‌ها،
  برابری کنترل‌های فینیش/هاله/زاویه با بوت‌استرپ پیش از رنگ‌آمیزی، اعمال اتمیک دستورها و نگاشت
  تم سیستم.
- `tools/quality/lib/print.test.mjs`: گارد ایستای سیستم چاپ (قواعد `@page`/`@media print` و
  صفحه‌های نام‌دار A5/کارت، `printDocument`، لاک‌آپ `logo-mono.svg`، واترمارک
  `velora-watermark.svg`، QR بدون سرویس خارجی، ترجمه‌ها و مستندات)؛ تست رفتاری
  `quality-tests/print.spec.ts` جداسازی برگه‌ها، کیت چاپ Brand Playground و کیت نمایشگاهی را با
  `emulateMedia({ media: 'print' })` بررسی می‌کند.
