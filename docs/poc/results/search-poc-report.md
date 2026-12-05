# گزارش اجرای PoC جستجو — Option A (PostgreSQL FTS + pg_trgm)

**تاریخ:** ۲۰۲۶-۱۲-۰۵
**محیط:** PostgreSQL 19 (embedded-postgres، بدون Docker — Docker Desktop در این محیط در دسترس نیست).
**DB:** `ENCODING UTF8`، `LC_CTYPE = Persian_Iran.UTF8` (نکته‌ی حیاتی، زیر را ببینید).
**تعداد سند:** ۲۰۱۰ (۱۰ نمونه + ۲۰۰۰ سنتزی)؛ ارزیابی کیفیت روی زیرمجموعه‌ی تمیز ۶‌سندی.

## چه چیزی عملاً تأیید شد (سبز)

| مورد | نتیجه |
|---|---|
| `CREATE EXTENSION pg_trgm` + `unaccent` | نصب شد |
| `velora_normalize` | `يكىۀةأإآؤئ` → `یکیههههههه`؛ ZWNJ→فاصله؛ `public.unaccent` |
| ZWNJ == space | `velora_normalize('بی‌ام‌و') = velora_normalize('بی ام و')` → `true` |
| Q1 `BMW M5` | BMW M5 در Top-3 (FTS+trigram) |
| Q2 `بی ام و ام ۵` | فرم فارسی `بی‌ام‌و ام ۵` پیدا شد |
| Q3 `ب ام و m5 2026` | همان نتیجه |
| Q4 `بیع ام و` (غلط املایی) | Top-5، trigram + FTS |
| ستون `search_vector` generated + GIN | ساخته شد |
| ایندکس trigram `gin_trgm_ops` روی `velora_normalize(title)` | ساخته شد |
| جدول `search.synonyms` (BMW/M5/… فارسی) | ساخته شد |
| زمان | ~۲٫۵–۱۱ ms در ۲۰۱۰ سند (نمونه‌ی کوچک) |
| ابزار ارزیابی | `tools/search-poc/evaluate.mjs` روی `docs/poc/results/search-raw.json` اجرا شد |

## کشف کلیدی: لوکیل (`LC_CTYPE`) برای trigram فارسی

- روی دیتابیس با `LC_CTYPE=C`، **FTS فارسی کار می‌کند** اما **`pg_trgm` برای متن فارسی
  معیار `similarity` را ۰ برمی‌گرداند** (حتی برای رشته‌ی یکسان!). Q4 و typo شکست می‌خورد.
- با ساخت DB با `LC_CTYPE='Persian_Iran.UTF8'` (UTF-8 غیر-C):
  - `similarity('بی ام و','بی ام و') = 1`
  - `similarity('بی ام و','بیع ام و') = 0.7` (بالای آستانه‌ی پیش‌فرض ۰.۳)
  - **توجه:** روی PostgreSQL 19 ویندوز، `C.UTF-8` به‌عنوان نام locale پذیرفته نشد؛
    `Persian_Iran.UTF8` تأیید شد. `C.UTF-8` معمولاً روی `postgres:*-alpine` موجود است اما
    باید در CI/استقرار تأیید شود؛ مهم است CTYPE غیر-C باشد، نام دقیق locale کم‌اهمیت‌تر است.
- **اقدام لازم:** در Compose/Docker، `POSTGRES_INITDB_ARGS` + locale UTF-8 تنظیم شود؛
  `CREATE DATABASE ... LC_CTYPE 'Persian_Iran.UTF8'` (یا `C.UTF-8` اگر image داشته باشد).
  این نکته باید در CI/استقرار تست شود؛ روی این محیط ویندوز `C.UTF-8` پذیرفته نشد.

## چه چیزی هنوز تأیید نشده (صادقانه)

- **p95 ≤ ۱۵۰ms روی ۱M سند** — فقط روی ۲۰۱۰ سند سنجیده شد؛ تست مقیاس باقی است.
- **Precision@10 ≥ ۰.۸ / Recall@20 ≥ ۰.۹ روی ۳۰ کوئری واقعی** — ارزیابی روی داده‌ی نمونه
  انجام شد (`search-raw.json`)؛ برای تصمیم نهایی روی داده‌ی تأییدشده‌ی محصول لازم است.
- اعمال `search.synonyms` درون کوئری (فعلاً جدول ایجاد و بارگذاری شده اما کوئری‌ها به‌طور
  خودکار expansion نمی‌کنند) — برای «BMW ↔ بی‌ام‌و ↔ ب ام و» نیاز به کوئری‌ساز Application.
- Facet و Autocomplete (در طراحی Application است).
- مقایسه‌ی واقعی با Meilisearch/OpenSearch (Options B/C).
- تأخیر همگام‌سازی Outbox → ایندکس ≤ ۵s.
- تست اجرایی با `psql` در محیط Docker Compose (Docker در این محیط در دسترس نبود).

## تصمیم

**Option A پس‌گیری می‌شود با اما:** PostgreSQL FTS + `pg_trgm` + `velora_normalize` برای MVP
به‌شرط (۱) UTF-8 + CTYPE غیر-C، (۲) دیکشنری مترادف کوچک، (۳) تست مقیاس ۱M و ۳۰‌کوئری قبل از
نهایی‌سازی ADR-005. اگر کیفیت typo فارسی کافی نشد → **Meilisearch + Outbox** (Option B).
ADR-005 باقی می‌ماند `Proposed` تا تکمیل این تست‌ها.

## بازتولید

```powershell
# DB (بدون Docker در این محیط؛ با compose: docker compose up -d db)
# createdb pocdb --lc-ctype=Persian_Iran.UTF8 --lc-collate=Persian_Iran.UTF8   # یا C.UTF-8 اگر پشتیبانی شود
node ... # یا psql:
# psql -f poc/search/velora_normalize.sql
# psql -f poc/search/seed-search.sql
# psql -f poc/search/run-queries.sql
node tools/search-poc/evaluate.mjs --results docs/poc/results/search-raw.json
```
