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
| `Email__FromAddress` / `Email__Smtp__Host` / `Email__Smtp__Port` / `Email__Smtp__UseStartTls` | prod | خیر | فرستنده و رله‌ی ایمیل تراکنشی؛ در production همه الزامی‌اند و STARTTLS برای رله‌ی دارای اعتبارنامه اجباری است. |
| `Email__PublicBaseUrl` | prod | خیر | مبدأ عمومی SPA برای ساخت لینک تأیید/بازیابی؛ باید `https` عمومی باشد (نه localhost/`.local`). |
| `Email__Smtp__UserName` | prod | خیر | نام کاربری رله (در صورت نیاز)؛ اگر خالی باشد secret رمز به task تزریق نمی‌شود. |
| `Email__Smtp__Password` | prod | بله | فقط از Secrets Manager (`.../api/smtp-password`) و تنها وقتی `smtp_username` تنظیم شده باشد تزریق می‌شود؛ هرگز در tfvars/state/`environment` ساده نیست. |
| `DataProtection__KeysPath` | همه | خیر | مسیر مطلق یک دایرکتوری پایدار و مشترک برای key ring؛ در production اجباری است و نباید داخل `bin/` یا فایل‌سیستم ephemeral باشد. در AWS، Terraform access point را در `/var/velora/dp-keys` mount و همین مقدار را تزریق می‌کند (پیش‌فرض `data_protection_keys_path`). compose محلی volume نام‌دار `dpkeys` را در `/var/velora/dp-keys` mount می‌کند؛ `dev:up` محلی `artifacts\dev\dp-keys` (git-ignored) را ست می‌کند. |
| `DataProtection__ApplicationName` | prod | خیر | discriminator کاربرد رمزنگاری (بخشی از purpose)؛ در production اجباری و باید روی همه‌ی instanceها یکسان باشد. Terraform آن را از `data_protection_application_name` (پیش‌فرض `Velora`) تزریق می‌کند. تغییر آن یا گم‌شدن key ring، ردیف‌های قبلی outbox/MFA را غیرقابل‌بازگشایی می‌کند. در Development خالی می‌ماند تا payloadهای محلی قدیمی (content root پیش‌فرض) خوانا بمانند. |
| `Cart__Provider` | prod | خیر | `Memory` پیش‌فرض Development/test (تک‌instance) یا `Redis`؛ در محیط غیر Development باید `Redis` باشد. |
| `Cart__Redis__ConnectionString` | prod | بله در صورت auth token | endpoint کش مدیریت‌شده با TLS (`ssl=true`) و غیر-localhost؛ Terraform آن را از endpoint الستیکی می‌سازد و هیچ secret/auth token در tfvars/state نمی‌گذارد. اگر auth token/RBAC لازم شد از Secrets Manager تزریق شود؛ مقدار آن هرگز لاگ نمی‌شود (خطای fallback فقط نوع exception را لاگ می‌کند). |
| `Storage__SellerPhotosProvider` | همه | خیر | `Local` پیش‌فرض Development/تست یا `S3`؛ در حالت S3 پیکربندی نامعتبر fail-closed است و به دیسک محلی برنمی‌گردد. |
| `Storage__SellerPhotosS3__Bucket` / `Region` / `ServiceUrl` / `ForcePathStyle` / `Prefix` | prod در صورت S3 | خیر | گزینه‌های غیرحساس bucket خصوصی عکس فروشنده؛ credential در configuration نیست و AWS SDK آن را از زنجیره‌ی پیش‌فرض/task role می‌گیرد. Terraform فعلی این بخش را provision/تزریق نمی‌کند. |

## Fail-fast در startup
`StartupConfigurationGuard.ThrowIfInvalid(configuration, isDevelopment)` پیش از ساخت Host اجرا
می‌شود و در محیط غیر Development این موارد را رد می‌کند:
- نبودن `ConnectionStrings:Catalog`
- باقی‌ماندن رمز توسعه (`velora_dev`)
- خالی بودن یا غیر `https`/localhost بودن `Cors:AllowedOrigins`
- `HostAllowlist:AllowedHosts=*`
- فعال بودن OTel بدون `Otel:Endpoint`
- نبودن/نامعتبر بودن پیکربندی ایمیل تراکنشی: `Email:Smtp:Host`، `Email:FromAddress` معتبر و غیر `.local`/localhost، `Email:PublicBaseUrl` از نوع `https` عمومی، `Email:Smtp:Port` معتبر، جفت‌بودن نام کاربری/رمز و اجباری‌بودن `Email:Smtp:UseStartTls` هنگام وجود اعتبارنامه
- نبودن/نسبی‌بودن `DataProtection:KeysPath` یا خالی‌بودن `DataProtection:ApplicationName` (برای جلوگیری از key ring ephemeral یا purpose ناهمگون بین instanceها)
- نبودن `Cart:Provider=Redis` یا خالی/محلی‌بودن (`localhost`/`127.0.0.1`) یا بدون `ssl=true` بودن `Cart:Redis:ConnectionString` (در Development/test پیش‌فرض in-process حفظ می‌شود)

خطاها **aggregate** می‌شوند تا یک deploy همه‌ی مشکلات را نشان دهد (تست: `StartupConfigurationGuardTests`).
علاوه بر این، resolve شدن `ISellerPhotoStore` در حالت `Storage:SellerPhotosProvider=S3` پیکربندی
`Storage:SellerPhotosS3` را معتبر می‌کند و در صورت نقص (bucket/region/URL/prefix نامعتبر)
استثنا می‌دهد؛ fallback به دیسک محلی وجود ندارد.

## نگاشت به AWS (پیشنهاد Terraform؛ apply نشده)
- `aws_db_instance.manage_master_user_password = true` → رمز master توسط RDS ساخته/چرخش
  می‌شود و **در Terraform state نیست** (`db_master_secret_arn` فقط خروجی است).
- `aws_secretsmanager_secret.db_url` فقط «ظرف» است؛ مقدار ADO.NET connection string با
  `put-secret-value` توسط اپراتور/CD نوشته می‌شود و به‌صورت secret با نام `VELORA_DB_URL`
  به کانتینر API تزریق می‌شود (runbook: `docs/operations/runbooks/cloud-deploy.md`).
- `aws_secretsmanager_secret.smtp_password` فقط «ظرف» رمز رله است؛ مقدارش با
  `put-secret-value` خارج از Terraform نوشته می‌شود و تنها وقتی `smtp_username` غیرخالی باشد
  به‌صورت secret با نام `Email__Smtp__Password` به کانتینر API تزریق می‌شود. متغیر
  `smtp_password` در Terraform وجود ندارد تا رمز هرگز وارد state یا tfvars نشود.
- IAM execution role فقط `secretsmanager:GetSecretValue` روی دو secret (`db-url` و
  `smtp-password`) را دارد؛ task role فقط `elasticfilesystem:ClientMount` و
  `elasticfilesystem:ClientWrite` روی file system و access point کلید Data Protection را دارد،
  و فقط `s3:GetObject`, `s3:PutObject`, `s3:DeleteObject` روی
  `<prefix>/quarantine/*` و `<prefix>/processed/*` (آداپتور S3 پیاده شده)؛ credential کلید S3
  هرگز در `Media:S3:*` نیست و AWS SDK آن را از زنجیره‌ی پیش‌فرض (در AWS: task role تسک ECS)
  می‌گیرد. سیاست bucket فقط CloudFront را برای خواندن `<prefix>/processed/*` مجاز می‌کند و
  درخواست بدون TLS را deny می‌کند.
- **key ring Data Protection (Terraform `data_protection.tf`):** EFS اختصاصی با رمزنگاری at-rest
  توسط KMS CMK (rotation فعال؛ سیاست کلید فقط سرویس EFS را با `kms:ViaService` و
  `kms:CallerAccount` مجاز می‌کند و مدیریت کلید را به حساب محدود می‌کند)، mount target در
  private-data و SG با NFS/2049 فقط از SG تسک‌های ECS، سیاست file system برای deny اتصال بدون
  TLS، backup خودکار EFS فعال، access point با UID/GID `1654` و ریشه‌ی `/dp-keys` با مجوز
  `0700`. task API این access point را با `transit_encryption=ENABLED` و IAM authorization
  mount می‌کند و `DataProtection__KeysPath`/`DataProtection__ApplicationName` را از متغیرهای
  غیرحساس می‌گیرد. **فایل‌های `key-*.xml` حاوی key material روی EFS هستند و در Secrets Manager
  یا Terraform state نیستند**؛ state فقط ID/ARN و policy دارد. امنیت آن‌ها به KMS، مجوز `0700`،
  IAM/TLS/SG و محافظت از backupها وابسته است. EFS/KMS/تزریق متغیرها با `validate` و بررسی
  ایستای `node tools/security/check-terraform-data-protection.mjs` تأیید شده، اما apply و
  mount واقعی Fargate/چند task/restore هنوز تأیید نشده است.
- رشته‌ی اتصال باید TLS را الزام کند (`SSL Mode=Require`) و `rds.force_ssl=1` در پارامتر
  group تنظیم شده است.
- **Redis cart:** `compute.tf` فقط `Cart__Provider=Redis` و connection string ساخته‌شده از
  `primary_endpoint_address` با `ssl=true,abortConnect=false` را تزریق می‌کند؛ هیچ password/auth
  token در Terraform state نیست. ElastiCache با at-rest/in-transit encryption تعریف شده، اما
  auth token/RBAC در صورت نیاز نسخه/پیکربندی باید از Secrets Manager اضافه شود و تا آن زمان
  قطعی Redis به fallback in-process با `/health/ready` وضعیت `Degraded` منجر می‌شود.

## چک‌لیست deploy
- [ ] secretها در Secret Manager ثبت و به workload متصل شده‌اند.
- [ ] `ASPNETCORE_ENVIRONMENT=Production` و `HostAllowlist__AllowedHosts` دامنه‌ی واقعی است.
- [ ] `Otel__Endpoint` به collector/backend واقعی اشاره می‌کند.
- [ ] بکاپ و restore drill طبق `runbooks/database-restore.md` انجام شده است.
- [ ] key ring Data Protection روی EFS/KMS پس از apply تأیید شده است: mount در `/var/velora/dp-keys`، نوشتن/خواندن با UID 1654، رمزگشایی متقابل دو task، سیاست TLS/IAM/SG و بازیابی از backup EFS/AWS Backup.
- [ ] Redis/ElastiCache پس از apply تأیید شده است: `Cart__Provider=Redis`، اتصال TLS، اشتراک cart بین دو task و `cart=Healthy` در `/health/ready`؛ در صورت نیاز auth token/RBAC از Secrets Manager تزریق و آزمون قطعی Redis (انتظار `Degraded` و عدم ادعای اشتراک cart) ثبت شده است.
- [ ] Seller photos S3 (در صورت فعال‌سازی): bucket خصوصی بدون public policy/CloudFront، task role فقط `s3:GetObject/PutObject/DeleteObject` روی `Storage__SellerPhotosS3__Prefix`، عدم fallback محلی در پیکربندی نامعتبر و آپلود/خواندن/حذف/پاک‌سازی runtime تأیید شده است.
- [ ] `dotnet list package --vulnerable` و gitleaks در CI سبز است.
- [ ] `tfplan` بدون secret/plaintext و با تأیید مالی/زیرساخت بررسی شده است.
