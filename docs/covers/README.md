# VELORA cover & poster collection / مجموعهٔ کاور و پوسترهای VELORA

## English

Covers and posters captured from the real running VELORA interface and composed into luxurious editorial frames for the repository README and release material.

- `velora-home-showcase.webp` — curated Persian-first home-page showcase used at the top and introduction of the README and documentation index; the generator preserves this file when present.
- `pages/01-home.webp` … `pages/29-not-found.webp` — one 16:9 cover for every route plus the checkout state inside `/cart` (29 covers total: all 28 routes, cart, checkout, auth states and 404).
- `themes/01-obsidian.webp` … `themes/42-firouzeh-dawn.webp` — one 4:5 poster for each of the 42 palettes (37 dark, 5 light), each showing the real home page in that theme with palette swatches and bilingual names.
- `gallery/*.webp` — contact sheets for the page collection and all three theme collections.
- `manifest.json` — machine-readable list of every generated asset with English/Persian titles, routes, themes and light/dark flags.

Regenerate everything from the real product UI and sources (Vite + MSW fixtures, palette tokens in `themes.ts`, copy in `messages.ts`, self-hosted fonts under `src/Clients/web/public/fonts`). The generator clears page/theme/gallery outputs, preserves the curated hero image when present, starts an isolated Vite server on a dedicated port (default `5190`, never `5173`), captures the live UI, composes frames and encodes WebP. Delete `velora-home-showcase.webp` first if you want the generator to rebuild the hero from the live UI:

```powershell
pnpm --dir src/Clients/web exec playwright install chromium
pnpm covers:generate
```

The generator is [`tools/covers/generate-covers.mjs`](../../tools/covers/generate-covers.mjs); it uses Playwright Chromium for live capture/layout and Sharp for WebP encoding.

## فارسی

کاورها و پوسترها از رابط واقعی و در حال اجرای VELORA ثبت و در قاب‌های تحریریه‌ای لوکس برای README و مواد انتشار مخزن ترکیب شده‌اند.

- `velora-home-showcase.webp` — نمایش منتخب صفحهٔ اصلی فارسی‌اول در بالای README، ابتدای معرفی و ابتدای فهرست مستندات؛ تولیدکننده در صورت وجود این فایل را حفظ می‌کند.
- `pages/01-home.webp` تا `pages/29-not-found.webp` — یک کاور ۱۶:۹ برای هر مسیر به‌علاوهٔ حالت Checkout در `/cart` (مجموعاً ۲۹ کاور: همهٔ ۲۸ مسیر، سبد خرید، Checkout، حالت‌های احراز هویت و ۴۰۴).
- `themes/01-obsidian.webp` تا `themes/42-firouzeh-dawn.webp` — یک پوستر ۴:۵ برای هر یک از ۴۲ پالت (۳۷ تیره، ۵ روشن) که در هر کدام صفحهٔ اصلی واقعی با همان تم، همراه با سواچ‌های پالت و نام دوزبانه نمایش داده می‌شود.
- `gallery/*.webp` — ورق‌های گالری برای مجموعهٔ صفحه‌ها و هر سه مجموعهٔ تم.
- `manifest.json` — فهرست ماشین‌خوان همهٔ دارایی‌ها با عنوان انگلیسی/فارسی، مسیر، تم و وضعیت روشن/تیره.

برای بازتولید از رابط و منابع واقعی محصول (Vite + MSW، توکن‌های پالت در `themes.ts`، متن در `messages.ts` و فونت‌های خودمیزبان در `src/Clients/web/public/fonts`). تولیدکننده خروجی‌های صفحات، تم‌ها و گالری‌ها را پاک می‌کند، تصویر منتخب بالای پروژه را در صورت وجود حفظ می‌کند، یک سرور Vite جداگانه روی پورت اختصاصی (پیش‌فرض `5190`، هرگز `5173`) بالا می‌آورد، رابط زنده را ثبت می‌کند، قاب می‌سازد و WebP کدگذاری می‌کند. اگر می‌خواهید تصویر بالای پروژه از رابط زنده بازسازی شود، ابتدا `velora-home-showcase.webp` را حذف کنید:

```powershell
pnpm --dir src/Clients/web exec playwright install chromium
pnpm covers:generate
```

تولیدکننده [`tools/covers/generate-covers.mjs`](../../tools/covers/generate-covers.mjs) است و از Playwright Chromium برای ثبت زنده/چیدمان و Sharp برای کدگذاری WebP استفاده می‌کند.
