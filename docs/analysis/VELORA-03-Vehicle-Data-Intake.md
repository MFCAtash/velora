# VELORA — راهنمای ورود داده‌ی خودرو (تصاویر + مشخصات)

> پاسخ کوتاه به سؤال «الان بفرستم یا مراحل بعد؟»:
> **الان بفرستید، اما به‌عنوان «داده‌ی خام ورودی» (Raw Intake)، نه «داده‌ی نهایی Production».**
> ورود نهایی به دیتابیس و Media Pipeline در **فاز ۳ (Catalog + Media)** انجام می‌شود.

---

## ۱. چرا الان؟

اگر تصاویر و مشخصات را الان بفرستید، این کارها را می‌توانیم **قبل از فاز ۳** انجام دهیم:

1. **مدل‌سازی دامنه:** تست اینکه `Brand → Model → Generation → Trim → ModelYear` و
   `SpecificationDefinition / VehicleSpecification` برای داده‌ی واقعی شما جواب می‌دهد یا نه.
2. **طراحی UI/UX:** VehicleCard، صفحه‌ی خودرو، Compare، SpecGauge، SourceBadge با
   داده‌ی واقعی طراحی و تست شوند، نه با Lorem Ipsum.
3. **Mock/MSW:** فرانت از روز اول با داده‌ی واقعی کار کند و منتظر بک‌اند نماند.
4. **Seed Data:** داده‌ی Dev/Staging/Test با کیفیت بالا.
5. **PoC جستجو:** ۵۰ پرسش مرجع روی داده‌ی واقعی، نه داده‌ی مصنوعی.
6. **PoC SEO/SSR:** صفحه‌ی خودرو با محتوای واقعی و تصاویر واقعی تست شود.
7. **Taxonomy مشخصات:** بفهمیم کدام مشخصات واقعاً لازم است و کدام را نمی‌خواهیم.
8. **Compare Logic:** قواعد «مقایسه‌ی منصفانه» و «بهترین مقدار» با داده‌ی واقعی.
9. **Data Quality:** چک‌لیست انتشار و شکاف‌های داده مشخص شود.
10. **Media Pipeline:** نیاز واقعی به Resize/Crop/AVIF/Watermark/License مشخص شود.

## ۲. چرا نه به‌عنوان داده‌ی نهایی؟

- Media Pipeline (آپلود امن، ویروس‌اسکن، Resize، AVIF/WebP، CDN، URL امضاشده) هنوز ساخته نشده.
- مجوز تصاویر و منبع هر تصویر باید ثبت و تأیید شود.
- VIN/موجودی فیزیکی/مکان/قیمت بازار لانچ هنوز نهایی نشده.
- مدل `Vehicle` / `Listing` / `InventoryRecord` باید در ADR-006 نهایی شود.
- داده‌ی نهایی باید از گردش `Draft → Review → Publish` عبور کند.

**پس:** الان «Intake + Validation + Seed/Mock»؛ فاز ۳ «Import + Publish + Production».

---

## ۳. چه چیزی الان بفرستید؟

### ۳.۱ تصاویر

**حداقل برای هر خودرو:**

| نوع | تعداد | توضیح |
|---|---|---|
| Front 3/4 | ۱ | زاویه‌ی اصلی، برای Card/Hero |
| Rear 3/4 | ۱ | |
| Side Profile | ۱ | |
| Interior Dashboard | ۱ | |
| Interior Front Seats | ۱ | |
| Detail (چرخ/چراغ/لوگو) | ۱ تا ۲ | |
| Rear Seats / Trunk | اختیاری | |
| Engine / Badge | اختیاری | |

**مشخصات فنی تصویر:**

- فرمت: JPG یا PNG (Original).
- عرض حداقل **۲۰۰۰px**؛ ایده‌آل **۳۰۰۰px** برای Hero/Zoom.
- نسبت: 16:9 یا 4:3 (یکسان در هر مجموعه).
- بدون واترمارک، بدون متن، بدون لوگوی فروشگاه دیگر.
- بدون فیلتر سنگین/اشباع مصنوعی.
- رنگ خودرو واقعی باشد (Color Accuracy).
- پس‌زمینه‌ی تمیز/یکدست (استودیو یا محیط طبیعی با کیفیت).
- نام‌گذاری استاندارد (بخش ۵).

**چرا ۲۰۰۰px؟** تصاویر ۱۰۸۰px برای Card خوب‌اند، اما برای Hero، Zoom، Retina و برش‌های مختلف کافی نیستند. اگر فقط ۱۰۸۰px دارید، برای MVP قابل استفاده است، اما Hero و گالری بزرگ کیفیت لازم را ندارد.

### ۳.۲ مشخصات فنی خودرو

**الزامی (Minimum Publish):**

- برند (Brand)
- مدل (Model)
- نسل (Generation) — اگر موجود است
- تیپ/Trim (Variant)
- سال مدل (Model Year)
- بدنه (Body Type)
- سوخت (Fuel Type)
- گیربکس (Transmission)
- دیفرانسیل (Drivetrain)
- موتور (Engine)
- قدرت (Power) + واحد
- گشتاور (Torque) + واحد
- شتاب 0-100 (اگر موجود)
- مصرف سوخت (Combined) + واحد
- ابعاد (طول/عرض/ارتفاع) + واحد
- وزن + واحد
- تعداد صندلی
- ظرفیت صندوق
- رنگ‌های موجود
- ویژگی‌های کلیدی (Features)
- قیمت پایه + ارز + بازار
- وضعیت موجودی (InStock/Available/Reserved/OnRequest/OutOfStock)
- منبع هر مشخصه (Source)
- تاریخ آخرین به‌روزرسانی
- وضعیت تأیید (Verified/PartiallyVerified/Pending/Unverified)

**اختیاری/پیشرفته:**

- نسل موتور / کد موتور
- باتری/برد (برای EV)
- ظرفیت باتری (kWh)
- زمان شارژ
- استاندارد آلایندگی (Euro 6/7)
- ایمنی (NCAP)
- سیستم اطلاعات و سرگرمی
- دستیارهای رانندگی (ADAS)
- پکیج‌ها (Option Packages)
- آپشن‌های تک (Options)
- گارانتی
- شرایط تحویل
- VIN (اگر خودروی فیزیکی است)
- مکان انبار
- تاریخ تولید
- شماره‌ی شاسی
- مدارک/گمرک

### ۳.۳ داده‌ی تجاری

- بازار (Market/Country)
- ارز معامله (Settlement Currency)
- ارز نمایش (Display Currency)
- قیمت پایه (Base Price)
- قیمت نهایی (Final Price)
- هزینه‌های جانبی (Freight/Insurance/Customs/Tax/Registration)
- برچسب «تخمینی» + منبع + تاریخ
- موجودی/Allocation
- زمان تحویل تقریبی
- شرایط پرداخت (Deposit/Bank Transfer/Escrow)
- گارانتی
- شرایط لغو/استرداد

### ۳.۴ داده‌ی حقوقی

برای هر تصویر/ویدئو:

- مالکیت (Ownership)
- مجوز (License Type)
- منبع (Source URL/Contract)
- تاریخ شروع/انقضا
- اعتبار (Credit)
- محدودیت استفاده (Market/Channel/Time)

**هشدار:** تصاویر رسمی سازنده (Press Photos) معمولاً مجوز استفاده‌ی تجاری عمومی ندارند. باید یا:
- از سازنده/نمایندگی مجوز کتبی بگیرید،
- از تأمین‌کننده‌ی داده با قرارداد استفاده کنید،
- یا عکاسی اختصاصی داشته باشید.

---

## ۴. ساختار پوشه‌ی پیشنهادی

```
F:\ALL CODE 2026\CAR SHOPPING\data-intake\
  images\
    BMW\
      M5\
      2026\
        front-34-01.jpg
        rear-34-01.jpg
        side-01.jpg
        interior-dashboard-01.jpg
        interior-seats-01.jpg
        detail-wheel-01.jpg
  vehicles\
    BMW-M5-2026.csv
    BMW-M5-2026.json
  licenses\
    BMW-M5-2026-license.pdf
  README.md
```

**نام‌گذاری:**

```
{brand}-{model}-{year}-{angle}-{index}.{ext}
```

مثال:

```
bmw-m5-2026-front-34-01.jpg
bmw-m5-2026-rear-34-01.jpg
bmw-m5-2026-interior-dashboard-01.jpg
```

**چرا؟** نام‌گذاری استاندارد، Import خودکار، جلوگیری از Duplicate و جستجوی آسان.

---

## ۵. قالب مشخصات (CSV)

ستون‌های پیشنهادی:

```csv
vehicle_id,brand,model,generation,trim,variant,model_year,body_type,fuel_type,transmission,drivetrain,engine,engine_code,power_hp,power_kw,torque_nm,acceleration_0_100_s,top_speed_kph,length_mm,width_mm,height_mm,wheelbase_mm,weight_kg,seats,doors,cargo_l,consumption_l_100km,consumption_kwh_100km,co2_g_km,battery_kwh,range_km,charging_time_min,color_name,color_code,interior_color,features,options,packages,market,display_currency,settlement_currency,base_price,final_price,estimated_costs,price_source,price_updated_at,availability,delivery_estimate,warranty,vin,location,source_url,source_name,verification_status,verified_at,last_updated,notes
```

**نکته:** ستون‌ها را می‌توانید کمتر کنید؛ اما حداقل‌های بخش ۳.۲ را داشته باشید. برای هر ستون، واحد را در نام مشخص کنید (`_mm`, `_kg`, `_hp`, `_nm`, `_s`, `_kph`, `_l`, `_kwh`, `_km`).

---

## ۶. قالب JSON (پیشنهادی)

```json
{
  "schema_version": "1.0",
  "vehicle": {
    "vehicle_id": "bmw-m5-2026-base",
    "brand": { "name": "BMW", "slug": "bmw" },
    "model": { "name": "M5", "slug": "m5" },
    "generation": { "name": "G90", "year_from": 2024 },
    "trim": { "name": "M5", "slug": "m5" },
    "model_year": 2026,
    "body_type": "Sedan",
    "fuel_type": "Plug-in Hybrid",
    "transmission": "Automatic",
    "drivetrain": "AWD",
    "engine": {
      "description": "4.4L V8 Twin-Turbo + Electric Motor",
      "code": "S68",
      "displacement_cc": 4395
    },
    "performance": {
      "power_hp": null,
      "power_kw": null,
      "torque_nm": null,
      "acceleration_0_100_s": null,
      "top_speed_kph": null
    },
    "dimensions": {
      "length_mm": null,
      "width_mm": null,
      "height_mm": null,
      "wheelbase_mm": null,
      "weight_kg": null
    },
    "capacity": {
      "seats": null,
      "doors": null,
      "cargo_l": null
    },
    "efficiency": {
      "consumption_l_100km": null,
      "consumption_kwh_100km": null,
      "co2_g_km": null,
      "battery_kwh": null,
      "range_km": null,
      "charging_time_min": null
    },
    "colors": [
      { "name": "Isle of Man Green", "code": null, "type": "Exterior" }
    ],
    "features": [],
    "options": [],
    "packages": [],
    "media": [
      {
        "type": "image",
        "angle": "front-34",
        "file": "images/BMW/M5/2026/front-34-01.jpg",
        "alt": "BMW M5 2026 front three-quarter view",
        "credit": null,
        "license": null,
        "license_expires_at": null,
        "source_url": null
      }
    ],
    "market": {
      "country": null,
      "display_currency": null,
      "settlement_currency": null,
      "base_price": null,
      "final_price": null,
      "estimated_costs": [],
      "price_source": null,
      "price_updated_at": null
    },
    "availability": {
      "status": "OnRequest",
      "delivery_estimate": null,
      "vin": null,
      "location": null
    },
    "warranty": null,
    "provenance": {
      "source_name": null,
      "source_url": null,
      "verification_status": "Pending",
      "verified_at": null,
      "last_updated": null,
      "notes": null
    }
  }
}
```

**مهم:** مقادیر `null` را با داده‌ی حدسی پر نکنید. «نمی‌دانم» بهتر از «عدد اشتباه» است. در UI، فیلد خالی باید «نامشخص/استعلام کنید» نمایش داده شود، نه صفر.

---

## ۷. گردش کار پیشنهادی

```
1. Intake        ← تصاویر + CSV/JSON + مجوز
2. Validate      ← Schema، واحدها، فیلدهای اجباری، تصاویر
3. Normalize     ← نام برند/مدل، واحدها، ارز، Slug
4. Store Original← Object Storage (MinIO/S3) + Checksum
5. Generate      ← Resize/WebP/AVIF/Thumbnail + Alt Text
6. Review        ← ویراستار + بازبین (Data Reviewer)
7. Publish       ← Draft → Review → Published
8. Seed/Mock     ← JSON برای MSW + SQL برای Dev
9. Import        ← فاز ۳: CSV/JSON Import با Diff/Rollback
10. Monitor      ← License Expiry، Data Freshness، Broken Images
```

---

## ۸. چک‌لیست کیفیت داده

- [ ] نام برند/مدل/تیپ با منبع رسمی مطابقت دارد.
- [ ] سال مدل درست است (نه سال تولید).
- [ ] واحدها مشخص و یکدست‌اند (mm, kg, hp, Nm, s, kph, L, kWh, km).
- [ ] قدرت/گشتاور با یک استاندارد (hp یا kW) و تبدیل درست.
- [ ] قیمت با ارز و بازار مشخص است.
- [ ] هزینه‌های تخمینی جدا از قطعی و با منبع/تاریخ هستند.
- [ ] وضعیت موجودی با واقعیت هم‌خوان است.
- [ ] حداقل ۶ تصویر با کیفیت برای هر خودرو.
- [ ] هر تصویر Alt Text، Credit، License دارد.
- [ ] مجوز تصویر منقضی نشده است.
- [ ] VIN (اگر هست) معتبر و ۱۷ کاراکتر است.
- [ ] مشخصات تأییدشده/تأییدنشده مشخص است.
- [ ] تاریخ آخرین به‌روزرسانی ثبت شده.
- [ ] داده‌ی تکراری وجود ندارد.
- [ ] فیلدهای خالی «نامشخص» هستند، نه صفر/حدس.

---

## ۹. تحلیل ۱۰۰ تصویر موجود

در پوشه‌ی `F:\ALL CODE 2026\CAR SHOPPING\New folder`:

- **۱۰۰ فایل JPG**، همه یکتا (هیچ Duplicate دقیقی نیست).
- عرض همه **۱۰۸۰px**؛ ارتفاع‌ها متفاوت (حدود ۵۵۸ تا ۱۳۲۹px).
- نمونه‌های بررسی‌شده: **BMW M5 (G90)** — نمای جلو سه‌چهارم سبز، نمای عقب سه‌چهارم زرد، داخلی.
- کیفیت برای Card و گالری متوسط خوب است، اما برای **Hero، Zoom و Retina کافی نیست**.
- به‌نظر می‌رسد تصاویر رسمی/Press سازنده باشند؛ **مجوز استفاده‌ی تجاری باید بررسی شود**.
- Manifest در `F:\ALL CODE 2026\CAR SHOPPING\image-manifest.csv` ساخته شد (نام، ابعاد، حجم، SHA256).

**پیشنهاد:**

- اگر نسخه‌ی اصلی با عرض ۲۰۰۰px+ دارید، همان را بفرستید.
- اگر ندارید، فعلاً همین‌ها برای Mock/Seed استفاده شوند؛ برای Production بعداً جایگزین شوند.
- برای هر خودرو، ۶ تا ۱۰ تصویر با زوایای استاندارد جمع‌آوری کنید.
- مجوز/منبع هر تصویر را ثبت کنید.

---

## ۱۰. چه چیزی الان نفرستید

- تصاویر با واترمارک فروشگاه دیگر.
- تصاویر کم‌کیفیت/Blur/فیلتر سنگین.
- مشخصات حدسی یا بدون منبع.
- قیمت بدون ارز/بازار/تاریخ.
- VIN خودروهای واقعی بدون مجوز/رمزنگاری.
- مدارک KYC/مالیاتی در چت عمومی.
- فایل‌های PDF قرارداد واقعی بدون مجوز.

---

## ۱۱. قدم بعدی

1. پوشه‌ی `data-intake` را بسازید (یا بگویید بسازم).
2. تصاویر را در ساختار بخش ۴ قرار دهید.
3. `vehicles.csv` یا `vehicles.json` را پر کنید.
4. مجوز/منبع تصاویر را اضافه کنید.
5. بگویید «داده آماده است»؛ من:
   - Schema را Validate می‌کنم.
   - داده را Normalize می‌کنم.
   - Seed JSON برای MSW می‌سازم.
   - SQL/Seed برای Dev می‌سازم.
   - گزارش کیفیت/شکاف می‌دهم.
   - برای فاز ۳، Import Plan می‌نویسم.

**اگر مشخصات را الان ندارید:** فقط تصاویر را با نام‌گذاری استاندارد بفرستید؛ مشخصات را بعداً می‌توان به همان `vehicle_id` متصل کرد. اما برای Mock/UI، حداقل نام برند/مدل/سال/تیپ/قیمت/ارز/وضعیت موجودی لازم است.
