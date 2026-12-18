# هویت بصری و لوگوی VELORA (Brand & Logo)

**منبع یگانهٔ حقیقت کد:** `src/Clients/web/src/components/BrandMark.tsx` (نشان‌ها و رفتار تعاملی)،
`src/Clients/web/src/styles.css` (حرکت‌ها و توکن‌های `--brand-*`) و
`src/Clients/web/public/favicon.svg` (آیکن مرورگر).

نشان‌های VELORA برداری (SVG درون‌خطی)، بدون فایل خارجی و سازگار با CSP سخت‌گیرانه هستند؛ رنگ‌ها
از پالت ثابت `--brand-*` می‌آیند تا لوگو در هر ۲۸ تم یکسان بماند و فقط هاله/نور محیط با تم
هماهنگ شود.

## ۱) سه کانسپت ثبت‌شده

سه «برد مفهومی» برداری در `docs/brand/concepts/` نگهداری می‌شوند:

| کانسپت | فایل | ایده | وضعیت در محصول |
|---|---|---|---|
| **A — Aurelia V** | [`concepts/concept-a-aurelia-v.svg`](concepts/concept-a-aurelia-v.svg) | «V» طلایی از دو پرتو نور همگرا با هالهٔ گرم و درخشش آبی یخی | پیاده‌سازی‌شده در `BrandMark` (هدر و صفحهٔ درباره ما) |
| **B — Prism Emblem** | [`concepts/concept-b-prism-emblem.svg`](concepts/concept-b-prism-emblem.svg) | نشان شش‌ضلعی منشوری با حلقهٔ رنگ‌تاب و «V» طلایی | پیاده‌سازی‌شده در `BrandEmblem` و `favicon.svg` |
| **C — Aurora Ribbon** | [`concepts/concept-c-aurora-ribbon.svg`](concepts/concept-c-aurora-ribbon.svg) | روبان پیوستهٔ کروم مایع با بازتاب شفق (فیروزه‌ای/بنفش/طلایی) | کانسپت جایگزین برای کمپین‌ها و تصویرسازی |

![کانسپت A — Aurelia V](concepts/concept-a-aurelia-v.svg)

![کانسپت B — Prism Emblem](concepts/concept-b-prism-emblem.svg)

![کانسپت C — Aurora Ribbon](concepts/concept-c-aurora-ribbon.svg)

> کانسپت‌های برداری به‌جای تصاویر رستری تولید شدند تا در هر اندازه و در هر دو تم روشن/تیره
> شارپ بمانند و به ابزار یا مجوز خارجی وابسته نباشند.

## ۲) رفتار تعاملی نشان

`BrandMark` و `BrandEmblem` با حرکت نشانگر روی خودشان زنده می‌شوند:

- **چرخش سه‌بعدی ملایم (tilt):** حداکثر ۱۰ درجه حول محور X و ۱۴ درجه حول محور Y از طریق
  متغیرهای محلی `--logo-tilt-x` و `--logo-tilt-y`؛ با خروج نشانگر به `0deg` برمی‌گردد.
- **نور اسپکولار دنبال‌کنندهٔ نشانگر:** دایرهٔ `.brand-spec` با گرادیان شعاعی سفید/طلایی در
  مختصات نشانگر حرکت می‌کند و با `mix-blend-mode: screen` روی «V» می‌نشیند.
- **حلقهٔ منشوری چرخان:** `.brand-orbit` (Aurelia) و `.brand-emblem-orbit` (Prism) آرام دور نشان
  می‌چرخند و در حالت فعال پررنگ‌تر می‌شوند.
- **درخشش روی «V»:** `.brand-glint` یک باریکهٔ نور با `stroke-dashoffset` روی ضلع چپ «V» می‌دواند؛
  `.brand-beam` پرتو آبی موجود را جارو می‌کند و `.brand-spark` در نوک پایین «V» نبض می‌زند.
- **هدر:** هاور روی لینک برند (`BrandMark` در `Header.tsx`) کادر `.brand-glyph` را روشن‌تر و
  هاله‌دار می‌کند و کلیک آن را کمی فشرده (`scale(0.95)`) می‌کند.
- **حالت‌ها:** پیش‌فرض/ساکن، هاور/دنبال‌کننده (`data-lit="true"`)، فعال (`:active`) و تک‌رنگ
  (`mono`).

### دسترس‌پذیری و عملکرد

- هر دو نشان تزئینی‌اند (`aria-hidden="true"` + `focusable="false"`) و نام دسترس‌پذیر از لینک یا
  عنوان اطراف می‌آید؛ در `Header.tsx` لینک برند `aria-label` دارد.
- `prefers-reduced-motion: reduce`: هم کد JS هیچ متغیر tilt/نور نمی‌نویسد و هم CSS تمام
  انیمیشن‌ها و گذارهای نشان را خاموش می‌کند.
- در نمای موبایل (`max-width: 720px`) انیمیشن‌های `.brand-halo`، `.brand-beam`،
  `.brand-orbit`، `.brand-emblem-orbit`، `.brand-glint` و `.brand-spark` خاموش می‌شوند تا اولین
  رنگ‌آمیزی و اسکرول سبک بماند.
- شناسه‌های گرادیان از `useId` ساخته می‌شوند تا چند نشان در یک صفحه (هدر، درباره ما،
  `/styleguide`) بدون تداخل و با Hydration سازگار باشند.
- بدون جاوااسکریپت، SVG به‌صورت استاتیک کامل رندر می‌شود.

## ۳) API

```tsx
<BrandMark className="brand-glyph-svg" />           // نشان Aurelia V تعاملی
<BrandMark mono className="brand-logo-mono" />       // تک‌رنگ برای مهر/چاپ
<BrandMark interactive={false} />                    // استاتیک (بدون شنوندهٔ نشانگر)
<BrandEmblem className="about-glyph-svg" />          // نشان منشوری تعاملی
```

| پراپ | نوع | پیش‌فرض | توضیح |
|---|---|---|---|
| `className` | `string?` | — | کلاس اندازه/جای‌گذاری از بیرون |
| `mono` | `boolean` | `false` | تک‌رنگ با `currentColor`؛ بدون هاله/پرتو/تعامل |
| `interactive` | `boolean` | `true` | فعال‌سازی tilt و نور دنبال‌کنندهٔ نشانگر |

## ۴) قواعد استفاده

- حداقل اندازهٔ نشان در رابط: ۳۰px (هدر)؛ برای آیکن برنامه/مهر از `BrandEmblem` استفاده شود.
- فضای امن دور نشان حداقل به اندازهٔ ¼ عرض نشان باشد؛ نشان را کشیده یا چرخانده (به‌جز tilt
  تعاملی) نمایش ندهید.
- روی زمینه‌های روشن از نسخهٔ رنگی با کادر `.brand-glyph`/`.brand-logo-tile` استفاده شود؛ نسخهٔ
  `mono` فقط با `color: var(--gold)` یا رنگ چاپی تأییدشده.
- صفحهٔ بازبینی زنده: `/styleguide` (بخش «نشان برند») — شامل نشان تعاملی، تک‌رنگ و نشان منشوری.

## ۵) تست‌ها

- `src/Clients/web/e2e/ui-components.spec.ts`: رندر اجزای نوری، هالهٔ ورودی، نور دنبال‌کنندهٔ
  سطوح شیشه‌ای و حرکت/بازگشت نشان برند با نشانگر.
- `src/Clients/web/e2e/theme.spec.ts`: وجود ۲۸ گزینهٔ تم، انتخاب تم نورانی جدید (Pearl Ivory) و
  ماندگاری آن در کوکی پس از reload.
