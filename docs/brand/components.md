# کامپوننت‌های VELORA (Luminous & Product Components)

کتابخانهٔ کامپوننت‌ها در `src/Clients/web/src/components/ui/` و کامپوننت‌های اتصال‌یافته در
`src/Clients/web/src/components/`. همهٔ مقادیر ظاهری از توکن‌های تم (`--gold`, `--surface`,
`--cta-*`, `--radius-*`, `--space-*`, `--halo-*`, `--brand-*`) خوانده می‌شوند؛ هیچ رنگ خامی در
`components/ui/*.tsx` نوشته نمی‌شود (با `pnpm quality:test` محافظت می‌شود) و هر کامپوننت با هر ۴۲ تم
(تیره و روشن) و هر هفت Light Recipe هماهنگ می‌ماند.

## گالری بازبینی

صفحهٔ داخلی `/styleguide` (کامپوننت `StyleGuidePage`) نمونه‌های زنده را روی تم فعال نشان می‌دهد و
شامل **Theme Studio** (`ThemeStudio.tsx` + `src/theme/contrast.ts`) و **Brand Playground**
(`BrandPlayground.tsx`) است. Brand Playground شامل مقایسهٔ کانسپت‌های A–E، لاک‌آپ‌های افقی/عمودی/
تک‌رنگ، گالری پنج دارایی برداری (فاوآیکن روشن/تیره، مونوگرام، لاک‌آپ افقی و تک‌رنگ)، پیش‌نمایش
هدر ایمیل تراکنشی (`email-header.png`)، کیت چاپ و سربرگ A4 (پیش‌نمایش + چاپ فقط همان برگه)،
کیت چاپ نمایشگاهی (برچسب QR خودرو، کارت ویزیت و پاکت‌نامه/سربرگ A4، هر کدام با چاپ مستقل) و
خلاصهٔ قواعد کاربرد محصول/چاپ/ایمیل است. این مسیر در منوی عمومی نیست و فقط برای بازبینی طراحی
است.

## کامپوننت‌های پایه (نوری)

| کامپوننت | نقش | پراپ‌های کلیدی |
|---|---|---|
| `GlassPanel` | سطح شیشه‌ای مات با بازتاب لبه | `reflect?` (پیش‌فرض `true`) |
| `GlowButton` | دکمهٔ CTA با هاله یا دکمهٔ خطی طلایی | `variant: 'solid' \| 'outline'` |
| `HaloBadge` | نشان گرد درخشان (مشخصات تأییدشده / قیمت مرجع) | `glyph?` |
| `FocusField` | ورودی با هالهٔ تمرکز و آیکن پیشرو | `label?`, `leading?`, `ref` |
| `PrismSheen` | سطح گرادیان رنگ‌تاب منشوری | — |
| `BrandMark` | نشان تعاملی «Aurelia V» (A) | `mono?`, `interactive?` |
| `BrandEmblem` | نشان منشوری «Prism Emblem» (B) | `mono?`, `interactive?` |
| `BrandAperture` | نشان «Aperture V» (D) | `mono?`, `interactive?` |
| `BrandVelocity` | نشان «Velocity V» (E) | `mono?`, `interactive?` |
| `BrandRibbon` | کانسپت «Aurora Ribbon» (C) برای Brand Playground | `mono?`, `className?` |
| `BrandLockup` | لاک‌آپ افقی/عمودی/تک‌رنگ Aurelia V + واردمارک لاتین و فارسی | `orientation?`, `mono?`, `wordmark?`, `nativeWordmark?`, `tagline?`, `className?` |
| `ThemeStudio` | استودیوی تم در `/styleguide`: مقایسهٔ A/B، کارت‌های هفت Light Recipe با پیش‌نمایش جلوه‌ها و اعمال اتمیک، کنتراست زندهٔ AA/AAA، لینک `?a=&b=`/`?a=&b=&recipe=`، کپی توکن | — |
| `ThemeSwitcher` | سوئیچر تم در هدر: فهرست سریع هفت Light Recipe کنار ۴۲ پالت تیره/روشن با پیش‌نمایش زنده | — |
| `BrandPlayground` | مقایسهٔ کانسپت‌های A–E، لاک‌آپ‌ها، گالری دارایی‌ها، پیش‌نمایش هدر ایمیل، کیت چاپ و سربرگ A4، کیت چاپ نمایشگاهی، خلاصهٔ کاربرد و نتیجهٔ ثبت‌شدهٔ برند | `[data-brand-print-kit]`، `.brand-print-sheet` (`data-print-sheet="brand-sheet"`، `data-print-default`)؛ `[data-brand-exhibition-kit]` با `data-brand-exhibition="vehicle-label" | "business-card" | "envelope"` و چاپ با `printDocument(...)` |
| `QrCode` | رندر QR واقعی به‌صورت SVG درون‌خطی از ماتریس `qrcode-generator` (بدون سرویس خارجی/`innerHTML`) | `value`, `label`, `className?`؛ `role="img"` و `aria-label`؛ رنگ از `--paper-ink`/`--print-paper` |
| `VehicleLabelSheet` / `VehicleLabelSection` | برچسب نمایشگاهی A5 با مشخصات، قیمت، واترمارک و QR صفحهٔ خودرو؛ بخش صفحهٔ جزئیات خودرو با چاپ فقط همین برگه | `title`, `specs`, `priceText`, `priceIsReference`, `shareUrl`؛ `data-print-sheet="vehicle-label"`؛ `printDocument('vehicle-label')` |
| `BusinessCardSheet` / `EnvelopeSheet` | قالب کارت ویزیت ۸۵×۴۸mm با فیلدهای خالی و پاکت‌نامه/سربرگ A4 با فیلدهای مکاتبه و امضا | `data-print-sheet="business-card" | "envelope"`؛ بدون اطلاعات تماس/نشانی ساختگی |

## کامپوننت‌های خرید، اعتماد و عملیات

| کامپوننت | نقش | پراپ‌های کلیدی / رفتار |
|---|---|---|
| `MoneyText` (`PriceTag`) | نمایش یکسان قیمت در کارت‌ها، جزئیات، سبد و مدیریت | `amount`, `currency`, `verified?`, `showBadge?`, `fallback?`, `size?`؛ ارز نمایشی تقریبی با `~` و متن پنهان برای screen reader؛ مبلغ منبع را تغییر نمی‌دهد |
| `ProvenanceBadge` | نشان اصالت مبتنی بر وضعیت واقعی بک‌اند | `status?`, `source?`, `compact?`؛ فقط `Verified` تأییدشده است |
| `StepProgress` | نمایش مرحلهٔ فعلی جریان خرید | `steps: string[]`, `current`, `label`؛ فقط نمایشی |
| `UploadDropzone` | انتخاب/کشیدن فایل رسید با اعتبارسنجی نوع و حجم | `file`, `onFile`, `accept?`, `maxBytes?`, `disabled?`, `label?`؛ آپلود واقعی در مالک کامپوننت است |
| `StepUpDialog` | دیالوگ تأیید برای اقدام حساس | `open`, `title`, `description`, `confirmLabel`, `onConfirm`, `onCancel`, `busy?`؛ **فقط گیت تأیید UI است** و احراز هویت step-up/MFA سمت سرور انجام نمی‌دهد |
| `VehicleGalleryPro` | گالری حرفه‌ای خودرو با بندانگشتی، شمارنده، کیبورد و لایت‌باکس | `media: GalleryMedia[]`؛ کلاس `.detail-gallery.gallery-pro`؛ کیبورد: جهتنما، Home/End، Enter، Escape |
| `CurrencySwitcher` | انتخاب ارز نمایشی | `className?`؛ گزینه‌های `source`, `USD`, `EUR`, `AED` در کوکی `velora_display_currency` |
| `CompareDock` | داک مقایسهٔ چسبان با تصویر/نام واقعی، شمارندهٔ ظرفیت و حذف/پاک‌سازی | از `discoveryStore` تغذیه می‌شود؛ کلاس `.compare-tray.compare-dock`؛ `CompareTray.tsx` آن را re-export می‌کند |
| `PreferencePanel` | پاپ‌اور ترجیحات نمایش در هدر | شدت نور (`soft`/`balanced`/`cinematic`)، جلای سطح (`matte`/`glass`/`chrome`)، سرعت هالهٔ نشان (`off`/`slow`/`normal`/`fast`)، زاویهٔ بازتاب (۰–۳۴۵)، ارز نمایشی، تم خودکار زمانی/سیستم، زبان و وضعیت کاهش حرکت؛ همه محلی و بدون Web Storage |
| `CommandPalette` | پالت فرمان با فیلتر، ناوبری کیبورد و مدیریت فوکوس | `open`, `onClose`, `items`, `label`, `placeholder`, `empty`, `closeLabel`؛ فقط ناوبری است و مجوز سرور ایجاد نمی‌کند |
| `SiteCommandPalette` | اتصال پالت به مسیرهای واقعی و میان‌بر `Ctrl/Cmd+K` | مسیر `/admin` فقط برای نقش کارکنان نمایش داده می‌شود |
| `NotificationCenter` | مرکز اعلان هدر از صندوق واقعی کاربر | تب‌های همه/خوانده‌نشده، علامت‌گذاری خوانده‌شده، «خواندن همه»؛ `NotificationBell.tsx` آن را re-export می‌کند |
| `DataGrid` | جدول عمومی با مرتب‌سازی سمت کلاینت و `aria-sort` | `rows`, `columns`, `rowKey`, `caption`, `captionVisible?`, `empty?`, `initialSort?` |
| `KpiCard` | کارت KPI عملیاتی | `label`, `value`, `sub?`, `muted?`, `trend?`, `trendLabel?` |
| `Sparkline` | نمودار خطی کوچک از سری عددی واقعی | `values`, `label`, `width?`, `height?` |

## اتصال‌ها (Wiring)

- `Header.tsx`: `SiteCommandPalette`، `NotificationCenter` (فقط کاربر واردشده)، `PreferencePanel`،
  `ThemeSwitcher`، `LanguageSwitch`.
- `SiteLayout.tsx`: `CompareDock` به‌جای `CompareTray` قدیمی.
- `VehicleDetailPage.tsx`: `VehicleGalleryPro`، `MoneyText`، `ProvenanceBadge`؛ عبور `shareUrl`
  به `InspectionReport` برای فوتر چاپ و رندر `VehicleLabelSection` با دادهٔ واقعی خودرو برای
  برچسب نمایشگاهی QR.
- `BrochureSection.tsx`، `InspectionReport.tsx`، `components/print/VehicleLabel.tsx`،
  `components/print/StationerySheets.tsx` و `BrandPlayground.tsx`: برگه‌های `.print-sheet`
  (بروشور، گزارش بازرسی، برچسب A5، کارت ویزیت، پاکت‌نامه A4 و سربرگ A4) با `data-print-sheet` و
  چاپ هدفمند از طریق `printDocument()` (`src/print/printDocument.ts`)؛ سربرگ `logo-mono.svg`،
  واترمارک `velora-watermark.svg` و پالت کاغذ روشن در چاپ؛ صفحه‌های نام‌دار `@page label`
  (A5) و `@page card` (۸۵×۴۸mm) روی ریشهٔ `html` در هدف چاپ. جزئیات در
  [`docs/brand/print.md`](print.md).
- `AdminConsolePage.tsx`: `DataGrid`، `KpiCard`، `Sparkline` با حفظ سلکتورهای `.admin-kpis` و
  `.admin-table`.
- `SalesPage.tsx`: `UploadDropzone` برای رسید مالی، `StepUpDialog` پیش از `confirm-finance`،
  `MoneyText` و `StepProgress`.
- `CartPage`، `CartDrawer`، `OrderTrackingPage`، `ListingCard`، `VehicleCard`، `DiscoveryRails` و
  `ListingDetailPage`: نمایش قیمت با `MoneyText` و حفظ سلکتورهای موجود.

## تأثیرها (Effects)

- **نور دنبال‌کنندهٔ نشانگر:** قلاب `useSpotlight` مقادیر `--spot-x` و `--spot-y` را روی عنصر
  می‌نویسد؛ لایهٔ `::after` یک هایلایت شعاعی را با نشانگر حرکت می‌دهد.
- **شدت افکت:** با توکن‌های `--reflect-strength` و `--glow-strength` و `data-light` قابل کم/زیاد
  کردن است (`soft` / `balanced` / `cinematic`).
- **جلای سطح:** `data-finish` بلور/اشباع/شدت بازتاب `.ui-glass` و پس‌زمینه‌های شیشه‌ای را عوض
  می‌کند (`--finish-blur`, `--finish-saturate`, `--finish-sheen`).
- **جهت بازتاب:** `--reflect-angle` هم گرادیان‌های CTA و هم نوار `.ui-glass::before` را می‌چرخاند.
- **سرعت هاله:** `data-halo` مدت انیمیشن‌های نشان را ضرب می‌کند و `off` همه را متوقف می‌کند.
- **کنتراست بالا:** `data-contrast="more"` و `prefers-contrast: more` کادرها/خطوط را تقویت می‌کنند.
- **احترام به حرکت کمتر:** `prefers-reduced-motion: reduce` هم در JS و هم در CSS حرکت‌ها را
  خنثی می‌کند و نوار بازتاب استودیو را پنهان می‌کند.

## دسترس‌پذیری

- همهٔ عناصر تزئینی (آیکن‌ها، نقطه‌ها، فلش‌ها) `aria-hidden` هستند؛ نام دسترس‌پذیر از متن دکمه/نشان
  یا `label`/`aria-label` می‌آید.
- دیالوگ‌ها (`StepUpDialog`، `CommandPalette`، `VehicleGalleryPro`) فوکوس را مدیریت و با Escape
  بسته می‌شوند و فوکوس را به عنصر فراخوان برمی‌گردانند.
- دکمه‌ها و ورودی‌ها حالت `:focus-visible` روشن دارند؛ قیمت تقریبی متن پنهان توضیحی دارد.

## محدودهٔ صادقانه

- `StepUpDialog` فقط UI است؛ endpoint/احراز هویت step-up سمت سرور وجود ندارد.
- `CurrencySwitcher`/`MoneyText` نرخ ارز واقعی یا ترجیح تسویه نیست؛ نرخ‌ها ثابت و نمایشی‌اند.
- `NotificationCenter` فقط دادهٔ واقعی API را نشان می‌دهد و اعلان نمونه نمی‌سازد.
- `CommandPalette` فقط مسیرهای واقعی را فهرست می‌کند و جایگزین authorization سمت سرور نیست.

## گالری Storybook

- کاتالوگ تعاملی کامپوننت‌ها در `src/**/*.stories.tsx` ثبت شده است
  (`src/StyleGuidePage.stories.tsx` و `src/components/ui/Primitives.stories.tsx`).
- اجرا: `pnpm --dir src/Clients/web run storybook` — تم پیش‌فرض `obsidian`، امکان
  تغییر تم/زبان از نوار ابزار، و افزونهٔ a11y.
- ساخت ایستا: `pnpm --dir src/Clients/web run build-storybook`.
- هر استوری با `@axe-core/playwright` هم بررسی می‌شود:
  `pnpm --dir src/Clients/web run test:storybook` (صفر نقض serious/critical).
- جزئیات و محدودیت‌ها: [docs/engineering/frontend-quality.md](../engineering/frontend-quality.md).

## تست‌ها

- `src/Clients/web/e2e/ui-components.spec.ts`: نمایش کامپوننت‌ها، نشان‌های A–E، بارگذاری واقعی
  شش تصویر گالری دارایی‌ها/هدر ایمیل در Brand Playground، آپلود، مرتب‌سازی جدول، دیالوگ تأیید،
  هالهٔ تمرکز و نور دنبال‌کننده.
- `src/Clients/web/e2e/theme.spec.ts`: ۴۲ تم، هفت Light Recipe (اعمال اتمیک/ماندگاری/پاک‌کردن
  حالت خودکار و نامعتبرشدن نشان فعال با تغییر هر کنترل)، شدت نور، جلای سطح، سرعت هاله، زاویهٔ
  بازتاب، تم خودکار زمانی و سیستم، پیش‌نمایش زنده، Theme Studio (مقایسه، لینک `?a=&b=` و
  `?a=&b=&recipe=`، پیش‌نمایش/اشتراک/اعمال دستور، کنتراست زنده، Reduce Effects/High Contrast،
  کپی توکن‌ها)، کیت چاپ Brand Playground، کیت نمایشگاهی و ارز نمایشی.
- `src/Clients/web/quality-tests/print.spec.ts`: جداسازی و چاپ بروشور/گزارش بازرسی در
  `emulateMedia({ media: 'print' })`، سربرگ/واترمارک/فوتر، پالت کاغذ گزارش بازرسی، برچسب
  نمایشگاهی صفحهٔ خودرو با QR واقعی، چاپ مستقل کارت/پاکت‌نامه/برچسب در کیت نمایشگاهی، کیت چاپ
  Brand Playground و دست‌نخورده‌ماندن صفحه‌های بدون برگه؛ `e2e/brochure.spec.ts` و
  `e2e/inspection.spec.ts` نیز `data-print-target`/`data-print-sheet` را بررسی می‌کنند.
- `src/Clients/web/e2e/command-palette.spec.ts`: باز شدن با `Ctrl+K`، فیلتر، Enter و Escape.
- `src/Clients/web/e2e/gallery-pro.spec.ts`: لایت‌باکس، ناوبری و بندانگشتی‌ها.
- `src/Clients/web/e2e/notifications.spec.ts`: زنگ، شمارنده و کشوی اعلان.
- `src/Clients/web/e2e/phase4-discovery.spec.ts`: داک مقایسه و سلکتورهای موجود.
