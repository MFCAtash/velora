# کتاب برند VELORA (Brand Book)

نسخهٔ ۱٫۰ — این سند خلاصهٔ اجرایی سامانهٔ هویت بصری VELORA است. جزئیات فنی هر بخش در اسناد
تخصصی همان بخش ثبت شده و در ادامه لینک شده‌اند. این کتاب فقط آنچه را «پیاده‌سازی‌شده» است توصیف
می‌کند و محدوده‌های تحویل‌نشده را در پایان صریح می‌آورد.

## ۱) جایگاه و شخصیت برند

- **جایگاه:** بازار خودروهای ممتاز با تمرکز بر شفافیت منبع، قیمت مرجع قابل ردیابی و تجربهٔ خرید
  آرام—نه فروشگاه تخفیف‌محور.
- **شخصیت:** دقیق، آرام، لوکسِ کم‌ادعا، شفاف. لحن فارسی و انگلیسی یکسان و بدون اغراق است.
- **اصول تجربه:** «نور» به‌جای تزئین—هاله‌ها جهت‌دهندهٔ سلسله‌مراتب‌اند؛ دادهٔ نامطمئن با برچسب
  صریح («تأییدنشده»، «قیمت مرجع»، «تقریبی») نمایش داده می‌شود؛ هیچ عدد یا وضعیت ساختگی ساخته
  نمی‌شود.

## ۲) سامانهٔ نشان (Logo System)

پنج کانسپت برداری در [`concepts/`](concepts/) ثبت شده‌اند:

| کد | نام | کاربرد اصلی | وضعیت |
|---|---|---|---|
| A | Aurelia V | نشان اصلی هدر و صفحهٔ درباره ما (`BrandMark`) | پیاده‌سازی‌شده |
| B | Prism Emblem | آیکن برنامه، favicon، آیکن‌های PWA و OG (`BrandEmblem`) | پیاده‌سازی‌شده |
| C | Aurora Ribbon | آلترناتیو کمپین/تصویرسازی (`BrandRibbon`) | پیاده‌سازی‌شده در Brand Playground |
| D | Aperture V | نشان جایگزین/گالری (`BrandAperture`) | پیاده‌سازی‌شده |
| E | Velocity V | نشان جایگزین/گالری (`BrandVelocity`) | پیاده‌سازی‌شده |

**نتیجهٔ ثبت‌شدهٔ Brand Playground (`/styleguide`):** پنج کانسپت A–E کنار هم مقایسه شدند؛
**Aurelia V (A) نشان اصلی می‌ماند**، Prism Emblem (B) نشان برنامه/فاوآیکن/OG است، Aurora Ribbon
(C) فقط آلترناتیو کمپین می‌ماند و Aperture V (D) و Velocity V (E) در گالری/آزمایش نگه داشته
می‌شوند. خانوادهٔ لاک‌آپ (افقی، عمودی، تک‌رنگ) با واردمارک لاتین `VELORA` و فارسی «ولورا» از
`BrandLockup` و دارایی‌های `public/logo-*.svg` در دسترس است. Brand Playground علاوه بر آن
گالری دارایی‌ها (فاوآیکن روشن/تیره، مونوگرام، لاک‌آپ افقی/تک‌رنگ)، پیش‌نمایش `email-header.png`،
کیت چاپ و سربرگ A4، کیت چاپ نمایشگاهی (برچسب QR خودرو A5، کارت ویزیت ۸۵×۴۸mm و پاکت‌نامه A4) با
پیش‌نمایش زنده و چاپ فقط همان برگه، و خلاصهٔ قواعد کاربرد محصول/چاپ/ایمیل را نشان می‌دهد؛ راهنمای
کامل در [`usage-guide.md`](usage-guide.md) و [`print.md`](print.md) است.

- پالت نشان ثابت و مستقل از تم است (`--brand-*`): طلایی `#C8A24A`، طلایی روشن `#F6E7BB`،
  اُبسیدیان `#0B0E14`، پرتو آبی `#8ED4FF` و حلقهٔ رنگ‌تاب `#6FC3FF`/`#C9A0FF`/`#6FD9BC`.
- نسخهٔ تک‌رنگ (`mono`) با `currentColor` برای مهر، چاپ و واترمارک سیاه‌وسفید.
- حداقل اندازه در رابط ۳۰px؛ فضای امن حداقل ¼ عرض نشان؛ ممنوعیت کشیدگی، چرخش دائمی و تغییر
  رنگ‌های نشان.
- همهٔ نشان‌ها تزئینی (`aria-hidden`) هستند و برچسب دسترس‌پذیر از لینک/عنوان اطراف می‌آید.
- حرکت (tilt، هاله، تیغه‌های Aperture، ردّ نور Velocity) با `prefers-reduced-motion` و عرض موبایل
  خاموش می‌شود.

جزئیات کامل: [`logo.md`](logo.md).

## ۳) پالت رنگ و تم‌ها

- **لایهٔ ثابت برند:** `--brand-*` فقط برای لوگو، آیکن‌ها، OG و تصویرسازی.
- **لایهٔ معنایی تم:** `--ink`, `--paper`, `--surface`, `--gold`, `--cta-*`, … که با ۴۲ تم عوض
  می‌شوند.
- **۴۲ تم:** ۲۳ تم قبلی بدون تغییر در شناسه/ترتیب (۱۰ پایه + ۴ هاله + ۵ نورانی + ۴ تکمیلی) به‌علاوهٔ
  ۱۹ تم جدید: ۱۴ تیره (`liquid-chrome`, `prism-refract`, `sakura-noir`, `ocean-abyss`,
  `volcanic-ash`, `patina-copper`, `lunar-silver`, `neon-grid`, `royal-garnet`,
  `celestial-gold`, `orosi-night`, `abnus-silver`, `anar-yalda`, `sahar-baran`) و ۵ روشن
  (`pearl-daylight`, `ivory-sand`, `zarrin-qalam`, `mah-kavir`, `firouzeh-dawn`). همه در
  `themes.ts` / `styles.css` / `theme-init.js` / `themeLabels.ts` / پیام‌ها هم‌گام نگه داشته
  می‌شوند.
- **تم‌های روشن:** بازنویسی کامل توکن‌های معنایی + `color-scheme: light` + کاشی لوگو و فوتر
  تیره با متن روشن (`--footer-text` روشن)؛ کنتراست AA در تست ایستا، ممیزی مرورگری
  `contrast.spec.ts` و axe روی ۲۲ مسیر `route-a11y` در هر دو زبان (به‌همراه پنل باز تم/Light
  Recipes) بررسی می‌شود و هر پنج تم روشن روی پنج مسیر کلیدی بیس‌لاین تصویری Windows دارند
  (۲۵ بیس‌لاین روشن؛ مجموع ۳۴).
- **Light Recipes:** هفت ترکیب آماده از پالت + جلای سطح + شدت نور + زاویهٔ بازتاب + سرعت هاله
  (`orosi-night`, `zarrin-qalam`, `abnus-silver`, `anar-yalda`, `mah-kavir`, `sahar-baran`,
  `firouzeh-dawn`) که از سوئیچر هدر یا Theme Studio اعمال می‌شوند؛ اعمال هر دستور اتمیک است،
  حالت خودکار را خاموش می‌کند، در همان کوکی‌های موجود ذخیره می‌شود و هر کنترل بعد از آن همچنان
  مستقل قابل تغییر است. نشان «فعال» فقط وقتی نمایش داده می‌شود که هر پنج مقدار با دستور برابر
  باشند.
- **کنتراست:** همهٔ جفت‌های متنی معنایی و توقف‌های گرادیان CTA حداقل ۴٫۵:۱ هستند؛ تست خودکار
  `tools/quality/lib/theme.test.mjs` جلوی افت را می‌گیرد.
- **کنترل‌های نور/سطح:** شدت نور (`soft`/`balanced`/`cinematic`، کوکی `velora_light`)، جلای سطح
  (`matte`/`glass`/`chrome`، `velora_finish`)، سرعت هالهٔ نشان (`off`/`slow`/`normal`/`fast`،
  `velora_halo`) و زاویهٔ بازتاب (۰–۳۴۵ درجه با گام ۱۵، `velora_angle`)؛ همه محلی، بدون Web Storage
  و با احترام به `prefers-reduced-motion`.
- **تم خودکار:** زمانی (روز ۷ تا ۱۹ → `solar`، شب → `sapphire`) یا سیستم (`prefers-color-scheme:
  light` → `pearl-daylight`، تیره → `obsidian`، نگاشت در `systemThemeMap`)؛ انتخاب دستی حالت
  خودکار را خاموش می‌کند.
- **پیش‌نمایش زنده:** hover/focus روی گزینه‌ها فقط DOM را موقتاً تغییر می‌دهد؛ خروج/Escape پالت
  ذخیره‌شده را برمی‌گرداند.
- **Theme Studio:** در `/styleguide` — مقایسهٔ کنار هم دو پالت یا یک Light Recipe با جلوه‌های
  پیش‌نمایش خودش، سنجش زندهٔ WCAG AA/AAA، Reduce Effects/High Contrast، لینک اشتراک
  `?a=&b=` / `?a=&b=&recipe=...`، کپی توکن‌های CSS و اعمال اتمیک دستور. جزئیات در
  [`themes.md`](themes.md).

جزئیات: [`themes.md`](themes.md) و [`design-tokens.md`](design-tokens.md).

## ۴) تایپوگرافی و توکن‌ها

- فونت‌های خودمیزبان (OFL، در `src/Clients/web/public/fonts`): `Amiri` برای فارسی (متن و نمایش)، `Cormorant Garamond` برای عنوان‌ها و متن ادبی انگلیسی، و `DM Sans` برای متن انگلیسی؛ با جایگزین‌های سیستمی. جزئیات در [`design-tokens.md`](design-tokens.md#۶-تایپوگرافی).
- مقیاس نمایش/عنوان/متن/کپشن با `--text-display`, `--text-title`, `--text-body`, `--text-caption`.
- شعاع‌ها از `8px` تا `30px` و pill؛ فاصله‌ها بر پایهٔ شبکهٔ ۴px؛ ارتفاع سه‌سطحی (`--elev-1..3`).
- هیچ رنگ خامی در `components/ui/*.tsx` مجاز نیست؛ فقط توکن یا `color-mix` روی توکن (نگاشت
  گرادیان SVG نشان‌ها استثنای مستند است).

جزئیات: [`design-tokens.md`](design-tokens.md).

## ۵) زبان بصری کامپوننت‌ها

- **سطوح:** شیشهٔ مات با بازتاب لبه (`GlassPanel`)، رنگ‌تاب منشوری (`PrismSheen`)، دکمه‌های هاله‌ای
  (`GlowButton`)، نشان‌های گرد درخشان (`HaloBadge`)، ورودی با هالهٔ تمرکز (`FocusField`).
- **خرید و اعتماد:** `MoneyText`/`PriceTag`، `ProvenanceBadge`، `StepProgress`، `UploadDropzone`،
  `StepUpDialog` (فقط تأیید UI).
- **عملیات:** `DataGrid`، `KpiCard`، `Sparkline`، `CommandPalette`، `NotificationCenter`،
  `PreferencePanel`، `CurrencySwitcher`، `CompareDock`.
- همهٔ دیالوگ‌ها/پالت‌ها تلهٔ فوکوس، بستن با Escape و بازگشت فوکوس دارند؛ آیکن‌های تزئینی
  `aria-hidden` هستند.

جزئیات و جدول API: [`components.md`](components.md).

## ۶) دارایی‌های تحویلی

| دارایی | مسیر |
|---|---|
| کانسپت‌های A–E | `docs/brand/concepts/concept-*.svg` |
| آیکن مرورگر تطبیقی | `src/Clients/web/public/favicon.svg` + `favicon-light.svg` + `favicon-dark.svg` |
| آیکن‌های نصب | `public/icon-192.png`, `public/icon-512.png`, `public/maskable-512.png` |
| Apple touch icon | `public/apple-touch-icon.png` |
| مونوگرام | `public/monogram.svg`, `public/monogram-512.png` |
| لاک‌آپ‌ها | `public/logo-horizontal.svg`, `public/logo-vertical.svg`, `public/logo-mono.svg` |
| تصویر OG | `public/og-image.png` |
| هدر ایمیل | `public/email-header.png` |
| قالب ایمیل تراکنشی | `src/Modules/Identity/Velora.Identity.Infrastructure/EmailTemplates.cs` |
| سیستم چاپ اسناد | `src/Clients/web/src/print/printDocument.ts`، `BrochureSection.tsx`، `InspectionReport.tsx`، `components/print/{QrCode,VehicleLabel,StationerySheets}.tsx` (با `qrcode-generator@2.0.4`)، `BrandPlayground.tsx` و بلوک چاپ `styles.css` |
| راهنمای کاربرد دارایی‌ها | [`usage-guide.md`](usage-guide.md) |
| راهنمای سیستم چاپ اسناد | [`print.md`](print.md) |
| مانیفست | `public/manifest.webmanifest` |
| واترمارک چاپی | `public/velora-watermark.svg` |
| اسکریپت بازتولید | `src/Clients/web/scripts/generate-brand-assets.mjs` (`pnpm web:brand`) |

## ۷) قواعد کاربرد در محصول

1. نشان A (Aurelia V) در هدر و لاک‌آپ‌ها؛ B برای آیکن/مهر/فاوآیکن؛ C فقط آلترناتیو کمپین؛ D و E
   فقط در گالری یا کمپین‌های تأییدشده. Brand Playground در `/styleguide` مرجع مقایسهٔ زنده است.
2. قیمت‌ها همیشه با `MoneyText` و واحد ارز نمایش داده شوند؛ تبدیل ارز نمایشی با `~` و متن پنهان
   همراه است و هرگز مبلغ منبع را تغییر نمی‌دهد.
3. وضعیت تأیید فقط از دادهٔ بک‌اند می‌آید؛ `ProvenanceBadge` هر وضعیتی جز `Verified` را
   «تأییدنشده» نشان می‌دهد.
4. `StepUpDialog` نباید در متن خود ادعای MFA/احراز هویت کند؛ فقط تأیید کاربر است.
5. `NotificationCenter` فقط صندوق واقعی کاربر را نشان می‌دهد؛ دادهٔ نمونه در UI ساخته نمی‌شود.
6. هیچ Web Storage (`localStorage`/`sessionStorage`) در کلاینت استفاده نمی‌شود؛ ترجیحات در کوکی
   با `SameSite=Lax` (و `Secure` روی HTTPS) نگه داشته می‌شوند.
7. در چاپ/PDF از واترمارک تک‌رنگ/لاک‌آپ `mono` و در وب از OG رنگی استفاده شود؛
   `og-image.png` و هدر ایمیل هرگز برای چاپ استفاده نمی‌شوند. اسناد چاپی (بروشور، گزارش بازرسی،
   سربرگ A4، برچسب نمایشگاهی A5 با QR واقعی، کارت ویزیت ۸۵×۴۸mm و پاکت‌نامه A4) فقط با
   `printDocument()` و برگهٔ `.print-sheet` چاپ می‌شوند: `@page` A4 با حاشیهٔ ۱۴mm بالا / ۱۲mm
   کنار / ۱۶mm پایین، صفحه‌های نام‌دار `label` (A5، حاشیهٔ ۱۰mm) و `card` (۸۵×۴۸mm) که نامشان روی
   ریشهٔ `html[data-print-target]` اعمال می‌شود، سربرگ `logo-mono.svg`، واترمارک
   `velora-watermark.svg`، پالت کاغذ روشن مستقل از تم فعال و جداسازی کامل برگه از بقیهٔ صفحه.
   برچسب نمایشگاهی از دادهٔ واقعی خودرو و `shareUrl` متعارف استفاده می‌کند؛ کارت و پاکت‌نامه فیلدهای
   خالی برای درج دستی دارند و هیچ اطلاعات تماس/نشانی ساختگی ندارند.
8. انتخاب دارایی بر اساس کانال (هدر، فاوآیکن، PWA، OG، مونوگرام، لاک‌آپ، چاپ، ایمیل) و حداقل
   اندازه/فضای امن در [`usage-guide.md`](usage-guide.md) ثبت شده است: نشان در رابط حداقل ۳۰px،
   فضای امن ¼ عرض نشان، فاوآیکن از B ساده‌شده و چاپ تک‌رنگ/واترمارک.
9. ایمیل تراکنشی از قالب جدولی `EmailTemplates` با هدر `email-header.png` از `PublicBaseUrl`
   مطلق، متن جایگزین `VELORA - Premium Automotive`، نسخهٔ متنی و لینک کدگذاری‌شده استفاده
   می‌کند؛ جزئیات و محدودیت‌ها در [`usage-guide.md`](usage-guide.md#۴-قالب-ایمیل-تراکنشی).

## ۸) محدوده‌های تحویل‌نشده (صادقانه)

- **PWA کامل/offline:** Service Worker تولیدی (`dist/sw.js`) اکنون پوستهٔ برنامه را precache
  می‌کند و ناوبری آفلاین را به `index.html`/`offline.html` برمی‌گرداند؛ **هیچ پاسخ API یا دادهٔ
  کاربر (اعلان/سفارش/سبد/نشست) کش نمی‌شود**. تست روی build تولیدی + `vite preview` محلی است؛
  ثبت روی HTTPS/دامنهٔ واقعی و مرورگرهای غیر Chromium تأیید نشده است.
- **View Transitions:** اکنون در SPA با `document.startViewTransition` و پیش‌بارگذاری چانک مسیر
  پیاده شده و با `prefers-reduced-motion` غیرفعال می‌شود؛ تأیید بصری روی مرورگرهای غیر Chromium
  انجام نشده است.
- **Visual Regression و Storybook:** Storybook 11 با Vite و axe-core، ۳۴ بیس‌لاین Playwright
  (۹ مسیر تم تیره + ۲۵ بیس‌لاین پنج تم روشن) روی Windows تولید شده‌اند؛ بیس‌لاین‌های
  لینوکس/سایر پلتفرم‌ها و مرورگرها وجود ندارند.
- **Stylelint:** قانون رنگ خام به‌صورت پلاگین Stylelint پیاده و همهٔ ۷۱ خط رنگ خام غیرتوکنی
  `styles.css` مهاجرت داده شد؛ استثناهای چاپ/ماسک/سواچ از طریق توکن‌ها مستندند.
- **مهر/PDF رسمی:** سیستم چاپ مرورگری برای بروشور، گزارش بازرسی، سربرگ نمونهٔ A4 و کیت چاپ
  نمایشگاهی (برچسب QR خودرو A5، کارت ویزیت ۸۵×۴۸mm و پاکت‌نامه A4) پیاده‌سازی شده است (خروجی از
  پنجرهٔ چاپ/`Save as PDF`، با `@page` A4 و صفحه‌های نام‌دار `label`/`card`، سربرگ تک‌رنگ،
  واترمارک کم‌رنگ، فوتر و QR درون‌خطی بدون سرویس خارجی). با این حال تولید PDF سمت سرور، امضای
  دیجیتال/PDF-A، آماده‌سازی چاپخانه‌ای (CMYK/ICC/bleed/crop mark) و مجوز/تأیید چاپی رسمی وجود
  ندارد؛ حداقل‌های چاپی در راهنمای کاربرد «پیشنهاد عملیاتی» هستند و باید با چاپخانه تأیید شوند.
  خوانایی QR فقط روی رندر PDF محلی (Chromium + `zxing-cpp`) بررسی شده و اسکن روی چاپگر واقعی
  تأییدنشده است.
- **هویت اصلی برند:** ثبت‌شده در همین برندبوک — A (Aurelia V) نشان اصلی و B (Prism Emblem) نشان
  برنامه/فاوآیکن است؛ C/D/E جایگزین‌های کمپین و گالری‌اند و جایگزین هویت اصلی نمی‌شوند.
- **قالب ایمیل:** `EmailTemplates.cs` قالب HTML برند (تأیید ایمیل و بازیابی رمز) را با
  `email-header.png`، preheader، ساختار جدولی/درون‌خطی، متن جایگزین و fallback متنی می‌سازد و
  تست واحد آن سبز است؛ ارسال واقعی SMTP/Mailpit و رندر دستی در کلاینت‌های ایمیل (Gmail/Outlook/
  Apple Mail) در این محیط تأییدنشده باقی مانده است.

## ۹) تست و بازبینی

- `pnpm quality:test` — برابری ۴۲ تم و ۷ Light Recipe، کنتراست AA (شامل پنج تم روشن)، تم خودکار
  زمانی/سیستم، برابری کنترل‌های فینیش/هاله/زاویه و اعمال اتمیک دستور با بوت‌استرپ، نبود رنگ
  خام، دارایی‌های برند (آیکن تطبیقی،
  مونوگرام، لاک‌آپ‌ها، هدر ایمیل)، قالب برند ایمیل، گالری دارایی‌ها/پیش‌نمایش ایمیل/کیت چاپ و
  کیت چاپ نمایشگاهی در Brand Playground، سیستم چاپ اسناد (`print.test.mjs` شامل صفحه‌های نام‌دار،
  QR بدون `innerHTML`/سرویس خارجی و هم‌گامی ترجمه‌ها)، تولید سرویس‌ورکر و گاردهای کیفیت
  فرانت‌اند.
- `dotnet test tests/Velora.UnitTests --filter EmailDeliveryTests` — ساخت قالب ایمیل برند،
  هدر `email-header.png`، preheader، کدگذاری لینک و fallback متنی.
- `pnpm --dir src/Clients/web run lint`، `lint:css`، `typecheck`، `build`، `build-storybook`،
  `pnpm web:size`، `lint:i18n`، `lint:forbidden`، `link-check`.
- `pnpm web:quality` — Visual Regression (۳۴ بیس‌لاین: ۹ مسیر تیره + ۲۵ بیس‌لاین پنج تم روشن)،
  axe مسیرها (تم تیره + پنج تم روشن، به‌همراه پنل باز Light Recipes)، ممیزی کنتراست محاسبه‌شدهٔ
  ۴۲ تم و تعامل اتمیک دستورها، View Transitions و ۵ تست چاپ
  (`quality-tests/print.spec.ts` شامل برچسب نمایشگاهی صفحهٔ خودرو و کیت نمایشگاهی Brand Playground)
  روی دادهٔ mock؛ `pnpm web:quality:storybook` — axe همهٔ استوری‌ها؛ `pnpm web:quality:pwa` —
  کنترل Service Worker، پیش‌کش پوسته، ناوبری آفلاین و پاک‌سازی کش قدیمی.
- جزئیات کامل: [`docs/engineering/frontend-quality.md`](../engineering/frontend-quality.md).
