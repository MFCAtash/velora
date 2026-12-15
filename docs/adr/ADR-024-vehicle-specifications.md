# ADR-024 — مشخصات تایپ‌شدهٔ خودرو روی TrimYear (EAV با provenance ردیفی)

- **وضعیت:** پذیرفته‌شده و **پیاده‌سازی‌شده (B-02)**
- **تاریخ:** ۲۰۲۶-۱۲-۱۵
- **تصمیم‌گیرنده:** تیم معماری

## زمینه

مشخصات خودرو تا پیش از B-02 فقط در دو JSONB روی `catalog.vehicles` زندگی می‌کردند:
`specs` (کل شیء خودروی sanitize‌شده) و `provenance`. این شکل:

- برای فیلتر/مقایسهٔ SQL و نمایش تایپ‌شده قرارداد مشخصی نداشت.
- واحد، منبع و وضعیت تأیید را در سطح هر مقدار نگه نمی‌داشت؛ «تأییدشده» بودن یک فیلد
  قابل تفکیک از بقیه نبود.
- روی **Vehicle** بود، در حالی که مشخصات ماهیتاً متعلق به **Trim × سال** هستند
  (ADR-023) و چند خودرو/بازار می‌توانند یک TrimYear را به اشتراک بگذارند.

## تصمیم

- **اتصال به TrimYear:** `vehicle_specifications` به `trim_year_id` وصل است.
  `SpecificationDefinition` کاتالوگ سراسری است: `code` مسیر نقطه‌ای برگ
  (مثل `performance.power_hp`)، `group` سگمنت اول، `value_type` و `unit_code` کانونی.
- **مقدار تایپ‌شدهٔ EAV:** هر ردیف دقیقاً یکی از `numeric_value` / `text_value` /
  `boolean_value` را دارد که با `value_type` ردیف (snapshot از definition) جور است؛
  هم در دامنه و هم با CHECK constraint در DB enforce می‌شود.
- **provenance ردیفی:** هر مقدار `source_name`، `source_url`، `verification_status`
  و `verified_at` خودش را دارد. وضعیت‌ها فقط `Unverified` / `Verified` / `Rejected`
  هستند؛ Verified/Rejected بدون منبع و timestamp در DB ثبت نمی‌شود و Unverified
  timestamp ندارد.
- **بازار:** `market_code` با sentinel `GLOBAL` برای دادهٔ بدون بازار مشخص؛ یکتایی
  طبیعی `(trim_year_id, definition_id, market_code)`.
- **واحد:** canonical روی definition (استنتاج از پسوند کلید، مثل `_mm`→`mm`،
  `_l_100km`→`l/100km`) و snapshot روی هر مقدار؛ اصلاح بعدی definition تاریخچه را
  عوض نمی‌کند.
- **دامنهٔ capture:** همهٔ برگ‌های اسکالرِ بخش‌های مشخصه‌ای `SpecsJson` به‌صورت پویا
  flatten می‌شوند، به‌جز بخش‌های هویتی/موازی (brand/model/generation/trim/model_year/
  ستون‌های Vehicle، media، availability، provenance). آرایه‌ها skip می‌شوند و در
  B-03 مدل خواهند شد. برگ‌های `null` definition می‌گیرند ولی ردیف مقدار نمی‌گیرند.
- **تعیین نوع:** با اسکن کل batch (importer) یا کل جدول (migration): همگنِ عددی →
  `Numeric`، همگنِ رشته‌ای → `Text`، همگنِ بولی → `Boolean`، مخلوط یا null-only ->
  قاعدهٔ قطعی unit برای null-only وگرنه `Text`.
- **بک‌فیل دو مسیره:** Migration `AddVehicleSpecifications` با CTE بازگشتی روی JSONB
  موجود definition و مقدارها را می‌سازد؛ importer هم در هر اجرا همان sync را انجام
  می‌دهد: upsert + حذف stale برای TrimYearهای دست‌خورده (بازار GLOBAL).
- **سطح API:** endpoint جدا `GET /catalog/vehicles/{id}/specifications` با لیست تخت
  مرتب‌شده بر اساس رتبهٔ گروه و کد. `VehicleDetailDto.Specs` خام فعلاً حفظ شده است
  تا فرانت در گام جلوتر مهاجرت کند.

## گزینه‌های بررسی‌شده

| گزینه | مزیت | هزینه/ریسک | نتیجه |
|---|---|---|---|
| EAV تایپ‌شده روی TrimYear | فیلتر/compare SQL، provenance ردیفی، اشتراک بین خودروها | دو backfill (SQL + C#) باید هم‌قاعده بمانند | **پذیرش** |
| JSON عمومی روی ردیف | ساده برای هر کلید | نوع و واحد enforce نمی‌شود، فیلتر ضعیف | رد |
| جدول جدا برای هر بخش | تایپ کامل هر فیلد | migration زیاد و انعطاف کم برای کلید جدید | رد |
| اتصال به Vehicle | مهاجرت ساده‌تر از JSON فعلی | تکرار برای هم‌تیپ‌ها و دور زدن TrimYear | رد |

## پیامدها

- **مثبت:** مشخصات برای UI/compare/filter قرارداد تایپ‌شده دارند؛ منبع و تأیید هر مقدار
  جداگانه قابل گزارش است؛ definitionهای null-only مثل `performance.power_kw` در
  کاتالوگ دیده می‌شوند ولی مقدار جعلی تولید نمی‌کنند (۲۱ definition، ۳۲۴ مقدار روی
  دادهٔ نمونه).
- **منفی:** منطق flatten/unit/type در سه جا تکرار منطقی دارد (parser در C#، sync در
  importer و CTE در migration) و باید هم‌خانواده بمانند؛ تست‌های integration هر سه
  مسیر را پوشش می‌دهند.
- **نیازمند اقدام:** B-03 برای آرایه‌ها (features/colors/options/packages)؛ B-04 برای
  label/ترجمهٔ definitionها؛ B-05 برای workflow تأیید و `NOT NULL` کردن
  `vehicles.trim_year_id`.

## معیار بازبینی

- اگر چندبازاری شدن واقعی (US/EU با مقادیر متفاوت برای همان TrimYear) در B-05 مطرح شود.
- اگر حجم مشخصات از EAV به جدول‌های بخشی مهاجرت را توجیه کند.
