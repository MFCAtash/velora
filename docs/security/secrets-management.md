# مدیریت Secrets و پیکربندی محیط (G1)

این سند مکمل [`secrets-policy.md`](secrets-policy.md) است و نحوه‌ی اتصال پیکربندی به کد را
مشخص می‌کند. هیچ مقدار حساسی در `appsettings*.json` یا repo قرار نمی‌گیرد.

## قواعد
1. `appsettings.json` فقط **پیش‌فرض‌های غیرحساس** دارد. Connection string موجود در آن فقط
   توسعه‌ی محلی است و در production توسط `StartupConfigurationGuard` رد می‌شود.
2. در production همه‌ی مقادیر از **Secret Manager** (Vault / cloud secret store) به‌صورت
   environment variable تزریق می‌شوند. ASP.NET Core `:` را با `__` در env map می‌کند.
3. CI/CD فقط از secretهای scoped استفاده می‌کند؛ no log, no artifact, no PR comment.
4. Rotation: DB password و کلیدهای KMS طبق `secrets-policy.md`؛ کلیدهای VIN/payment جدا و
   دارای `key_version`.

## کلیدهای پیکربندی
| کلید | محیط | حساس؟ | توضیح |
|---|---|---|---|
| `ConnectionStrings__Catalog` | همه | بله | PostgreSQL؛ در production بدون `velora_dev`. |
| `Cors__AllowedOrigins__0..n` | همه | خیر | در production فقط `https` و بدون localhost. |
| `HostAllowlist__AllowedHosts` | همه | خیر | allowlist سفارشی (با معافیت `/health/*`)؛ در production نباید `*` باشد. `AllowedHosts` پیش‌فرض ASP.NET روی `*` می‌ماند و استفاده نمی‌شود. |
| `Otel__Enabled` / `Otel__Endpoint` | prod | خیر | اگر enabled باشد، endpoint الزامی است. |
| `Otel__SamplingRatio` | prod | خیر | بین 0 و 1. |
| `Outbox__*` | همه | خیر | Batch/lease/retry؛ جزئیات در runbook. |
| `VELORA_DB_URL` | ابزارها + production | بله | در production از Secrets Manager به‌عنوان secret تزریق می‌شود؛ `Program.cs` آن را به `ConnectionStrings__*` همه‌ی ماژول‌ها map می‌کند. فقط env محلی/CI برای `tools/db/*`؛ هرگز commit نشود. |
| `VELORA_TEST_DB` | CI/محلی | بله | فقط برای تست‌های Integration. |
| `Catalog__Visibility__RequirePublishedForPublicReads` | prod | خیر | گیت انتشار عمومی؛ در production باید `true` باشد. |
| `Commerce__DatabaseApplied` | prod | خیر | فقط پس از موفقیت migration job و verify؛ تا آن زمان `false`. |
| `Seo__BaseUrl` | prod | خیر | دامنه‌ی عمومی برای sitemap/JSON-LD؛ در production باید `https` باشد. |

## Fail-fast در startup
`StartupConfigurationGuard.ThrowIfInvalid(configuration, isDevelopment)` پیش از ساخت Host اجرا
می‌شود و در محیط غیر Development این موارد را رد می‌کند:
- نبودن `ConnectionStrings:Catalog`
- باقی‌ماندن رمز توسعه (`velora_dev`)
- خالی بودن یا غیر `https`/localhost بودن `Cors:AllowedOrigins`
- `HostAllowlist:AllowedHosts=*`
- فعال بودن OTel بدون `Otel:Endpoint`

خطاها **aggregate** می‌شوند تا یک deploy همه‌ی مشکلات را نشان دهد (تست: `StartupConfigurationGuardTests`).

## نگاشت به AWS (پیشنهاد Terraform؛ apply نشده)
- `aws_db_instance.manage_master_user_password = true` → رمز master توسط RDS ساخته/چرخش
  می‌شود و **در Terraform state نیست** (`db_master_secret_arn` فقط خروجی است).
- `aws_secretsmanager_secret.db_url` فقط «ظرف» است؛ مقدار ADO.NET connection string با
  `put-secret-value` توسط اپراتور/CD نوشته می‌شود و به‌صورت secret با نام `VELORA_DB_URL`
  به کانتینر API تزریق می‌شود (runbook: `docs/operations/runbooks/cloud-deploy.md`).
- IAM execution role فقط `secretsmanager:GetSecretValue` روی همان secret را دارد؛
  task role فعلاً خالی است (API به AWS API نیاز ندارد؛ adapter S3 آینده policy مجزا می‌گیرد).
- رشته‌ی اتصال باید TLS را الزام کند (`SSL Mode=Require`) و `rds.force_ssl=1` در پارامتر
  group تنظیم شده است.

## چک‌لیست deploy
- [ ] secretها در Secret Manager ثبت و به workload متصل شده‌اند.
- [ ] `ASPNETCORE_ENVIRONMENT=Production` و `HostAllowlist__AllowedHosts` دامنه‌ی واقعی است.
- [ ] `Otel__Endpoint` به collector/backend واقعی اشاره می‌کند.
- [ ] بکاپ و restore drill طبق `runbooks/database-restore.md` انجام شده است.
- [ ] `dotnet list package --vulnerable` و gitleaks در CI سبز است.
- [ ] `tfplan` بدون secret/plaintext و با تأیید مالی/زیرساخت بررسی شده است.
