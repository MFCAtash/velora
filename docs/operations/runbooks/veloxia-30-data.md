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

## ۳. `listings` / `pricing` / `media` — ماژول Commerce (کد آماده، DB اجرا نشده)
**ماژول Commerce اضافه شده** (`src/Modules/Commerce/Velora.Commerce.{Domain,Application,Contracts,Infrastructure,Api}`):

- **Domain:** `Listing` (aggregate، وضعیت Draft/Active/Paused/Archived، نوع Sale/Concept)، `ListingPrice`
  (Base/Market/Estimated-Landed/Final، source + date + verifier + FX + costs/variants JSON)، `ListingImage`
  (file/angle/source/license/verified)، `PriceBookEntry` (append-only).
- **Application:** `ListListings`, `GetListing`, `GetListingByVehicle`, `SetListingPrice`, `ApproveListing`,
  `PublishListing` + `ListPriceBook` + validatorها.
- **Infrastructure:** `CommerceDbContext` با schema `commerce`، migration `InitialCommerce`، `CommerceSeeder`
  (از `data/listings/veloxia-30.listings.json`، همه Draft، بدون قیمت ساختگی)، `DatabaseApplyPolicy` (marker
  `artifacts/db-apply.json`)، outbox در همان transaction.
- **Api:** `/api/v1/commerce/listings` (GET list/by-id/by-vehicle، POST price/approve/publish) و
  `/api/v1/commerce/price-book`. `publish` تا وقتی همه‌ی gateها سبز نشوند 409 می‌دهد.
- **مرزها (ADR-006):** Catalog هیچ VIN/قیمت/listing ندارد؛ قیمت و listing در Commerce/Pricing است.
- **اجرا (وقتی Docker/PG بالا آمد):** **اول Catalog** (مالک جدول‌های مشترک `infra`)، بعد Commerce:
```powershell
dotnet ef database update `
  --project src/Modules/Catalog/Velora.Catalog.Infrastructure `
  --startup-project src/Modules/Catalog/Velora.Catalog.Infrastructure

dotnet ef database update `
  --project src/Modules/Commerce/Velora.Commerce.Infrastructure `
  --startup-project src/Modules/Commerce/Velora.Commerce.Infrastructure
# سپس API در Development: migration + seed خودکار (Catalog سپس Commerce)
dotnet run --project src/Host/Velora.Api
```
- **verify:** `data/sql/veloxia-30-verify.sql` + `node tools/db/verify.mjs` + `GET /api/v1/commerce/listings`.

---

## ۴. بازبینی انسانی تصاویر + حل تعارض‌ها (اول انجام بده)
1. `docs/data/image-review.md` را باز کن (یا `data/media/raw/` را ببین). **۱۰۰ عکس اصلی.** مدل نمی‌تواند ببیند.
2. `data/media/review-template.csv` → `data/media/review.csv`. ستون‌ها: `file,originalName,carId,angle,quality,notes,source,license,verifiedBy`.
3. `carId` یکی از ۳۰ `vehicle_id`. angle: front/3q/hood/rear/interior/dash/wheel/detail. کیفیت.
4. یا تصاویر را **دوباره جداگانه بفرست** و بگو مال کدام خودرو است.
5. **نیازی به تأیید مجوز تجاری نیست** (طبق تو); منبع/حق‌نشر را در `license`/`source` بنویس. **تأیید مشخصات با کمک من.**
6. **تعارض‌ها:** `pnpm data:media:conflicts` را اجرا کن؛ `data/media/conflicts.resolution.json` را پر کن
   (`resolvedCarId`, `resolvedBy`, `resolvedAt`) و `pnpm data:media:resolve` بزن. هیچ re-map خودکار/سایلنت نداریم.
7. `pnpm data:media:sync` سپس `data/media/manifest.json` را `mappingStatus=mapped`, `carId`, `angle` می‌کند
   و تصاویر را در seed `vehicle.media` تزریق می‌کند. ≥۸ تصویر + ≥۱۶۰۰px توصیه.

---

## ۵. قیمت دقیق USD — از `price-input.csv`
1. `pnpm data:price:input` قالب/شیت کاری می‌سازد: `data/listings/price-input.csv` (۳۷ ردیف، ۶ خودرو چند-variant).
2. برای هر ردیف: `base_usd`, `market_usd`, `estimated_landed_usd`, هزینه‌ها (`tax/shipping/duty/delivery/registration`)،
   `fx_rate/from/to/date`, `price_source`, `price_updated_at`, `is_estimated`, `sellable`, `verified_by`.
3. اعتبارسنجی بدون تغییر فایل: `pnpm data:price:ingest -- --dry-run`؛ سپس `pnpm data:price:ingest`.
   ingest فقط با ردیف کامل و verifier، `price.verified=true` می‌کند؛ **هیچ‌وقت خودکار active نمی‌کند**.
4. `data/listings/price-book.json` append-only است؛ `final_price_usd` فقط از هزینه‌های داده‌شده مشتق می‌شود.
5. **فعلاً `base_price` مرجع از متن منبع، `verified=false`, `final_price_usd=null`, `status="draft"`.** Jaguar Type 00 مفهومی بدون قیمت/قابل‌فروش نیست.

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
pnpm data:readiness                         # gateها: spec/price/images/provenance/legal/database/imageConflicts
```
**تنها مسیر فعال‌سازی:** `node tools/vehicle-data/scripts/readiness.mjs --activate` پس از نوشتن `artifacts/db-apply.json`.
---

## ۷. چه چیزی الان آماده است (قابل‌تأیید)
`data/seed` (13/30/30, schema-valid)، `data/listings/...draft` (۳۰ listing، ۱ concept)، `data/media/raw` 100 +
`manifest` (۸۴ mapped، ۱۶ conflict)، `data/readiness.json` (ready=0، blocked=29، concept=1)،
`data/legal/approvals.json` (همه false)، `CatalogSeeder` 13 brands، ماژول Commerce + migration `InitialCommerce`،
وب marketplace با MSW fixture، `compose`، `initdb`، `tools/db`، `data/sql`.
`dotnet build` 0/0 + Unit 85 + Architecture 8 + web build/lint/size OK. **هیچ‌یک روی DB واقعی اجرا نشد؛ verifiedVehicles=0.**
