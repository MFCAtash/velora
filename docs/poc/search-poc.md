# PoC جستجو — برنامه‌ی اجرایی

- **هدف:** انتخاب موتور جستجوی MVP بر اساس داده‌ی واقعی و معیار عددی (ADR-005).
- **مدت:** ۵ روز کاری.
- **مالک:** تیم داده + بک‌اند.
- **خروجی:** گزارش `docs/poc/results/search-poc-report.md` + تصمیم ADR-005.

## ۱) مجموعه‌داده

| مجموعه | حجم | منبع |
|---|---|---|
| برند/مدل/نسل/تیپ/سال | ۳ تا ۵ برند × ۸ تا ۱۰ مدل | داده‌ی تأییدشده‌ی محصول |
| مشخصات فنی | ≥ ۵۰۰ ردیف Specification | داده‌ی محصول + تکمیل دستی |
| Listing نمونه | ۵٬۰۰۰ | تولید مصنوعی از کاتالوگ واقعی |
| اسناد مقیاس | ۱٬۰۰۰٬۰۰۰ | تولید مصنوعی برای آزمون p95 |

قواعد داده: نام‌های فارسی و انگلیسی، نیم‌فاصله، «ی/ي» و «ک/ك» هر دو، چند غلط املایی
عمدی، و حداقل ۲۰٪ رکورد بدون تصویر.

## ۲) نرمال‌سازی فارسی (مشترک بین گزینه‌ها)

در پیاده‌سازی تولید، نرمال‌سازی **در لایه‌ی Application** انجام می‌شود
([`SearchTextNormalizer`](../../src/Modules/Catalog/Velora.Catalog.Application/Vehicles/SearchTextNormalizer.cs)):
NFKC، «ی/ي» و «ک/ك»، حذف اعراب، ZWNJ/ZWJ → فاصله، و نگاشت ارقام فارسی/عربی به ASCII. متن
نرمال‌شده در ستون `search_text` مدل خواندن ذخیره می‌شود و دیتابیس فقط
`to_tsvector('simple', search_text)` را اجرا می‌کند؛ بنابراین تابع PL/pgSQL جداگانه‌ای لازم نیست.

نکات کلیدی:

- نیم‌فاصله (ZWNJ) به فاصله تبدیل می‌شود تا «بی‌ام‌و» و «بی ام و» یکسان شوند.
- اعراب (harakat) حذف می‌شوند.
- مترادف برند در دیکشنری کوچک [`VehicleSearchVocabulary`](../../src/Modules/Catalog/Velora.Catalog.Application/Vehicles/VehicleSearchVocabulary.cs)
  نگه‌داری و در کوئری‌ساز به `token:*` گسترش داده می‌شود (BMW ↔ بی‌ام‌و ↔ ب ام و ↔ بنز…).
- **لوکیل حیاتی:** برای trigram فارسی، دیتابیس باید UTF-8 با `LC_CTYPE` غیر-C باشد؛ روی
  `LC_CTYPE=C` FTS فارسی کار می‌کند اما `similarity` فارسی = ۰ می‌شود (هارنس این را با یک
  assert صریح تشخیص می‌دهد و متوقف می‌شود).

> تابع SQL تجربی `velora_normalize` و فایل‌های اسباب‌بازی قبلی (`poc/search/`) حذف شدند؛
> پروژه اکنون هارنس `tools/search-poc` را دارد.

## ۳) گزینه‌های مقایسه

### گزینه A — PostgreSQL FTS + pg_trgm

مدل خواندن `catalog.vehicle_search_documents` (ADR-032) متن نرمال‌شده را نگه می‌دارد و همان
ایندکس‌های expression که مهاجرت تولید می‌سازد، در PoC بازتولید می‌شوند:

```sql
CREATE INDEX ix_documents_text_trgm
  ON catalog.vehicle_search_documents USING GIN (search_text gin_trgm_ops);
CREATE INDEX ix_documents_text_fts
  ON catalog.vehicle_search_documents USING GIN (to_tsvector('simple', search_text));
```

کوئری ترکیبی (همان `VehicleSearchSql`):

```sql
to_tsvector('simple', search_text) @@ to_tsquery('simple', :tsquery)   -- FTS + پیشوند + اصلاح یک‌ویرایشی
OR search_text LIKE '%' || :normalized || '%' ESCAPE '\'               -- escape hatch زیررشته
OR :normalized <% search_text                                            -- فقط تک‌توکن: trigram
ORDER BY ts_rank_cd(...) DESC, word_similarity(:normalized, search_text) DESC, model_year DESC
```

`word_similarity` فقط برای کوئری‌های **تک‌توکن** به WHERE اضافه می‌شود (برای چندتوکن باعث
تطابق اشتباه خواهر-برندها می‌شود) اما در ORDER BY همیشه به‌عنوان سیگنال رتبه‌بندی حاضر است.

### گزینه B — Meilisearch

- ایندکس `documents` با `searchableAttributes` و `filterableAttributes` (brand, model, year, price).
- استفاده از `typoTolerance` و `synonyms` بومی.
- همگام‌سازی با Outbox Consumer.

### گزینه C — OpenSearch

- فقط اگر نیاز به Analytics سنگین یا مقیاس چند میلیونی هم‌زمان وجود داشته باشد.

## ۴) مجموعه‌ی کوئری و معیار

مجموعه‌ی ۳۰ کوئری در [`tools/search-poc/queries.json`](../../tools/search-poc/queries.json) نگه‌داری
می‌شود (کدگذاری‌شده، بدون متن سخت در کد). هر ردیف شامل `raw`، `normalized`، `tsquery` و `expected`
است؛ تست واحد `SearchQueryVocabularyDriftTests` تضمین می‌کند `tsquery` دقیقاً همان چیزی است که
`VehicleSearchQuery` تولید می‌کند تا مجموعه با کد از ریل خارج نشود.

نمونه (از ۳۰ مورد): تطابق دقیق (`BMW M5`)، برند فارسی/انگلیسی، «بی‌ام‌و» با نیم‌فاصله، «بي ام و»
با «ي» عربی، غلط املایی یک‌حرفی (`بیع ام و`، `BNW M5`)، رقم فارسی (`m۵`، `۲۰۲۶`)، مترادف
(«بنز»، «رویس»)، مدل/شماره (`911`، `SU7 Ultra`)، سوخت (`Electric`) و کوئری+فیلتر (`BMW`+SUV).

معیارها (ADR-005):

- Precision@10 ≥ ۰.۸ (روی ۲۹ خودروی واقعی کاتالوگ)
- Recall@20 ≥ ۰.۹
- «بی ام و» / «BMW» / «ب ام و» → مجموعه‌ی نتیجه‌ی یکسان
- غلط املایی یک‌حرفی → بازیابی در Top-5
- p95 پاسخ ≤ ۱۵۰ms روی ۱M سند
- تأخیر همگام‌سازی رویداد → ایندکس ≤ ۵s (p95)

## ۵) روش اندازه‌گیری (پیاده‌سازی‌شده)

این PoC با ابزار [`tools/search-poc/run-poc.mjs`](../../tools/search-poc/run-poc.mjs) روی نسخه‌ی
portable همان PostgreSQL تولید اجرا می‌شود؛ به Docker/Compose نیازی نیست. اسکریپت `psql` را با
`PGCLIENTENCODING=UTF8` اجرا و خروجی را از فایل می‌خواند تا متن فارسی روی کنسول ویندوز خراب نشود.

```powershell
$env:VELORA_POC_PSQL = 'F:\pg\pgsql\bin\psql.exe'
$env:VELORA_POC_DB   = 'Host=127.0.0.1;Port=55432;Database=velora;Username=velora;Password=velora_dev'
pnpm search:poc:test                       # تست‌های واحد ابزار (percentile / evaluate / SQL)
pnpm search:poc                            # schema + seed + quality + latency + sync
pnpm search:poc:gate                       # همان اجرا با کد خروج غیرصفر در صورت شکست آستانه‌ها
```

سه سنجه، سه مجموعه‌ی مستقل:

1. **کیفیت (curated):** کپی دقیق `catalog.vehicle_search_documents` (۲۹ سند واقعی)؛
   Precision@10 / Recall@20 و دو معیار «مجموعه‌ی یکسان» و «بازیابی در Top-5».
2. **تأخیر (scale):** جدول مصنوعی ۱٬۰۰۰٬۰۰۰ سندی با همان ایندکس‌های تولید
   (`GIN (search_text gin_trgm_ops)` و `GIN (to_tsvector('simple', search_text))`)؛
   p50/p95/p99 از `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)` و کلید `Execution Time` خوانده
   می‌شود. برای هر کوئری، جفت واقعی endpoint (COUNT + صفحه) اندازه‌گیری می‌شود.
3. **همگام‌سازی (sync):** درج خودرو + سند read model (همان SQL `VehicleSearchIndexWriter`) و سپس
   پیمایش فوری همان تراکنش/اتصال برای اثبات دیده‌شدن؛ چون مدل خواندن هم‌زمان (synchronous) در
   `SaveChangesAsync` نوشته می‌شود، این بدترین حالت «رویداد → قابل‌جستجو» است. زمان ساخت انبوه
   (bulk build) هم به‌عنوان معیار بازسازی کامل ایندکس گزارش می‌شود.

خروجی خام در `docs/poc/results/search-quality-raw.json` و
`docs/poc/results/search-scale-raw.json` ذخیره می‌شود و گزارش انسانی از همان اعداد ساخته می‌شود.

> PoC اسباب‌بازی قبلی در `poc/search/*.sql` (۲۰۰۰ ردیف، ۴ کوئری) کنار گذاشته شد؛ این هارنس جای آن را
> می‌گیرد.

## ۶) معیار تصمیم

| نتیجه | تصمیم |
|---|---|
| گزینه A همه‌ی آستانه‌ها را پاس کرد | PostgreSQL FTS برای MVP؛ بازبینی در C3 |
| A در کیفیت/عملکرد ناکافی بود، B پاس کرد | Meilisearch + Outbox Consumer |
| نیاز به Analytics/مقیاس بالاتر | OpenSearch |

تصمیم نهایی در ADR-005 با پیوست گزارش عددی ثبت می‌شود.
