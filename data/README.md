# Vehicle data — intake, validation and seed / داده‌ی خودرو — ورود، اعتبارسنجی و Seed

## English

This folder is the **data contract** between the product team and the code. These intake files are the source of truth for the catalogue; the database only reflects them.

### Files

| File | Purpose |
|---|---|
| `vehicle-intake.schema.json` | JSON Schema (Draft 2020-12) for one vehicle |
| `vehicle-intake.template.csv` | 58-column template for bulk intake from Excel |
| `seed/brands.json` | MVP-0 brands with Persian translations (13 brands) |
| `seed/models.json` | Models / generations / trims (29 models) |
| `seed/vehicles.sample.json` | Sample vehicles for scaffold and UI/testing only (29 vehicles) |
| `image-manifest.csv` | Output of the image-manifest script (real file names, dimensions, SHA-256) |

### Workflow

```
raw CSV/JSON → validate → normalize → build → dist/seed.json + MSW fixtures
```

```powershell
pnpm data:validate     # stops on errors, reports warnings
pnpm data:normalize    # NFKC, normalize ی/ك, slug, ordering
pnpm data:build        # final seed + frontend fixtures
```

Outputs:

- `dist/seed.json` — brands/models/trims/vehicles with stable identifiers
- `dist/report.json` — data coverage (how many brands have models, how many vehicles have prices, …)
- `src/Clients/web/src/mocks/fixtures/*.json` — MSW data

### Data rules (non-negotiable)

1. **Every value must have a source.** `provenance.source_name` and `source_url` are mandatory.
2. `verification_status = Verified` is allowed only when `verified_at` is filled and `price_source` is not `SAMPLE`.
3. A reviewed price is not published without `price_updated_at`. An unreviewed reference price does not need a date and is shown only with a “reference” label and source.
4. Every media asset must have `license`, `credit` and `alt`. For public publication the commercial licence must be confirmed.
5. VIN must be 17 characters and follow ISO 3779 (no I/O/Q). In MVP it is used only for physical inventory, not for the catalogue.
6. `model_year` must not be earlier than `generation.year_from`.
7. Slugs use only `a-z0-9-`; the Persian name is kept in `translations`.

### Images

- Current file names use Persian digits; build a correct manifest with:

```powershell
node tools/vehicle-data/scripts/image-manifest.mjs "<image-directory>"
```

- Suggested naming after data approval:
  `/media/vehicles/{brand}-{model}-{generation}-{year}/{angle}-{nn}.jpg`
- Minimum width for Hero/Retina: 1600px. Current images are 883–1080px and are suitable for gallery/cards, not Hero.
- Commercial licensing of press images must be confirmed separately (Risk R-02).

### Real data handover

When supplying real data, specify:

- Target brands and launch market (country + display/settlement currency)
- Price source (dealer, importer, press) and update date
- Inventory status of each vehicle (`InStock` / `OnRequest` / …)
- Licence of each image (type, holder, expiry date)

Until real data arrives, `seed/vehicles.sample.json` is only for running the UI and tests and must never be used in Production.

---

## فارسی

این پوشه «قرارداد داده» بین تیم محصول و کد است. منبع حقیقت برای کاتالوگ، همین فایل‌های ورودی هستند؛ دیتابیس فقط بازتاب آن‌هاست.

### فایل‌ها

| فایل | کاربرد |
|---|---|
| `vehicle-intake.schema.json` | JSON Schema (Draft 2020-12) برای یک خودرو |
| `vehicle-intake.template.csv` | قالب ۵۸ ستونی برای ورود گروهی از Excel |
| `seed/brands.json` | برندهای MVP-0 با ترجمه‌ی فارسی (۱۳ برند) |
| `seed/models.json` | مدل/نسل/تیپ (۲۹ مدل) |
| `seed/vehicles.sample.json` | خودروهای نمونه (۲۹ خودرو؛ فقط برای اسکافولد، UI و تست) |
| `image-manifest.csv` | خروجی اسکریپت تصاویر (نام واقعی، ابعاد، SHA-256) |

### جریان کار

```
CSV/JSON خام → validate → normalize → build → dist/seed.json + Fixtureهای MSW
```

```powershell
pnpm data:validate     # خطاها را متوقف می‌کند، هشدارها را نشان می‌دهد
pnpm data:normalize    # NFKC، یکسان‌سازی ی/ك، Slug، مرتب‌سازی
pnpm data:build        # Seed نهایی + Fixtureهای فرانت
```

خروجی‌ها:

- `dist/seed.json` — برند/مدل/تیپ/خودرو با شناسه‌های پایدار
- `dist/report.json` — پوشش داده (چند برند مدل دارد، چند خودرو قیمت دارد…)
- `src/Clients/web/src/mocks/fixtures/*.json` — داده‌ی MSW

### قواعد داده (غیرقابل‌مذاکره)

1. **هر مقدار باید منبع داشته باشد.** `provenance.source_name` و `source_url` اجباری است.
2. `verification_status = Verified` فقط وقتی مجاز است که `verified_at` پر باشد و `price_source` مقدار `SAMPLE` نداشته باشد.
3. قیمت بازبینی‌شده بدون `price_updated_at` منتشر نمی‌شود. قیمت مرجعِ بازبینی‌نشده تاریخ لازم ندارد و فقط با برچسب «مرجع» و ذکر منبع نمایش داده می‌شود.
4. هر رسانه باید `license`، `credit` و `alt` داشته باشد. برای انتشار عمومی، مجوز تجاری باید تأیید شده باشد.
5. VIN باید ۱۷ کاراکتر و مطابق ISO 3779 باشد (بدون I/O/Q). در MVP فقط برای موجودی فیزیکی استفاده می‌شود، نه کاتالوگ.
6. `model_year` نباید قبل از `generation.year_from` باشد.
7. Slug فقط `a-z0-9-`؛ نام فارسی در `translations` نگه داشته می‌شود.

### تصاویر

- نام فایل‌های فعلی با ارقام فارسی است و Manifest قدیمی آن‌ها را `?` نشان می‌داد. برای ساخت Manifest درست:

```powershell
node tools/vehicle-data/scripts/image-manifest.mjs "<image-directory>"
```

- نام‌گذاری پیشنهادی پس از تأیید داده:
  `/media/vehicles/{brand}-{model}-{generation}-{year}/{angle}-{nn}.jpg`
- حداقل عرض برای Hero/Retina: ۱۶۰۰px. تصاویر فعلی بین ۸۸۳ تا ۱۰۸۰ پیکسل هستند و برای گالری/کارت کافی‌اند، نه Hero.
- مجوز تجاری تصاویر Press باید جداگانه تأیید شود (Risk R-02).

### تحویل داده‌ی واقعی

هنگام ارسال داده، این موارد را مشخص کنید:

- برندهای هدف و بازار لانچ (کشور + ارز نمایش/تسویه)
- منبع قیمت (نمایندگی، ایمپورتور، Press) و تاریخ به‌روزرسانی
- وضعیت موجودی هر خودرو (`InStock` / `OnRequest` / …)
- مجوز هر تصویر (نوع، دارنده، تاریخ انقضا)

تا رسیدن داده‌ی واقعی، `seed/vehicles.sample.json` فقط برای کارکردن UI و تست است و هیچ‌گاه نباید در Production استفاده شود.
