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

```sql
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS unaccent;

CREATE OR REPLACE FUNCTION velora_normalize(input text)
RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT regexp_replace(
           translate(
             lower(public.unaccent(coalesce(input, ''))),
             'يكىۀةأإآؤئ',
             'یکیههههههه'
           ),
           '[' || chr(8204) || chr(8207) || chr(8206) || ']+', ' ', 'g'
         );
$$;

-- فایل کامل: poc/search/velora_normalize.sql
-- نکته‌ی لوکیل: برای trigram فارسی، DB باید UTF-8 + CTYPE غیر-C باشد
-- (مثلاً LC_CTYPE='C.UTF-8' یا 'Persian_Iran.UTF8'). روی LC_CTYPE=C، FTS فارسی کار می‌کند
-- اما pg_trgm برای متن فارسی similarity=0 می‌دهد.
```

نکات:

- نیم‌فاصله (ZWNJ) به فاصله تبدیل می‌شود تا «بی‌ام‌و» و «بی ام و» یکسان شوند.
- اعراب با `unaccent` حذف می‌شوند.
- برای «ب ام و» یک دیکشنری مترادف کوچک لازم است (BMW ↔ بی‌ام‌و ↔ ب ام و).

## ۳) گزینه‌های مقایسه

### گزینه A — PostgreSQL FTS + pg_trgm

```sql
ALTER TABLE search.documents
  ADD COLUMN search_vector tsvector
  GENERATED ALWAYS AS (
    to_tsvector('simple', velora_normalize(title || ' ' || coalesce(subtitle, '')))
  ) STORED;

CREATE INDEX ix_search_documents_vector ON search.documents USING gin (search_vector);
CREATE INDEX ix_search_documents_trgm ON search.documents USING gin (title gin_trgm_ops);
```

کوئری ترکیبی: FTS برای تطابق دقیق کلمه + `similarity()` برای تحمل غلط املایی.

### گزینه B — Meilisearch

- ایندکس `documents` با `searchableAttributes` و `filterableAttributes` (brand, model, year, price).
- استفاده از `typoTolerance` و `synonyms` بومی.
- همگام‌سازی با Outbox Consumer.

### گزینه C — OpenSearch

- فقط اگر نیاز به Analytics سنگین یا مقیاس چند میلیونی هم‌زمان وجود داشته باشد.

## ۴) مجموعه‌ی کوئری و معیار

۳۰ کوئری از مکالمه‌ی واقعی فروش (مثال):

| # | کوئری | انتظار |
|---|---|---|
| ۱ | `BMW M5` | مدل M5 در Top-3 |
| ۲ | `بی ام و ام ۵` | همان نتیجه |
| ۳ | `ب ام و m5 2026` | همان نتیجه |
| ۴ | `بیع ام و` (غلط املایی) | همان نتیجه در Top-5 |
| ۵ | `خودرو سفید زیر ۵۰۰ میلیون` | فیلتر رنگ + قیمت |
| ۶ | `شاسی بلند آلمانی` | برندهای آلمانی SUV |

معیارها:

- Precision@10 ≥ ۰.۸
- Recall@20 ≥ ۰.۹
- p95 پاسخ ≤ ۱۵۰ms روی ۱M سند
- تأخیر همگام‌سازی رویداد → ایندکس ≤ ۵s (p95)
- پشتیبانی از Facet و Autocomplete بدون تغییر Application

## ۵) روش اندازه‌گیری

```powershell
# 1) بالا آوردن دیتابیس
docker compose up -d db

# 2) بارگذاری نرمال‌سازی + داده‌ی مصنوعی (scale در seed-search.sql)
docker compose exec -T db psql -U velora -d velora -f /poc/search/velora_normalize.sql
docker compose exec -T db psql -U velora -d velora -f /poc/search/seed-search.sql

# 3) اجرای کوئری‌ها و ثبت زمان/نتیجه
docker compose exec -T db psql -U velora -d velora -f /poc/search/run-queries.sql

# 4) محاسبه‌ی Precision/Recall با اسکریپت
node tools/search-poc/evaluate.mjs --results docs/poc/results/search-raw.json
```

`EXPLAIN (ANALYZE, BUFFERS)` برای هر کوئری ذخیره می‌شود تا Regression عملکردی قابل‌ردیابی باشد.

## ۶) معیار تصمیم

| نتیجه | تصمیم |
|---|---|
| گزینه A همه‌ی آستانه‌ها را پاس کرد | PostgreSQL FTS برای MVP؛ بازبینی در C3 |
| A در کیفیت/عملکرد ناکافی بود، B پاس کرد | Meilisearch + Outbox Consumer |
| نیاز به Analytics/مقیاس بالاتر | OpenSearch |

تصمیم نهایی در ADR-005 با پیوست گزارش عددی ثبت می‌شود.
