# تم‌های رنگ VELORA (Theme Catalogue)

**منبع یگانهٔ حقیقت:** `src/Clients/web/src/theme/themes.ts` (شناسه‌ها، سواچ‌ها، رنگ نوار مرورگر) و
`src/Clients/web/src/styles.css` (بلوک‌های `[data-theme="…"]` و گرادیان دکمهٔ `--cta-*`).

- انتخاب تم در کوکی `velora_theme` ذخیره می‌شود (بدون هیچ‌گونه Web Storage).
- پیش‌فرض: `obsidian` («اُبسیدیان طلایی»).
- نشان برند (لوگو) همیشه از پالت ثابت `--brand-*` می‌خواند، پس در همهٔ تم‌ها یکسان می‌ماند؛ فقط
  رنگ‌های رابط کاربری (`--gold`, `--ink`, `--surface`, `--cta-*`, …) با تم عوض می‌شوند.

## تم‌های پایه (۱۳ تم)

| # | شناسه | نام فارسی | نام انگلیسی | روشن/تیره |
|---|---|---|---|---|
| ۱ | `obsidian` | اُبسیدیان طلایی | Obsidian Gold | تیره |
| ۲ | `ivory` | عاج آتلیه | Ivory Atelier | روشن |
| ۳ | `sapphire` | سفایر نیمه‌شب | Midnight Sapphire | تیره |
| ۴ | `rosso` | روسو کورسا | Rosso Corsa | تیره |
| ۵ | `emerald` | زمرد شب | Emerald Noir | تیره |
| ۶ | `bronze` | برنز صحرا | Desert Bronze | تیره |
| ۷ | `arctic` | کروم قطبی | Arctic Chrome | روشن |
| ۸ | `amethyst` | آمتیست شب | Amethyst Night | تیره |
| ۹ | `monaco` | موناکو | Monaco Navy | تیره |
| ۱۰ | `sage` | مریم‌گلی | Sage Atelier | روشن |
| ۱۱ | `carbon` | کربن لایم | Carbon Lime | تیره |
| ۱۲ | `bordeaux` | بوردو مخملی | Bordeaux Velvet | تیره |
| ۱۳ | `teal` | تیل اقیانوس | Ocean Teal | تیره |

## تم‌های هاله (۶ تم جدید — بستهٔ هویت بصری)

| # | شناسه | نام فارسی | نام انگلیسی | روشن/تیره |
|---|---|---|---|---|
| ۱۴ | `aurora` | اوبسیدین شفق | Obsidian Aurora | تیره |
| ۱۵ | `nebula` | سحابی بنفش | Nebula Violet | تیره |
| ۱۶ | `chrome` | کروم منشوری | Chrome Prism | روشن |
| ۱۷ | `rosegold` | رزگلد آتلیه | Rose Gold Atelier | روشن |
| ۱۸ | `voltage` | ولتاژ سایان | Voltage Cyan | تیره |
| ۱۹ | `ember` | اخگر سرخ | Crimson Ember | تیره |

## پیش‌نمایش

صفحهٔ `src/Clients/web/preview/identity.html` (بخش «تم‌های هاله») هر شش تم جدید را با هالهٔ زنده
نشان می‌دهد؛ اسلایدرهای بالای صفحه شدت هاله و انعکاس را کنترل می‌کنند.
