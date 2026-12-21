# هویت بصری و لوگوی VELORA (Brand & Logo)

**منبع یگانهٔ حقیقت کد:** `src/Clients/web/src/components/BrandMark.tsx` (نشان‌ها و رفتار تعاملی)،
`src/Clients/web/src/styles.css` (حرکت‌ها و توکن‌های `--brand-*`)، `src/Clients/web/public/favicon.svg`
(آیکن مرورگر) و `src/Clients/web/scripts/generate-brand-assets.mjs` (تولید قطعی آیکن‌ها و OG).

نشان‌های VELORA برداری (SVG درون‌خطی)، بدون فایل خارجی و سازگار با CSP سخت‌گیرانه هستند؛ رنگ‌ها
از پالت ثابت `--brand-*` می‌آیند تا لوگو در هر ۲۳ تم یکسان بماند و فقط هاله/نور محیط با تم
هماهنگ شود. کتاب کامل برند در [`brand-book.md`](brand-book.md) آمده است.

## ۱) پنج کانسپت ثبت‌شده

پنج «برد مفهومی» برداری در `docs/brand/concepts/` نگهداری می‌شوند:

| کانسپت | فایل | ایده | وضعیت در محصول |
|---|---|---|---|
| **A — Aurelia V** | [`concepts/concept-a-aurelia-v.svg`](concepts/concept-a-aurelia-v.svg) | «V» طلایی از دو پرتو نور همگرا با هالهٔ گرم و درخشش آبی یخی | پیاده‌سازی‌شده در `BrandMark` (هدر و صفحهٔ درباره ما) |
| **B — Prism Emblem** | [`concepts/concept-b-prism-emblem.svg`](concepts/concept-b-prism-emblem.svg) | نشان شش‌ضلعی منشوری با حلقهٔ رنگ‌تاب و «V» طلایی | پیاده‌سازی‌شده در `BrandEmblem`، `favicon.svg`، آیکن‌های PWA و OG |
| **C — Aurora Ribbon** | [`concepts/concept-c-aurora-ribbon.svg`](concepts/concept-c-aurora-ribbon.svg) | روبان پیوستهٔ کروم مایع با بازتاب شفق (فیروزه‌ای/بنفش/طلایی) | کانسپت جایگزین برای کمپین‌ها و تصویرسازی |
| **D — Aperture V** | [`concepts/concept-d-aperture-v.svg`](concepts/concept-d-aperture-v.svg) | هفت تیغهٔ دیافراگم دور «V» طلایی با پرتوی نور عبوری | پیاده‌سازی‌شده در `BrandAperture` و گالری `/styleguide` |
| **E — Velocity V** | [`concepts/concept-e-velocity-v.svg`](concepts/concept-e-velocity-v.svg) | دو ردّ نور همگرا روی نگین منشوری و «V» تیره | پیاده‌سازی‌شده در `BrandVelocity` و گالری `/styleguide` |

![کانسپت A — Aurelia V](concepts/concept-a-aurelia-v.svg)

![کانسپت B — Prism Emblem](concepts/concept-b-prism-emblem.svg)

![کانسپت C — Aurora Ribbon](concepts/concept-c-aurora-ribbon.svg)

![کانسپت D — Aperture V](concepts/concept-d-aperture-v.svg)

![کانسپت E — Velocity V](concepts/concept-e-velocity-v.svg)

> کانسپت‌های برداری به‌جای تصاویر رستری تولید شدند تا در هر اندازه و در همهٔ ۲۳ تم تیره شارپ
> بمانند و به ابزار یا مجوز خارجی وابسته نباشند.

## ۲) دارایی‌های برند (Assets)

| دارایی | مسیر | توضیح |
|---|---|---|
| آیکن مرورگر | `public/favicon.svg` | Prism Emblem برداری (B) |
| آیکن PWA | `public/icon-192.png`، `public/icon-512.png` | PNG قطعی از B با `sharp` |
| آیکن maskable | `public/maskable-512.png` | زمینهٔ کامل برای برش سیستم‌عامل |
| Apple touch icon | `public/apple-touch-icon.png` | ۱۸۰×۱۸۰ |
| تصویر Open Graph | `public/og-image.png` | ۱۲۰۰×۶۳۰، برای `og:image` و `twitter:image` |
| مانیفست | `public/manifest.webmanifest` | نام، رنگ‌ها و آیکن‌های نصب؛ **بدون Service Worker/offline** |
| واترمارک | `public/velora-watermark.svg` | تک‌رنگ طلایی تیره برای PDF/چاپ |
| اسکریپت تولید | `scripts/generate-brand-assets.mjs` | `pnpm web:brand` — خروجی قطعی و بازتولیدپذیر |

`index.html` به `manifest.webmanifest`، `apple-touch-icon`، `icon-192` و `og-image.png` لینک می‌دهد.
`seo.ts` برای صفحات ایستا نیز `og:image` و `twitter:card=summary_large_image` را با همان تصویر
تولید می‌کند.

> **محدوده:** مانیفست و آیکن‌ها پیاده‌سازی شده‌اند؛ Service Worker واقعی برای offline/caching
> هنوز پیاده‌سازی نشده و `public/mockServiceWorker.js` فقط برای MSW توسعه است. View Transitions
> فقط در CSS (`@view-transition`) اعلام شده و به مرورگرهای پشتیبان وابسته است.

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
- **حالت‌ها:** پیش‌فرض/ساکن، هاور/دنبال‌کننده (`data-lit="true"`)، فعال (`:active`) و تک‌رنگ (`mono`).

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
<BrandAperture />                                    // D — Aperture V
<BrandVelocity />                                    // E — Velocity V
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
- صفحهٔ بازبینی زنده: `/styleguide` (بخش «نشان برند») — شامل A، B، D و E و نسخهٔ تک‌رنگ.
- برای چاپ/PDF از `velora-watermark.svg` با رنگ طلایی تیره استفاده شود، نه OG رنگی.

## ۶) تست‌ها

- `src/Clients/web/e2e/ui-components.spec.ts`: رندر اجزای نوری، هر پنج نشان برند، هالهٔ ورودی،
  نور دنبال‌کنندهٔ سطوح شیشه‌ای و حرکت/بازگشت نشان برند با نشانگر.
- `src/Clients/web/e2e/theme.spec.ts`: وجود ۲۳ گزینهٔ تم، انتخاب تم نورانی (Solar Amber) و
  ماندگاری آن در کوکی پس از reload، شدت نور، تم خودکار، پیش‌نمایش زنده و ارز نمایشی.
- `tools/quality/lib/brand.test.mjs`: وجود فایل‌های کانسپت A–E، دارایی‌های PNG/OG/واترمارک،
  ابعاد آیکن‌ها و ارجاع‌های `index.html`/`manifest.webmanifest`.
- `tools/quality/lib/theme.test.mjs`: برابری ۲۳ تم و کنتراست AA همهٔ پالت‌ها.
