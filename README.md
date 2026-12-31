# VELORA

**A Persian-first, English-second premium automotive catalog and commerce platform.**

VELORA is a modular monolith for discovering, comparing, valuing and purchasing curated vehicles. It combines a curated bilingual catalog with provenance-aware pricing, decision tools, seller submissions, editorial content, admin and CRM workflows, a 42-theme design system, static bilingual SEO/SSR, and production-oriented DevOps and observability foundations.

> **Project status:** G1 infrastructure and most of MVP-0 are implemented. The catalog currently uses a **sample dataset of 29 vehicles across 13 brands** that must be replaced with verified data before launch. PSP/escrow payments and real cloud `apply` / PITR remain later phases. Engineering evidence and remaining gaps are tracked honestly in [`docs/roadmap/reality-matrix.md`](docs/roadmap/reality-matrix.md) and [`docs/dod/g1-readiness.md`](docs/dod/g1-readiness.md).

![VELORA home page — live Persian-first home showcase](docs/covers/velora-home-showcase.webp)

## Contents

- [1. What VELORA is](#1-what-velora-is)
- [2. Visual showcase](#2-visual-showcase)
- [3. Technology stack](#3-technology-stack)
- [4. Features and capabilities](#4-features-and-capabilities)
- [5. Architecture and engineering](#5-architecture-and-engineering)
- [6. Testing and quality gates](#6-testing-and-quality-gates)
- [7. DevOps, delivery and observability](#7-devops-delivery-and-observability)
- [8. Getting started](#8-getting-started)
- [9. Verification commands](#9-verification-commands)
- [10. Project status and honest limits](#10-project-status-and-honest-limits)
- [11. Documentation](#11-documentation)
- [12. Author](#12-author)
- [13. Brand slogan, license and exclusive rights](#13-brand-slogan-license-and-exclusive-rights)
- [فارسی](#velora--پلتفرم-کاتالوگ-و-تجارت-خودرو)

---

## 1. What VELORA is

VELORA treats a car listing as a dossier, not a banner. Every vehicle, specification, trim, media asset and price carries a provenance state: verified facts are separate from indicative reference prices, unpublished or archived records stay out of public reads, and missing data is shown as missing instead of being invented.

The product is designed around five principles:

1. **Truth over decoration** — evidence, source and date travel with every material claim.
2. **Persian first, English second** — Persian lives at the root routes with full RTL and the Amiri literary face; English lives under `/en/...` with LTR, Cormorant Garamond display headings and DM Sans body copy. The two locales are structurally equal, not an afterthought.
3. **Luxury through restraint** — 42 curated palettes, self-hosted typography, glass and gold accents, calm motion and generous spacing instead of visual noise.
4. **Accessible by default** — semantic HTML, keyboard paths, visible focus, contrast-aware palettes, reduced-motion and reduced-transparency support, and axe-gated page suites.
5. **Boring, observable operations** — modular boundaries enforced by architecture tests, durable outbox/inbox messaging, explicit feature flags, health endpoints, IaC policy guards and a documented release preflight.

The repository is intentionally self-contained: the web client can run with MSW mocks without any backend (`VITE_ENABLE_MOCKS=true`), and the full stack can run locally with PostgreSQL (portable or Docker) plus Mailpit.

---

## 2. Visual showcase

Every cover and poster is captured from the **real running VELORA interface** — the actual Persian-first home page, every route, the cart and checkout states, and all 42 themes — then composed into a luxurious editorial frame with the self-hosted Amiri, Cormorant Garamond and DM Sans typefaces. Palette names and swatches come from [`themes.ts`](src/Clients/web/src/theme/themes.ts) and bilingual labels from [`messages.ts`](src/Clients/web/src/i18n/messages.ts). Regenerate the complete set with:

```powershell
pnpm covers:generate
```

Every asset is written under [`docs/covers/`](docs/covers) with a machine-readable [`manifest.json`](docs/covers/manifest.json).

### 2.1 Top showcase — the actual home page

![VELORA home page — live Persian-first home showcase](docs/covers/velora-home-showcase.webp)

### 2.2 Every page

![Contact sheet of all 29 page covers](docs/covers/gallery/pages-overview.webp)

All 29 page covers — 28 routes plus the checkout state inside `/cart` — also listed with bilingual names and routes in the table below:

<table>
  <tr>
    <td width="25%"><img src="docs/covers/pages/01-home.webp" alt="VELORA page cover" width="100%"></td>
    <td width="25%"><img src="docs/covers/pages/02-catalog.webp" alt="Every brand at a glance page cover" width="100%"></td>
    <td width="25%"><img src="docs/covers/pages/03-vehicle-detail.webp" alt="Vehicle dossier page cover" width="100%"></td>
    <td width="25%"><img src="docs/covers/pages/04-listing-detail.webp" alt="Listing detail page cover" width="100%"></td>
  </tr>
  <tr>
    <td width="25%"><img src="docs/covers/pages/05-compare.webp" alt="Compare vehicles page cover" width="100%"></td>
    <td width="25%"><img src="docs/covers/pages/06-favorites.webp" alt="Favorites & saved cars page cover" width="100%"></td>
    <td width="25%"><img src="docs/covers/pages/07-garage.webp" alt="Garage + Collections page cover" width="100%"></td>
    <td width="25%"><img src="docs/covers/pages/08-alerts.webp" alt="Alerts + Rules + Notifications page cover" width="100%"></td>
  </tr>
  <tr>
    <td width="25%"><img src="docs/covers/pages/09-orders.webp" alt="Order & delivery tracking page cover" width="100%"></td>
    <td width="25%"><img src="docs/covers/pages/10-account.webp" alt="Account settings page cover" width="100%"></td>
    <td width="25%"><img src="docs/covers/pages/11-payments.webp" alt="Payment tracking page cover" width="100%"></td>
    <td width="25%"><img src="docs/covers/pages/12-admin.webp" alt="Admin console page cover" width="100%"></td>
  </tr>
  <tr>
    <td width="25%"><img src="docs/covers/pages/13-crm.webp" alt="CRM sales pipeline page cover" width="100%"></td>
    <td width="25%"><img src="docs/covers/pages/14-sales.webp" alt="Sales + quotes page cover" width="100%"></td>
    <td width="25%"><img src="docs/covers/pages/15-sell.webp" alt="Sell your car page cover" width="100%"></td>
    <td width="25%"><img src="docs/covers/pages/16-articles.webp" alt="Articles & guides page cover" width="100%"></td>
  </tr>
  <tr>
    <td width="25%"><img src="docs/covers/pages/17-article-reader.webp" alt="Editorial reader page cover" width="100%"></td>
    <td width="25%"><img src="docs/covers/pages/18-offline.webp" alt="Offline content pack page cover" width="100%"></td>
    <td width="25%"><img src="docs/covers/pages/19-about.webp" alt="Cars, backed by evidence you can act on page cover" width="100%"></td>
    <td width="25%"><img src="docs/covers/pages/20-styleguide.webp" alt="Luminous brand components page cover" width="100%"></td>
  </tr>
  <tr>
    <td width="25%"><img src="docs/covers/pages/21-cart.webp" alt="Cart page cover" width="100%"></td>
    <td width="25%"><img src="docs/covers/pages/22-checkout.webp" alt="Checkout and purchase request page cover" width="100%"></td>
    <td width="25%"><img src="docs/covers/pages/23-login.webp" alt="Sign in page cover" width="100%"></td>
    <td width="25%"><img src="docs/covers/pages/24-register.webp" alt="Create an account page cover" width="100%"></td>
  </tr>
  <tr>
    <td width="25%"><img src="docs/covers/pages/25-verify-email.webp" alt="Verify email page cover" width="100%"></td>
    <td width="25%"><img src="docs/covers/pages/26-forgot-password.webp" alt="Reset password page cover" width="100%"></td>
    <td width="25%"><img src="docs/covers/pages/27-reset-password.webp" alt="Choose a new password page cover" width="100%"></td>
    <td width="25%"><img src="docs/covers/pages/28-mfa.webp" alt="Two-factor verification page cover" width="100%"></td>
  </tr>
  <tr>
    <td width="25%"><img src="docs/covers/pages/29-not-found.webp" alt="Page not found page cover" width="100%"></td>
  </tr>
</table>

| # | Page (EN) | صفحه (FA) | Route | Theme | Cover |
|---|---|---|---|---|---|
| 01 | VELORA | ولورا | `/` | obsidian | [cover](docs/covers/pages/01-home.webp) |
| 02 | Every brand at a glance | همهٔ برندها در یک نگاه | `/catalog` | zarrin-qalam | [cover](docs/covers/pages/02-catalog.webp) |
| 03 | Vehicle dossier | پروندهٔ خودرو | `/vehicles/:slug` | titanium | [cover](docs/covers/pages/03-vehicle-detail.webp) |
| 04 | Listing detail | جزئیات آگهی | `/listings/:reference` | bronze | [cover](docs/covers/pages/04-listing-detail.webp) |
| 05 | Compare vehicles | مقایسه خودروها | `/compare` | sapphire | [cover](docs/covers/pages/05-compare.webp) |
| 06 | Favorites & saved cars | علاقه‌مندی‌ها و خودروهای ذخیره‌شده | `/favorites` | anar-yalda | [cover](docs/covers/pages/06-favorites.webp) |
| 07 | Garage + Collections | گاراژ و مجموعه‌ها | `/garage` | orosi-night | [cover](docs/covers/pages/07-garage.webp) |
| 08 | Alerts + Rules + Notifications | هشدارها، قوانین و اعلان‌ها | `/alerts` | ocean-abyss | [cover](docs/covers/pages/08-alerts.webp) |
| 09 | Order & delivery tracking | پیگیری سفارش و تحویل | `/orders` | sahar-baran | [cover](docs/covers/pages/09-orders.webp) |
| 10 | Account settings | مدیریت حساب | `/account` | abnus-silver | [cover](docs/covers/pages/10-account.webp) |
| 11 | Payment tracking | پیگیری پرداخت | `/payments/:id` | emerald | [cover](docs/covers/pages/11-payments.webp) |
| 12 | Admin console | کنسول ادمین | `/admin` | carbon | [cover](docs/covers/pages/12-admin.webp) |
| 13 | CRM sales pipeline | قیف فروش CRM | `/crm` | indigo | [cover](docs/covers/pages/13-crm.webp) |
| 14 | Sales + quotes | فروش و پیشنهادها | `/sales` | monaco | [cover](docs/covers/pages/14-sales.webp) |
| 15 | Sell your car | فروش خودرو | `/sell` | copper | [cover](docs/covers/pages/15-sell.webp) |
| 16 | Articles & guides | مقالات و راهنماها | `/articles` | ivory-sand | [cover](docs/covers/pages/16-articles.webp) |
| 17 | Editorial reader | خواندن مقاله | `/articles/:slug` | pearl-daylight | [cover](docs/covers/pages/17-article-reader.webp) |
| 18 | Offline content pack | بستهٔ محتوای آفلاین | `/offline` | abyss | [cover](docs/covers/pages/18-offline.webp) |
| 19 | Cars, backed by evidence you can act on | خودرو، با اطلاعاتی که می‌توان به آن تکیه کرد | `/about` | celestial-gold | [cover](docs/covers/pages/19-about.webp) |
| 20 | Luminous brand components | کامپوننت‌های نوری برند | `/styleguide` | prism-refract | [cover](docs/covers/pages/20-styleguide.webp) |
| 21 | Cart | سبد خرید | `/cart` | bordeaux | [cover](docs/covers/pages/21-cart.webp) |
| 22 | Checkout & purchase request | ثبت درخواست خرید | `/cart` (checkout state) | celestial-gold | [cover](docs/covers/pages/22-checkout.webp) |
| 23 | Sign in | ورود به حساب | `/login` | velvet | [cover](docs/covers/pages/23-login.webp) |
| 24 | Create an account | ساخت حساب | `/register` | sakura-noir | [cover](docs/covers/pages/24-register.webp) |
| 25 | Verify email | تأیید ایمیل | `/verify-email` | aurora | [cover](docs/covers/pages/25-verify-email.webp) |
| 26 | Reset password | بازیابی رمز عبور | `/forgot-password` | lunar-silver | [cover](docs/covers/pages/26-forgot-password.webp) |
| 27 | Choose a new password | تعیین رمز عبور جدید | `/reset-password` | amethyst | [cover](docs/covers/pages/27-reset-password.webp) |
| 28 | Two-factor verification | تأیید دومرحله‌ای | `/mfa` | firouzeh-dawn | [cover](docs/covers/pages/28-mfa.webp) |
| 29 | Page not found | صفحه پیدا نشد | `*` | rosso | [cover](docs/covers/pages/29-not-found.webp) |

### 2.3 All 42 themes

The theme catalogue contains 42 palettes: 37 dark / Persian-luxury palettes and 5 light palettes (`pearl-daylight`, `ivory-sand`, `zarrin-qalam`, `mah-kavir`, `firouzeh-dawn`), plus 7 light recipes in the Theme Studio.

![Theme collection 1](docs/covers/gallery/themes-overview-1.webp)

![Theme collection 2](docs/covers/gallery/themes-overview-2.webp)

![Theme collection 3](docs/covers/gallery/themes-overview-3.webp)

The five light palettes, shown individually:

<table>
  <tr>
    <td width="20%"><img src="docs/covers/themes/34-pearl-daylight.webp" alt="Pearl Daylight theme poster" width="100%"></td>
    <td width="20%"><img src="docs/covers/themes/35-ivory-sand.webp" alt="Ivory Sand theme poster" width="100%"></td>
    <td width="20%"><img src="docs/covers/themes/37-zarrin-qalam.webp" alt="Zarrin Qalam theme poster" width="100%"></td>
    <td width="20%"><img src="docs/covers/themes/40-mah-kavir.webp" alt="Mah Kavir theme poster" width="100%"></td>
    <td width="20%"><img src="docs/covers/themes/42-firouzeh-dawn.webp" alt="Firouzeh Dawn theme poster" width="100%"></td>
  </tr>
</table>

Selected dark-theme posters:

<table>
  <tr>
    <td width="20%"><img src="docs/covers/themes/01-obsidian.webp" alt="Obsidian Gold theme poster" width="100%"></td>
    <td width="20%"><img src="docs/covers/themes/02-sapphire.webp" alt="Midnight Sapphire theme poster" width="100%"></td>
    <td width="20%"><img src="docs/covers/themes/04-emerald.webp" alt="Emerald Noir theme poster" width="100%"></td>
    <td width="20%"><img src="docs/covers/themes/09-bordeaux.webp" alt="Bordeaux Velvet theme poster" width="100%"></td>
    <td width="20%"><img src="docs/covers/themes/33-celestial-gold.webp" alt="Celestial Gold theme poster" width="100%"></td>
  </tr>
</table>

All 42 theme posters:

<table>
  <tr>
    <td width="16%"><img src="docs/covers/themes/01-obsidian.webp" alt="Obsidian Gold theme poster" width="100%"></td>
    <td width="16%"><img src="docs/covers/themes/02-sapphire.webp" alt="Midnight Sapphire theme poster" width="100%"></td>
    <td width="16%"><img src="docs/covers/themes/03-rosso.webp" alt="Rosso Corsa theme poster" width="100%"></td>
    <td width="16%"><img src="docs/covers/themes/04-emerald.webp" alt="Emerald Noir theme poster" width="100%"></td>
    <td width="16%"><img src="docs/covers/themes/05-bronze.webp" alt="Desert Bronze theme poster" width="100%"></td>
    <td width="16%"><img src="docs/covers/themes/06-amethyst.webp" alt="Amethyst Night theme poster" width="100%"></td>
  </tr>
  <tr>
    <td width="16%"><img src="docs/covers/themes/07-monaco.webp" alt="Monaco Navy theme poster" width="100%"></td>
    <td width="16%"><img src="docs/covers/themes/08-carbon.webp" alt="Carbon Lime theme poster" width="100%"></td>
    <td width="16%"><img src="docs/covers/themes/09-bordeaux.webp" alt="Bordeaux Velvet theme poster" width="100%"></td>
    <td width="16%"><img src="docs/covers/themes/10-teal.webp" alt="Ocean Teal theme poster" width="100%"></td>
    <td width="16%"><img src="docs/covers/themes/11-aurora.webp" alt="Obsidian Aurora theme poster" width="100%"></td>
    <td width="16%"><img src="docs/covers/themes/12-nebula.webp" alt="Nebula Violet theme poster" width="100%"></td>
  </tr>
  <tr>
    <td width="16%"><img src="docs/covers/themes/13-voltage.webp" alt="Voltage Cyan theme poster" width="100%"></td>
    <td width="16%"><img src="docs/covers/themes/14-ember.webp" alt="Crimson Ember theme poster" width="100%"></td>
    <td width="16%"><img src="docs/covers/themes/15-solar.webp" alt="Solar Amber theme poster" width="100%"></td>
    <td width="16%"><img src="docs/covers/themes/16-magenta.webp" alt="Neon Magenta theme poster" width="100%"></td>
    <td width="16%"><img src="docs/covers/themes/17-indigo.webp" alt="Electric Indigo theme poster" width="100%"></td>
    <td width="16%"><img src="docs/covers/themes/18-copper.webp" alt="Copper Sunset theme poster" width="100%"></td>
  </tr>
  <tr>
    <td width="16%"><img src="docs/covers/themes/19-holo.webp" alt="Holo Prism theme poster" width="100%"></td>
    <td width="16%"><img src="docs/covers/themes/20-solaris.webp" alt="Solaris Amber theme poster" width="100%"></td>
    <td width="16%"><img src="docs/covers/themes/21-abyss.webp" alt="Abyss Teal theme poster" width="100%"></td>
    <td width="16%"><img src="docs/covers/themes/22-titanium.webp" alt="Frost Titanium theme poster" width="100%"></td>
    <td width="16%"><img src="docs/covers/themes/23-velvet.webp" alt="Velvet Rouge theme poster" width="100%"></td>
    <td width="16%"><img src="docs/covers/themes/24-liquid-chrome.webp" alt="Liquid Chrome theme poster" width="100%"></td>
  </tr>
  <tr>
    <td width="16%"><img src="docs/covers/themes/25-prism-refract.webp" alt="Prism Refract theme poster" width="100%"></td>
    <td width="16%"><img src="docs/covers/themes/26-sakura-noir.webp" alt="Sakura Noir theme poster" width="100%"></td>
    <td width="16%"><img src="docs/covers/themes/27-ocean-abyss.webp" alt="Ocean Abyss theme poster" width="100%"></td>
    <td width="16%"><img src="docs/covers/themes/28-volcanic-ash.webp" alt="Volcanic Ash theme poster" width="100%"></td>
    <td width="16%"><img src="docs/covers/themes/29-patina-copper.webp" alt="Patina Copper theme poster" width="100%"></td>
    <td width="16%"><img src="docs/covers/themes/30-lunar-silver.webp" alt="Lunar Silver theme poster" width="100%"></td>
  </tr>
  <tr>
    <td width="16%"><img src="docs/covers/themes/31-neon-grid.webp" alt="Neon Grid theme poster" width="100%"></td>
    <td width="16%"><img src="docs/covers/themes/32-royal-garnet.webp" alt="Royal Garnet theme poster" width="100%"></td>
    <td width="16%"><img src="docs/covers/themes/33-celestial-gold.webp" alt="Celestial Gold theme poster" width="100%"></td>
    <td width="16%"><img src="docs/covers/themes/34-pearl-daylight.webp" alt="Pearl Daylight theme poster" width="100%"></td>
    <td width="16%"><img src="docs/covers/themes/35-ivory-sand.webp" alt="Ivory Sand theme poster" width="100%"></td>
    <td width="16%"><img src="docs/covers/themes/36-orosi-night.webp" alt="Orosi Night theme poster" width="100%"></td>
  </tr>
  <tr>
    <td width="16%"><img src="docs/covers/themes/37-zarrin-qalam.webp" alt="Zarrin Qalam theme poster" width="100%"></td>
    <td width="16%"><img src="docs/covers/themes/38-abnus-silver.webp" alt="Abnus Silver theme poster" width="100%"></td>
    <td width="16%"><img src="docs/covers/themes/39-anar-yalda.webp" alt="Anar Yalda theme poster" width="100%"></td>
    <td width="16%"><img src="docs/covers/themes/40-mah-kavir.webp" alt="Mah Kavir theme poster" width="100%"></td>
    <td width="16%"><img src="docs/covers/themes/41-sahar-baran.webp" alt="Sahar Baran theme poster" width="100%"></td>
    <td width="16%"><img src="docs/covers/themes/42-firouzeh-dawn.webp" alt="Firouzeh Dawn theme poster" width="100%"></td>
  </tr>
</table>

| # | Theme | تم | Mode | Poster |
|---|---|---|---|---|
| 01 | Obsidian Gold | اُبسیدیان طلایی | Dark | [poster](docs/covers/themes/01-obsidian.webp) |
| 02 | Midnight Sapphire | سافایر نیمه‌شب | Dark | [poster](docs/covers/themes/02-sapphire.webp) |
| 03 | Rosso Corsa | روسو کورسا | Dark | [poster](docs/covers/themes/03-rosso.webp) |
| 04 | Emerald Noir | زمرد شب | Dark | [poster](docs/covers/themes/04-emerald.webp) |
| 05 | Desert Bronze | برنز صحرا | Dark | [poster](docs/covers/themes/05-bronze.webp) |
| 06 | Amethyst Night | آمیتیست شب | Dark | [poster](docs/covers/themes/06-amethyst.webp) |
| 07 | Monaco Navy | موناکو | Dark | [poster](docs/covers/themes/07-monaco.webp) |
| 08 | Carbon Lime | کربن لایم | Dark | [poster](docs/covers/themes/08-carbon.webp) |
| 09 | Bordeaux Velvet | بوردو مخملی | Dark | [poster](docs/covers/themes/09-bordeaux.webp) |
| 10 | Ocean Teal | تیل اقیانوس | Dark | [poster](docs/covers/themes/10-teal.webp) |
| 11 | Obsidian Aurora | اوبسیدین شفق | Dark | [poster](docs/covers/themes/11-aurora.webp) |
| 12 | Nebula Violet | سحابی بنفش | Dark | [poster](docs/covers/themes/12-nebula.webp) |
| 13 | Voltage Cyan | ولتاژ سایان | Dark | [poster](docs/covers/themes/13-voltage.webp) |
| 14 | Crimson Ember | اخگر سرخ | Dark | [poster](docs/covers/themes/14-ember.webp) |
| 15 | Solar Amber | کهربای خورشیدی | Dark | [poster](docs/covers/themes/15-solar.webp) |
| 16 | Neon Magenta | سرخابی نئون | Dark | [poster](docs/covers/themes/16-magenta.webp) |
| 17 | Electric Indigo | نیلی الکتریک | Dark | [poster](docs/covers/themes/17-indigo.webp) |
| 18 | Copper Sunset | مس غروب | Dark | [poster](docs/covers/themes/18-copper.webp) |
| 19 | Holo Prism | هولو منشوری | Dark | [poster](docs/covers/themes/19-holo.webp) |
| 20 | Solaris Amber | سولاریس کهربایی | Dark | [poster](docs/covers/themes/20-solaris.webp) |
| 21 | Abyss Teal | اعماق فیروزه‌ای | Dark | [poster](docs/covers/themes/21-abyss.webp) |
| 22 | Frost Titanium | تیتانیوم یخی | Dark | [poster](docs/covers/themes/22-titanium.webp) |
| 23 | Velvet Rouge | مخمل یاقوتی | Dark | [poster](docs/covers/themes/23-velvet.webp) |
| 24 | Liquid Chrome | کروم مایع | Dark | [poster](docs/covers/themes/24-liquid-chrome.webp) |
| 25 | Prism Refract | منشور شکست | Dark | [poster](docs/covers/themes/25-prism-refract.webp) |
| 26 | Sakura Noir | ساکورای مخملی | Dark | [poster](docs/covers/themes/26-sakura-noir.webp) |
| 27 | Ocean Abyss | اقیانوس عمیق | Dark | [poster](docs/covers/themes/27-ocean-abyss.webp) |
| 28 | Volcanic Ash | خاکستر آتشفشان | Dark | [poster](docs/covers/themes/28-volcanic-ash.webp) |
| 29 | Patina Copper | مس زنگار | Dark | [poster](docs/covers/themes/29-patina-copper.webp) |
| 30 | Lunar Silver | نقرهٔ ماه | Dark | [poster](docs/covers/themes/30-lunar-silver.webp) |
| 31 | Neon Grid | شبکهٔ نئون | Dark | [poster](docs/covers/themes/31-neon-grid.webp) |
| 32 | Royal Garnet | یاقوت سلطنتی | Dark | [poster](docs/covers/themes/32-royal-garnet.webp) |
| 33 | Celestial Gold | طلای آسمانی | Dark | [poster](docs/covers/themes/33-celestial-gold.webp) |
| 34 | Pearl Daylight | مروارید روشن | Light | [poster](docs/covers/themes/34-pearl-daylight.webp) |
| 35 | Ivory Sand | عاج و شن | Light | [poster](docs/covers/themes/35-ivory-sand.webp) |
| 36 | Orosi Night | ارسیِ شب | Dark | [poster](docs/covers/themes/36-orosi-night.webp) |
| 37 | Zarrin Qalam | زرین‌قلم | Light | [poster](docs/covers/themes/37-zarrin-qalam.webp) |
| 38 | Abnus Silver | آبنوس نقره‌ای | Dark | [poster](docs/covers/themes/38-abnus-silver.webp) |
| 39 | Anar Yalda | انار یلدا | Dark | [poster](docs/covers/themes/39-anar-yalda.webp) |
| 40 | Mah Kavir | ماه کویر | Light | [poster](docs/covers/themes/40-mah-kavir.webp) |
| 41 | Sahar Baran | سحر باران | Dark | [poster](docs/covers/themes/41-sahar-baran.webp) |
| 42 | Firouzeh Dawn | فیروزهٔ سپیده | Light | [poster](docs/covers/themes/42-firouzeh-dawn.webp) |

---

## 3. Technology stack

| Layer | Technology and tooling |
|---|---|
| Backend | .NET 10 (SDK pinned to `10.0.101`), ASP.NET Core minimal APIs, modular monolith, C# with nullable and warnings-as-errors, `Directory.Build.props` / `Directory.Packages.props` central package management |
| Persistence | PostgreSQL 17 (portable local cluster `55432` or Docker `5432`), EF Core per-module DbContexts and migrations, schemas per module, shared `infra` outbox/idempotency/audit, `pg_trgm` + FTS, `citext`, `pgcrypto`, `unaccent` |
| Domain patterns | Domain / Application / Infrastructure / Contracts per module, `NetArchTest` architecture tests, durable outbox/inbox, idempotency keys, ETag/If-Match concurrency, feature flags, audit events |
| Frontend | React 19, TypeScript 5.9, Vite 7, React Router 7, pnpm 9.12 workspace |
| Styling & brand | 42 themes (5 light), 7 light recipes, cookie-only preference store, glass/gold token system, self-hosted `Amiri` (Persian), `Cormorant Garamond` (English display), `DM Sans` (English body), 5 vector brand concept boards, deterministic Sharp brand assets |
| Localization | Persian default at `/`, English at `/en/...`, RTL/LTR, `Intl` numbers/dates, ~2,340 translation keys with `fa`/`en` parity, `lint:i18n` guard against hard-coded Persian/Arabic UI text, bilingual backend article seeding and SSR metadata |
| Data & mocks | Sample seed (29 vehicles / 13 brands), CSV/JSON intake schema, validate/normalize/build/manifest pipeline, MSW mocks and contract-mirrored handlers |
| Testing | xUnit .NET unit and architecture tests, PostgreSQL integration tests, Node `node:test` quality/security/deploy/policy tests, Playwright quality suite (axe, keyboard, RTL/LTR, visual regression, contrast, PWA, Storybook), k6 load scripts, Lighthouse CI budget scripts |
| DevOps | GitHub Actions (`ci`, `nightly`, `cd`, `infra-deploy`, `drift`), Dockerfiles + Compose, Terraform (AWS VPC, ECS Fargate, ECR, ALB, WAF, RDS, ElastiCache, EFS, S3, CloudFront, KMS, Secrets Manager, autoscaling, AMP/SNS alarms), OIDC-based AWS auth, SBOM + provenance attestations, migration task orchestration, release preflight, Terraform policy guard |
| Observability | OpenTelemetry collector, Prometheus, Grafana dashboards, Alertmanager, blackbox exporter, `/health/live` and `/health/ready`, outbox/email queue health, alarm and alert-drill tooling, drift detection workflow |
| Docs & asset tooling | ADR set, reality matrix, architecture/security/operations docs, Markdown local link checker, Playwright + Sharp cover/poster generator (`pnpm covers:generate`), Storybook |

---

## 4. Features and capabilities

1. **Bilingual product, structurally** — Persian routes at `/…` and English routes at `/en/…` share the same components and data contracts. The dictionary has 2,340 keys in both locales, direction and language derive from the URL, and numbers/dates are formatted with the active locale. The backend seeds original guides in both languages and SSR emits per-locale titles, descriptions, canonicals, `hreflang`, Open Graph tags and JSON-LD.
2. **Curated catalog with provenance** — vehicle dossiers with specifications, trims, media variants, accent colors, BlurHash placeholders, price status (verified vs reference-only), readiness and publish gates. Public reads hide archived records and optionally require `Published`; reference prices never become structured `offers`. Current sample data: 29 vehicles, 13 brands.
3. **Search and discovery** — Persian-aware normalization (`ی/ي`, `ک/ك`, digits, ZWNJ, diacritics), PostgreSQL FTS + `pg_trgm` hybrid ranking with a bounded two-phase candidate cap, suggestions, taxonomy-driven “similar vehicles”, structured query parsing for brand/model/year/body/fuel/transmission with honest “price not applied”, removable chips, URL-synced state, a Ctrl/Cmd+K command palette, and optional voice search with a graceful fallback.
4. **Compare and decision tools** — side-by-side comparison with differences, best values, missing-data markers, shareable URL and QR code; flag-gated TCO explorer, weighted compare guide, constraint-based trim finder, reverse budget, evidence passport and privacy-preserving k=10 market pulse with suppression and an explicit no-data state. Feature flags default off and fail closed.
5. **Favorites, garage and alerts** — per-user shortlist, collections, notes, saved searches, saved-search rules and a notification inbox; CSRF protection, anti-IDOR ownership checks, no mandatory PII, and conceptual/unverified records are never presented as sale-ready.
6. **Commerce and sales** — purchase requests, manual/approved quotations, cart, order and delivery tracking, payment status tracking with receipt/proof upload, and a CRM pipeline with lead stages and quote creation. Payment provider/escrow integration and real finance compliance are intentionally not claimed yet.
7. **Seller marketplace** — bilingual sell-your-car journey with explicit smart paste for VIN/specs, photo ordering and slots, completeness guidance, card preview, server-side form drafts for signed-in users, idempotent submission, private WebP photo processing, staff review queue with mandatory rejection reasons, withdraw with `If-Match`, audit/outbox events and owner-scoped notifications. Approval creates a submission decision, not a public catalog listing.
8. **Admin, editorial and operations** — role-gated admin console with market pulse staff projection, media upload/quarantine, feature-flag administration with ETag concurrency, content workflow (draft, review, publish, schedule, unschedule, archive, preview, revision diff/restore, ETag conflict recovery), outbox operations and audit trail. All staff reads are permission-scoped (`Catalog:read`, `ContentEditor`, etc.).
9. **Content, offline pack and PWA** — seeded bilingual original articles, structured block reader with reading progress, opt-in offline article pack with dedicated cache, saved-article fallback, service worker with precached shell and self-hosted fonts, install manifest, icons and a bilingual offline fallback page.
10. **Identity and account security** — registration with email verification, sign-in, forgot/reset password, TOTP MFA with recovery, active session management and a Privacy Center for local/server draft cleanup and data controls. Passkeys/WebAuthn are specified as deferred, not falsely advertised as shipped.
11. **Theme Studio and brand system** — 42 palettes, 7 light recipes, surface finishes (matte/glass/chrome), halo speed, reflection angle, auto time/system theme, live contrast measurement against WCAG AA/AAA, shareable `?a=&b=` links, cookie-only preference storage (no Web Storage), and server/client palette allowlists in preview and CI.
12. **Accessibility and interaction quality** — axe checks with zero serious/critical findings on the quality suite, keyboard paths for dialogs/palettes/forms, visible focus, focus trapping, RTL/LTR layout tests, reduced motion/transparency/contrast preferences, safe Undo toasts, error summaries, draft recovery, print sheets (brochure, vehicle label, envelope) and a calm/spacious default experience.
13. **SEO, SSR and prerendering** — React Router + Vite SSR prerenders public routes in both locales with real API data, emits full title/description/canonical/hreflang/OG and JSON-LD without VIN or offers, externalizes hashed hydration payloads for a `script-src 'self'` CSP, emits a prerender-accurate `sitemap.xml`, and keeps a clean SPA shell fallback for non-prerendered routes.
14. **Resilience and observability** — durable outbox with `FOR UPDATE SKIP LOCKED`, leases, exponential backoff, dead-letter and unique inbox; transactional email outbox with retries and dead-letter; `/health/live` vs `/health/ready`; OpenTelemetry/Prometheus/Grafana/Alertmanager/blackbox wiring; backup/restore/verify and PITR runbooks; startup production configuration guard.
15. **Delivery engineering** — five GitHub Actions workflows with pinned actions, least-privilege tokens, timeouts and concurrency controls; OIDC-based AWS auth; SBOM and provenance attestations; ECS one-off migrate task and deploy scripts; Terraform with encrypted data stores, private buckets, WAF, TLS-only edge, secrets, autoscaling, alarms, AMP/SNS alerting; global Terraform policy guard; plan-only drift workflow; and a release preflight tool that validates readiness without pretending to deploy.

---

## 5. Architecture and engineering

### 5.1 Modular monolith

The backend is a modular monolith with six business modules and shared building blocks:

```text
src/
├─ BuildingBlocks/          Domain / Application / Infrastructure / Contracts
├─ Modules/
│  ├─ Catalog/              Vehicles, trims, media, search, compare/decision, market pulse, SEO
│  ├─ Commerce/             Listings, cart, sales, orders, payments, CRM, seller submissions
│  ├─ Content/              Articles, revisions, translations, publications, offline pack
│  ├─ Identity/             Accounts, sessions, MFA, email outbox, privacy/data controls
│  ├─ Inventory/            Inventory records and availability
│  └─ Platform/             Feature flags, form drafts, outbox operations, audit/media helpers
├─ Host/Velora.Api/         Composition root, minimal API endpoints, health/OpenAPI wiring
└─ Clients/web/             React + Vite + MSW client, SSR/prerender scripts, quality tests
tests/                      Unit, Architecture, Integration
data/                       Intake schema/templates, brand/model/seed data
tools/                      Quality/security/deploy/release/db/perf/covers/link tools
docs/                       ADRs, brand, security, operations, roadmap, quality reports
infra/terraform/            AWS infrastructure as code, bootstrap and environment tfvars
docker/ + compose.yaml      Local/staging stack, nginx, initdb
```

Dependency rules enforced on every build by `NetArchTest`:

- `Domain → ∅`, `Application → Domain`, `Infrastructure → Application`, `Api → Application`.
- Each module owns its schema and migrations; the shared outbox/inbox/idempotency/audit tables live in the `infra` schema.
- Cross-module communication goes through `Contracts` and integration events; no direct queries into another module’s schema.
- Domain ownership is recorded in [ADR-006](docs/adr/ADR-006-domain-ownership.md), module boundaries in [ADR-013](docs/adr/ADR-013-modular-monolith.md), and the shared outbox in [ADR-017](docs/adr/ADR-017-centralized-outbox.md).

### 5.2 i18n, typography and themes

- **Routing:** `/` is Persian (`dir="rtl"`), `/en/...` is English (`dir="ltr"`); the URL is the single source of language truth, and legacy `?lang=` links normalize client-side. See [ADR-003](docs/adr/ADR-003-seo-ssr.md).
- **Fonts:** self-hosted WOFF2 files with OFL licenses under [`src/Clients/web/public/fonts/`](src/Clients/web/public/fonts): `Amiri` 400/700 + italic (Persian), `Cormorant Garamond` 500/600/700 + 500 italic (English display/poetic headings), `DM Sans` variable 100–1000 (English body). `html[lang="en"]` swaps `--font-display` to Cormorant Garamond; Arabic-script glyphs always fall through to Amiri.
- **Themes:** [`themes.ts`](src/Clients/web/src/theme/themes.ts) is the id/swatches/meta-colour source of truth, [`styles.css`](src/Clients/web/src/styles.css) owns real token values, `theme-init.js` applies the stored cookie before first paint, and `theme.test.mjs` checks parity, contrast and theme/recipe counts across TS, CSS, init script and labels. Documentation: [themes.md](docs/brand/themes.md), [design-tokens.md](docs/brand/design-tokens.md), [brand-book.md](docs/brand/brand-book.md).
- **Content:** article revisions, translations (`fa`/`en`), scheduled publication, preview, diff/restore and offline pack are content-module concerns; seeded guides are original and license-clean.

### 5.3 Data and messaging

- **Intake pipeline:** `data/vehicle-intake.template.csv` + `data/vehicle-intake.schema.json` → `pnpm data:validate` → `pnpm data:normalize` → `pnpm data:build` produces seed and MSW fixtures; image manifests capture dimensions, names and SHA-256. Full guide: [`data/README.md`](data/README.md).
- **Outbox/inbox:** transactional outbox with claim via `FOR UPDATE SKIP LOCKED`, leases, backoff, dead-letter and per-consumer unique inbox; triage runbook in [`docs/operations/runbooks/outbox-relay.md`](docs/operations/runbooks/outbox-relay.md).
- **Email:** durable `identity.email_outbox`, SMTP delivery, retries/dead-letter, `identity-email` health check, Mailpit for local verification. Details in [`docs/operations/email-delivery.md`](docs/operations/email-delivery.md).
- **Payments:** status tracking, receipts and proof upload are implemented; no PSP/escrow provider is integrated yet.

### 5.4 Security model

- Production configuration is validated at startup (`StartupConfigurationGuard`); secrets are expected from a secret manager, never the repository ([secrets-management.md](docs/security/secrets-management.md)).
- CSRF protection, anti-IDOR ownership checks, role/permission policies, rate limiting with `Retry-After`, audit events and idempotency keys are applied on state-changing endpoints.
- Security headers, CSP-compatible external hydration payloads, no Web Storage (`lint:forbidden`), no `eval`/`innerHTML`, strict TypeScript, and static guards in CI.
- Threat model: [`docs/security/threat-model.md`](docs/security/threat-model.md); quality gates: [`docs/security/quality-gates.md`](docs/security/quality-gates.md); permissions: [`docs/security/permission-matrix.md`](docs/security/permission-matrix.md).

### 5.5 Backend architecture and engineering strengths

- **Modular monolith with enforceable boundaries** — six business modules (`Catalog`, `Commerce`, `Content`, `Identity`, `Inventory`, `Platform`) plus shared `BuildingBlocks`; every module owns its Domain / Application / Infrastructure / Contracts layers and its own PostgreSQL schema and migrations. `NetArchTest` enforces dependency direction on every build.
- **Reliable integration without distributed-transaction complexity** — cross-module communication uses contracts and integration events; the shared `infra` schema owns outbox, inbox, idempotency and audit tables. The outbox claims work with `FOR UPDATE SKIP LOCKED`, leases, exponential backoff and dead-letter handling; a separate durable email outbox handles transactional mail with retries.
- **Production-minded API engineering** — ASP.NET Core minimal APIs, centralized package management, nullable reference types and warnings-as-errors, explicit `StartupPlan` for migrate-only/seed-only operation, startup production configuration guard, OpenAPI export/check, ETag/If-Match optimistic concurrency, rate limiting with `Retry-After`, anti-IDOR ownership checks and fail-closed feature flags.
- **Data integrity and provenance** — PostgreSQL 17 with module schemas, `pg_trgm` + full-text search, `citext`, `pgcrypto`, `unaccent`, migration-safety checks, provenance-aware price status, private media quarantine and a seller-photo pipeline with WebP conversion, EXIF/GPS stripping, dominant colour and BlurHash.

### 5.6 Frontend, UI/UX and design-system strengths

- **Modern frontend foundation** — React 19, strict TypeScript 5.9, Vite 7, React Router 7, route-level code splitting, contract-mirrored MSW mocks, production service worker and a bilingual SSR/prerender pipeline.
- **A real design system, not a skin** — 42 curated themes (37 dark, 5 light), 7 light recipes, surface finishes, halo/reflection controls, Theme Studio with live WCAG AA/AAA contrast measurement, shareable palette links, cookie-only preference storage (no Web Storage) and server/client palette allowlists.
- **Bilingual typography and layout** — Persian-first RTL with self-hosted `Amiri`, English `/en/...` LTR with `Cormorant Garamond` display headings and `DM Sans` body copy; logical CSS properties, locale-aware `Intl` numbers/dates, 2,340 translation keys with `fa`/`en` parity, and a static `lint:i18n` guard.
- **Accessibility and interaction quality** — semantic HTML, keyboard paths, focus trapping, visible focus, axe checks with zero serious/critical findings in the quality suite, 320px reflow tests, reduced-motion/transparency preferences, accessible error summaries, form draft recovery, safe Undo toasts and print sheets (brochure, vehicle label, envelope).
- **Product UX depth** — Ctrl/Cmd+K command palette, URL-synced search and filters with removable chips, side-by-side comparison with best values and missing-data markers, shareable links and QR codes, garage/collections/alerts, saved searches, bilingual editorial reader, opt-in offline article pack, installable PWA and a calm/spacious default experience.

---

## 6. Testing and quality gates

The repository separates static/unit verification, database-backed integration tests, browser quality suites, and external runtime verification. The first group is runnable anywhere; the rest require PostgreSQL, Playwright browsers, Docker, or cloud credentials.

### Verified locally in this working tree

| Check | Command | Latest local result |
|---|---|---|
| Cross-tool quality/security/deploy/policy tests | `pnpm quality:test` | **144 / 144 passed** |
| .NET unit tests | `dotnet test tests/Velora.UnitTests/Velora.UnitTests.csproj --no-restore` | **736 / 736 passed** |
| .NET architecture tests | `dotnet test tests/Velora.Architecture.Tests/Velora.Architecture.Tests.csproj --no-restore` | **15 / 15 passed** |
| TypeScript typecheck | `pnpm --dir src/Clients/web run typecheck` | passed |
| Production web build + service worker | `pnpm web:build` | passed (fonts incl. Cormorant precached) |
| UI copy guard | `pnpm lint:i18n` | OK |
| Forbidden pattern guard | `pnpm lint:forbidden` | OK |
| CI workflow guardian | `pnpm security:ci` | OK |
| Terraform data/media/seller-photo/budget/observability/policy guards | `pnpm security:terraform` | OK |
| Markdown local links | `pnpm link-check` | OK |
| Web size budget | `pnpm web:size` | tracked per build |

Additional suites available in the repository (not all rerun after the latest font/README/cover changes):

- `pnpm web:quality` — Playwright quality suite covering routes, axe, keyboard, RTL/LTR, contrast, visual regression, PWA and more (previous local baseline: 562/562 on an earlier commit).
- `pnpm web:quality:visual`, `pnpm web:quality:storybook`, `pnpm web:quality:pwa`.
- `pnpm --dir src/Clients/web run test:e2e` — live API + PostgreSQL E2E (previously 65/65 local on an earlier commit).
- `pnpm ssr:check` and `node src/Clients/web/scripts/verify-ssr.mjs` — requires a running API and built SSG output.
- `$env:VELORA_TEST_DB = 'Host=127.0.0.1;Port=55432;Database=velora_test;Username=velora;Password=velora_dev'; dotnet test tests/Velora.IntegrationTests` — PostgreSQL-backed integration tests.
- `pnpm security:dast`, `pnpm security:headers`, `pnpm security:runtime`, `pnpm security:observability`, `pnpm web:lighthouse`, `pnpm perf:smoke`, `pnpm perf:load`, `pnpm release:preflight`, `pnpm alerts:drill`.
- Cover/poster regeneration: `pnpm covers:generate` (Playwright Chromium + Sharp; deterministic output from real tokens/messages/fonts).

---

## 7. DevOps, delivery and observability

### 7.1 GitHub Actions

| Workflow | Purpose |
|---|---|
| [`ci.yml`](.github/workflows/ci.yml) | Backend build/unit/architecture/integration tests, frontend quality/visual/PWA/Storybook jobs, web build and size budget, SSG/SSR checks, security and policy guards, artifact uploads |
| [`nightly.yml`](.github/workflows/nightly.yml) | Scheduled deeper checks and security/perf reporting |
| [`cd.yml`](.github/workflows/cd.yml) | Build/push API and web images to ECR, SBOM + provenance attestations, migration task, ECS deployment with rollback path |
| [`infra-deploy.yml`](.github/workflows/infra-deploy.yml) | OIDC-authenticated Terraform plan/apply pipeline for infrastructure changes |
| [`drift.yml`](.github/workflows/drift.yml) | Plan-only infrastructure drift detection; never applies changes |

All workflows use pinned actions, explicit permissions, timeouts and release gates. The CI guardian (`pnpm security:ci`) statically verifies these invariants.

### 7.2 Infrastructure as code

Terraform under [`infra/terraform/`](infra/terraform) describes a production-shaped AWS topology: VPC/network, ECS Fargate services with autoscaling, ECR, ALB, WAF, RDS, ElastiCache, EFS, S3 buckets (media, seller photos, data protection), CloudFront, KMS, Secrets Manager, CloudWatch/AMP/SNS alarms, observability dashboard, migration task definition, and environment tfvars examples. The global policy guard (`pnpm security:terraform`, `pnpm security:policy`) plus unit tests reject public buckets, mutable ECR tags, plaintext edge listeners, missing WAF rules, public ECS tasks, migration-as-a-service, unsafe tfvars and embedded secrets. Runbook: [`cloud-deploy.md`](docs/operations/runbooks/cloud-deploy.md); Terraform notes: [`infra/README.md`](infra/README.md).

### 7.3 Observability and operations

- Health: `/health/live` reports process liveness; `/health/ready` reports database and outbox backlog as JSON (without sensitive production details).
- Metrics/traces: OpenTelemetry collector, Prometheus scrape config, Grafana dashboard provisioning, Alertmanager and blackbox exporter in Compose; Terraform provisions AMP workspace, alert rules, SNS topics and an ADOT sidecar.
- Durable processes: outbox relay, email outbox, seller photo cleanup hosted service, backup/restore/verify scripts and PITR runbooks.
- Runbooks: [on-call](docs/operations/runbooks/on-call.md), [CI/CD](docs/operations/runbooks/ci-cd.md), [migration job](docs/operations/runbooks/migration-job.md), [database restore](docs/operations/runbooks/database-restore.md), [local PostgreSQL](docs/operations/runbooks/local-postgres-native.md), [cloud deploy](docs/operations/runbooks/cloud-deploy.md).

---

## 8. Getting started

### 8.1 Prerequisites

| Tool | Version / notes |
|---|---|
| .NET SDK | 10.0.101 (pinned in `global.json`) |
| Node.js | 22 or newer |
| pnpm | 9.12.0 (repository `packageManager`) |
| PostgreSQL | 17 — portable local cluster (Windows path `pnpm db:pg:setup`) or Docker Compose; optional for mock-only frontend |
| Playwright Chromium | required for quality suites and cover generation (`pnpm --dir src/Clients/web exec playwright install chromium`) |
| Docker / WSL | optional; needed for the full compose stack, MinIO, Redis and observability containers |

### 8.2 Recommended local path (Windows, no Docker)

A single shared `VELORA_DB_URL` connects every module and the `tools/db/*` utilities. The helper below starts the portable PostgreSQL cluster, waits for readiness, sets variables and runs the API (migrations and seeding run automatically in Development):

```powershell
# One-time: install the portable PostgreSQL cluster (F:\pg); details in the runbook
pnpm db:pg:setup

# Each time: database + environment + API on http://127.0.0.1:5080
pnpm dev:up

# Frontend with MSW mocks (no backend required)
pnpm install
$env:VITE_ENABLE_MOCKS = 'true'
pnpm web:dev
```

- Portable cluster runbook: [`docs/operations/runbooks/local-postgres-native.md`](docs/operations/runbooks/local-postgres-native.md). The default local port is `55432` because a Windows `postgresql-x64-*` service often occupies `5432`.
- Mailpit (portable, optional): `pnpm mailpit:setup` then `pnpm mailpit:start` (SMTP `127.0.0.1:1025`, UI/API `http://127.0.0.1:8025`), or `pnpm dev:up -- -WithMailpit`. Details: [`docs/operations/email-delivery.md`](docs/operations/email-delivery.md).
- Frontend dev server: `http://127.0.0.1:5173/` when running Vite with `pnpm web:dev`.

### 8.3 Docker path (optional)

```powershell
# 1) Database and cache
docker compose up -d db cache

# 2) Backend (Development migrations + seed run automatically)
dotnet run --project src/Host/Velora.Api

# Or the full container stack (API + web behind nginx on http://localhost:8080)
# The web image serves prerendered output; build SSG first with a running API:
#   $env:Seo__BaseUrl = 'https://velora.example'
#   pnpm --dir src/Clients/web run build:ssg
docker compose --profile app up --build
```

Default endpoints and ports:

- API: `http://localhost:5080` — OpenAPI at `/openapi/v1.json`, health at `/health/live` and `/health/ready`.
- Web (Vite dev): `http://localhost:5173`; compose web behind nginx: `http://localhost:8080`.
- PostgreSQL: portable `127.0.0.1:55432`; Docker `localhost:5432` / database `velora` / user `velora` / password `velora_dev`.
- Redis: `localhost:6379`; Compose cart uses the Redis adapter and falls back to in-process on outage (`/health/ready` reports `Degraded`).
- MinIO: API `localhost:9000`, console `localhost:9001`; `minio-init` creates bucket `velora-media` with anonymous read only for `processed/*` and a private quarantine prefix.
- Observability (Compose): Prometheus `http://localhost:9090`, Alertmanager `http://localhost:9093`, blackbox `http://localhost:9115`, collector metrics `8889`, OTLP `4317/4318`, Grafana `http://localhost:3000` when enabled. Alertmanager is a local sink without a real paging/email receiver.
- The frontend uses the real API by default (`VITE_ENABLE_MOCKS=false`; Vite proxies to `localhost:5080`). Set `VITE_ENABLE_MOCKS=true` in development to use the MSW fixtures without a backend.

Database bootstraps with a non-C locale (`C.UTF-8`), extensions `pg_trgm`, `unaccent`, `citext`, `pgcrypto`, and module schemas (`infra`, `catalog`, `identity`, `media`, `commerce`, `reporting`); init intentionally fails if the locale is wrong.

### 8.4 Data pipeline

1. Prepare data using [`data/vehicle-intake.template.csv`](data/vehicle-intake.template.csv) or JSON matching [`data/vehicle-intake.schema.json`](data/vehicle-intake.schema.json).
2. `pnpm data:validate` — fix errors and warnings.
3. `pnpm data:normalize` then `pnpm data:build` — generate seed and MSW fixtures.
4. List images with `node tools/vehicle-data/scripts/image-manifest.mjs <dir>` to capture Persian names, dimensions and SHA-256.
5. Full data guide: [`data/README.md`](data/README.md).

### 8.5 SSR / prerender build

```powershell
# Requires a running API with Seo__BaseUrl matching SITE_ORIGIN (default https://velora.example)
$env:Seo__BaseUrl = 'https://velora.example'
pnpm --dir src/Clients/web run build:ssg   # bilingual prerender from real API data
pnpm ssr:check                             # inspect HTML, JSON-LD, payload, sitemap
pnpm --dir src/Clients/web run preview:ssg # preview on http://127.0.0.1:4173
node src/Clients/web/scripts/verify-ssr.mjs
```

Production nginx (`docker/nginx/nginx.conf`) and the web Dockerfile serve only the prerendered `dist` output and fall back to `app-shell.html` for non-prerendered routes.

### 8.6 Regenerate covers and posters

```powershell
pnpm install
pnpm --dir src/Clients/web exec playwright install chromium
pnpm covers:generate
```

Outputs: the actual home-page showcase `docs/covers/velora-home-showcase.webp`, 29 live-UI page covers under `docs/covers/pages/` (28 routes + checkout state), 42 live-UI theme posters under `docs/covers/themes/`, four gallery contact sheets under `docs/covers/gallery/`, and `docs/covers/manifest.json`. The generator starts an isolated Vite server with MSW fixtures on its own port, never reuses previous assets, and captures the real UI with Playwright before composing frames and encoding WebP with Sharp.

---

## 9. Verification commands

```powershell
# .NET
dotnet build Velora.slnx
dotnet test tests/Velora.UnitTests
dotnet test tests/Velora.Architecture.Tests

# Integration tests need PostgreSQL (portable port 55432 shown)
$env:VELORA_TEST_DB = 'Host=127.0.0.1;Port=55432;Database=velora_test;Username=velora;Password=velora_dev'
dotnet test tests/Velora.IntegrationTests

# Data
pnpm data:validate
pnpm data:normalize
pnpm data:build

# Web
pnpm --dir src/Clients/web run typecheck
pnpm web:lint
pnpm --dir src/Clients/web run lint:css
pnpm lint:i18n
pnpm lint:forbidden
pnpm web:build
pnpm web:size
pnpm web:quality
pnpm web:quality:visual
pnpm web:quality:storybook
pnpm web:quality:pwa

# Static quality, security and policies
pnpm quality:test
pnpm security:ci
pnpm security:terraform
pnpm security:policy
pnpm security:headers
pnpm security:runtime
pnpm security:observability
pnpm release:preflight
pnpm link-check

# Database and operations
$env:VELORA_DB_URL = 'Host=localhost;Port=5432;Database=velora;Username=velora;Password=velora_dev'
pnpm db:backup
pnpm db:verify

# OpenAPI (running API in Development)
pnpm openapi:export
pnpm openapi:check
```

---

## 10. Project status and honest limits

### What is verified

- Code, tests, static guards and documentation exist for the capabilities above.
- Local verification in this working tree: `quality:test` 144/144, `.NET` unit 736/736, architecture 15/15, web typecheck, production web build, `lint:i18n`, `lint:forbidden`, `security:ci`, `security:terraform`, and Markdown link-check are green.
- Earlier local runs recorded in the repository include a full Playwright quality suite (562/562 on an earlier commit), local live E2E (65/65 on an earlier commit), Lighthouse 28/28 local passes on an earlier commit, and PostgreSQL-backed targeted API integration suites.
- The reality matrix (updated 2026-12-31) records, out of 127 catalogued capabilities: **35 present, 38 partial, 29 absent, 18 deferred, 7 not applicable**; for the 20 tracked ideas: **8 present, 9 partial, 3 absent**. These are evidence-of-code/test/doc assessments, not CI or staging sign-off.

### What is not verified or not done

- **Data:** 29 sample vehicles / 13 brands, sample media and indicative prices. Real vehicle data, photos, licensing and verified prices are still required.
- **Payments:** no live PSP/escrow integration; Stripe Sandbox, legal review and PCI scope are unverified.
- **Cloud runtime:** Terraform `fmt`/`init`/`validate` and static policy tests pass, but real `plan`/`apply`/drift on AWS with remote state, OIDC, ECS/ECR/EFS/RDS/S3/CloudFront/ElastiCache runtime, migration jobs and backups/PITR are not verified. Docker/WSL was not available in the local environment, so Compose observability containers are statically checked only.
- **CI/staging:** the new public repository has not yet run GitHub Actions on this HEAD; Lighthouse, k6 calibrated load, ZAP/DAST, pen-test and release-gate evidence on staging/production are not yet verified.
- **Devices/assistive tech:** real screen readers, real mobile devices, Firefox and Safari are not verified; visual regression is a local Windows/Chromium baseline.
- **Email:** Mailpit local SMTP flow exists; real SMTP, SPF, DKIM, DMARC and deliverability are unverified.
- **Deferred / gated:** passkeys/WebAuthn, realtime SSE, hybrid semantic search, AI concierge, 3D/AR/configurator, heavy motion effects and privacy-preserving analytics are deferred or default-off behind flags.
- **Owners:** Security, Legal/Compliance and Finance/Payments Go/No-Go owners are still unassigned.

### License and ownership

VELORA is **publicly visible but proprietary**. The repository is published publicly for review, evaluation and onboarding only; it is **not open source** and no license is granted to copy, modify, distribute, sublicense, publish or commercially use the code, design, illustrations, brand or documentation. All copyright, intellectual property and **all legal publication rights belong exclusively to Mohammad Atash**. `package.json` declares `"license": "UNLICENSED"`; see [`LICENSE`](LICENSE) for the full proprietary notice. For private vulnerability reporting, see [`SECURITY.md`](SECURITY.md).

---

## 11. Documentation

- [Documentation index](docs/README.md)
- [Architecture Decision Records](docs/adr/README.md)
- [Reality matrix](docs/roadmap/reality-matrix.md) and [G1 readiness](docs/dod/g1-readiness.md)
- [Premium web experience catalogue](docs/roadmap/premium-web-experience-upgrade.md) and [master roadmap](docs/roadmap/premium-web-experience-master-roadmap.md)
- [Definition of Done](docs/definition-of-done.md), [Risk Register](docs/risk-register.md)
- [Brand book](docs/brand/brand-book.md), [themes](docs/brand/themes.md), [design tokens](docs/brand/design-tokens.md), [logo](docs/brand/logo.md), [print](docs/brand/print.md)
- [Security policy](docs/security/security-policy.md), [threat model](docs/security/threat-model.md), [quality gates](docs/security/quality-gates.md), [permission matrix](docs/security/permission-matrix.md), [secrets management](docs/security/secrets-management.md)
- [Frontend quality](docs/engineering/frontend-quality.md), [quality reports](docs/quality/README.md)
- [Operations launch readiness](docs/operations/launch-readiness.md), [runbooks](docs/operations/runbooks/first-ten.md), [cloud deploy](docs/operations/runbooks/cloud-deploy.md), [CI/CD](docs/operations/runbooks/ci-cd.md), [migration job](docs/operations/runbooks/migration-job.md)
- [Infrastructure as Code](infra/README.md), [data pipeline](data/README.md)
- [Cover manifest](docs/covers/manifest.json)

---

## 12. Author

**Mohammad Atash** — founder, designer and developer of VELORA.

- GitHub: [@MFCAtash](https://github.com/MFCAtash)
- Repository: `MFCAtash/velora`

All commits, design decisions, illustrations, documentation and code in this repository are attributed to Mohammad Atash.

---

## 13. Brand slogan, license and exclusive rights

> ### VELORA — Cars, chosen with confidence.
> **Persian:** ماشین، انتخاب مطمئن

VELORA is a **public but proprietary** project. The source code, UI, 42-theme design system, screenshots, covers, posters, brand identity, documentation and all related materials are the exclusive property of **Mohammad Atash**. No open-source or commercial license is granted; the repository is public solely for review, evaluation and onboarding. **All legal publication rights, copyright and intellectual property belong only to Mohammad Atash.** Any copying, redistribution, modification, sublicensing, public republishing or commercial use without written permission is prohibited. See [`LICENSE`](LICENSE).

---
---

# VELORA — پلتفرم کاتالوگ و تجارت خودرو

**پلتفرم کاتالوگ و تجارت خودروهای ممتاز، فارسی‌اول و انگلیسی‌دوم.**

VELORA یک **Modular Monolith** برای کشف، مقایسه، ارزش‌گذاری و خرید خودروهای منتخب است. کاتالوگ دوزبانهٔ منبع‌محور، ابزارهای تصمیم‌گیری، فروش خودرو توسط مالک، محتوای تحریریه، کنسول مدیریت و CRM، سیستم طراحی با ۴۲ تم، SEO/SSR دوزبانه و پایه‌های استقرار و رصدپذیری را یک‌جا ارائه می‌دهد.

> **وضعیت پروژه:** زیرساخت G1 و بیشتر MVP-0 پیاده‌سازی شده‌اند. دادهٔ خودروها فعلاً **نمونه (۲۹ خودرو از ۱۳ برند)** است و پیش از انتشار باید با دادهٔ تأییدشده جایگزین شود؛ پرداخت PSP/Escrow و `apply` واقعی ابری/PITR در فازهای بعدی هستند. شواهد مهندسی و شکاف‌های باقی‌مانده به‌صورت صادقانه در [`docs/roadmap/reality-matrix.md`](docs/roadmap/reality-matrix.md) و [`docs/dod/g1-readiness.md`](docs/dod/g1-readiness.md) ثبت شده‌اند.

![نمایش صفحهٔ اصلی واقعی VELORA](docs/covers/velora-home-showcase.webp)

## فهرست بخش‌های فارسی

- [۱. VELORA چیست](#۱-velora-چیست)
- [۲. نمایش بصری](#۲-نمایش-بصری)
- [۳. پشتهٔ فناوری](#۳-پشتهٔ-فناوری)
- [۴. قابلیت‌ها و امکانات](#۴-قابلیتها-و-امکانات)
- [۵. معماری و مهندسی](#۵-معماری-و-مهندسی)
- [۶. تست و گیت‌های کیفیت](#۶-تست-و-گیتهای-کیفیت)
- [۷. DevOps، تحویل و رصدپذیری](#۷-devops-تحویل-و-رصدپذیری)
- [۸. شروع کار](#۸-شروع-کار)
- [۹. دستورهای صحت‌سنجی](#۹-دستورهای-صحتسنجی)
- [۱۰. وضعیت پروژه و محدودیت‌های صادقانه](#۱۰-وضعیت-پروژه-و-محدودیتهای-صادقانه)
- [۱۱. مستندات](#۱۱-مستندات)
- [۱۲. نویسنده](#۱۲-نویسنده)
- [۱۳. شعار برند، مجوز و حقوق انحصاری](#۱۳-شعار-برند-مجوز-و-حقوق-انحصاری)

---

## ۱. VELORA چیست

VELORA با هر آگهی خودرو مثل یک «پرونده» رفتار می‌کند، نه یک بنر تبلیغاتی. هر خودرو، مشخصه، تریم، رسانه و قیمت وضعیت منبع مشخصی دارد: واقعیت‌های تأییدشده از قیمت‌های مرجع جدا می‌شوند، رکوردهای منتشرنشده یا بایگانی‌شده از مسیرهای عمومی کنار گذاشته می‌شوند و دادهٔ ناموجود به‌جای ساختن، صادقانه «ناموجود» نمایش داده می‌شود.

پنج اصل طراحی:

۱. **حقیقت مقدم بر تزئین** — مدرک، منبع و تاریخ همراه هر ادعای مهم می‌آیند.
۲. **فارسی اول، انگلیسی دوم** — فارسی در ریشهٔ مسیرها با RTL کامل و فونت ادبی امیری؛ انگلیسی زیر `/en/...` با LTR، فونت نمایشی Cormorant Garamond و متن DM Sans. دو زبان از نظر ساختاری برابرند، نه یک افزودنی.
۳. **لوکس بودن با خویشتن‌داری** — ۴۲ پالت منتخب، تایپوگرافی خودمیزبان، شیشه و طلای مهارشده، حرکت آرام و فاصله‌گذاری سخاوتمندانه به‌جای شلوغی بصری.
۴. **دسترس‌پذیری پیش‌فرض** — HTML معنایی، مسیرهای کیبورد، فوکوس آشکار، پالت‌های کنتراست‌آگاه، احترام به کاهش حرکت/شفافیت و مجموعه‌تست‌های محافظت‌شده با axe.
۵. **عملیات قابل مشاهده و قابل پیش‌بینی** — مرز ماژول‌ها با تست معماری تضمین می‌شود؛ Outbox/Inbox پایدار، Feature Flag صریح، endpointهای سلامت، گارد سیاست IaC و preflight انتشار مستند.

مخزن عمداً خودبسنده است: کلاینت وب با MSW و بدون بک‌اند (`VITE_ENABLE_MOCKS=true`) اجرا می‌شود و کل استک به‌صورت محلی با PostgreSQL (پرتابل یا Docker) و Mailpit قابل اجراست.

---

## ۲. نمایش بصری

همهٔ کاورها و پوسترها از **رابط واقعی و در حال اجرای VELORA** گرفته شده‌اند — صفحهٔ اصلی فارسی‌اول، همهٔ مسیرها، حالت‌های سبد خرید و ثبت درخواست خرید، و هر ۴۲ تم — و سپس در قاب تحریریه‌ای لوکس با فونت‌های خودمیزبان امیری، Cormorant Garamond و DM Sans ترکیب شده‌اند. نام و سواچ پالت‌ها از [`themes.ts`](src/Clients/web/src/theme/themes.ts) و برچسب‌های دوزبانه از [`messages.ts`](src/Clients/web/src/i18n/messages.ts) می‌آیند. برای بازتولید کامل:

```powershell
pnpm covers:generate
```

خروجی‌ها در [`docs/covers/`](docs/covers) همراه با [`manifest.json`](docs/covers/manifest.json) ذخیره می‌شوند.

![نمایش صفحهٔ اصلی واقعی VELORA](docs/covers/velora-home-showcase.webp)

![گالری همهٔ ۲۹ صفحه](docs/covers/gallery/pages-overview.webp)

![گالری تم‌ها ۱](docs/covers/gallery/themes-overview-1.webp)

![گالری تم‌ها ۲](docs/covers/gallery/themes-overview-2.webp)

![گالری تم‌ها ۳](docs/covers/gallery/themes-overview-3.webp)

- **نمایش صفحهٔ اصلی:** `docs/covers/velora-home-showcase.webp` (بالا نمایش داده شد) — اسکرین‌شات واقعی صفحهٔ اصلی فارسی.
- **کاور همهٔ ۲۹ صفحه:** `docs/covers/gallery/pages-overview.webp`، کاورهای فردی در `docs/covers/pages/` و جدول کامل ۲۹ صفحه (۲۸ مسیر + حالت Checkout در `/cart`) با نام فارسی/انگلیسی در بخش انگلیسی بالا.
- **پوستر همهٔ ۴۲ تم:** سه ورق گالری `docs/covers/gallery/themes-overview-1.webp` تا `-3.webp`، پوسترهای فردی در `docs/covers/themes/` و جدول کامل ۴۲ تم با نام فارسی/انگلیسی در بخش انگلیسی بالا. پنج تم روشن (`pearl-daylight`، `ivory-sand`، `zarrin-qalam`، `mah-kavir`، `firouzeh-dawn`) و نمونه‌های تیره به‌صورت جداگانه هم نمایش داده شده‌اند.

---

## ۳. پشتهٔ فناوری

| لایه | فناوری و ابزار |
|---|---|
| بک‌اند | .NET 10 (SDK پین‌شده `10.0.101`)، ASP.NET Core Minimal APIs، Modular Monolith، C# با nullable و warnings-as-errors، مدیریت متمرکز پکیج |
| ذخیره‌سازی | PostgreSQL 17 (کلاستر پرتابل `55432` یا Docker `5432`)، EF Core و مایگریشن مستقل هر ماژول، Schema جدا، Outbox/Idempotency/Audit مشترک در `infra`، `pg_trgm` + FTS، `citext`، `pgcrypto`، `unaccent` |
| الگوهای دامنه | Domain / Application / Infrastructure / Contracts در هر ماژول، تست معماری با `NetArchTest`، Outbox/Inbox پایدار، کلید Idempotency، هم‌روندی ETag/If-Match، Feature Flag، رخداد Audit |
| فرانت‌اند | React 19، TypeScript 5.9، Vite 7، React Router 7، فضای کاری pnpm 9.12 |
| استایل و برند | ۴۲ تم (۵ تم روشن)، ۷ دستور Light Recipe، ذخیرهٔ ترجیح فقط با کوکی، سیستم توکن شیشه/طلا، فونت‌های خودمیزبان `Amiri` (فارسی)، `Cormorant Garamond` (عنوان انگلیسی)، `DM Sans` (متن انگلیسی)، ۵ کانسپت‌بورد برداری برند، دارایی‌های برند تولیدشده با Sharp |
| بومی‌سازی | فارسی پیش‌فرض در `/`، انگلیسی در `/en/...`، RTL/LTR، اعداد/تاریخ با `Intl`، حدود ۲٬۳۴۰ کلید ترجمه با برابری `fa`/`en`، گارد `lint:i18n` ضد متن سخت‌کدشدهٔ فارسی/عربی، Seed مقالات دوزبانه در بک‌اند و متادیتای SSR دوزبانه |
| داده و Mock | Seed نمونه (۲۹ خودرو / ۱۳ برند)، اسکیمای ورودی CSV/JSON، خط لولهٔ validate/normalize/build/manifest، MSW و handlerهای آینه‌ای قرارداد |
| تست | تست‌های Unit و Architecture با xUnit، تست‌های Integration روی PostgreSQL، تست‌های Node `node:test` برای کیفیت/امنیت/استقرار/سیاست، مجموعهٔ کیفیت Playwright (axe، کیبورد، RTL/LTR، Visual Regression، کنتراست، PWA، Storybook)، اسکریپت‌های بار k6 و Lighthouse |
| DevOps | GitHub Actions (`ci`، `nightly`، `cd`، `infra-deploy`، `drift`)، Dockerfile و Compose، Terraform (AWS VPC، ECS Fargate، ECR، ALB، WAF، RDS، ElastiCache، EFS، S3، CloudFront، KMS، Secrets Manager، Autoscaling، هشدار AMP/SNS)، احراز هویت OIDC، SBOM و Provenance، تسک مایگریشن، Release Preflight، گارد سیاست Terraform |
| رصدپذیری | OpenTelemetry Collector، Prometheus، داشبورد Grafana، Alertmanager، blackbox exporter، `/health/live` و `/health/ready`، سلامت Outbox/ایمیل، ابزار Alert Drill و workflow تشخیص Drift |
| مستندات و ابزار | مجموعهٔ ADR، ماتریس واقعیت، مستندات معماری/امنیت/عملیات، لینک‌چک محلی Markdown، تولیدکنندهٔ کاور/پوستر با Playwright + Sharp (`pnpm covers:generate`)، Storybook |

---

## ۴. قابلیت‌ها و امکانات

۱. **دوزبانگی ساختاری** — مسیرهای فارسی در `/…` و انگلیسی در `/en/…` با کامپوننت‌ها و قراردادهای دادهٔ مشترک. دیکشنری ۲٬۳۴۰ کلید در هر دو زبان دارد، زبان و جهت از URL می‌آید و اعداد/تاریخ با locale فعال قالب‌بندی می‌شوند. بک‌اند مقالات اصیل را در هر دو زبان Seed می‌کند و SSR عنوان، توضیح، canonical، `hreflang`، Open Graph و JSON-LD را برای هر locale تولید می‌کند.
۲. **کاتالوگ منبع‌محور** — پروندهٔ خودرو با مشخصات، تریم‌ها، واریانت‌های رسانه، رنگ غالب، placeholder با BlurHash، وضعیت قیمت (تأییدشده در برابر مرجع)، آمادگی و گیت‌های انتشار. مسیرهای عمومی رکوردهای بایگانی‌شده را پنهان می‌کنند و در صورت فعال بودن فقط `Published` را نشان می‌دهند؛ قیمت مرجع هرگز `offers` ساخت‌یافته نمی‌شود. دادهٔ نمونهٔ فعلی: ۲۹ خودرو، ۱۳ برند.
۳. **جست‌وجو و کشف** — نرمال‌سازی فارسی (`ی/ي`، `ک/ك`، ارقام، نیم‌فاصله، اعراب)، رتبه‌بندی هیبرید PostgreSQL FTS + `pg_trgm` با سقف کاندید دومرحله‌ای، پیشنهادها، «خودروهای مشابه» مبتنی بر تاکسونومی، تجزیهٔ ساخت‌یافتهٔ برند/مدل/سال/بدنه/سوخت/گیربکس با رفتار صادقانهٔ «قیمت اعمال نشد»، چیپ‌های قابل حذف، همگام‌سازی با URL، پالت فرمان Ctrl/Cmd+K و جست‌وجوی صوتی اختیاری با fallback.
۴. **مقایسه و ابزار تصمیم** — مقایسهٔ کنار هم با تفاوت‌ها، بهترین مقدارها، نشانگر دادهٔ ناموجود، URL قابل اشتراک و QR؛ کاوشگر TCO، دستیار مقایسهٔ وزنی، تریم‌یار قیدمحور، بودجهٔ معکوس، گذرنامهٔ شواهد و نبض بازار با k=10 و سرکوب نمونهٔ کوچک و حالت صریح کمبود داده (همه پشت Feature Flag، پیش‌فرض خاموش و fail-closed).
۵. **علاقه‌مندی‌ها، گاراژ و هشدارها** — فهرست کوتاه، مجموعه‌ها، یادداشت‌ها و جست‌وجوهای ذخیره‌شده برای هر کاربر؛ قوانین جست‌وجوی ذخیره‌شده و صندوق اعلان؛ محافظت CSRF و بررسی مالکیت ضد-IDOR؛ بدون PII اجباری؛ رکورد مفهومی/تأییدنشده هرگز آمادهٔ فروش نمایش داده نمی‌شود.
۶. **تجارت و فروش** — درخواست خرید، پیش‌فاکتور دستی/تأییدشده، سبد خرید، پیگیری سفارش و تحویل، پیگیری وضعیت پرداخت با بارگذاری رسید/مدرک و قیف CRM با مراحل لید و ساخت پیش‌فاکتور. اتصال PSP/Escrow و انطباق مالی واقعی هنوز ادعا نمی‌شود.
۷. **بازار فروش خودرو** — مسیر دوزبانهٔ فروش با Smart Paste صریح برای VIN/مشخصات، ترتیب و اسلات عکس، راهنمای کامل‌بودن، پیش‌نمایش کارت، پیش‌نویس سرور برای کاربر واردشده، ارسال Idempotent، پردازش خصوصی عکس WebP، صف بازبینی staff با دلیل اجباری رد، انصراف با `If-Match`، رخدادهای Audit/Outbox و اعلان مالک‌محور. تأیید فقط تصمیم روی Submission است و آگهی عمومی/کاتالوگ نمی‌سازد.
۸. **مدیریت، تحریریه و عملیات** — کنسول ادمین نقش‌محور با نمای تجمیعی staff نبض بازار، آپلود/قرنطینهٔ رسانه، مدیریت Feature Flag با هم‌روندی ETag، گردش محتوا (پیش‌نویس، بررسی، انتشار، زمان‌بندی، لغو زمان‌بندی، بایگانی، پیش‌نمایش، diff/بازگردانی نسخه، بازیابی تعارض ETag)، عملیات Outbox و مسیر Audit. همهٔ خواندن‌های staff با مجوز محدود می‌شوند (`Catalog:read`، `ContentEditor` و …).
۹. **محتوا، بستهٔ آفلاین و PWA** — مقالات اصیل دوزبانهٔ Seedشده، خوانندهٔ بلوک‌های ساخت‌یافته با پیشرفت مطالعه، بستهٔ آفلاین opt-in با کش اختصاصی، fallback مقالهٔ ذخیره‌شده، Service Worker با پیش‌کش پوسته و فونت‌های خودمیزبان، manifest نصب، آیکون‌ها و صفحهٔ fallback دوزبانهٔ آفلاین.
۱۰. **هویت و امنیت حساب** — ثبت‌نام با تأیید ایمیل، ورود، فراموشی/بازیابی رمز، MFA با TOTP و کدهای بازیابی، مدیریت نشست‌های فعال و مرکز حریم خصوصی برای پاک‌سازی پیش‌نویس‌های محلی/سرور و کنترل داده. Passkey/WebAuthn به‌صراحت «معوق» ثبت شده و ادعای پیاده‌سازی ندارد.
۱۱. **Theme Studio و سیستم برند** — ۴۲ پالت، ۷ دستور Light Recipe، بافت سطح (مات/شیشه/کروم)، سرعت هاله، زاویهٔ بازتاب، تم خودکار زمانی/سیستمی، سنجش زندهٔ کنتراست WCAG AA/AAA، لینک اشتراک `?a=&b=`، ذخیرهٔ ترجیح فقط با کوکی (بدون Web Storage) و allowlist پالت در سرور/کلاینت و CI.
۱۲. **دسترس‌پذیری و کیفیت تعامل** — تست‌های axe با صفر یافتهٔ serious/critical در مجموعهٔ کیفیت، مسیرهای کیبورد برای دیالوگ/پالت/فرم، فوکوس آشکار، تلهٔ فوکوس، تست چیدمان RTL/LTR، ترجیح کاهش حرکت/شفافیت/کنتراست، Toast با Undo امن، خلاصهٔ خطا، بازیابی پیش‌نویس، برگه‌های چاپ (بروشور، برچسب خودرو، پاکت) و تجربهٔ پیش‌فرض آرام/جادار.
۱۳. **SEO، SSR و Prerender** — React Router + Vite SSR مسیرهای عمومی را در هر دو زبان با دادهٔ واقعی API پیش‌رندر می‌کند، title/description/canonical/hreflang/OG و JSON-LD بدون VIN و offers تولید می‌کند، payload هش‌دار Hydration را بیرون از HTML برای CSP `script-src 'self'` قرار می‌دهد، `sitemap.xml` دقیق تولید می‌کند و پوستهٔ SPA تمیز را برای مسیرهای غیرپیش‌رندر fallback نگه می‌دارد.
۱۴. **تاب‌آوری و رصدپذیری** — Outbox پایدار با `FOR UPDATE SKIP LOCKED`، Lease، Backoff نمایی، Dead-letter و Inbox یکتا؛ Outbox ایمیل تراکنشی با Retry و Dead-letter؛ `/health/live` در برابر `/health/ready`؛ اتصال OpenTelemetry/Prometheus/Grafana/Alertmanager/blackbox؛ Runbookهای Backup/Restore/Verify و PITR؛ گارد پیکربندی Production در Startup.
۱۵. **مهندسی تحویل** — پنج workflow گیت‌هاب با Actionهای پین‌شده، توکن کمترین دسترسی، Timeout و کنترل هم‌روندی؛ احراز هویت OIDC با AWS؛ SBOM و Provenance؛ اسکریپت‌های تسک مایگریشن و استقرار ECS؛ Terraform با Data Store رمزنگاری‌شده، Bucket خصوصی، WAF، لبهٔ فقط TLS، Secrets، Autoscaling، هشدارها و AMP/SNS؛ گارد سراسری سیاست Terraform؛ workflow تشخیص Drift فقط Plan و ابزار Release Preflight که آمادگی را بدون ادعای استقرار بررسی می‌کند.

---

## ۵. معماری و مهندسی

### ۵.۱ Modular Monolith

بک‌اند شش ماژول کسب‌وکار و Building Block مشترک دارد:

```text
src/
├─ BuildingBlocks/          Domain / Application / Infrastructure / Contracts
├─ Modules/
│  ├─ Catalog/              خودرو، تریم، رسانه، جست‌وجو، مقایسه/تصمیم، نبض بازار، SEO
│  ├─ Commerce/             آگهی، سبد، فروش، سفارش، پرداخت، CRM، فروش توسط مالک
│  ├─ Content/              مقاله، نسخه، ترجمه، انتشار، بستهٔ آفلاین
│  ├─ Identity/             حساب، نشست، MFA، Outbox ایمیل، حریم خصوصی/داده
│  ├─ Inventory/            رکورد موجودی و دسترس‌پذیری
│  └─ Platform/             Feature Flag، پیش‌نویس فرم، عملیات Outbox، Audit/Media
├─ Host/Velora.Api/         Composition Root، endpointهای Minimal API، سلامت/OpenAPI
└─ Clients/web/             React + Vite + MSW، اسکریپت‌های SSR/Prerender، تست‌های کیفیت
tests/                      Unit / Architecture / Integration
data/                       اسکیما/قالب ورودی، برند/مدل/Seed
tools/                      کیفیت/امنیت/استقرار/انتشار/DB/Perf/کاور/لینک‌چک
docs/                       ADR، برند، امنیت، عملیات، نقشه راه، گزارش کیفیت
infra/terraform/            زیرساخت AWS به‌صورت کد، bootstrap و tfvars محیط‌ها
docker/ + compose.yaml      استک محلی/Staging، nginx، initdb
```

قواعد وابستگی که در هر Build با `NetArchTest` بررسی می‌شوند:

- `Domain → ∅`، `Application → Domain`، `Infrastructure → Application`، `Api → Application`.
- هر ماژول Schema و مایگریشن خودش را دارد؛ جدول‌های مشترک Outbox/Inbox/Idempotency/Audit در Schema `infra` هستند.
- ارتباط بین ماژول‌ها فقط از `Contracts` و Integration Eventها؛ بدون Query مستقیم به Schema ماژول دیگر.
- مالکیت دامنه در [ADR-006](docs/adr/ADR-006-domain-ownership.md)، مرز ماژول در [ADR-013](docs/adr/ADR-013-modular-monolith.md) و Outbox مشترک در [ADR-017](docs/adr/ADR-017-centralized-outbox.md) ثبت شده‌اند.

### ۵.۲ بومی‌سازی، تایپوگرافی و تم‌ها

- **مسیریابی:** `/` فارسی (`dir="rtl"`) و `/en/...` انگلیسی (`dir="ltr"`)؛ URL تنها منبع حقیقت زبان است و لینک‌های قدیمی `?lang=` در کلاینت عادی‌سازی می‌شوند. جزئیات در [ADR-003](docs/adr/ADR-003-seo-ssr.md).
- **فونت‌ها:** فایل‌های WOFF2 خودمیزبان با مجوز OFL در [`src/Clients/web/public/fonts/`](src/Clients/web/public/fonts): `Amiri` ۴۰۰/۷۰۰ + ایتالیک (فارسی)، `Cormorant Garamond` ۵۰۰/۶۰۰/۷۰۰ + ایتالیک ۵۰۰ (عنوان‌ها و متن ادبی انگلیسی)، `DM Sans` متغیر ۱۰۰–۱۰۰۰ (متن انگلیسی). `html[lang="en"]` متغیر `--font-display` را به Cormorant Garamond تغییر می‌دهد؛ نویسه‌های فارسی همیشه به Amiri می‌رسند.
- **تم‌ها:** [`themes.ts`](src/Clients/web/src/theme/themes.ts) منبع شناسه/سواچ/رنگ مرورگر، [`styles.css`](src/Clients/web/src/styles.css) مالک مقادیر واقعی توکن‌ها، `theme-init.js` اعمال‌کنندهٔ کوکی پیش از اولین رنگ‌آمیزی و `theme.test.mjs` بررسی‌کنندهٔ برابری، کنتراست و تعداد تم/دستور در TS، CSS، اسکریپت Init و برچسب‌هاست. مستندات: [themes.md](docs/brand/themes.md)، [design-tokens.md](docs/brand/design-tokens.md)، [brand-book.md](docs/brand/brand-book.md).
- **محتوا:** نسخه‌های مقاله، ترجمه‌ها (`fa`/`en`)، انتشار زمان‌بندی‌شده، پیش‌نمایش، diff/بازگردانی و بستهٔ آفلاین در ماژول Content هستند؛ راهنماهای Seedشده اصیل و پاک از نظر مجوزند.

### ۵.۳ داده و پیام‌رسانی

- **خط لولهٔ ورودی:** `data/vehicle-intake.template.csv` + `data/vehicle-intake.schema.json` → `pnpm data:validate` → `pnpm data:normalize` → `pnpm data:build` که Seed و Fixtureهای MSW را می‌سازد؛ Manifest تصاویر ابعاد، نام‌ها و SHA-256 را ثبت می‌کند. راهنمای کامل: [`data/README.md`](data/README.md).
- **Outbox/Inbox:** Outbox تراکنشی با Claim از طریق `FOR UPDATE SKIP LOCKED`، Lease، Backoff، Dead-letter و Inbox یکتای هر Consumer؛ Runbook: [`docs/operations/runbooks/outbox-relay.md`](docs/operations/runbooks/outbox-relay.md).
- **ایمیل:** `identity.email_outbox` پایدار، ارسال SMTP، Retry/Dead-letter، Health Check `identity-email` و Mailpit برای تأیید محلی. جزئیات: [`docs/operations/email-delivery.md`](docs/operations/email-delivery.md).
- **پرداخت:** پیگیری وضعیت، رسید و بارگذاری مدرک پیاده شده؛ هیچ PSP/Escrow واقعی متصل نیست.

### ۵.۴ مدل امنیت

- پیکربندی Production در Startup اعتبارسنجی می‌شود (`StartupConfigurationGuard`)؛ Secretها باید از Secret Manager بیایند و هرگز در مخزن نباشند ([secrets-management.md](docs/security/secrets-management.md)).
- محافظت CSRF، بررسی مالکیت ضد-IDOR، سیاست نقش/مجوز، Rate Limit با `Retry-After`، رخداد Audit و کلید Idempotency روی endpointهای تغییر حالت.
- هدرهای امنیتی، payload بیرونی Hydration سازگار با CSP، بدون Web Storage (`lint:forbidden`)، بدون `eval`/`innerHTML`، TypeScript سخت‌گیرانه و گاردهای ایستا در CI.
- مدل تهدید: [`docs/security/threat-model.md`](docs/security/threat-model.md)؛ گیت‌های کیفیت: [`docs/security/quality-gates.md`](docs/security/quality-gates.md)؛ مجوزها: [`docs/security/permission-matrix.md`](docs/security/permission-matrix.md).

### ۵.۵ معماری بک‌اند و نقاط قوت مهندسی

- **Modular Monolith با مرزهای قابل‌اجرا** — شش ماژول کسب‌وکار (`Catalog`، `Commerce`، `Content`، `Identity`، `Inventory`، `Platform`) به‌همراه `BuildingBlocks` مشترک؛ هر ماژول لایه‌های Domain / Application / Infrastructure / Contracts و Schema و مایگریشن PostgreSQL مستقل خود را دارد و `NetArchTest` جهت وابستگی‌ها را در هر Build تضمین می‌کند.
- **یکپارچگی پایدار بدون پیچیدگی تراکنش توزیع‌شده** — ارتباط بین ماژول‌ها با Contracts و Integration Eventها انجام می‌شود؛ Schema مشترک `infra` مالک جدول‌های Outbox، Inbox، Idempotency و Audit است. Outbox با `FOR UPDATE SKIP LOCKED`، Lease، Backoff نمایی و Dead-letter کارها را Claim می‌کند و Outbox ایمیل تراکنشی جداگانه با Retry ارسال می‌کند.
- **مهندسی API با نگاه Production** — ASP.NET Core Minimal APIs، مدیریت متمرکز پکیج، Nullable و Warnings-as-Errors، `StartupPlan` صریح برای MigrateOnly/SeedOnly، گارد پیکربندی Production در Startup، OpenAPI Export/Check، هم‌روندی خوش‌بینانه با ETag/If-Match، Rate Limit با `Retry-After`، بررسی مالکیت ضد-IDOR و Feature Flagهای Fail-Closed.
- **یکپارچگی داده و منبع‌محوری** — PostgreSQL 17 با Schemaهای ماژول، `pg_trgm` + جست‌وجوی متن کامل، `citext`، `pgcrypto`، `unaccent`، گیت‌های ایمنی مایگریشن، وضعیت قیمت منبع‌محور، قرنطینهٔ خصوصی رسانه و Pipeline عکس فروشنده با تبدیل WebP، حذف EXIF/GPS، رنگ غالب و BlurHash.

### ۵.۶ نقاط قوت فرانت‌اند، UI/UX و سیستم طراحی

- **پایهٔ فرانت‌اند مدرن** — React 19، TypeScript سخت‌گیرانه 5.9، Vite 7، React Router 7، Code Splitting در سطح مسیر، Mockهای MSW آینه‌ای قرارداد، Service Worker تولیدی و Pipeline دوزبانهٔ SSR/Prerender.
- **یک سیستم طراحی واقعی، نه فقط پوسته** — ۴۲ تم منتخب (۳۷ تیره، ۵ روشن)، ۷ Light Recipe، بافت سطح، کنترل هاله/بازتاب، Theme Studio با سنجش زندهٔ کنتراست WCAG AA/AAA، لینک اشتراک پالت، ذخیرهٔ ترجیح فقط با کوکی (بدون Web Storage) و Allowlist پالت در سرور/کلاینت.
- **تایپوگرافی و چیدمان دوزبانه** — فارسی‌اول RTL با `Amiri` خودمیزبان، انگلیسی `/en/...` با LTR و عنوان‌های `Cormorant Garamond` و متن `DM Sans`؛ Logical CSS Properties، اعداد/تاریخ `Intl`، ۲٬۳۴۰ کلید ترجمه با برابری `fa`/`en` و گارد ایستای `lint:i18n`.
- **دسترس‌پذیری و کیفیت تعامل** — HTML معنایی، مسیرهای کیبورد، تلهٔ فوکوس، فوکوس آشکار، تست‌های axe با صفر یافتهٔ serious/critical در مجموعهٔ کیفیت، تست Reflow در ۳۲۰px، ترجیح کاهش حرکت/شفافیت، خلاصهٔ خطای دسترس‌پذیر، بازیابی پیش‌نویس فرم، Toast امن با Undo و برگه‌های چاپ (بروشور، برچسب خودرو، پاکت).
- **عمق تجربهٔ محصول** — پالت فرمان Ctrl/Cmd+K، جست‌وجو/فیلتر همگام با URL و چیپ‌های قابل حذف، مقایسهٔ کنار هم با بهترین مقدارها و نشانگر دادهٔ ناموجود، لینک اشتراک و QR، گاراژ/مجموعه‌ها/هشدارها، جست‌وجوهای ذخیره‌شده، خوانندهٔ تحریریهٔ دوزبانه، بستهٔ آفلاین Opt-in، PWA قابل نصب و تجربهٔ پیش‌فرض آرام/جادار.

---

## ۶. تست و گیت‌های کیفیت

مخزن چهار سطح تأیید را از هم جدا می‌کند: تست‌های ایستا/واحد، تست‌های یکپارچهٔ وابسته به دیتابیس، مجموعه‌های کیفیت مرورگر و تأیید runtime بیرونی. گروه اول همه‌جا اجرا می‌شود؛ بقیه به PostgreSQL، مرورگرهای Playwright، Docker یا اعتبارنامهٔ ابری نیاز دارند.

### تأییدشده به‌صورت محلی در این درخت کاری

| بررسی | دستور | آخرین نتیجهٔ محلی |
|---|---|---|
| تست‌های ابزار کیفیت/امنیت/استقرار/سیاست | `pnpm quality:test` | **۱۴۴ / ۱۴۴ موفق** |
| تست‌های واحد .NET | `dotnet test tests/Velora.UnitTests/Velora.UnitTests.csproj --no-restore` | **۷۳۶ / ۷۳۶ موفق** |
| تست‌های معماری .NET | `dotnet test tests/Velora.Architecture.Tests/Velora.Architecture.Tests.csproj --no-restore` | **۱۵ / ۱۵ موفق** |
| Typecheck فرانت‌اند | `pnpm --dir src/Clients/web run typecheck` | موفق |
| Build تولیدی وب + Service Worker | `pnpm web:build` | موفق (فونت‌ها از جمله Cormorant پیش‌کش شدند) |
| گارد متن UI | `pnpm lint:i18n` | OK |
| گارد الگوهای ممنوع | `pnpm lint:forbidden` | OK |
| گارد Workflowهای CI | `pnpm security:ci` | OK |
| گاردهای Terraform (داده/رسانه/عکس فروشنده/بودجه/رصدپذیری/سیاست) | `pnpm security:terraform` | OK |
| لینک‌های محلی Markdown | `pnpm link-check` | OK |
| بودجهٔ حجم وب | `pnpm web:size` | در هر Build ثبت می‌شود |

مجموعه‌های تکمیلی مخزن (همه پس از آخرین تغییرات فونت/README/کاور دوباره اجرا نشده‌اند):

- `pnpm web:quality` — مجموعهٔ کیفیت Playwright شامل مسیرها، axe، کیبورد، RTL/LTR، کنتراست، Visual Regression، PWA و… (مبنای محلی قبلی: ۵۶۲/۵۶۲ روی Commit قدیمی‌تر).
- `pnpm web:quality:visual`، `pnpm web:quality:storybook`، `pnpm web:quality:pwa`.
- `pnpm --dir src/Clients/web run test:e2e` — E2E با API زنده و PostgreSQL (قبلاً ۶۵/۶۵ محلی روی Commit قدیمی‌تر).
- `pnpm ssr:check` و `node src/Clients/web/scripts/verify-ssr.mjs` — نیازمند API در حال اجرا و خروجی SSG.
- تست‌های Integration با PostgreSQL: `$env:VELORA_TEST_DB = 'Host=127.0.0.1;Port=55432;Database=velora_test;Username=velora;Password=velora_dev'; dotnet test tests/Velora.IntegrationTests`.
- `pnpm security:dast`، `pnpm security:headers`، `pnpm security:runtime`، `pnpm security:observability`، `pnpm web:lighthouse`، `pnpm perf:smoke`، `pnpm perf:load`، `pnpm release:preflight`، `pnpm alerts:drill`.
- بازتولید کاور/پوستر: `pnpm covers:generate` (Playwright Chromium + Sharp؛ خروجی قطعی از توکن‌ها/پیام‌ها/فونت‌های واقعی).

---

## ۷. DevOps، تحویل و رصدپذیری

### ۷.۱ GitHub Actions

| Workflow | کارکرد |
|---|---|
| [`ci.yml`](.github/workflows/ci.yml) | Build/Unit/Architecture/Integration بک‌اند، Jobهای کیفیت/Visual/PWA/Storybook فرانت‌اند، Build وب و بودجهٔ حجم، بررسی SSG/SSR، گاردهای امنیت/سیاست و آپلود آرتیفکت |
| [`nightly.yml`](.github/workflows/nightly.yml) | بررسی‌های عمیق‌تر زمان‌بندی‌شده و گزارش امنیت/کارایی |
| [`cd.yml`](.github/workflows/cd.yml) | Build/Push ایمیج API و وب به ECR، SBOM و Provenance، تسک مایگریشن، استقرار ECS با مسیر Rollback |
| [`infra-deploy.yml`](.github/workflows/infra-deploy.yml) | خط لولهٔ Terraform Plan/Apply با احراز هویت OIDC برای تغییرات زیرساخت |
| [`drift.yml`](.github/workflows/drift.yml) | تشخیص Drift زیرساخت فقط با Plan؛ هرگز Apply نمی‌کند |

همهٔ Workflowها Actionهای پین‌شده، مجوز صریح، Timeout و Release Gate دارند. گارد CI (`pnpm security:ci`) این ویژگی‌ها را به‌صورت ایستا بررسی می‌کند.

### ۷.۲ زیرساخت به‌صورت کد

Terraform زیر [`infra/terraform/`](infra/terraform) توپولوژی Production-شکل AWS را توصیف می‌کند: VPC/شبکه، سرویس‌های ECS Fargate با Autoscaling، ECR، ALB، WAF، RDS، ElastiCache، EFS، Bucketهای S3 (رسانه، عکس فروشنده، حفاظت داده)، CloudFront، KMS، Secrets Manager، هشدارهای CloudWatch/AMP/SNS، داشبورد رصدپذیری، تعریف تسک مایگریشن و نمونه‌های tfvars محیط‌ها. گارد سراسری سیاست (`pnpm security:terraform`، `pnpm security:policy`) و تست‌های واحد، Bucket عمومی، تگ متغیر ECR، Listener بدون TLS، نبود قانون WAF، تسک ECS عمومی، مایگریشن به‌صورت سرویس، tfvars ناامن و Secret جاسازی‌شده را رد می‌کنند. Runbook: [`cloud-deploy.md`](docs/operations/runbooks/cloud-deploy.md)؛ توضیحات Terraform: [`infra/README.md`](infra/README.md).

### ۷.۳ رصدپذیری و عملیات

- سلامت: `/health/live` زنده‌بودن Process؛ `/health/ready` دیتابیس و Backlog Outbox را به‌صورت JSON (بدون جزئیات حساس Production) گزارش می‌دهد.
- متریک/ردیابی: OpenTelemetry Collector، پیکربندی Scrape در Prometheus، Provisioning داشبورد Grafana، Alertmanager و blackbox در Compose؛ Terraform فضای کاری AMP، قوانین هشدار، موضوع‌های SNS و Sidecar ADOT را می‌سازد.
- فرایندهای پایدار: Outbox Relay، Outbox ایمیل، Hosted Service پاک‌سازی عکس فروشنده، اسکریپت‌های Backup/Restore/Verify و Runbookهای PITR.
- Runbookها: [On-call](docs/operations/runbooks/on-call.md)، [CI/CD](docs/operations/runbooks/ci-cd.md)، [تسک مایگریشن](docs/operations/runbooks/migration-job.md)، [بازیابی دیتابیس](docs/operations/runbooks/database-restore.md)، [PostgreSQL محلی](docs/operations/runbooks/local-postgres-native.md)، [استقرار ابری](docs/operations/runbooks/cloud-deploy.md).

---

## ۸. شروع کار

### ۸.۱ پیش‌نیازها

| ابزار | نسخه / توضیح |
|---|---|
| .NET SDK | 10.0.101 (پین‌شده در `global.json`) |
| Node.js | ۲۲ یا بالاتر |
| pnpm | 9.12.0 (`packageManager` مخزن) |
| PostgreSQL | ۱۷ — کلاستر پرتابل محلی (مسیر ویندوز `pnpm db:pg:setup`) یا Docker Compose؛ برای فرانت‌اند فقط-Mock اختیاری است |
| Playwright Chromium | لازم برای مجموعه‌های کیفیت و تولید کاور (`pnpm --dir src/Clients/web exec playwright install chromium`) |
| Docker / WSL | اختیاری؛ برای استک کامل Compose، MinIO، Redis و کانتینرهای رصدپذیری |

### ۸.۲ مسیر پیشنهادی محلی (ویندوز، بدون Docker)

یک متغیر مشترک `VELORA_DB_URL` همهٔ ماژول‌ها و ابزارهای `tools/db/*` را به یک دیتابیس وصل می‌کند. اسکریپت زیر کلاستر پرتابل PostgreSQL را بالا می‌آورد، منتظر آمادگی می‌ماند، متغیرها را ست می‌کند و API را اجرا می‌کند (مایگریشن و Seed در Development خودکار است):

```powershell
# یک‌بار: نصب کلاستر پرتابل PostgreSQL (F:\pg)؛ جزئیات در Runbook
pnpm db:pg:setup

# هر بار: دیتابیس + متغیرها + API روی http://127.0.0.1:5080
pnpm dev:up

# فرانت‌اند با Mock (MSW) — نیازی به بک‌اند ندارد
pnpm install
$env:VITE_ENABLE_MOCKS = 'true'
pnpm web:dev
```

- Runbook کلاستر پرتابل: [`docs/operations/runbooks/local-postgres-native.md`](docs/operations/runbooks/local-postgres-native.md). پورت پیش‌فرض `55432` است چون سرویس ویندوزی `postgresql-x64-*` اغلب `5432` را اشغال می‌کند.
- Mailpit پرتابل (اختیاری): `pnpm mailpit:setup` سپس `pnpm mailpit:start` (SMTP روی `127.0.0.1:1025`، UI/API روی `http://127.0.0.1:8025`) یا `pnpm dev:up -- -WithMailpit`. جزئیات: [`docs/operations/email-delivery.md`](docs/operations/email-delivery.md).
- سرور توسعهٔ فرانت‌اند با `pnpm web:dev`: `http://127.0.0.1:5173/`.

### ۸.۳ مسیر Docker (اختیاری)

```powershell
# ۱) دیتابیس و کش
docker compose up -d db cache

# ۲) بک‌اند (مایگریشن و Seed در Development خودکار اجرا می‌شود)
dotnet run --project src/Host/Velora.Api

# یا کل استک در کانتینر (API + وب پشت nginx روی http://localhost:8080)
# ایمیج وب خروجی Prerender‌شده را سرو می‌کند؛ ابتدا با API در حال اجرا:
#   $env:Seo__BaseUrl = 'https://velora.example'
#   pnpm --dir src/Clients/web run build:ssg
docker compose --profile app up --build
```

Endpointها و پورت‌های پیش‌فرض:

- API: `http://localhost:5080` — OpenAPI در `/openapi/v1.json`، سلامت در `/health/live` و `/health/ready`.
- وب (توسعهٔ Vite): `http://localhost:5173`؛ وب Compose پشت nginx: `http://localhost:8080`.
- PostgreSQL: پرتابل `127.0.0.1:55432`؛ Docker `localhost:5432` / دیتابیس `velora` / کاربر `velora` / رمز `velora_dev`.
- Redis: `localhost:6379`؛ سبد خرید در Compose از Redis استفاده می‌کند و در قطعی به in-process برمی‌گردد (`/health/ready` وضعیت `Degraded` را گزارش می‌دهد).
- MinIO: API روی `localhost:9000`، کنسول روی `localhost:9001`؛ `minio-init` باکت `velora-media` را می‌سازد و فقط `processed/*` ناشناس‌خوان است و قرنطینه خصوصی می‌ماند.
- رصدپذیری (Compose): Prometheus `http://localhost:9090`، Alertmanager `http://localhost:9093`، blackbox `http://localhost:9115`، متریک Collector روی `8889`، OTLP روی `4317/4318` و Grafana روی `http://localhost:3000` در صورت فعال بودن. Alertmanager فقط Sink محلی و بدون Receiver واقعی Paging/Email است.
- فرانت‌اند به‌صورت پیش‌فرض از API واقعی استفاده می‌کند (`VITE_ENABLE_MOCKS=false`؛ پروکسی Vite به `localhost:5080` می‌رود). برای استفاده از Fixtureهای MSW بدون بک‌اند، در حالت توسعه `VITE_ENABLE_MOCKS=true` تنظیم کنید.

دیتابیس با locale غیر-C (`C.UTF-8`)، افزونه‌های `pg_trgm`، `unaccent`، `citext`، `pgcrypto` و Schemaهای ماژول (`infra`، `catalog`، `identity`، `media`، `commerce`، `reporting`) Bootstrap می‌شود؛ Init در صورت اشتباه بودن locale عمداً Fail می‌شود.

### ۸.۴ خط لولهٔ داده

۱. داده را با [`data/vehicle-intake.template.csv`](data/vehicle-intake.template.csv) یا JSON مطابق [`data/vehicle-intake.schema.json`](data/vehicle-intake.schema.json) آماده کنید.
۲. `pnpm data:validate` — خطاها و هشدارها را برطرف کنید.
۳. `pnpm data:normalize` و سپس `pnpm data:build` — Seed و Fixtureهای MSW ساخته می‌شوند.
۴. تصاویر را با `node tools/vehicle-data/scripts/image-manifest.mjs <dir>` فهرست کنید تا نام فارسی، ابعاد و SHA-256 ثبت شود.
۵. راهنمای کامل: [`data/README.md`](data/README.md).

### ۸.۵ Build برای SSR/Prerender

```powershell
# نیازمند API در حال اجرا با Seo__BaseUrl برابر SITE_ORIGIN (پیش‌فرض https://velora.example)
$env:Seo__BaseUrl = 'https://velora.example'
pnpm --dir src/Clients/web run build:ssg   # Prerender دوزبانه از دادهٔ واقعی API
pnpm ssr:check                             # بازرسی HTML، JSON-LD، Payload، Sitemap
pnpm --dir src/Clients/web run preview:ssg # پیش‌نمایش روی http://127.0.0.1:4173
node src/Clients/web/scripts/verify-ssr.mjs
```

nginx تولیدی (`docker/nginx/nginx.conf`) و Dockerfile وب فقط خروجی Prerender‌شدهٔ `dist` را سرو می‌کنند و برای مسیرهای غیرپیش‌رندر به `app-shell.html` برمی‌گردند.

### ۸.۶ بازتولید کاورها و پوسترها

```powershell
pnpm install
pnpm --dir src/Clients/web exec playwright install chromium
pnpm covers:generate
```

خروجی‌ها: نمایش صفحهٔ اصلی واقعی در `docs/covers/velora-home-showcase.webp`، ۲۹ کاور صفحهٔ مبتنی بر رابط واقعی در `docs/covers/pages/` (۲۸ مسیر + حالت Checkout)، ۴۲ پوستر تم مبتنی بر رابط واقعی در `docs/covers/themes/`، چهار ورق گالری در `docs/covers/gallery/` و `docs/covers/manifest.json`. تولیدکننده یک سرور Vite جداگانه با MSW روی پورت اختصاصی بالا می‌آورد، دارایی‌های قبلی را بازاستفاده نمی‌کند و رابط واقعی را با Playwright ثبت و سپس با Sharp به WebP تبدیل می‌کند.

---

## ۹. دستورهای صحت‌سنجی

```powershell
# .NET
dotnet build Velora.slnx
dotnet test tests/Velora.UnitTests
dotnet test tests/Velora.Architecture.Tests

# تست‌های Integration به PostgreSQL نیاز دارند (پورت پرتابل 55432 نمایش داده شده)
$env:VELORA_TEST_DB = 'Host=127.0.0.1;Port=55432;Database=velora_test;Username=velora;Password=velora_dev'
dotnet test tests/Velora.IntegrationTests

# داده
pnpm data:validate
pnpm data:normalize
pnpm data:build

# وب
pnpm --dir src/Clients/web run typecheck
pnpm web:lint
pnpm --dir src/Clients/web run lint:css
pnpm lint:i18n
pnpm lint:forbidden
pnpm web:build
pnpm web:size
pnpm web:quality
pnpm web:quality:visual
pnpm web:quality:storybook
pnpm web:quality:pwa

# کیفیت ایستا، امنیت و سیاست‌ها
pnpm quality:test
pnpm security:ci
pnpm security:terraform
pnpm security:policy
pnpm security:headers
pnpm security:runtime
pnpm security:observability
pnpm release:preflight
pnpm link-check

# دیتابیس و عملیات
$env:VELORA_DB_URL = 'Host=localhost;Port=5432;Database=velora;Username=velora;Password=velora_dev'
pnpm db:backup
pnpm db:verify

# OpenAPI (API در حال اجرا در Development)
pnpm openapi:export
pnpm openapi:check
```

---

## ۱۰. وضعیت پروژه و محدودیت‌های صادقانه

### آنچه تأیید شده است

- کد، تست، گارد ایستا و مستندات برای قابلیت‌های بالا وجود دارد.
- تأیید محلی در این درخت کاری: `quality:test` ‏۱۴۴/۱۴۴، `.NET` Unit ‏۷۳۶/۷۳۶، Architecture ‏۱۵/۱۵، Typecheck وب، Build تولیدی وب، `lint:i18n`، `lint:forbidden`، `security:ci`، `security:terraform` و Link-Check سبز است.
- اجراهای محلی قبلی ثبت‌شده در مخزن شامل مجموعهٔ کامل کیفیت Playwright (۵۶۲/۵۶۲ روی Commit قدیمی‌تر)، E2E زندهٔ محلی (۶۵/۶۵ روی Commit قدیمی‌تر)، Lighthouse ‏۲۸/۲۸ محلی روی Commit قدیمی‌تر و تست‌های هدفمند Integration API روی PostgreSQL است.
- ماتریس واقعیت (به‌روزرسانی ۲۰۲۶-۱۲-۳۱) از ۱۲۷ قابلیت کاتالوگ‌شده این وضعیت را ثبت می‌کند: **۳۵ موجود، ۳۸ جزئی، ۲۹ نیست، ۱۸ تعویق، ۷ نامنطبق**؛ از ۲۰ ایدهٔ ردیابی‌شده: **۸ موجود، ۹ جزئی، ۳ نیست**. این‌ها ارزیابی شواهد کد/تست/مستند هستند، نه تأیید CI یا Staging.

### آنچه تأیید نشده یا انجام نشده است

- **داده:** ۲۹ خودرو و ۱۳ برند نمونه، رسانه‌ها و قیمت‌های نمونه. دادهٔ واقعی خودرو، عکس، مجوز رسانه و قیمت تأییدشده هنوز لازم است.
- **پرداخت:** هیچ PSP/Escrow زنده‌ای متصل نیست؛ Stripe Sandbox، بررسی حقوقی و دامنهٔ PCI تأییدنشده‌اند.
- **Runtime ابری:** Terraform از نظر `fmt`/`init`/`validate` و تست‌های سیاست ایستا سبز است، اما `plan`/`apply`/Drift واقعی روی AWS با Remote State، OIDC، اجرای ECS/ECR/EFS/RDS/S3/CloudFront/ElastiCache، تسک‌های مایگریشن و Backup/PITR تأییدنشده‌اند. Docker/WSL در محیط محلی در دسترس نبود، بنابراین کانتینرهای رصدپذیری Compose فقط ایستا بررسی شده‌اند.
- **CI/Staging:** مخزن عمومی جدید هنوز GitHub Actions را روی این HEAD اجرا نکرده است؛ Lighthouse، بار کالیبره k6، ZAP/DAST، Pen-Test و شواهد Release Gate روی Staging/Production تأییدنشده‌اند.
- **دستگاه/فناوری کمکی:** صفحه‌خوان واقعی، دستگاه واقعی موبایل، Firefox و Safari تأییدنشده‌اند؛ Visual Regression مبنای محلی ویندوز/Chromium دارد.
- **ایمیل:** جریان SMTP محلی با Mailpit وجود دارد؛ SMTP واقعی، SPF، DKIM، DMARC و Deliverability تأییدنشده‌اند.
- **معوق/پرچم‌دار:** Passkey/WebAuthn، Realtime SSE، جست‌وجوی معنایی هیبرید، دستیار هوشمند، 3D/AR/Configurator، افکت‌های سنگین حرکت و Analytics حریم‌محور معوق یا پیش‌فرض خاموش پشت پرچم‌اند.
- **مالکان:** مالکان Go/No-Go برای Security، Legal/Compliance و Finance/Payments هنوز تعیین نشده‌اند.

### مجوز و مالکیت

VELORA **عمومی و قابل مشاهده، اما اختصاصی (Proprietary)** است. این مخزن فقط برای بازبینی، ارزیابی و Onboarding به‌صورت عمومی منتشر شده است؛ **متن‌باز نیست** و هیچ مجوزی برای کپی، تغییر، توزیع، واگذاری، انتشار یا استفادهٔ تجاری از کد، طراحی، تصویرسازی‌ها، برند یا مستندات اعطا نشده است. تمامی حق نشر، مالکیت فکری و **همهٔ حقوق قانونی انتشار منحصراً متعلق به Mohammad Atash است**. فیلد `"license": "UNLICENSED"` در `package.json` ثبت شده و متن کامل اطلاعیهٔ اختصاصی در [`LICENSE`](LICENSE) آمده است. برای گزارش خصوصی آسیب‌پذیری به [`SECURITY.md`](SECURITY.md) مراجعه کنید.

---

## ۱۱. مستندات

- [فهرست مستندات](docs/README.md)
- [Architecture Decision Records](docs/adr/README.md)
- [ماتریس واقعیت](docs/roadmap/reality-matrix.md) و [آمادگی G1](docs/dod/g1-readiness.md)
- [کاتالوگ تجربهٔ وب Premium](docs/roadmap/premium-web-experience-upgrade.md) و [نقشه راه جامع](docs/roadmap/premium-web-experience-master-roadmap.md)
- [Definition of Done](docs/definition-of-done.md)، [Risk Register](docs/risk-register.md)
- [Brand Book](docs/brand/brand-book.md)، [تم‌ها](docs/brand/themes.md)، [Design Tokens](docs/brand/design-tokens.md)، [لوگو](docs/brand/logo.md)، [چاپ](docs/brand/print.md)
- [سیاست امنیتی](docs/security/security-policy.md)، [مدل تهدید](docs/security/threat-model.md)، [گیت‌های کیفیت](docs/security/quality-gates.md)، [ماتریس مجوز](docs/security/permission-matrix.md)، [مدیریت Secret](docs/security/secrets-management.md)
- [کیفیت فرانت‌اند](docs/engineering/frontend-quality.md)، [گزارش‌های کیفیت](docs/quality/README.md)
- [آمادگی انتشار عملیات](docs/operations/launch-readiness.md)، [Runbookها](docs/operations/runbooks/first-ten.md)، [استقرار ابری](docs/operations/runbooks/cloud-deploy.md)، [CI/CD](docs/operations/runbooks/ci-cd.md)، [تسک مایگریشن](docs/operations/runbooks/migration-job.md)
- [زیرساخت به‌صورت کد](infra/README.md)، [خط لولهٔ داده](data/README.md)
- [Manifest کاورها](docs/covers/manifest.json)

---

## ۱۲. نویسنده

**Mohammad Atash** — بنیان‌گذار، طراح و توسعه‌دهندهٔ VELORA.

- GitHub: [@MFCAtash](https://github.com/MFCAtash)
- مخزن: `MFCAtash/velora`

همهٔ Commitها، تصمیم‌های طراحی، تصویرسازی‌ها، مستندات و کد این مخزن به Mohammad Atash نسبت داده می‌شوند.

---

## ۱۳. شعار برند، مجوز و حقوق انحصاری

> ### VELORA — ماشین، انتخاب مطمئن
> **English:** Cars, chosen with confidence

VELORA یک پروژهٔ **عمومی اما اختصاصی** است. کد منبع، رابط کاربری، سیستم طراحی با ۴۲ تم، اسکرین‌شات‌ها، کاورها، پوسترها، هویت برند، مستندات و همهٔ مواد مرتبط، مالکیت انحصاری **Mohammad Atash** هستند. هیچ مجوز متن‌باز یا تجاری اعطا نشده است و مخزن فقط برای بازبینی، ارزیابی و Onboarding عمومی است. **همهٔ حقوق قانونی انتشار، حق نشر و مالکیت فکری منحصراً متعلق به Mohammad Atash است.** هرگونه کپی، بازتوزیع، تغییر، واگذاری، انتشار مجدد عمومی یا استفادهٔ تجاری بدون اجازهٔ کتبی ممنوع است. به [`LICENSE`](LICENSE) مراجعه کنید.
