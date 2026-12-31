# استراتژی Migration بدون Downtime (G1)

## قواعد
1. **Expansion → Backfill → Contraction** در سه deploy جدا:
   - Expand: ستون/جدول/ایندکس جدید (nullable یا default) بدون تغییر رفتار.
   - Backfill: پرکردن داده به‌صورت batch/idempotent (نه یک `UPDATE` بزرگ).
   - Contract: حذف ستون/مسیر قدیمی بعد از تأیید (deploy بعدی).
2. هیچ migrationی در مسیر `dotnet run` production اجرا نمی‌شود؛ فقط step جداگانه‌ی deploy.
3. `Down` هر migration باید قابل اجرا باشد؛ برای تغییرات حذفی، `Down` صرفاً داده را برنمی‌گرداند
   مگر با بکاپ — پس قبل از contract بکاپ/restore drill الزامی است.
4. ایندکس‌های بزرگ با `CREATE INDEX CONCURRENTLY` (خارج از transaction) ساخته می‌شوند؛ EF برای
   این مورد migration دستی + `suppressTransaction` لازم دارد.
5. `NOT NULL` فقط بعد از backfill کامل و با `CHECK` معتبرسازی می‌شود.
6. هیچ migrationی به schema ماژول دیگر دست نمی‌زند (مالکیت ADR-006)؛ جدول‌های `infra` استثنای
   پلتفرمی‌اند و مالک migration آن ماژول اول (Catalog) است.
7. هر migration باید در CI روی یک PostgreSQL تازه و روی snapshot تولیدی (بکاپ) تست شود.
8. دروازهٔ خودکار Zero-Downtime (`node tools/db/check-migration-safety.mjs`) در migration job و
   `apply-migrations` اجرا می‌شود: `Up` نباید `DropTable`/`DropColumn`/`Rename*`/`AlterColumn`/
   `DropIndex`، `AddColumn(nullable: false)` بدون default یا SQL حذفی داشته باشد. استثنا فقط با
   حاشیه‌نویسی بازبینی‌شدهٔ `// migration-safety: allow <reason>` و migrationهای قدیمی در
   `tools/db/migration-safety-baseline.json` مجاز است.

## اجرا
```powershell
# ساخت migration (بدون اتصال به DB)
dotnet ef migrations add <Name> --project src/Modules/Catalog/Velora.Catalog.Infrastructure --startup-project src/Modules/Catalog/Velora.Catalog.Infrastructure

# تولید اسکریپت idempotent برای DBA/deploy (بدون اجرا)
dotnet ef migrations script --idempotent --project src/Modules/Catalog/Velora.Catalog.Infrastructure --startup-project src/Modules/Catalog/Velora.Catalog.Infrastructure --output artifacts/catalog.sql

# اعمال در محیط
dotnet ef database update --project src/Modules/Catalog/Velora.Catalog.Infrastructure --startup-project src/Modules/Catalog/Velora.Catalog.Infrastructure
```

## Rollback
1. اگر migration هنوز commit نشده و در محیط اجرا نشده: `dotnet ef migrations remove`.
2. اگر اجرا شده: `dotnet ef database update <PreviousMigrationName>` **فقط** برای تغییرات سازگار
   (expand). برای contract، rollback = restore از بکاپ.
3. rollback اپلیکیشن (blue-green): نسخه‌ی قبلی باید با schema فعلی سازگار باشد؛ به همین دلیل
   expansion و contraction جدا هستند.

## چک‌لیست PR
- [ ] migration فقط additive است یا contraction در deploy جدا.
- [ ] backfill idempotent + batch + قابل توقف.
- [ ] ایندکس concurrent برای جدول‌های بزرگ.
- [ ] `Down` تست شده یا صریحاً مستند شده که restore لازم است.
- [ ] اسکریپت idempotent در artifact CI تولید شده.
- [ ] بکاپ قبل از contract + `verify.mjs` بعد از restore.
- [ ] `pnpm db:check-migration-safety` و `pnpm db:check-sql` سبز هستند.
