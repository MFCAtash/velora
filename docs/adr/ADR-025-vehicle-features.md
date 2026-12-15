# ADR-025 — Featureهای تایپ‌شدهٔ TrimYear با دسته‌بندی چندتگی

- **وضعیت:** پذیرفته‌شده و **پیاده‌سازی‌شده (B-03)**
- **تاریخ:** ۲۰۲۶-۱۲-۱۵
- **تصمیم‌گیرنده:** تیم معماری

## زمینه

آرایه‌های `features` / `options` / `packages` خودرو در `SpecsJson` خام بودند و در seed
فعلی هم خالی بودند، در حالی که متن واقعی آن‌ها در `data/specs/*/raw` برای ۲۵ خودرو از
۲۹ خودرو موجود بود (۵۳۰ ورودی، حدود ۲۷۹ متن یکتای feature). بدون مدل تایپ‌شده:

- تجهیزات هر تیپ فقط به‌صورت رشته‌های آزاد در JSON دیده می‌شدند؛ فیلتر و مقایسهٔ
  «کدام خودروها X را دارند» ممکن نبود.
- دسته‌بندی چندبعدی (مثلاً یک feature هم‌زمان comfort و seats) وجود نداشت.
- provenance در سطح ادعای «این تیپ این تجهیز را دارد» ثبت نمی‌شد.

## تصمیم

- **سه آرایه، یک سیستم:** `features` → `Standard`، `options` → `Option`،
  `packages` → `Package` روی یک vocabulary مشترک (`feature_definitions` با `code` =
  slug متن canonical و `name` انگلیسی). رنگ‌ها (`colors`) خارج از B-03 می‌مانند چون
  در دادهٔ فعلی همهٔ آن‌ها خالی‌اند.
- **اتصال به TrimYear:** `trim_year_features` با یکتایی
  `(trim_year_id, feature_definition_id, kind)` — هم‌گام با مشخصات B-02. یک feature
  می‌تواند در یک تیپ standard و در تیپ دیگر option باشد؛ حتی در همان تیپ می‌تواند
  هم option و هم package باشد (در دادهٔ واقعی «M Driver's Package» در هر دو هست).
- **دسته‌بندی چندتگی:** جدول بستهٔ `feature_categories` (۱۷ دسته شامل `general`)
  + اتصال چندبه‌چند `feature_definition_categories`. انتساب با قواعد کلیدواژه‌ای
  قطعی روی متن اصلی در C# (`FeatureCategoryRules`) و آینهٔ SQL آن در migration؛
  متن بدون قاعده `general` می‌گیرد.
- **provenance ردیفی:** هر assignment مثل B-02 `source_name` / `source_url` /
  `verification_status` / `verified_at` دارد با همان CHECK دیتابیس.
- **منبع داده:** آرایه‌های seed از `data/specs/*/raw` داخل
  `data/seed/vehicles.sample.json` merge شدند (۲۵ خودرو؛ چهار خودروی بدون فایل
  specs خالی می‌مانند). Importer از همان SpecsJson sync می‌کند: definitionها
  slugify و idempotent ساخته می‌شوند، category linkها reconcile و assignmentها
  upsert + prune می‌شوند.
- **بک‌فیل migration:** `AddVehicleFeatures` دسته‌ها را seed و definition/assignment/
  linkها را از آرایه‌های JSONB موجود با همان slugify و قواعد کلیدواژه می‌سازد.
- **سطح API:** endpoint جدا `GET /catalog/vehicles/{id}/features` (لیست تخت مرتب بر
  اساس kind و نام، با codes دسته‌ها)؛ `VehicleDetailDto.Specs` خام حفظ می‌شود.

## گزینه‌های بررسی‌شده

| گزینه | مزیت | هزینه/ریسک | نتیجه |
|---|---|---|---|
| سیستم واحد سه‌کینَده روی TrimYear | یک vocabulary، kind در assignment، هم‌خانواده با B-02 | قواعد کلیدواژه در C# و SQL تکرار می‌شوند | **پذیرش** |
| فقط features | دامنه کوچک‌تر | options/packages در JSON خام می‌مانند | رد |
| دستهٔ یگانه برای هر feature | ساده‌تر | چندبعدی نیست؛ اولین قاعده برنده و بقیه گم می‌شوند | رد |
| خواندن مستقیم data/specs در runtime | بدون تغییر seed | نقض قرارداد seed و دو ورودی نگه‌داری | رد |

## پیامدها

- **مثبت:** تجهیزات هر تیپ برای compare/filter/UI قرارداد تایپ‌شده دارند؛ روی دادهٔ
  نمونه ۳۱۳ definition، ۵۳۰ assignment و ۳۵۳ category link ساخته شد و هیچ
  definitionای بی‌دسته نماند.
- **منفی:** classifier کلیدواژه‌ای heuristic است (مثلاً steering wheel هم chassis
  می‌گیرد هم interior)؛ با دستهٔ `general` و بازبینی دستی در B-05 قابل اصلاح است.
  قواعد C# و SQL باید هم‌گام بمانند.
- **نیازمند اقدام:** B-04 ترجمهٔ nameهای definition/category؛ B-05 گردش تأیید
  assignmentها؛ مدل رنگ در صورت رسیدن دادهٔ واقعی رنگ.

## معیار بازبینی

- اگر curation دستی دسته‌ها در پنل ادمین (B-05+) جای قواعد کلیدواژه‌ای را بگیرد.
- اگر دادهٔ واقعی چندبازاری برای تجهیزات (market-specific standard/option) لازم شود.
