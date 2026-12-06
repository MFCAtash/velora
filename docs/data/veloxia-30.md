# VELOXIA-30 — داده‌ی کامل، سازماندهی‌شده، و صادقانه

این سند توضیح می‌دهد که کاتالوگ **۳۰ خودروی VELOXIA** چگونه به پروژه VELORA اضافه، مرتب، اعتبارسنجی و
در کجا ذخیره می‌شود. هیچ ادعای «تأییدشده» یا «قیمت رسمی فروش» ندارد، مگر مواردی که صریح ذکر شده.

> **محدودیت مهم مدل:** این مدل **نمی‌تواند تصاویر را ببیند/خواندن** (`image input` پشتیبانی نمی‌شود).
> بنابراین نمی‌تواند کدام عکس متعلق به کدام خودرو است را خودکار مشخص کند. همه‌ی **۱۰۰ عکس اصلی** به
> `data/media/raw/` کپی و **manifest** شدند. **۸۴ نگاشت** بر اساس ادعای کاربر ثبت شد (`verified=false`,
> `angle="unreviewed"`)، **۱۶ عکس بدون نگاشت** و **۱۶ تعارض** در `data/media/conflicts.json` باقی است.
> `vehiclesWithImage=19`؛ هیچ تصویری هنوز انسانی-تأیید نشده و هیچ خودرویی به آستانه‌ی ≥۸ تصویر تأییدشده نرسیده.

## ۱. منبع داده
- متن کامل و یکپارچه‌ی مرجع: `F:\ALL CODE 2026\CAR SHOPPING\PREMIUM GLOBAL AUTOMOTIVE CATALOG\VELOXIA_30_Car_Catalog_FA_Complete_Unified.txt` (VELOXIA v… دسامبر ۲۰۲۶).
- متن داخل پیام کاربر (VELOXIA Premium Global Automotive Catalog؛ ۳۰ خودرو؛ قیمت USD).
- عکس‌های اصلی کاربر: `F:\ALL CODE 2026\CAR SHOPPING\New folder\*.jpg` (۱۰۰ عکس).
- **مجوز/عکاسی/منبع رسمی تأیید نشده.** `provenance.verification_status="Unverified"`. پیش از انتشار تجاری، طبق
  `docs/adr/ADR-011-media-licensing.md` + `docs/discovery` و نقشه‌راه (~۵۰ Trim + مجوز + ≥۸ تصویر + ≥۱۶۰۰px +
  عکاسی اختصاصی) باید تأیید شود.

## ۲. قیمت — صادقانه (مرجع، نه فروش)
طبق متن منبع و `docs/adr/ADR-008-market-currency.md` + roadmap §قیمت:
- `market.display_currency=USD`, `settlement_currency=USD`; بازار `US`/`EU`.
- انواع قیمت جدا نگه داشته شود: **Base / Market / Estimated-Landed**. در intake فقط یک `base_price`
  **مرجع** (reference) از متن منبع ثبت شده و `price_updated_at=null`, `price_source=...`، `final_price=null`،
  `estimated_costs=[]`. **قیمت تبدیل‌شده چینی ≠ MSRP آمریکا/اروپا**؛ **برد CLTC ≠ EPA/WLTP**؛ **مالیات/حمل/
  تعرفه/تحویل جداگانه**. `vehiclesWithPrice=28` (Jaguar Type 00 مفهومی بدون قیمت + یک مورد null). **قیمت رسمی
  فروش تأیید نشده**؛ listing `status="draft"`, `price.verified=false`.
- `Jaguar Type 00` **Concept**؛ بدون قیمت رسمی؛ تولید نیست؛ `availability.status="OnRequest"` + note؛ **نه
  قابل‌فروش**. طبق متن منبع باید با برچسب Concept/Future نمایش شود و قیمت تخمینی به‌عنوان رسمی تلقی نشود.
- `Tesla Model Y Juniper`: Juniper نام پروژه/نسل است، **نام رسمی trim جدا نیست**؛ قیمت‌های Base/Premium/
  Performance در note؛ قیمت نهایی باید روزآمد شود.

## ۳. چهاردسته‌ی اطلاعات (استاندارد VELOXIA A–I → schema VELORA)
intake `vehicle-intake.schema.json`:
- **A هویت:** vehicle_id, brand, model, generation, trim, model_year, body_type, market, availability, provenance.
- **B مشخصات فنی:** engine, performance, drivetrain, transmission, fuel_type, displacement.
- **C ابعاد/ظرفیت:** dimensions, capacity.
- **D انرژی/مصرف:** efficiency, battery_kwh, range_km, charging.
- **E شاسی/تجهیزات:** (features + نقشه‌راه فاز۵؛ در intake `features`/`options`/`packages`).
- **F رفاهی / G فناوری / H ایمنی:** `features` (+ نقشه‌راه فاز۱ Catalog G2؛ در intake حداقلی).
- **I قیمت/فروش:** market.* + availability + **listing جداگانه** (پایین).
- **`media`:** ۸۴ نگاشت ادعاشده در `vehicle.media` تزریق شده؛ `verified=false`.

## ۴. چه چیزهایی **تأییدشده/قابل اجرا** در این نوبت
- `node tools/vehicle-data/scripts/build-veloxia-30.mjs` → تولید `data/seed/brands.json`, `models.json`,
  `vehicles.sample.json`. **۱۳ برند، ۳۰ مدل، ۳۰ خودرو.**
- `pnpm data:validate` → **Validation passed. Checked 30 intake document(s).**
- `pnpm data:normalize` → **Normalized: 13 brands, 30 models, 30 vehicles.**
- `pnpm data:build` → `dist/normalized` + MSW fixtures + seed؛ **trims=30, vehicles=30, vehiclesWithPrice=28,
  vehiclesWithImage=19, verifiedVehicles=0.**
- `node tools/vehicle-data/scripts/build-media-manifest.mjs` → `data/media/manifest.json` (**۱۰۰** originals +
  sha256 + bytes + ۸۴ mapped + ۱۶ unmapped).
- ۱۰۰ عکس اصلی کپی شده در `data/media/raw/`.
- listingهای پیش‌نویس: `data/listings/veloxia-30.listings.json` (۳۰؛ ۱ concept؛ `status="draft"`, `price.verified=false`,
  `images` نگاشت‌شده با `verified=false`).
- `pnpm data:readiness` → `data/readiness.json` + `docs/data/readiness.md` (**ready=0, blocked=29, concept=1**).
- `pnpm data:media:conflicts` → ۱۶ تعارض ثبت‌شده در `data/media/conflicts.json` + `docs/data/image-conflicts.md`.
- `CatalogSeeder` → seed **۱۳ برند VELOXIA** در Catalog `brands`. `dotnet build` 0/0. **(اجرای واقعی DB تأیید نشد.)**
- ماژول **Commerce** (Listing/PriceBook/Images + migration `InitialCommerce`) ساخته شد؛ `dotnet build` 0/0، Unit 85.
- `pnpm web:build` سبز؛ MSW fixtureها از `data:build` تولید شدند + بخش marketplace.

## ۵. ذخیره در چند بخش + DB (کجا باید باشد) — با احترام به ADR-006
**ADR-006:** Catalog **بدون VIN / قیمت / Listing**. قیمت و listing به ماژول‌های جدا تعلق دارند. این تعارض با
درخواست کاربر **یک‌بار ذکر** می‌شود و سپس به شیوه‌ی درست اجرا می‌شود (داده‌ی مرجع + ساختار listing + slot؛ نه
شکستن مالکیت Catalog).

| بخش | چه چیزهایی | ماژول/جدول مالک (roadmap/ADR) | وضعیت |
|---|---|---|---|
| **Catalog** | brand, model, generation, trim, spec, features, provenance (no VIN/price/listing) | `catalog.*`, `Catalog` (ADR-006/013) | brands seeded; G2 rest |
| **Pricing / PriceBook** | Base/Market/Estimated-Landed, currency, FX, tax, history, source, verification | `commerce`/`inventory` `price_books`, `price_entries`, `fx` (فاز۵ ADR-015) | **listing reference only; not applied** |
| **Inventory / Listing** | VehicleListing/InventoryUnit, location, stock movement, reservation, availability, concurrency, no-double | `inventory` `listings`, `inventory_units`, `stock_movements`, `reservations` (فاز۵ ADR-015) | **draft listings JSON; no EF/DB verified** |
| **Commerce** | Order/PurchaseRequest/Quotation/Saga/Payment | `commerce` (فاز۶ ADR-007) | not started |
| **Media** | images, gallery, CDN, license, no-leak, CSP, mapping | `media` (MinIO/S3 + CDN; roadmap فاز۴ Catalog Media) | **raw originals + manifest; unmapped; not applied** |
| **Reporting/Search** | read models, sync, rebuild | `reporting`/search (ADR-016 فاز۴) | not started |
| **shared infra** | outbox/inbox, idempotency | `infra` (ADR-017) | done G1 |

### ۵.۱ slotهای «آگهی فروش» (listing) برای صفحه وب
برای هر خودرو یک `listing` slot در `data/listings/veloxia-30.listings.json`:
`listing_id`, `vehicle_id`, `listing_type="sale"`, `status="draft"` (→ `active` پس از verify + image mapping +
legal), `markets`, `currency="USD"`, `price{amount,type="reference",verified=false,source}`, `images=[]`,
`image_mapping_status`, `provenance`. و طبق §۱۸ متن منبع، هر صفحه جزئیات خودرو باید slotهای زیر داشته باشد:
1 تصویر اصلی، 2 برند/مدل/نسل/تیپ، 3 سال مدل، 4 قیمت دلاری، 5 وضعیت موجودی، 6 مشخصات کلیدی، 7 گالری، 8 مشخصات
فنی، 9 عملکرد، 10 مصرف/برد، 11 رفاهی، 12 ایمنی، 13 فناوری، 14 ابعاد، 15 نسخه‌ها، 16 مقایسه، 17 **درخواست قیمت
نهایی**، 18 **درخواست خرید/مشاوره**. **در کد فعلی VELORA `VehicleCard` slot قیمت/تصویر/مشخصات دارد؛ اما
router/صفحه‌ی جزئیات کامل + admin listing UI هنوز نیست (فاز۱/۴/۷).**

## ۶. محدودیت‌های صادقانه (no unverified claims)
1. **مدل نمی‌تواند تصویر ببیند** → نگاشت عکس per-car ممکن نیست؛ `unmapped`.
2. **داده مرجع است، تأییدنشده**؛ قیمت مرجع نیست؛ `verifiedVehicles=0`.
3. **DB runtime تأیید نشده** (Docker daemon خراب + WSL نیست)؛ EF Catalog فقط `brands`; **`listings`/`pricing`/
   `media` جدول فعال نیست** (طراحی بالا + نقشه‌راه فاز۵/۴).
4. **Catalog no price/listing (ADR-006)**؛ listing reference + slot فقط.
5. **~۵۰ Trim درخواستی نقشه‌راه**؛ این‌جا ۳۰ خودروی VELOXIA؛ هنوز ۵۰ trim verified نیست.
6. **مجوز/عکاسی/Legal/PSP** تأمین نشده.
