# تم‌های رنگ VELORA (Theme Catalogue)

**منبع یگانهٔ حقیقت:** `src/Clients/web/src/theme/themes.ts` (شناسه‌ها، سواچ‌ها، رنگ نوار مرورگر) و
`src/Clients/web/src/styles.css` (بلوک‌های `[data-theme="…"]` و گرادیان دکمهٔ `--cta-*`).

- انتخاب تم در کوکی `velora_theme` ذخیره می‌شود (بدون هیچ‌گونه Web Storage).
- پیش‌فرض: `obsidian` («اُبسیدیان طلایی»).
- نشان برند (لوگو) همیشه از پالت ثابت `--brand-*` می‌خواند، پس در همهٔ تم‌ها یکسان می‌ماند؛ فقط
  رنگ‌های رابط کاربری (`--gold`, `--ink`, `--surface`, `--cta-*`, …) با تم عوض می‌شوند.
- مجموع: **۴۲ تم** = ۲۳ تم موجود (بدون تغییر در شناسه و ترتیب) + ۱۹ تم جدید: ۱۴ تیره + ۵ روشن.
- تم‌های روشن (`pearl-daylight`, `ivory-sand`, `zarrin-qalam`, `mah-kavir`, `firouzeh-dawn`)
  بازنویسی کامل توکن‌های معنایی دارند (`--paper`, `--surface`, `--ink`, `--muted`, `--line`,
  `--gold`, `--cta-*`, `--logo-tile`, `--footer-text`) و `color-scheme: light` را اعلام می‌کنند؛
  کاشی لوگو و فوتر (`--brand-900` تیره) تیره می‌مانند و `--footer-text` در تم‌های روشن روشن است
  (`#c8ced8` / `#d6c8b4` / `#d9cdb8` / `#d8cbb8` / `#cbe2dc`) تا نسبت‌های
  ۱۱٫۴۴ / ۱۱٫۲۶ / ۱۱٫۶۲ / ۱۰٫۹۸ / ۱۱٫۸۲ حفظ شود. این مورد با axe روی همهٔ مسیرهای
  `route-a11y` (۲۲ مسیر × دو زبان) و گارد ایستای `--footer-text`/`--brand-900` محافظت می‌شود.
- **نقشهٔ حالت سیستم:** `systemThemeMap = { light: 'pearl-daylight', dark: 'obsidian' }`؛
  با `prefers-color-scheme: light` پالت روشن و در غیر آن اُبسیدیان انتخاب می‌شود.

## تم‌های پایه (۱۰ تم)

| # | شناسه | نام فارسی | نام انگلیسی | روشن/تیره |
|---|---|---|---|---|
| ۱ | `obsidian` | اُبسیدیان طلایی | Obsidian Gold | تیره |
| ۲ | `sapphire` | سفایر نیمه‌شب | Midnight Sapphire | تیره |
| ۳ | `rosso` | روسو کورسا | Rosso Corsa | تیره |
| ۴ | `emerald` | زمرد شب | Emerald Noir | تیره |
| ۵ | `bronze` | برنز صحرا | Desert Bronze | تیره |
| ۶ | `amethyst` | آمیتیست شب | Amethyst Night | تیره |
| ۷ | `monaco` | موناکو | Monaco Navy | تیره |
| ۸ | `carbon` | کربن لایم | Carbon Lime | تیره |
| ۹ | `bordeaux` | بوردو مخملی | Bordeaux Velvet | تیره |
| ۱۰ | `teal` | تیل اقیانوس | Ocean Teal | تیره |

## تم‌های هاله (۴ تم — بستهٔ اول هویت بصری)

| # | شناسه | نام فارسی | نام انگلیسی | روشن/تیره |
|---|---|---|---|---|
| ۱۱ | `aurora` | اوبسیدین شفق | Obsidian Aurora | تیره |
| ۱۲ | `nebula` | سحابی بنفش | Nebula Violet | تیره |
| ۱۳ | `voltage` | ولتاژ سایان | Voltage Cyan | تیره |
| ۱۴ | `ember` | اخگر سرخ | Crimson Ember | تیره |

## تم‌های نورانی (۵ تم — بستهٔ دوم هویت بصری)

| # | شناسه | نام فارسی | نام انگلیسی | روشن/تیره | ویژگی نوری |
|---|---|---|---|---|---|
| ۱۵ | `solar` | کهربای خورشیدی | Solar Amber | تیره | شب عنبری با هالهٔ طلایی خورشید |
| ۱۶ | `magenta` | سرخابی نئون | Neon Magenta | تیره | شب آلو با درخشش سرخابی داغ |
| ۱۷ | `indigo` | نیلی الکتریک | Electric Indigo | تیره | نیمه‌شب نیلی با نبض بنفش-آبی |
| ۱۸ | `copper` | مس غروب | Copper Sunset | تیره | ذغالی-مسی با هالهٔ اخگر گرم |
| ۱۹ | `holo` | هولو منشوری | Holo Prism | تیره | ابسیدین با رنگ‌تاب رنگین‌کمانی |

## تم‌های تکمیلی (۴ تم — نسل سوم)

| # | شناسه | نام فارسی | نام انگلیسی | روشن/تیره | ویژگی |
|---|---|---|---|---|---|
| ۲۰ | `solaris` | سولاریس کهربایی | Solaris Amber | تیره | کهربای گرم روی umber عمیق؛ دومین پالت طلایی |
| ۲۱ | `abyss` | اعماق فیروزه‌ای | Abyss Teal | تیره | فیروزه‌ای زیست‌تاب روی اقیانوس تیره |
| ۲۲ | `titanium` | تیتانیوم یخی | Frost Titanium | تیره | نقره‌ای برس‌خورده و آبی سرد روی گرافیت |
| ۲۳ | `velvet` | مخمل یاقوتی | Velvet Rouge | تیره | یاقوتی عمیق با نور رز و هالهٔ نمایشی ملایم |

## تم‌های نسل چهارم (۱۲ تم — ۱۰ تیره + ۲ روشن)

| # | شناسه | نام فارسی | نام انگلیسی | روشن/تیره | ویژگی |
|---|---|---|---|---|---|
| ۲۴ | `liquid-chrome` | کروم مایع | Liquid Chrome | تیره | نقره‌ای سرد و آبی یخی روی گرافیت |
| ۲۵ | `prism-refract` | منشور شکست | Prism Refract | تیره | بنفش و سایان رنگین‌کمانی روی سیاه |
| ۲۶ | `sakura-noir` | ساکورای مخملی | Sakura Noir | تیره | سیاه مخملی با صورتی شکوفهٔ مات |
| ۲۷ | `ocean-abyss` | اقیانوس عمیق | Ocean Abyss | تیره | آبی اقیانوس با هالهٔ فیروزه‌ای |
| ۲۸ | `volcanic-ash` | خاکستر آتشفشان | Volcanic Ash | تیره | خاکستر گرم با مغز اخگر نارنجی |
| ۲۹ | `patina-copper` | مس زنگار | Patina Copper | تیره | مس اکسیدشده و زنگار روی سبز-سیاه |
| ۳۰ | `lunar-silver` | نقرهٔ ماه | Lunar Silver | تیره | نقرهٔ سرد ماه و آبی سنگ‌پهلو |
| ۳۱ | `neon-grid` | شبکهٔ نئون | Neon Grid | تیره | بنفش سایبری و سایان روی شبکهٔ سیاه |
| ۳۲ | `royal-garnet` | یاقوت سلطنتی | Royal Garnet | تیره | یاقوت عمیق با نور شامپاینی |
| ۳۳ | `celestial-gold` | طلای آسمانی | Celestial Gold | تیره | آسمان شب سرمه‌ای با ستاره‌های طلایی |
| ۳۴ | `pearl-daylight` | مروارید روشن | Pearl Daylight | **روشن** | سفید مرواریدی گرم، مرکب تیره و طلای عتیقه |
| ۳۵ | `ivory-sand` | عاج و شن | Ivory Sand | **روشن** | عاج گرم با اکسنت برنز ملایم |

## تم‌های نسل پنجم — پالت‌های ایرانی و Light Recipes (۷ تم — ۴ تیره + ۳ روشن)

| # | شناسه | نام فارسی | نام انگلیسی | روشن/تیره | ویژگی |
|---|---|---|---|---|---|
| ۳۶ | `orosi-night` | ارسیِ شب | Orosi Night | تیره | فیروزه‌ای شب و طلای ارسی |
| ۳۷ | `zarrin-qalam` | زرین‌قلم | Zarrin Qalam | **روشن** | کاغذ گرم، طلا و سرمهٔ کلاسیک |
| ۳۸ | `abnus-silver` | آبنوس نقره‌ای | Abnus Silver | تیره | فلز سرد و مینیمال |
| ۳۹ | `anar-yalda` | انار یلدا | Anar Yalda | تیره | انار، طلای گرم و شب یلدا |
| ۴۰ | `mah-kavir` | ماه کویر | Mah Kavir | **روشن** | شن کویر، خاک و آسمان روشن |
| ۴۱ | `sahar-baran` | سحر باران | Sahar Baran | تیره | آبی سحر و طلای باران‌خورده |
| ۴۲ | `firouzeh-dawn` | فیروزهٔ سپیده | Firouzeh Dawn | **روشن** | فیروزه و کاغذ سپیده‌دم |

## شخصی‌سازی (Prefs)

- **جلای سطح (Finish):** سه حالت مات / شیشه‌ای / کروم (`matte` / `glass` / `chrome`) در کوکی
  `velora_finish` و روی `data-finish`؛ توکن‌های `--finish-blur`, `--finish-saturate`,
  `--finish-sheen` را بازتنظیم می‌کند و روی سطوح `.ui-glass`, پس‌زمینهٔ `.brand-glyph` و
  پیش‌نمایش استودیو اثر می‌گذارد (پیش‌فرض `glass`).
- **سرعت هالهٔ نشان (Halo Speed):** `off` / `slow` / `normal` / `fast` در کوکی `velora_halo` و
  `data-halo`؛ ضریب `--halo-speed` روی مدت انیمیشن‌های برند ضرب می‌شود و `off` همهٔ حلقه‌های
  تزئینی برند را با `animation: none !important` متوقف می‌کند (پیش‌فرض `normal`).
- **زاویهٔ بازتاب (Reflection Angle):** عدد ۰ تا ۳۴۵ با گام ۱۵ درجه در کوکی `velora_angle` و
  متغیر `--reflect-angle`؛ همهٔ گرادیان‌های `--cta-bg`/`--cta-bg-hover` و نوار بازتاب
  `.ui-glass::before` و `.theme-preview::before` از این زاویه می‌خوانند. `clampReflectAngle`
  مقدار را نرمال می‌کند.
- **کنتراست بالا:** کوکی `velora_contrast=1` و `data-contrast="more"` روی ریشه؛ همان اثر
  `prefers-contrast: more` (خطوط ۲px و `--line` تقویت‌شده). این کلید در Theme Studio است.
- **تم خودکار زمانی:** کوکی `velora_auto_theme=1`؛ قاعدهٔ قطعی
  `hour >= 7 && hour < 19 ? 'solar' : 'sapphire'` (روز → کهربای خورشیدی، شب → سفیر نیمه‌شب).
  `ThemeProvider` هر ۶۰ ثانیه دوباره ارزیابی می‌کند.
- **تم خودکار سیستم:** کوکی `velora_auto_theme=system`؛ نگاشت روشن → `pearl-daylight` و
  تیره → `obsidian`؛ `ThemeProvider` تغییر `matchMedia('(prefers-color-scheme: light)')` را
  گوش می‌دهد و `theme-init.js` پیش از اولین رنگ‌آمیزی همان نگاشت را اعمال می‌کند.
  انتخاب دستی هر تم (یا خاموش‌کردن حالت) کوکی را پاک و پالت دیده‌شده را ذخیره می‌کند.

- **شدت نور:** سه حالت `soft` / `balanced` / `cinematic` در کوکی `velora_light` و روی
  `data-light` ریشهٔ سند ذخیره می‌شود؛ CSS متغیرهای `--reflect-strength` و `--glow-strength` را
  بازتنظیم می‌کند و `prefers-reduced-motion` همه را خنثی می‌کند.
- **پیش‌نمایش زنده:** با hover/focus روی هر گزینه در `ThemeSwitcher` فقط `data-theme` موقتاً عوض
  می‌شود؛ خروج نشانگر، blur یا Escape پالت ذخیره‌شده را برمی‌گرداند. کلیک آن را قطعی می‌کند.
- **ارز نمایشی:** جابه‌جایی USD/EUR/AED فقط نمایشی و تقریبی است (`~`) و مبلغ منبع/تسویه را تغییر
  نمی‌دهد؛ جزئیات در [`components.md`](components.md).
- **کاهش حرکت:** `PreferencePanel` وضعیت `prefers-reduced-motion` را فقط گزارش می‌کند.

## دستورهای نور (Light Recipes)

هفت ترکیب آماده در `src/Clients/web/src/theme/lightRecipes.ts` تعریف شده‌اند و هر دستور یک پالت
به‌همراه چهار ترجیح جلوه (`finish`, `intensity`, `angle`, `halo`) را با هم اعمال می‌کند:

| دستور | پالت | جلای سطح | شدت نور | زاویه | هاله |
|---|---|---|---|---|---|
| `orosi-night` | `orosi-night` | `glass` | `balanced` | ۱۳۵ | `slow` |
| `zarrin-qalam` | `zarrin-qalam` | `matte` | `soft` | ۱۰۵ | `off` |
| `abnus-silver` | `abnus-silver` | `chrome` | `balanced` | ۱۳۵ | `normal` |
| `anar-yalda` | `anar-yalda` | `glass` | `balanced` | ۱۵۰ | `normal` |
| `mah-kavir` | `mah-kavir` | `glass` | `soft` | ۱۳۵ | `off` |
| `sahar-baran` | `sahar-baran` | `glass` | `cinematic` | ۱۲۰ | `slow` |
| `firouzeh-dawn` | `firouzeh-dawn` | `glass` | `balanced` | ۱۳۵ | `slow` |

- **دسترسی سریع:** `ThemeSwitcher` در هدر فهرست هفت دستور را کنار ۴۲ پالت نشان می‌دهد و انتخاب هر
  دستور، آن را بی‌درنگ اعمال می‌کند.
- **اعمال اتمیک:** یک کنش فروشگاه (`applyLightRecipe`) پالت و چهار ترجیح را با هم می‌نویسد، حالت
  خودکار/سیستم را پاک می‌کند و همان کوکی‌های موجود (`velora_theme`, `velora_finish`,
  `velora_light`, `velora_angle`, `velora_halo`) را ذخیره می‌کند؛ Web Storage استفاده نمی‌شود.
- **استقلال کنترل‌ها:** بعد از اعمال دستور، هر پنج کنترل همچنان جداگانه قابل تغییرند. نشان
  «فعال» فقط وقتی نمایش داده می‌شود که پالت و هر چهار ترجیح فعلی دقیقاً با یک دستور برابر باشند؛
  تغییر هر کنترل آن را نامعتبر می‌کند.
- **کاهش افکت:** `prefers-reduced-motion` حرکت‌ها را در CSS خنثی می‌کند و گزینهٔ Reduce Effects در
  Theme Studio پیش‌نمایش استودیو را مستقل از دستور به `soft`/`matte`/`off` override می‌کند.

## استودیوی تم (Theme Studio)

مسیر `/styleguide` (کامپوننت `ThemeStudio.tsx`) این ابزارها را در اختیار می‌گذارد:

- **انتخاب دو پالت:** فهرست کامل ۴۲ تم گروه‌بندی‌شده به تیره/روشن برای پالت A و B؛ دکمهٔ
  «جابه‌جایی A و B» و «اعمال پالت A به‌عنوان تم من» (وقتی دستوری انتخاب نشده باشد).
- **مقایسهٔ کنار هم:** دو پیش‌نمایش واقعی با کارت، قیمت، نشان، فیلد و دکمهٔ CTA که هر کدام
  `data-theme` مستقل دارند و تم فعال صفحه را تغییر نمی‌دهند.
- **کارت‌های دستور نور:** انتخاب هر یک از هفت دستور، پالت A و جلوه‌های پیش‌نمایش آن (فینیش،
  شدت، زاویه و هاله) را ست می‌کند و `recipe` را در URL نگه می‌دارد؛ دکمهٔ اعمال دستور، پالت و
  چهار جلوه را اتمیک ذخیره می‌کند و نشان «فعال» وضعیت انطباق کامل فعلی را نشان می‌دهد.
- **سنجش زندهٔ کنتراست AA/AAA:** `src/theme/contrast.ts` مقادیر محاسبه‌شدهٔ CSS را از یک عنصر
  کاوشگر با `data-theme` می‌خواند و نسبت WCAG جفت‌های معنایی (متن اصلی/ثانویه/کم‌رنگ روی
  پس‌زمینه، متن روی سطح، اکسنت روی سطح و ضعیف‌ترین توقف گرادیان CTA) را نمایش می‌دهد؛ نشان
  `AAA ✓` برای ≥ ۷:۱، `AA ✓` برای ≥ ۴٫۵:۱ و «زیر AA» در غیر این صورت.
- **کلیدهای Reduce Effects و High Contrast:** فقط روی پیش‌نمایش‌های استودیو
  (`data-light="soft"`، `data-finish="matte"`، `data-halo="off"` و `data-contrast="more"`) اثر
  دارند و تنظیمات سراسری را تغییر نمی‌دهند؛ Reduce Effects جلوه‌های دستور انتخاب‌شده را هم در
  پیش‌نمایش override می‌کند و `--reflect-angle` هر پنل صریح ست می‌شود.
- **لینک اشتراک:** پارامترهای `?a=<id>&b=<id>` و در صورت انتخاب دستور `&recipe=<id>` در URL نگه
  داشته می‌شوند و با «کپی لینک» قابل اشتراک‌اند؛ مسیر زبان (`/styleguide` یا
  `/en/styleguide`) حفظ می‌شود.
- **کپی توکن‌ها:** بلوک CSS یازده توکن کلیدی پالت A (`--ink` تا `--cta-ink`) نمایش و کپی می‌شود.

## دسترس‌پذیری و کنتراست

- `tools/quality/lib/theme.test.mjs` برابری ۴۲ شناسه و هفت Light Recipe را بین `themes.ts`،
  `lightRecipes.ts`، `theme-init.js`، `themeLabels.ts`، `messages.ts`، بلوک‌های CSS و برچسب‌ها
  بررسی می‌کند؛ همچنین برابری `finishIds`/`haloSpeedIds`/`velora_angle` با `theme-init.js` و
  `themeStore.ts`، اعلام `color-scheme` روشن/تیره، نگاشت تم سیستم و اعمال اتمیک/ماندگاری/پیش‌نمایش
  دستورها را در گارد و تست‌ها تضمین می‌کند.
- جفت‌های متنی معنایی (`--ink`/`--paper`، `--ink-soft`/`--paper`، `--ink`/`--surface-2`،
  `--muted`/`--paper`، `--gold`/`--surface`، `--on-brand`/`--brand-500`) و همهٔ توقف‌های گرادیان
  `--cta-bg` در برابر `--cta-ink` باید حداقل **۴٫۵:۱ (WCAG AA)** باشند؛ تست در صورت افت کنتراست
  fail می‌شود. پالت‌های روشن از طلای تیره‌تر (مثل `#7a5b12`) و `--on-brand` تیره/سفید متناسب
  استفاده می‌کنند و توقف‌های CTA آن‌ها نیز بررسی می‌شوند. توقف پایانی CTA تم روسو از `#c8453f` به
  `#d0524b` اصلاح شد.
- تم‌های روشن به‌صورت خودکار `prefers-color-scheme: light` را از طریق «پیروی از حالت سیستم»
  دریافت می‌کنند؛ انتخاب دستی همیشه اولویت دارد.
- **تثبیت بصری تم‌های روشن:** برای هر پنج تم روشن (`pearl-daylight`، `ivory-sand`،
  `zarrin-qalam`، `mah-kavir`، `firouzeh-dawn`) روی پنج مسیر کلیدی (`home-fa`،
  `catalog-en`، `vehicle-detail`، `styleguide`، `cart`) ۲۵ بیس‌لاین تصویری Windows وجود دارد
  (مجموع ۳۴ بیس‌لاین با ۹ مسیر پایه) و هر پنج تم روشن روی همهٔ ۲۲ مسیر `route-a11y` در هر دو
  زبان با axe بررسی می‌شوند؛ پنل باز تم/دستورهای نور هم برای `obsidian` و پنج تم روشن در دو
  زبان ۱۲ تست axe دارد. `quality-tests/contrast.spec.ts` نیز مقادیر محاسبه‌شدهٔ همهٔ ۴۲ تم را در
  مرورگر می‌سنجد (`color-scheme` روشن برای تم‌های روشن و نسبت‌های ≥ ۴٫۵:۱) و رفتار اتمیک/ماندگاری
  دستورها، پیش‌نمایش/اشتراک/اعمال در استودیو و Reduce Effects را بررسی می‌کند. جفت
  `--footer-text`/`--brand-900` هم در گارد ایستا و هم در axe محافظت می‌شود؛ جزئیات نسبت‌ها در
  [`docs/engineering/frontend-quality.md`](../engineering/frontend-quality.md) است.

## پیش‌نمایش

- در برنامه: صفحهٔ `src/Clients/web/src/components/StyleGuidePage.tsx` (مسیر `/styleguide`) همهٔ
  کامپوننت‌ها، نشان‌های برند، **Theme Studio** و **Brand Playground** را نشان می‌دهد؛ تم فعال
  را از سوئیچر هدر عوض کنید.
- نمونهٔ اولیهٔ طراحی: `src/Clients/web/preview/identity.html` فقط نمونهٔ اولیهٔ ۹ تم هاله/نورانی است
  و منبع یگانهٔ حقیقت همچنان `styles.css`/`themes.ts` است.
- کانسپت‌های بصری لوگو: [`logo.md`](logo.md) و پوشهٔ `concepts/`.
