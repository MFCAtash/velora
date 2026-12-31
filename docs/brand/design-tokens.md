# توکن‌های طراحی VELORA (Brand Design Tokens)

**منبع یگانهٔ حقیقت:** `src/Clients/web/src/styles.css` — بلوک `:root` (توکن‌های پایه) و بلوک‌های
`[data-theme="…"]` (توکن‌های معنایی هر تم). هیچ کامپوننتی نباید رنگ/شعاع/فاصلهٔ خام بنویسد؛ همه
باید از این متغیرها بخوانند.

> فهرست کامل **۴۲ تم** رنگ (۲۳ تم قبلی + ۱۴ تیره + ۵ روشن جدید، شامل `pearl-daylight`،
> `ivory-sand`، `zarrin-qalam`، `mah-kavir` و `firouzeh-dawn`) و هفت **Light Recipe** در
> [themes.md](themes.md) آمده است. کامپوننت‌های پایه و محصول در
> [components.md](components.md) و کتاب کامل برند در [brand-book.md](brand-book.md) معرفی شده‌اند.

## ۱) دو لایهٔ رنگ

- **پالت هستهٔ برند** (`--brand-*`) ثابت و مستقل از تم است و فقط برای نشان برند، favicon، آیکن‌ها و
  تصویرسازی استفاده می‌شود تا لوگو در همهٔ تم‌ها یکسان بماند.
- **رنگ‌های معنایی تم** (`--gold`, `--ink`, `--surface`, …) با تغییر تم عوض می‌شوند و رابط کاربری
  از آن‌ها می‌خواند.

| توکن | مقدار | کاربرد |
|---|---|---|
| `--brand-gold-100` | `#F6E7BB` | هایلایت طلایی |
| `--brand-gold-300` | `#E0C77E` | گرادیان میانی |
| `--brand-gold-500` | `#C8A24A` | طلای اصلی برند |
| `--brand-gold-700` | `#8E6B22` | سایهٔ طلایی |
| `--brand-obsidian` | `#0B0E14` | کاشی تیرهٔ لوگو |
| `--brand-beam` | `#8ED4FF` | پرتو نور روی «V» |
| `--brand-prism-blue` | `#6FC3FF` | حلقهٔ رنگ‌تاب |
| `--brand-prism-violet` | `#C9A0FF` | حلقهٔ رنگ‌تاب |
| `--brand-prism-jade` | `#6FD9BC` | حلقهٔ رنگ‌تاب |

### توکن‌های کاغذ و چاپ (Print paper)

این توکن‌ها در `:root` تعریف می‌شوند و عمداً **مستقل از تم فعال** هستند تا اسناد چاپی روی
کاغذ روشن و با کنتراست AA چاپ شوند، حتی وقتی رابط روی یکی از تم‌های تیره است. `--paper` نام
توکن سطح تیرهٔ تم است و با `--paper-sheet`/`--print-paper` چاپی اشتباه نشود.

| توکن | مقدار | کاربرد |
|---|---|---|
| `--paper-sheet` | `#fbfaf7` | زمینهٔ برگهٔ چاپی روی نمایش (پیش‌نمایش کیت چاپ) |
| `--paper-ink` | `#17181c` | متن اصلی روی کاغذ |
| `--paper-muted` | `#6b6d74` | متن کم‌رنگ/متادیتای کاغذ |
| `--paper-accent` | `#8a6d1f` | اکسنت طلایی تیره روی کاغذ |
| `--paper-rule` | `rgba(0, 0, 0, 0.08)` | خطوط جداکننده روی کاغذ |
| `--print-paper` | `#fff` | پس‌زمینهٔ سفید خروجی چاپ/PDF |
| `--paper-success-text` / `--paper-success-soft` | `#1f6b3a` / `#e6f4ea` | وضعیت سالم گزارش بازرسی در چاپ |
| `--paper-warning-text` / `--paper-warning-soft` | `#7a4b00` / `#fdf1d6` | وضعیت «تحت نظر» در چاپ |
| `--paper-danger-text` / `--paper-danger-soft` | `#9b1c1c` / `#fbe9e9` | وضعیت نیازمند توجه/حذف در چاپ |

در بلوک `@media print`، گزارش بازرسی (`.inspection.print-sheet`) توکن‌های معنایی تم خود
(`--ink`, `--ink-soft`, `--muted`, `--gold`, `--line`, `--surface`, `--surface-2`, `--paper`,
`--success-*`, `--warning-*`, `--danger`) را روی همین پالت کاغذ نگاشت می‌کند. جزئیات معماری چاپ
در [`print.md`](print.md) آمده است.

## ۲) مقیاس شعاع

| توکن | مقدار |
|---|---|
| `--radius-xs` | `8px` |
| `--radius-sm` | `10px` |
| `--radius-md` | `16px` |
| `--radius-lg` | `24px` |
| `--radius-xl` | `30px` |
| `--radius-pill` | `999px` |

## ۳) مقیاس فاصله (پایهٔ ۴px)

`--space-1` ۴ · `--space-2` ۸ · `--space-3` ۱۲ · `--space-4` ۱۶ · `--space-5` ۲۴ · `--space-6` ۳۲ ·
`--space-7` ۴۸ · `--space-8` ۶۴

## ۴) ارتفاع (Elevation)

| توکن | کاربرد |
|---|---|
| `--elev-1` | کارت‌های معمولی (نام مستعار: `--shadow-card`) |
| `--elev-2` | پنل‌های شناور (نام مستعار: `--shadow-soft`) |
| `--elev-3` | مودال/اورلی |

## ۵) هاله، درخشش و شدت نور (Glow / Halo / Light)

این‌ها از `--gold` تم فعال مشتق می‌شوند و با تغییر تم بازرنگ می‌شوند:

| توکن | کاربرد |
|---|---|
| `--glow` | حلقهٔ نوری + سایهٔ رنگی برای کارت‌های شاخص |
| `--halo-sm` | هالهٔ نشان برند در هدر |
| `--halo-md` | هالهٔ نشان در صفحهٔ «درباره ما» |
| `--halo-lg` | درخشش تأکیدی (دکمه/نشان) |
| `--reflect-strength` | شدت بازتاب سطوح؛ با `data-light` تغییر می‌کند |
| `--glow-strength` | شدت هاله/درخشش؛ با `data-light` تغییر می‌کند |

| `data-light` | `--reflect-strength` | `--glow-strength` | کاربرد |
|---|---|---|---|
| `soft` | `0.32` | کاهش‌یافته | محیط کم‌نور و کم‌حرکت |
| `balanced` | `1` (پیش‌فرض) | `1` (پیش‌فرض) | حالت متعادل |
| `cinematic` | `1.28` | افزایش‌یافته | جلوهٔ نمایشی |

`prefers-reduced-motion: reduce` شدت‌ها را در CSS خنثی می‌کند و کد JS نیز متغیرهای spotlight/logo
را نمی‌نویسد.

### جلای سطح، هاله و زاویهٔ بازتاب (Finish / Halo / Reflect)

| توکن | پیش‌فرض | `data-finish="matte"` | `data-finish="glass"` | `data-finish="chrome"` |
|---|---|---|---|---|
| `--finish-blur` | `16px` | `0px` | `16px` | `26px` |
| `--finish-saturate` | `150%` | `100%` | `150%` | `190%` |
| `--finish-sheen` | `1` | `0.28` | `1` | `1.5` |

| `data-halo` | `--halo-speed` | اثر |
|---|---|---|
| `off` | `1` | همهٔ انیمیشن‌های برند با `animation: none !important` متوقف می‌شوند |
| `slow` | `1.7` | مدت انیمیشن‌ها ۱٫۷ برابر (آرام‌تر) |
| `normal` | `1` | پیش‌فرض |
| `fast` | `0.55` | مدت انیمیشن‌ها ۰٫۵۵ برابر (تندتر) |

- `--reflect-angle` (پیش‌فرض `135deg`، بازهٔ ۰ تا ۳۴۵ با گام ۱۵) روی `:root` از کوکی
  `velora_angle` ست می‌شود؛ همهٔ `--cta-bg`/`--cta-bg-hover`، نوار `.ui-glass::before` و
  `.theme-preview::before` از آن می‌خوانند.
- `--logo-tile` پس‌زمینهٔ کاشی نشان را تعیین می‌کند؛ در تم‌های روشن عمداً تیره می‌ماند.
- `.site-footer` پس‌زمینهٔ `--brand-900` و متن `--footer-text` دارد؛ در تم‌های روشن
  `--brand-900` تیره می‌ماند اما `--footer-text` روشن است (`#c8ced8` برای `pearl-daylight`،
  `#d6c8b4` برای `ivory-sand`، `#d9cdb8` برای `zarrin-qalam`، `#d8cbb8` برای `mah-kavir` و
  `#cbe2dc` برای `firouzeh-dawn`) تا نسبت ≥ ۴٫۵:۱ حفظ شود.
- `data-contrast="more"` (یا `prefers-contrast: more`) `--line` را به ۳۴٪ `--ink` تقویت و کادر
  سطوح شیشه‌ای/پنل‌ها را ۲px می‌کند.

## ۶) تایپوگرافی

| توکن | مقدار |
|---|---|
| `--font-fa` | `"Amiri", "Scheherazade New", "Times New Roman", serif` (فارسی، Naskh ادبی) |
| `--font-en` | `"DM Sans", "Segoe UI", system-ui, sans-serif` (متن انگلیسی) |
| `--font-sans` | `"DM Sans", "Amiri", "Scheherazade New", "Segoe UI", system-ui, sans-serif` |
| `--font-display` | فارسی: `"Amiri", …`؛ انگلیسی (`html[lang="en"]`): `"Cormorant Garamond", "DM Sans", Georgia, serif` |
| `--text-display` | `clamp(28px, 4.4vw, 44px)` |
| `--text-title` | `clamp(20px, 2.4vw, 28px)` |
| `--text-body` | `15px` |
| `--text-caption` | `11px` |
| `--leading-body` | `1.7` |

## ۷) قواعد استفاده

۱. هیچ مقدار رنگ خامی در کامپوننت‌های `components/ui/*.tsx` نوشته نشود؛ فقط توکن یا `color-mix` روی
   توکن. نگاشت `BrandMark.tsx` برای گرادیان‌های SVG برند استثنای مستند است (پالت ثابت `--brand-*`).
۲. پالت `--brand-*` برای لوگو و تصویرسازی؛ رنگ رابط کاربری از توکن‌های تم.
۳. هر توکن جدید باید در `:root` (یا بلوک تم مربوطه) تعریف و در همین سند ثبت شود.
۴. حرکت‌ها باید به `prefers-reduced-motion` احترام بگذارند (نمونه: `.brand-halo`, `.brand-beam`,
   `.brand-orbit`, `.brand-glint`).
۵. نشان‌های تعاملی متغیرهای محلی `--logo-tilt-x` و `--logo-tilt-y` را روی خود SVG می‌نویسند؛ این‌ها
   توکن سراسری نیستند و فقط برای tilt همان نشان‌اند.
۶. هر جفت متن معنایی و هر توقف گرادیان CTA باید WCAG AA (≥ ۴٫۵:۱) را پاس کند؛
   `tools/quality/lib/theme.test.mjs` این را برای همهٔ ۴۲ تم بررسی می‌کند و Theme Studio همین
   نسبت‌ها را زنده از مقادیر محاسبه‌شدهٔ CSS می‌سنجد.
۷. قانون Stylelint `velora/no-raw-colors` (در `src/Clients/web/stylelint.config.mjs` و پلاگین
   `stylelint.velora-no-raw-colors.mjs`) هر رنگ خام (hex، `rgb/rgba`، `hsl/hsla`، `hwb`، `lab/lch`،
   `oklab/oklch` و نام رنگ) را بیرون از اعلان‌های custom property در CSS گزارش می‌کند؛
   اجرا: `pnpm --dir src/Clients/web run lint:css`. تست `tools/quality/lib/theme.test.mjs` هم
   نبود رنگ خام در `components/ui/*.tsx` را بررسی می‌کند. توکن‌های استثنای چاپ/ماسک/سواچ:
   `--paper-*`، `--print-paper`، `--mask-ink`، `--wheel-*`، `--overlay-*` و `--ink-black` در
   `styles.css`.
۸. پالت ایمیل تراکنشی در `EmailTemplates.cs` ثابت است (پس‌زمینهٔ `#0B0E14`، کارت `#141821`،
   عنوان `#F6F3EA`، متن `#D5D0C6`، لینک `#D8BC7E`، دکمهٔ `#C8A24A` با متن `#0B0E14`) و
   نسبت‌های AA آن در [`usage-guide.md`](usage-guide.md#۴-قالب-ایمیل-تراکنشی) ثبت شده است.

## ۸) پیش‌نمایش زنده

صفحهٔ `/styleguide` همهٔ توکن‌ها، کامپوننت‌ها و نشان‌های برند را روی ۴۲ تم نشان می‌دهد و شامل
**Theme Studio** (مقایسهٔ A/B، کارت‌های هفت Light Recipe با پیش‌نمایش جلوه‌ها و اعمال اتمیک،
سنجش زندهٔ AA/AAA، کپی توکن‌ها و لینک `?a=&b=` / `?a=&b=&recipe=`) و **Brand Playground**
(مقایسهٔ A–E، لاک‌آپ‌ها و کیت چاپ/سربرگ A4) است. نمونهٔ اولیهٔ
`src/Clients/web/preview/identity.html` فقط مرجع تاریخی ۹ تم هاله/نورانی است.
