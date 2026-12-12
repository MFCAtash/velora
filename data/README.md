# داده‌ی خودرو — ورود، اعتبارسنجی و Seed

این پوشه «قرارداد داده» بین تیم محصول و کد است. منبع حقیقت برای کاتالوگ، همین فایل‌های
ورودی هستند؛ دیتابیس فقط بازتاب آن‌هاست.

## فایل‌ها

| فایل | کاربرد |
|---|---|
| `vehicle-intake.schema.json` | JSON Schema (Draft 2020-12) برای یک خودرو |
| `vehicle-intake.template.csv` | قالب ۵۸ ستونی برای ورود گروهی از Excel |
| `seed/brands.json` | برندهای MVP-0 با ترجمه‌ی فارسی |
| `seed/models.json` | مدل/نسل/تیپ |
| `seed/vehicles.sample.json` | سه خودروی نمونه (فقط برای اسکافولد) |
| `image-manifest.csv` | خروجی اسکریپت تصاویر (نام واقعی، ابعاد، SHA-256) |

## جریان کار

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

## قواعد داده (غیرقابل‌مذاکره)

1. **هر مقدار باید منبع داشته باشد.** `provenance.source_name` و `source_url` اجباری است.
2. `verification_status = Verified` فقط وقتی مجاز است که `verified_at` پر باشد و
   `price_source` مقدار `SAMPLE` نداشته باشد.
3. قیمت بازبینی‌شده بدون `price_updated_at` منتشر نمی‌شود. قیمت مرجعِ بازبینی‌نشده
   تاریخ لازم ندارد و فقط با برچسب «مرجع» و ذکر منبع نمایش داده می‌شود.
4. هر رسانه باید `license`، `credit` و `alt` داشته باشد. برای انتشار عمومی، مجوز تجاری
   باید تأیید شده باشد.
5. VIN باید ۱۷ کاراکتر و مطابق ISO 3779 باشد (بدون I/O/Q). در MVP فقط برای موجودی
   فیزیکی استفاده می‌شود، نه کاتالوگ.
6. `model_year` نباید قبل از `generation.year_from` باشد.
7. Slug فقط `a-z0-9-`؛ نام فارسی در `translations` نگه داشته می‌شود.

## تصاویر

- نام فایل‌های فعلی با ارقام فارسی است و Manifest قدیمی آن‌ها را `?` نشان می‌داد.
  برای ساخت Manifest درست:

```powershell
node tools/vehicle-data/scripts/image-manifest.mjs "F:\ALL CODE 2026\CAR SHOPPING\New folder"
```

- نام‌گذاری پیشنهادی پس از تأیید داده:
  `/media/vehicles/{brand}-{model}-{generation}-{year}/{angle}-{nn}.jpg`
- حداقل عرض برای Hero/Retina: ۱۶۰۰px. تصاویر فعلی بین ۸۸۳ تا ۱۰۸۰ پیکسل هستند و برای
  گالری/کارت کافی‌اند، نه Hero.
- مجوز تجاری تصاویر Press باید جداگانه تأیید شود (Risk R-02).

## تحویل داده‌ی واقعی

هنگام ارسال داده، این موارد را مشخص کنید:

- برندهای هدف و بازار لانچ (کشور + ارز نمایش/تسویه)
- منبع قیمت (نمایندگی، ایمپورتور، Press) و تاریخ به‌روزرسانی
- وضعیت موجودی هر خودرو (`InStock` / `OnRequest` / …)
- مجوز هر تصویر (نوع، دارنده، تاریخ انقضا)

تا رسیدن داده‌ی واقعی، `seed/vehicles.sample.json` فقط برای کارکردن UI و تست است و
هیچ‌گاه نباید در Production استفاده شود.
