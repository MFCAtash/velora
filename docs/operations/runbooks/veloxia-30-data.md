# Runbook — VELOXIA-30 data into a real database

صادقانه: **این محیط نمی‌تواند این مراحل را اجرا کند**، چون **Docker daemon خراب** است
(`npipe:////./pipe/dockerDesktopLinuxEngine` not found)، **WSL نصب نیست** (`wsl --status` fails)،
**PostgreSQL روی PATH نیست**، و **DB runtime تأیید نشده**. در این‌جا همه‌ی قطعات آماده و دستورهای دقیق
برای **اجرای کامل توسط تو** نوشته شده؛ **هیچ‌یک اجرا/تأیید نشده** و `verifiedVehicles=0`.

داده‌ی VELOXIA-30 از قبل آماده و `pnpm data:*` سبز است. **ADR-006: Catalog بدون VIN/قیمت/Listing**؛
قیمت/listing مالکش **Pricing/Inventory/Commerce** است. listingها **draft** + `price.verified=false`.
**مدل نمی‌تواند تصویر ببیند**؛ نگاشت عکس `unmapped` و نیاز به بازبینی انسانی دارد (`docs/data/image-review.md`).
**نیازی به تأیید مجوز تجاری نیست** (طبق درخواست)؛ **تأیید مشخصات با کمک من**؛ **قیمت دقیق USD را تو می‌دهی**.

---

## ۰. بهترین ایده/پیشنهاد (ترتیب پیشنهادی)
1. **Docker daemon را اول درست کن** (§۱). تا `docker info` سبز نشود، هیچ‌چیز بعدی اجرا نمی‌شود.
2. **DB را با locale غیر-C + extensions + schema ماژولی bootstrap کن** (`docker/initdb`). **CTYPE غیر-C** برای pg_trgm فارسی.
3. **migrationها → runtime seed → listings/pricing/media → verify.** expand/contract + backup قبل + `migrations/no-downtime`.
4. **عکس‌ها:** اول **بازبینی انسانی** (§۴)، سپس mapping، سپس media. 
5. **قیمت دقیق USD:** پرسش‌محور از تو (§۵)، سپس `price.verified=true`, `final_price_usd`, `status="active"`.
6. **امنیت/مالکیت:** Secret Manager (no-secret)، least privilege، `ALLOWED_HOSTS`, no-PII، `StartupConfigurationGuard`.
7. **backup قبل از migration** + restore drill (`tools/db/*`, `runbooks/database-restore.md`).

---

## ۱. Docker daemon recovery (Windows) — چون الان `docker ps` 500/not found
1. **Docker Desktop را کامل Restart کن:** Quit از tray → باز کن. اگر `com.docker.backend`/`Docker Desktop` هست اما pipe نیست، دوباره.
2. **پروسه‌های یتیم را ببند:** `Stop-Process -Name 'Docker Desktop','com.docker.backend' -Force -ErrorAction SilentlyContinue`.
3. **سرویس را بررسی کن:** `Get-Service com.docker.service`؛ اگر نبود، Docker Desktop service را repair/reinstall کن.
4. **WSL2 backend:** `wsl --install` (نیاز به restart)؛ `wsl --update`; `wsl -l -v`; Docker Desktop → Settings → Resources → WSL integration.
   > الان `wsl --status` fails و `wsl.exe` نصب نیست → **WSL باید نصب شود**. 
5. **Context:** `docker context ls`; `docker context use desktop-linux` (یا default).
6. **فایل کنفیگ خراب:** `%USERPROFILE%\.docker\config.json`, `%APPDATA%\Docker\settings.json`. backup + reset.
7. **Credentials:** `credsStore` خطا → `docker-credential-wincred` یا `none`.
8. **مجوز نام‌لولایپایپ:** pipe `\\.\pipe\dockerDesktopLinuxEngine`؛ admin؛ Docker Desktop → Reset to factory اگر لازم.
9. **Verify:** `docker info` (Server section + OSType=linux), `docker ps`, `docker version`, `docker compose version`. **تا این‌ها سبز نشوند، ادامه نده.**

> **بدون Docker daemon:** می‌توانی PostgreSQL را **جدا** روی یک ماشین/PG موجود روشن کنی و
> `ConnectionStrings__Catalog` را به آن بدهی (همان ادامه). PG با **`C.UTF-8` + non-C + extensions**. (فعلاً روی PATH نیست.)

---

## ۲. راه‌اندازی DB + migration + runtime seed
```powershell
# (از ریشه‌ی مخزن VELORA)
docker compose up -d db cache
docker compose ps                     # db + cache healthy

# backup قبل از migration (توصیه)
$env:VELORA_DB_URL='Host=localhost;Port=5432;Database=velora;Username=velora;Password=velora_dev'
node tools/db/backup.mjs --out backups

# EF migrations (Catalog + Identity + shared infra)
dotnet ef database update `
  --project src/Modules/Catalog/Velora.Catalog.Infrastructure `
  --startup-project src/Modules/Catalog/Velora.Catalog.Infrastructure
# (+ Identity وقتی EF identity آمد; shared infra `infra`)

# idempotent SQL برای DBA (بدون اجرا) — تولید و بازبینی قبل از apply
dotnet ef migrations script --idempotent `
  --project src/Modules/Catalog/Velora.Catalog.Infrastructure `
  --startup-project src/Modules/Catalog/Velora.Catalog.Infrastructure `
  --output artifacts/catalog.sql
```

### runtime seed
- **VELOXIA-30 dataset** (تأییدشده توسط pipeline):
```powershell
pnpm data:validate && pnpm data:normalize && pnpm data:build
```
- **Catalog brands** خودکار seed در Development از `CatalogSeeder` (**۱۳ برند VELOXIA**؛ runtime اجرا نشد).
  سپس API را بالا بیاور: `dotnet run --project src/Host/Velora.Api`.
- یا **SQL seed** با `psql`/`docker compose exec -T db psql ...` (به generated `dist` + `data/seed` نگاه کن؛ no-secret).
- `data/listings/veloxia-30.listings.json` listingهای **draft**؛ بعد از verify + price تبدیل به `active`.

---

## ۳. `listings` / `pricing` / `media` migration — طبق ADR-006/015/013
**الان Catalog EF فقط `brands` + shared `infra.outbox_messages`/`infra.inbox_messages`.** هیچ `listings`/`pricing`/
`media` migration در کد **نیست و اجرا نشده**. تصمیم معماری + SQL verify آماده است. برای اجرای کامل:

- **Catalog (`catalog.*`):** vehicle_model, generation, trim, spec, feature, provenance, media-ref. **no VIN/price/listing.**
- **Inventory (`inventory.*`) — ADR-015:** `vehicle_listing`, `inventory_unit`, `location`, `stock_movement`, `reservation`
  + **unique partial + capacity + concurrency + no-double + soft/hard + TTL + expiry + snapshot** + `Idempotency-Key`.
- **Pricing (`commerce.*`/`inventory.*`):** `price_book`, `price_entry`, **base/market/estimated-landed**, `currency=USD`,
  **FX + snapshot + tax** + history + approval + two-person + audit + **no price w/o currency + label** + `is_estimated`.
- **Media (`media.*` + MinIO/S3 + CDN):** `media`, `media_variant`, `car_id`, `angle`, `source`, `license`,
  `license_expires_at`, **no-leak + CSP + no raw HEX**; `mappingStatus`. 
- **Commerce (`commerce.*`):** Order/PurchaseRequest/Quotation/Saga/Payment (ADR-007).
- هر migration **ADR + migration no-downtime + expand/contract + backup + rollback + verify** (`docs/engineering/migrations.md`).
- **verify:** `data/sql/veloxia-30-verify.sql` + `node tools/db/verify.mjs`. (Catalog no price/listing!)

---

## ۴. بازبینی انسانی تصاویر (اول انجام بده)
1. `docs/data/image-review.md` را باز کن (یا `data/media/raw/` را ببین). **۱۰۰ عکس اصلی.** مدل نمی‌تواند ببیند.
2. `data/media/review-template.csv` → `data/media/review.csv`. ستون‌ها: `file,originalName,carId,angle,quality,notes,source,license,verifiedBy`.
3. `carId` یکی از ۳۰ `vehicle_id`. angle: front/3q/hood/rear/interior/dash/wheel/detail. کیفیت. 
4. یا تصاویر را **دوباره جداگانه بفرست** و بگو مال کدام خودرو است. 
5. **نیازی به تأیید مجوز تجاری نیست** (طبق تو); منبع/حق‌نشر را در `license`/`source` بنویس. **تأیید مشخصات با کمک من.**
6. سپس `data/media/manifest.json` را `mappingStatus=mapped`, `carId`, `angle`، و media `migration` را اجرا کن. ≥۸ تصویر + ≥۱۶۰۰px توصیه.

---

## ۵. قیمت دقیق USD — پرسش‌محور (تو می‌دهی، من می‌پرسم)
- من **به‌طور پرسش‌محور** برای هر خودرو **قیمت دقیق دلاری** می‌پرسم (Base / Market / Estimated-Landed / مالیات/تحویل/هزینه‌ها).
- تو عدد دقیق **USD** می‌دهی؛ سپس `price.verified=true`, `final_price_usd`, `market_price`, `estimated_landed_price`,
  `price_source`, `price_updated_at`, `is_estimated`, `listing.status="active"`. 
- **فعلاً `base_price` مرجع از متن منبع، `verified=false`, `final_price_usd=null`, `status="draft"`.** Jaguar Type 00 مفهومی بدون قیمت/قابل‌فروش نیست.

---

## ۶. verify (پس از اجرا)
```powershell
docker compose ps
docker compose logs db
curl -fsS http://localhost:5080/health/live
curl -fsS http://localhost:5080/health/ready
psql ... -f data/sql/veloxia-30-verify.sql
node tools/db/verify.mjs
dotnet test tests/Velora.IntegrationTests   # با VELORA_TEST_DB
```
---

## ۷. چه چیزی الان آماده است (قابل‌تأیید)
`data/seed` (13/30/30, schema-valid), `data/listings/...draft`, `data/media/raw` 100 + `manifest`, `data/media/review-template.csv`,
`docs/data/image-review.md`, `docs/data/veloxia-30.md`, `CatalogSeeder` 13 brands, `compose`, `initdb`, migrations, `tools/db`, `data/sql`. 
`dotnet build` 0/0 + tests. **هیچ‌یک روی DB واقعی اجرا نشد.**
