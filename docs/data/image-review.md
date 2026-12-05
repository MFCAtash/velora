# بازبینی انسانی تصاویر (Human image review) — VELOXIA-30

> این مدل **نمی‌تواند تصاویر را ببیند/خواندن**. تمام عکس‌های اصلی در `data/media/raw/` کپی و manifest شدند.
> این صفحه برای **بازبینی انسانی** است. **اول این را انجام بده**، سپس نگاشت + کیفیت + مشخصات را به من بگویی
> یا تصاویر را دوباره جداگانه بفرستی و بگویی مال کدام خودرو است.
>
> **نیازی به تأیید مجوز تجاری نیست** (طبق درخواست تو)؛ اما **منبع/حق‌نشر** همچنان باید در manifest نوشته شود
> (طبق ADR-011 + no-secret/no-leak، ولی مسئولیت تأیید با توست).
> **تأیید مشخصات با کمک من** انجام می‌شود؛ **قیمت دقیق USD** را تو می‌دهی (من پرسش‌محور می‌پرسم).

## شمار تصاویر
**100 عکس اصلی** در `data/media/raw/`. `data/media/manifest.json` sha256/bytes + `mappingStatus=unmapped`.
`vehiclesWithImage=0`. پس از نگاشت، `data/media/review.csv` را پر کن و/یا `data/media/manifest.json` را به‌روز کن.

## الگوی نگاشت
`carId` باید یکی از `vehicle_id`های زیر باشد. یک خودرو می‌تواند چند عکس داشته باشد (≥۸ توصیه). یک عکس به یک car.

## لیست ۳۰ خودرو (carId)
| vehicle_id | brand | model | trim | year |
|---|---|---|---|---|
| bmw-m5-g90-2026 | BMW | M5 | M5 | 2026 |
| bmw-m4-competition-2026 | BMW | M4 | Competition | 2026 |
| bmw-m3-competition-2026 | BMW | M3 | Competition | 2026 |
| bmw-x5-m-competition-2026 | BMW | X5 M | M Competition | 2026 |
| bmw-xm-label-2026 | BMW | XM | Label | 2026 |
| bmw-x7-2026 | BMW | X7 | xDrive40i / M60i | 2026 |
| mercedes-amg-g-63-2026 | Mercedes-Benz | AMG G 63 | G 63 | 2026 |
| mercedes-amg-gt-63-coupe-2026 | Mercedes-Benz | AMG GT 63 Coupe | GT 63 | 2026 |
| mercedes-s-class-2026 | Mercedes-Benz | S-Class | S 500 / S 580 | 2026 |
| mercedes-maybach-gls-600-2026 | Mercedes-Benz | Maybach GLS 600 | GLS 600 | 2026 |
| rolls-royce-cullinan-2026 | Rolls-Royce | Cullinan | Cullinan | 2026 |
| rolls-royce-spectre-2026 | Rolls-Royce | Spectre | Spectre | 2026 |
| rolls-royce-ghost-series-ii-2026 | Rolls-Royce | Ghost Series II | Ghost | 2026 |
| tesla-model-s-plaid-2026 | Tesla | Model S | Plaid | 2026 |
| tesla-model-3-performance-2026 | Tesla | Model 3 | Performance | 2026 |
| tesla-model-y-juniper-2026 | Tesla | Model Y | Long Range / Performance | 2026 |
| porsche-911-gt3-rs-2026 | Porsche | 911 GT3 RS | GT3 RS | 2026 |
| porsche-911-turbo-s-2026 | Porsche | 911 Turbo S | Turbo S | 2026 |
| porsche-cayenne-turbo-gt-2026 | Porsche | Cayenne Turbo GT | Turbo GT | 2026 |
| maserati-mc20-cielo-2026 | Maserati | MC20 Cielo | Cielo | 2026 |
| maserati-granturismo-trofeo-2026 | Maserati | GranTurismo Trofeo | Trofeo | 2026 |
| jaguar-f-pace-svr-2026 | Jaguar | F-PACE SVR | SVR / 575 Edition | 2026 |
| jaguar-type-00-concept-2026 | Jaguar | Type 00 | Concept | 2026 |
| hyundai-ioniq-5-n-2026 | Hyundai | IONIQ 5 N | N | 2026 |
| hyundai-palisade-2026 | Hyundai | Palisade | Palisade | 2026 |
| byd-yangwang-u8-2026 | BYD | Yangwang U8 | U8 | 2026 |
| denza-n9-2026 | Denza | N9 | N9 | 2026 |
| xiaomi-su7-ultra-2026 | Xiaomi | SU7 Ultra | Ultra | 2026 |
| zeekr-001-fr-2026 | Zeekr | 001 FR | FR | 2026 |
| nio-et9-2026 | NIO | ET9 | ET9 | 2026 |

## قالب CSV
`data/media/review-template.csv` → کپی به `data/media/review.csv`. ستون‌ها:
`file,originalName,carId,angle,quality,notes,source,license,verifiedBy`.

## تصاویر یکی‌یکی (قابل مشاهده توسط انسان)
### 1. `IMG_۲۰۲۶۱۲۰۴_۱۸۱۴۰۰.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۱۴۰۰.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B1%DB%B4%DB%B0%DB%B0.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۱۴۰۰.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۱۴۰۰.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 2. `IMG_۲۰۲۶۱۲۰۴_۱۸۱۴۲۰.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۱۴۲۰.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B1%DB%B4%DB%B2%DB%B0.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۱۴۲۰.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۱۴۲۰.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 3. `IMG_۲۰۲۶۱۲۰۴_۱۸۱۴۴۶.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۱۴۴۶.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B1%DB%B4%DB%B4%DB%B6.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۱۴۴۶.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۱۴۴۶.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 4. `IMG_۲۰۲۶۱۲۰۴_۱۸۱۵۰۷.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۱۵۰۷.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B1%DB%B5%DB%B0%DB%B7.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۱۵۰۷.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۱۵۰۷.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 5. `IMG_۲۰۲۶۱۲۰۴_۱۸۱۵۲۵.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۱۵۲۵.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B1%DB%B5%DB%B2%DB%B5.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۱۵۲۵.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۱۵۲۵.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 6. `IMG_۲۰۲۶۱۲۰۴_۱۸۱۵۴۱.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۱۵۴۱.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B1%DB%B5%DB%B4%DB%B1.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۱۵۴۱.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۱۵۴۱.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 7. `IMG_۲۰۲۶۱۲۰۴_۱۸۱۵۵۷.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۱۵۵۷.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B1%DB%B5%DB%B5%DB%B7.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۱۵۵۷.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۱۵۵۷.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 8. `IMG_۲۰۲۶۱۲۰۴_۱۸۱۶۱۳.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۱۶۱۳.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B1%DB%B6%DB%B1%DB%B3.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۱۶۱۳.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۱۶۱۳.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 9. `IMG_۲۰۲۶۱۲۰۴_۱۸۱۶۲۹.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۱۶۲۹.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B1%DB%B6%DB%B2%DB%B9.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۱۶۲۹.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۱۶۲۹.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 10. `IMG_۲۰۲۶۱۲۰۴_۱۸۱۷۱۲.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۱۷۱۲.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B1%DB%B7%DB%B1%DB%B2.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۱۷۱۲.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۱۷۱۲.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 11. `IMG_۲۰۲۶۱۲۰۴_۱۸۱۷۲۸.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۱۷۲۸.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B1%DB%B7%DB%B2%DB%B8.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۱۷۲۸.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۱۷۲۸.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 12. `IMG_۲۰۲۶۱۲۰۴_۱۸۱۷۵۱.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۱۷۵۱.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B1%DB%B7%DB%B5%DB%B1.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۱۷۵۱.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۱۷۵۱.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 13. `IMG_۲۰۲۶۱۲۰۴_۱۸۱۸۰۷.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۱۸۰۷.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B1%DB%B8%DB%B0%DB%B7.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۱۸۰۷.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۱۸۰۷.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 14. `IMG_۲۰۲۶۱۲۰۴_۱۸۱۸۴۷.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۱۸۴۷.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B1%DB%B8%DB%B4%DB%B7.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۱۸۴۷.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۱۸۴۷.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 15. `IMG_۲۰۲۶۱۲۰۴_۱۸۲۰۴۳.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۲۰۴۳.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B2%DB%B0%DB%B4%DB%B3.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۲۰۴۳.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۲۰۴۳.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 16. `IMG_۲۰۲۶۱۲۰۴_۱۸۲۱۰۳.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۲۱۰۳.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B2%DB%B1%DB%B0%DB%B3.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۲۱۰۳.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۲۱۰۳.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 17. `IMG_۲۰۲۶۱۲۰۴_۱۸۲۱۲۴.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۲۱۲۴.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B2%DB%B1%DB%B2%DB%B4.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۲۱۲۴.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۲۱۲۴.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 18. `IMG_۲۰۲۶۱۲۰۴_۱۸۲۱۴۱.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۲۱۴۱.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B2%DB%B1%DB%B4%DB%B1.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۲۱۴۱.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۲۱۴۱.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 19. `IMG_۲۰۲۶۱۲۰۴_۱۸۲۲۱۳.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۲۲۱۳.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B2%DB%B2%DB%B1%DB%B3.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۲۲۱۳.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۲۲۱۳.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 20. `IMG_۲۰۲۶۱۲۰۴_۱۸۲۲۳۱.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۲۲۳۱.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B2%DB%B2%DB%B3%DB%B1.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۲۲۳۱.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۲۲۳۱.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 21. `IMG_۲۰۲۶۱۲۰۴_۱۸۲۵۴۱.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۲۵۴۱.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B2%DB%B5%DB%B4%DB%B1.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۲۵۴۱.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۲۵۴۱.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 22. `IMG_۲۰۲۶۱۲۰۴_۱۸۲۵۵۵.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۲۵۵۵.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B2%DB%B5%DB%B5%DB%B5.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۲۵۵۵.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۲۵۵۵.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 23. `IMG_۲۰۲۶۱۲۰۴_۱۸۲۶۱۱.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۲۶۱۱.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B2%DB%B6%DB%B1%DB%B1.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۲۶۱۱.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۲۶۱۱.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 24. `IMG_۲۰۲۶۱۲۰۴_۱۸۲۶۲۶.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۲۶۲۶.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B2%DB%B6%DB%B2%DB%B6.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۲۶۲۶.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۲۶۲۶.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 25. `IMG_۲۰۲۶۱۲۰۴_۱۸۲۶۴۲.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۲۶۴۲.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B2%DB%B6%DB%B4%DB%B2.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۲۶۴۲.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۲۶۴۲.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 26. `IMG_۲۰۲۶۱۲۰۴_۱۸۲۷۰۴.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۲۷۰۴.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B2%DB%B7%DB%B0%DB%B4.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۲۷۰۴.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۲۷۰۴.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 27. `IMG_۲۰۲۶۱۲۰۴_۱۸۲۷۲۷.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۲۷۲۷.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B2%DB%B7%DB%B2%DB%B7.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۲۷۲۷.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۲۷۲۷.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 28. `IMG_۲۰۲۶۱۲۰۴_۱۸۲۷۵۱.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۲۷۵۱.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B2%DB%B7%DB%B5%DB%B1.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۲۷۵۱.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۲۷۵۱.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 29. `IMG_۲۰۲۶۱۲۰۴_۱۸۲۸۰۷.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۲۸۰۷.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B2%DB%B8%DB%B0%DB%B7.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۲۸۰۷.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۲۸۰۷.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 30. `IMG_۲۰۲۶۱۲۰۴_۱۸۲۸۲۳.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۲۸۲۳.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B2%DB%B8%DB%B2%DB%B3.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۲۸۲۳.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۲۸۲۳.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 31. `IMG_۲۰۲۶۱۲۰۴_۱۸۲۸۳۸.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۲۸۳۸.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B2%DB%B8%DB%B3%DB%B8.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۲۸۳۸.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۲۸۳۸.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 32. `IMG_۲۰۲۶۱۲۰۴_۱۸۲۸۵۷.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۲۸۵۷.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B2%DB%B8%DB%B5%DB%B7.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۲۸۵۷.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۲۸۵۷.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 33. `IMG_۲۰۲۶۱۲۰۴_۱۸۲۹۵۷.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۲۹۵۷.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B2%DB%B9%DB%B5%DB%B7.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۲۹۵۷.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۲۹۵۷.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 34. `IMG_۲۰۲۶۱۲۰۴_۱۸۳۰۱۲.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۳۰۱۲.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B3%DB%B0%DB%B1%DB%B2.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۳۰۱۲.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۳۰۱۲.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 35. `IMG_۲۰۲۶۱۲۰۴_۱۸۳۰۳۲.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۳۰۳۲.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B3%DB%B0%DB%B3%DB%B2.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۳۰۳۲.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۳۰۳۲.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 36. `IMG_۲۰۲۶۱۲۰۴_۱۸۳۰۴۶.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۳۰۴۶.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B3%DB%B0%DB%B4%DB%B6.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۳۰۴۶.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۳۰۴۶.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 37. `IMG_۲۰۲۶۱۲۰۴_۱۸۳۱۴۰.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۳۱۴۰.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B3%DB%B1%DB%B4%DB%B0.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۳۱۴۰.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۳۱۴۰.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 38. `IMG_۲۰۲۶۱۲۰۴_۱۸۳۱۵۵.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۳۱۵۵.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B3%DB%B1%DB%B5%DB%B5.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۳۱۵۵.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۳۱۵۵.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 39. `IMG_۲۰۲۶۱۲۰۴_۱۸۳۲۱۲.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۳۲۱۲.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B3%DB%B2%DB%B1%DB%B2.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۳۲۱۲.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۳۲۱۲.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 40. `IMG_۲۰۲۶۱۲۰۴_۱۸۳۲۲۷.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۳۲۲۷.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B3%DB%B2%DB%B2%DB%B7.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۳۲۲۷.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۳۲۲۷.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 41. `IMG_۲۰۲۶۱۲۰۴_۱۸۳۲۴۳.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۳۲۴۳.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B3%DB%B2%DB%B4%DB%B3.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۳۲۴۳.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۳۲۴۳.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 42. `IMG_۲۰۲۶۱۲۰۴_۱۸۳۳۰۲.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۳۳۰۲.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B3%DB%B3%DB%B0%DB%B2.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۳۳۰۲.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۳۳۰۲.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 43. `IMG_۲۰۲۶۱۲۰۴_۱۸۳۳۳۵.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۳۳۳۵.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B3%DB%B3%DB%B3%DB%B5.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۳۳۳۵.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۳۳۳۵.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 44. `IMG_۲۰۲۶۱۲۰۴_۱۸۳۳۴۹.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۳۳۴۹.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B3%DB%B3%DB%B4%DB%B9.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۳۳۴۹.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۳۳۴۹.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 45. `IMG_۲۰۲۶۱۲۰۴_۱۸۳۴۰۳.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۳۴۰۳.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B3%DB%B4%DB%B0%DB%B3.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۳۴۰۳.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۳۴۰۳.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 46. `IMG_۲۰۲۶۱۲۰۴_۱۸۳۴۲۱.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۳۴۲۱.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B3%DB%B4%DB%B2%DB%B1.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۳۴۲۱.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۳۴۲۱.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 47. `IMG_۲۰۲۶۱۲۰۴_۱۸۳۴۴۳.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۳۴۴۳.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B3%DB%B4%DB%B4%DB%B3.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۳۴۴۳.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۳۴۴۳.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 48. `IMG_۲۰۲۶۱۲۰۴_۱۸۳۵۰۴.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۳۵۰۴.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B3%DB%B5%DB%B0%DB%B4.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۳۵۰۴.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۳۵۰۴.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 49. `IMG_۲۰۲۶۱۲۰۴_۱۸۳۵۳۴.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۳۵۳۴.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B3%DB%B5%DB%B3%DB%B4.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۳۵۳۴.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۳۵۳۴.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 50. `IMG_۲۰۲۶۱۲۰۴_۱۸۴۳۰۸.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۴۳۰۸.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B4%DB%B3%DB%B0%DB%B8.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۴۳۰۸.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۴۳۰۸.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 51. `IMG_۲۰۲۶۱۲۰۴_۱۸۴۳۲۳.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۴۳۲۳.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B4%DB%B3%DB%B2%DB%B3.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۴۳۲۳.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۴۳۲۳.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 52. `IMG_۲۰۲۶۱۲۰۴_۱۸۴۴۴۱.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۴۴۴۱.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B4%DB%B4%DB%B4%DB%B1.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۴۴۴۱.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۴۴۴۱.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 53. `IMG_۲۰۲۶۱۲۰۴_۱۸۴۴۵۷.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۴۴۵۷.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B4%DB%B4%DB%B5%DB%B7.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۴۴۵۷.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۴۴۵۷.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 54. `IMG_۲۰۲۶۱۲۰۴_۱۸۴۵۱۵.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۴۵۱۵.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B4%DB%B5%DB%B1%DB%B5.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۴۵۱۵.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۴۵۱۵.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 55. `IMG_۲۰۲۶۱۲۰۴_۱۸۴۵۳۱.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۴۵۳۱.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B4%DB%B5%DB%B3%DB%B1.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۴۵۳۱.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۴۵۳۱.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 56. `IMG_۲۰۲۶۱۲۰۴_۱۸۴۵۴۹.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۴۵۴۹.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B4%DB%B5%DB%B4%DB%B9.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۴۵۴۹.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۴۵۴۹.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 57. `IMG_۲۰۲۶۱۲۰۴_۱۸۴۶۱۲.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۴۶۱۲.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B4%DB%B6%DB%B1%DB%B2.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۴۶۱۲.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۴۶۱۲.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 58. `IMG_۲۰۲۶۱۲۰۴_۱۸۴۶۳۸.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۴۶۳۸.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B4%DB%B6%DB%B3%DB%B8.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۴۶۳۸.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۴۶۳۸.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 59. `IMG_۲۰۲۶۱۲۰۴_۱۸۴۷۰۴.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۴۷۰۴.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B4%DB%B7%DB%B0%DB%B4.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۴۷۰۴.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۴۷۰۴.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 60. `IMG_۲۰۲۶۱۲۰۴_۱۸۴۷۳۳.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۴۷۳۳.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B4%DB%B7%DB%B3%DB%B3.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۴۷۳۳.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۴۷۳۳.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 61. `IMG_۲۰۲۶۱۲۰۴_۱۸۴۸۱۴.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۴۸۱۴.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B4%DB%B8%DB%B1%DB%B4.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۴۸۱۴.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۴۸۱۴.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 62. `IMG_۲۰۲۶۱۲۰۴_۱۸۴۸۵۰.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۴۸۵۰.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B4%DB%B8%DB%B5%DB%B0.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۴۸۵۰.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۴۸۵۰.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 63. `IMG_۲۰۲۶۱۲۰۴_۱۸۴۹۰۷.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۴۹۰۷.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B4%DB%B9%DB%B0%DB%B7.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۴۹۰۷.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۴۹۰۷.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 64. `IMG_۲۰۲۶۱۲۰۴_۱۸۴۹۲۴.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۴۹۲۴.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B4%DB%B9%DB%B2%DB%B4.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۴۹۲۴.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۴۹۲۴.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 65. `IMG_۲۰۲۶۱۲۰۴_۱۸۴۹۴۰.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۴۹۴۰.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B4%DB%B9%DB%B4%DB%B0.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۴۹۴۰.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۴۹۴۰.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 66. `IMG_۲۰۲۶۱۲۰۴_۱۸۵۰۱۰.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۵۰۱۰.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B5%DB%B0%DB%B1%DB%B0.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۵۰۱۰.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۵۰۱۰.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 67. `IMG_۲۰۲۶۱۲۰۴_۱۸۵۰۲۷.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۵۰۲۷.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B5%DB%B0%DB%B2%DB%B7.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۵۰۲۷.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۵۰۲۷.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 68. `IMG_۲۰۲۶۱۲۰۴_۱۸۵۱۰۲.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۵۱۰۲.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B5%DB%B1%DB%B0%DB%B2.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۵۱۰۲.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۵۱۰۲.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 69. `IMG_۲۰۲۶۱۲۰۴_۱۸۵۱۳۳.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۵۱۳۳.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B5%DB%B1%DB%B3%DB%B3.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۵۱۳۳.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۵۱۳۳.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 70. `IMG_۲۰۲۶۱۲۰۴_۱۸۵۱۴۶.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۵۱۴۶.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B5%DB%B1%DB%B4%DB%B6.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۵۱۴۶.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۵۱۴۶.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 71. `IMG_۲۰۲۶۱۲۰۴_۱۸۵۲۱۰.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۵۲۱۰.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B5%DB%B2%DB%B1%DB%B0.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۵۲۱۰.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۵۲۱۰.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 72. `IMG_۲۰۲۶۱۲۰۴_۱۸۵۲۳۰.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۵۲۳۰.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B5%DB%B2%DB%B3%DB%B0.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۵۲۳۰.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۵۲۳۰.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 73. `IMG_۲۰۲۶۱۲۰۴_۱۸۵۲۴۷.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۵۲۴۷.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B5%DB%B2%DB%B4%DB%B7.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۵۲۴۷.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۵۲۴۷.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 74. `IMG_۲۰۲۶۱۲۰۴_۱۸۵۳۰۱.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۵۳۰۱.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B5%DB%B3%DB%B0%DB%B1.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۵۳۰۱.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۵۳۰۱.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 75. `IMG_۲۰۲۶۱۲۰۴_۱۸۵۳۱۹.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۵۳۱۹.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B5%DB%B3%DB%B1%DB%B9.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۵۳۱۹.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۵۳۱۹.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 76. `IMG_۲۰۲۶۱۲۰۴_۱۸۵۳۴۱.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۵۳۴۱.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B5%DB%B3%DB%B4%DB%B1.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۵۳۴۱.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۵۳۴۱.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 77. `IMG_۲۰۲۶۱۲۰۴_۱۸۵۴۰۵.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۵۴۰۵.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B5%DB%B4%DB%B0%DB%B5.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۵۴۰۵.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۵۴۰۵.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 78. `IMG_۲۰۲۶۱۲۰۴_۱۸۵۴۲۰.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۵۴۲۰.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B5%DB%B4%DB%B2%DB%B0.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۵۴۲۰.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۵۴۲۰.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 79. `IMG_۲۰۲۶۱۲۰۴_۱۸۵۴۴۰.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۵۴۴۰.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B5%DB%B4%DB%B4%DB%B0.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۵۴۴۰.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۵۴۴۰.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 80. `IMG_۲۰۲۶۱۲۰۴_۱۸۵۴۵۶.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۵۴۵۶.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B5%DB%B4%DB%B5%DB%B6.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۵۴۵۶.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۵۴۵۶.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 81. `IMG_۲۰۲۶۱۲۰۴_۱۸۵۵۱۴.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۵۵۱۴.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B5%DB%B5%DB%B1%DB%B4.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۵۵۱۴.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۵۵۱۴.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 82. `IMG_۲۰۲۶۱۲۰۴_۱۸۵۵۲۸.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۵۵۲۸.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B5%DB%B5%DB%B2%DB%B8.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۵۵۲۸.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۵۵۲۸.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 83. `IMG_۲۰۲۶۱۲۰۴_۱۸۵۶۱۷.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۵۶۱۷.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B5%DB%B6%DB%B1%DB%B7.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۵۶۱۷.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۵۶۱۷.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 84. `IMG_۲۰۲۶۱۲۰۴_۱۸۵۶۵۸.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۵۶۵۸.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B5%DB%B6%DB%B5%DB%B8.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۵۶۵۸.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۵۶۵۸.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 85. `IMG_۲۰۲۶۱۲۰۴_۱۸۵۷۱۳.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۵۷۱۳.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B5%DB%B7%DB%B1%DB%B3.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۵۷۱۳.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۵۷۱۳.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 86. `IMG_۲۰۲۶۱۲۰۴_۱۸۵۷۲۵.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۵۷۲۵.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B5%DB%B7%DB%B2%DB%B5.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۵۷۲۵.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۵۷۲۵.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 87. `IMG_۲۰۲۶۱۲۰۴_۱۸۵۷۳۸.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۵۷۳۸.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B5%DB%B7%DB%B3%DB%B8.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۵۷۳۸.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۵۷۳۸.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 88. `IMG_۲۰۲۶۱۲۰۴_۱۸۵۷۵۹.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۵۷۵۹.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B5%DB%B7%DB%B5%DB%B9.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۵۷۵۹.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۵۷۵۹.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 89. `IMG_۲۰۲۶۱۲۰۴_۱۸۵۸۱۷.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۵۸۱۷.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B5%DB%B8%DB%B1%DB%B7.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۵۸۱۷.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۵۸۱۷.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 90. `IMG_۲۰۲۶۱۲۰۴_۱۸۵۸۳۱.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۵۸۳۱.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B5%DB%B8%DB%B3%DB%B1.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۵۸۳۱.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۵۸۳۱.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 91. `IMG_۲۰۲۶۱۲۰۴_۱۸۵۸۴۷.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۵۸۴۷.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B5%DB%B8%DB%B4%DB%B7.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۵۸۴۷.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۵۸۴۷.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 92. `IMG_۲۰۲۶۱۲۰۴_۱۸۵۹۱۱.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۵۹۱۱.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B5%DB%B9%DB%B1%DB%B1.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۵۹۱۱.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۵۹۱۱.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 93. `IMG_۲۰۲۶۱۲۰۴_۱۸۵۹۲۵.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۵۹۲۵.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B5%DB%B9%DB%B2%DB%B5.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۵۹۲۵.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۵۹۲۵.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 94. `IMG_۲۰۲۶۱۲۰۴_۱۸۵۹۴۲.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۵۹۴۲.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B5%DB%B9%DB%B4%DB%B2.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۵۹۴۲.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۵۹۴۲.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 95. `IMG_۲۰۲۶۱۲۰۴_۱۸۵۹۵۸.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۸۵۹۵۸.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B8%DB%B5%DB%B9%DB%B5%DB%B8.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۸۵۹۵۸.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۸۵۹۵۸.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 96. `IMG_۲۰۲۶۱۲۰۴_۱۹۰۰۲۷.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۹۰۰۲۷.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B9%DB%B0%DB%B0%DB%B2%DB%B7.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۹۰۰۲۷.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۹۰۰۲۷.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 97. `IMG_۲۰۲۶۱۲۰۴_۱۹۰۰۴۸.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۹۰۰۴۸.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B9%DB%B0%DB%B0%DB%B4%DB%B8.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۹۰۰۴۸.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۹۰۰۴۸.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 98. `IMG_۲۰۲۶۱۲۰۴_۱۹۰۱۰۰.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۹۰۱۰۰.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B9%DB%B0%DB%B1%DB%B0%DB%B0.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۹۰۱۰۰.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۹۰۱۰۰.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 99. `IMG_۲۰۲۶۱۲۰۴_۱۹۰۱۱۵.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۹۰۱۱۵.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B9%DB%B0%DB%B1%DB%B1%DB%B5.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۹۰۱۱۵.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۹۰۱۱۵.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

### 100. `IMG_۲۰۲۶۱۲۰۴_۱۹۰۱۳۱.jpg`

![IMG_۲۰۲۶۱۲۰۴_۱۹۰۱۳۱.jpg](../../data/media/raw/IMG_%DB%B2%DB%B0%DB%B2%DB%B6%DB%B1%DB%B2%DB%B0%DB%B4_%DB%B1%DB%B9%DB%B0%DB%B1%DB%B3%DB%B1.jpg)

- اصلی نام: `IMG_۲۰۲۶۱۲۰۴_۱۹۰۱۳۱.jpg`
- مسیر: `data/media/raw/IMG_۲۰۲۶۱۲۰۴_۱۹۰۱۳۱.jpg`
- **carId:** _(برای پر کردن انسانی — خالی)_
- **angle:** _(front/3q/hood/rear/interior/dash/wheel/detail… — خالی)_
- **کیفیت/کارفرما نظر:** _(خالی)_

