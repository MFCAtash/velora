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
| `AllowedHosts` | همه | خیر | در production نباید `*` باشد. |
| `Otel__Enabled` / `Otel__Endpoint` | prod | خیر | اگر enabled باشد، endpoint الزامی است. |
| `Otel__SamplingRatio` | prod | خیر | بین 0 و 1. |
| `Outbox__*` | همه | خیر | Batch/lease/retry؛ جزئیات در runbook. |
| `VELORA_DB_URL` | ابزارها | بله | فقط env محلی/CI برای `tools/db/*`؛ هرگز commit نشود. |
| `VELORA_TEST_DB` | CI/محلی | بله | فقط برای تست‌های Integration. |

## Fail-fast در startup
`StartupConfigurationGuard.ThrowIfInvalid(configuration, isDevelopment)` پیش از ساخت Host اجرا
می‌شود و در محیط غیر Development این موارد را رد می‌کند:
- نبودن `ConnectionStrings:Catalog`
- باقی‌ماندن رمز توسعه (`velora_dev`)
- خالی بودن یا غیر `https`/localhost بودن `Cors:AllowedOrigins`
- `AllowedHosts=*`
- فعال بودن OTel بدون `Otel:Endpoint`

خطاها **aggregate** می‌شوند تا یک deploy همه‌ی مشکلات را نشان دهد (تست: `StartupConfigurationGuardTests`).

## چک‌لیست deploy
- [ ] secretها در Secret Manager ثبت و به workload متصل شده‌اند.
- [ ] `ASPNETCORE_ENVIRONMENT=Production` و `AllowedHosts` دامنه‌ی واقعی است.
- [ ] `Otel__Endpoint` به collector/backend واقعی اشاره می‌کند.
- [ ] بکاپ و restore drill طبق `runbooks/database-restore.md` انجام شده است.
- [ ] `dotnet list package --vulnerable` و gitleaks در CI سبز است.
