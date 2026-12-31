# VELORA cover & poster collection / مجموعهٔ کاور و پوسترهای VELORA

## English

Deterministic, original visual covers used in the repository README and release material.

- `velora-hero-cover.webp` — 16:9 top cover.
- `pages/01-home.webp` … `pages/28-not-found.webp` — one 16:9 cover for every route (including auth and 404).
- `themes/01-obsidian.webp` … `themes/42-firouzeh-dawn.webp` — one 4:5 poster for each of the 42 palettes (37 dark, 5 light), including palette swatches and bilingual names.
- `gallery/*.webp` — contact sheets for the page collection and all three theme collections.
- `manifest.json` — machine-readable list of every generated asset with English/Persian titles, routes, themes and light/dark flags.

Regenerate everything from the real product sources (palette tokens in `themes.ts`, copy in `messages.ts`, self-hosted fonts under `src/Clients/web/public/fonts`):

```powershell
pnpm --dir src/Clients/web exec playwright install chromium
pnpm covers:generate
```

The generator is [`tools/covers/generate-covers.mjs`](../../tools/covers/generate-covers.mjs); it uses Playwright Chromium for layout and Sharp for WebP encoding.

## فارسی

کاورها و پوسترهای بصری قطعی و اصیل که در README و مواد انتشار مخزن استفاده می‌شوند.

- `velora-hero-cover.webp` — کاور اصلی ۱۶:۹.
- `pages/01-home.webp` تا `pages/28-not-found.webp` — یک کاور ۱۶:۹ برای هر مسیر (شامل احراز هویت و ۴۰۴).
- `themes/01-obsidian.webp` تا `themes/42-firouzeh-dawn.webp` — یک پوستر ۴:۵ برای هر یک از ۴۲ پالت (۳۷ تیره، ۵ روشن)، همراه با سواچ‌های پالت و نام دوزبانه.
- `gallery/*.webp` — ورق‌های گالری برای مجموعهٔ صفحه‌ها و هر سه مجموعهٔ تم.
- `manifest.json` — فهرست ماشین‌خوان همهٔ دارایی‌ها با عنوان انگلیسی/فارسی، مسیر، تم و وضعیت روشن/تیره.

برای بازتولید از منابع واقعی محصول (توکن‌های پالت در `themes.ts`، متن در `messages.ts` و فونت‌های خودمیزبان در `src/Clients/web/public/fonts`):

```powershell
pnpm --dir src/Clients/web exec playwright install chromium
pnpm covers:generate
```

تولیدکننده [`tools/covers/generate-covers.mjs`](../../tools/covers/generate-covers.mjs) است و از Playwright Chromium برای چیدمان و Sharp برای کدگذاری WebP استفاده می‌کند.
