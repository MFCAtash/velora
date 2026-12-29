# Runbook — استقرار Cloud (AWS + ECS Fargate + Terraform)

**وضعیت:** آماده‌سازی/پیش‌نویس. **هیچ‌چیز تا امروز روی حساب AWS اعمال نشده است**
(`terraform validate` و بررسی‌های ایستای `check-terraform-data-protection.mjs`،
`check-terraform-media.mjs` و `check-runtime-wiring.mjs` محلی سبزند، اما `plan/apply` واقعی
نیازمند حساب، credential و تأیید بودجه/Soft Launch است). این سند مراحل را طوری می‌نویسد که
هنگام تأیید قابل اجرا باشد.

## ۰. پیش‌نیازها (بیرون از repo)

- [ ] تأیید کاربر برای cloud/region (`eu-central-1`) و سقف بودجه (ADR-009)
- [ ] حساب AWS + IAM principal با حداقل دسترسی برای bootstrap/apply (نه root)
- [ ] دامنه + گواهی ACM در `eu-central-1` (اگر `acm_certificate_arn` خالی باشد فقط HTTP)
- [ ] Remote state bucket + lock table (bootstrap)
- [ ] Review و تأیید `tfplan` توسط مالک زیرساخت/مالی

## ۱. Bootstrap remote state

طبق [`infra/README.md`](../../../infra/README.md): اجرای `bootstrap/main.tf` و نگهداری امن
state محلی آن (شامل bucket/lock table). remote state باید versioning + encryption + block
public access داشته باشد (در bootstrap تنظیم شده).

## ۲. ساخت زیرساخت پایه

```powershell
cd infra/terraform
terraform init -backend-config="bucket=..." -backend-config="key=velora/staging/terraform.tfstate" `
  -backend-config="region=eu-central-1" -backend-config="dynamodb_table=velora-terraform-locks" -backend-config="encrypt=true"
terraform plan -var-file=envs/staging.tfvars
terraform apply <plan-file>
```

خروجی‌های مهم: `api_ecr_repository_url`, `web_ecr_repository_url`, `db_endpoint`,
`db_master_secret_arn`, `db_backup_retention_days`, `db_url_secret_arn`, `smtp_password_secret_arn`, `alb_dns_name`, `media_bucket_name`,
`media_cdn_domain`, `media_public_base_url`, `data_protection_key_ring_efs_id`,
`data_protection_key_ring_access_point_arn`, `data_protection_kms_key_arn`,
`data_protection_keys_path`, `data_protection_application_name`.

## ۳. ساخت رشته‌ی اتصال (خارج از Terraform state)

RDS هیچ رمزی در state ذخیره نمی‌کند (`manage_master_user_password=true`)؛ رمز در secret
مدیریت‌شده‌ی RDS است. connection string ADO.NET را فقط در Secrets Manager بنویسید:

```powershell
aws secretsmanager get-secret-value --secret-id <db_master_secret_arn> --query SecretString --output text
# Host=<db_endpoint>;Port=5432;Database=velora;Username=velora;Password=<password>;SSL Mode=Require;Trust Server Certificate=false
aws secretsmanager put-secret-value --secret-id <db_url_secret_arn> --secret-string "<connection-string>"
```

- هرگز connection string را در tfvars، لاگ CI یا issue ننویسید.
- چرخش رمز RDS باید secret اپلیکیشن را هم به‌روزرسانی کند (مرحله‌ی چرخش مستند شود).

### ۳.۱. پیکربندی ایمیل تراکنشی (الزام startup در production)

`StartupConfigurationGuard` در production تا وقتی رله‌ی ایمیل تنظیم نشده باشد اجازه‌ی بالا آمدن
API را نمی‌دهد. متغیرهای غیرحساس را در tfvars بگذارید (`email_from_address`، `smtp_host`،
`smtp_port`، `smtp_use_start_tls`، `smtp_username`، `email_public_base_url`). رمز رله **متغیر
Terraform نیست**؛ اگر `smtp_username` خالی نباشد، task به secret ‏`smtp_password_secret_arn`
ارجاع می‌دهد و باید مقدارش را خارج از Terraform بنویسید:

```powershell
aws secretsmanager put-secret-value --secret-id <smtp_password_secret_arn> --secret-string "<relay-password>"
```

- secret بدون مقدار باعث می‌شود task شروع نشود؛ پس قبل از فعال‌کردن رله‌ی دارای اعتبارنامه آن را پر کنید.
- برای رله‌ی بدون احراز هویت `smtp_username` را خالی بگذارید تا به secret ارجاع داده نشود.
- اعتبارنامه بدون `smtp_use_start_tls=true` توسط startup guard رد می‌شود.
- این مسیر هنوز روی ارائه‌دهنده‌ی واقعی SMTP اجرا/تأیید نشده است؛ جزئیات در
  `docs/operations/email-delivery.md`.
- **اولین apply:** برای جلوگیری از بالا آمدن API قبل از وجود مقدار secret، `api_desired_count = 0`
  (و در صورت نیاز `web_desired_count = 0`) بگذارید؛ پس از نوشتن secret و اجرای migration job،
  تعداد desired را به ۱/۲ برگردانید و دوباره apply کنید. Terraform به‌تنهایی مقدار secret را
  نمی‌سازد و این ترتیب عمدی است.

### ۳.۲. Data Protection key ring (EFS + KMS؛ خارج از state برای کلیدها)

Terraform در `data_protection.tf` یک key ring مشترک برای API می‌سازد و به task تزریق می‌کند:

- **EFS رمزنگاری‌شده:** file system اختصاصی با KMS CMK (rotation فعال؛
  `data_protection_kms_deletion_window_days` پیش‌فرض ۳۰)، `throughput_mode=elastic`، mount target
  در سابنت‌های `private-data` هر AZ و SG که فقط NFS/2049 را از SG تسک‌های ECS می‌پذیرد. سیاست
  file system اتصال بدون TLS را deny می‌کند و backup خودکار EFS فعال است.
- **Access point:** UID/GID `1654` (کاربر non-root ایمیج .NET) و ریشه‌ی `/dp-keys` با مجوز `0700`.
  task definition API این access point را با `transit_encryption=ENABLED` و
  `authorization_config.iam=ENABLED` در `/var/velora/dp-keys` mount می‌کند؛ task role فقط
  `elasticfilesystem:ClientMount`/`ClientWrite` روی همان file system و access point را دارد.
- **پیکربندی غیرحساس:** `DataProtection__KeysPath` از `data_protection_keys_path` (پیش‌فرض
  `/var/velora/dp-keys`) و `DataProtection__ApplicationName` از
  `data_protection_application_name` (پیش‌فرض `Velora`) تزریق می‌شوند. این دو در tfvars
  نمونه‌ها آمده‌اند و در production توسط `StartupConfigurationGuard` الزامی‌اند.
- **کلیدها در state نیستند:** Terraform فقط EFS/KMS/access point/policy را می‌سازد؛ فایل‌های
  `key-*.xml` را خود API در زمان اجرا روی EFS می‌نویسد. state فقط ID/ARN و policy دارد. با این
  حال EFS و backupهای آن حاوی key material هستند و باید مثل داده‌ی حساس محافظت شوند.
- **هشدار تغییرپذیری:** بعد از ایجاد اولین ردیف رمزنگاری‌شده، `data_protection_application_name`
  را تغییر ندهید و EFS/KMS را حذف/غیرفعال نکنید؛ در غیر این صورت ردیف‌های outbox/MFA قبلی
  غیرقابل‌بازگشایی می‌شوند. بازیابی فقط از backup EFS/AWS Backup ممکن است.
- **وضعیت:** این منابع در `terraform validate` و بررسی ایستای
  `node tools/security/check-terraform-data-protection.mjs` سبز هستند، اما **apply نشده‌اند**؛
  mount واقعی Fargate، نوشتن کلید توسط UID 1654، رمزگشایی متقابل دو task و بازیابی از backup
  باید در اولین استقرار staging تأیید شوند (بخش ۶ و محدودیت ۹). هزینه‌ی EFS/KMS CMK هم باید در
  بودجه لحاظ شود.

### ۳.۳. Redis سبد خرید (ElastiCache؛ TLS، بدون secret در state)

- `compute.tf` به API task این‌ها را تزریق می‌کند:
  `Cart__Provider=Redis` و
  `Cart__Redis__ConnectionString=${primary_endpoint_address}:6379,ssl=true,abortConnect=false`.
  task definition به `aws_elasticache_replication_group.this` وابسته است و ElastiCache
  رمزنگاری at-rest/in-transit دارد. هیچ password/auth token در Terraform/tfvars/state نیست.
- `StartupConfigurationGuard` در محیط غیر Development الزام می‌کند `Cart:Provider=Redis`،
  connection string غیرخالی و غیر-localhost و دارای `ssl=true` باشد.
- **محدودیت زمان apply:** بسته به نسخه/پیکربندی ElastiCache ممکن است auth token/RBAC لازم
  شود؛ این secret عمداً هنوز سیم‌کشی نشده و باید پیش از production از Secrets Manager اضافه
  و در اولین staging تأیید شود. تا آن زمان اگر Redis در دسترس نباشد، cart به fallback
  in-process برمی‌گردد، `/health/ready` وضعیت `Degraded` می‌دهد و cart بین taskها مشترک
  نیست؛ برای اولین staging یک API task کافی است. alert اختصاصی برای `Degraded` cart هنوز
  وجود ندارد (فقط payload سلامت/لاگ).

## ۴. مهاجرت پایگاه‌داده (جدا از startup اپ)

1. اجرای job مهاجرت با ایمیج API (طبق `docs/operations/runbooks/migration-job.md`) روی
   سابنت private با دسترسی به RDS؛ ترتیب Catalog → Commerce → Inventory → Identity.
2. تأیید locale/افزونه‌ها (`UTF-8`، `LC_CTYPE` غیر-C، `pg_trgm`، `unaccent`) و سپس Seed
   داده‌ی معتبر (یا داده‌ی واقعی با مجوز).
3. پس از موفقیت و `verify`، متغیر `database_applied=true` (و `Commerce__DatabaseApplied=true`)
   را در tfvars اعمال کنید؛ تا آن زمان API باید بدون auto-migrate و با `DatabaseApplied=false`
   بالا بیاید.

## ۵. ایمیج‌ها و سرویس‌ها

1. build/push ایمیج‌های GitHub Actions (`.github/workflows/cd.yml`) به ECR با تگ `git-sha`.
2. `api_image` و `web_image` را در tfvars به همان تگ‌های immutable ست کنید و `apply` کنید.
3. سرویس‌های ECS با deployment circuit breaker (rollback) و ALB target groups ساخته می‌شوند.
4. **نکته‌ی health check / HostAllowlist:** ALB هدر `Host` را IP خصوصی target می‌فرستد.
   فیلتر پیش‌فرض ASP.NET معافیت مسیر ندارد؛ به‌همین‌دلیل `HostAllowlistMiddleware` همان
   allowlist را از `HostAllowlist:AllowedHosts` اعمال می‌کند و `/health/*` را مستثنی
   می‌کند. بنابراین target group API `matcher = "200"` است. نام DNS خود ALB هم در
   `HostAllowlist:AllowedHosts` قرار دارد تا smoke test با همان URL ممکن باشد. پس از
   اتصال DNS/ACM، `/health/live` و `/health/ready` را از بیرون با دامنه تست کنید.
5. **nginx و DNS:** `docker/nginx/nginx.conf` دیگر upstream را در زمان startup resolve
   نمی‌کند (متغیر در `proxy_pass` + resolver) تا کانتینر web روی Fargate بدون رکورد DNS
   `api` هم بالا بیاید. هیچ Cloud Map/Service Discovery پیکربندی نشده؛ مسیر `/api` و
   `/health` در ALB مستقیماً به API می‌رود و درخواستی به nginx نمی‌رسد. اگر روزی
   service discovery اضافه شد، resolver باید با DNS VPC هم‌راستا بماند.

## ۶. اعتبارسنجی پس از استقرار

- [ ] `GET https://<app_domain>/health/live` → 200 و `GET /health/ready` → 200 (DB + outbox + cart=Healthy؛ در قطعی Redis کارت `Degraded` می‌شود)
- [ ] `GET /` صفحات SSG، `GET /api/...` پاسخ صحیح، هدرهای امنیتی (CSP/HSTS/…)
- [ ] `Catalog__Visibility__RequirePublishedForPublicReads=true` و فقط Published در خواندن عمومی
- [ ] CloudWatch Logs API/Web دریافت می‌شود؛ OTel فقط با `otel_endpoint` غیرخالی و collector/بک‌اند واقعی (خارج از این Terraform) فعال است؛ wiring محلی Prometheus/Alertmanager/blackbox در compose فقط static تأیید شده و runtime ابری/محلی آن تأیید نشده است.
- [ ] بکاپ/PITR RDS فعال (`db_backup_retention_days` بین ۱–۳۵، پیشنهاد ≥۱۴)؛ یک restore drill با `tools/db/restore-pitr.mjs` روی نمونه‌ی جدا و سپس `tools/db/verify.mjs` انجام و RTO ثبت شد (تا امروز فقط dry-run/مولد فرمان unit-tested است، نه اجرای AWS).
- [ ] smoke/k6 و تست rollback (deployment circuit breaker) مستند شد
- [ ] Media: آداپتور S3 پیاده‌سازی شده (`Media:Provider=S3`، task role scoped روی
      `<prefix>/quarantine/*` و `<prefix>/processed/*`، bucket policy فقط اجازه‌ی CloudFront
      برای `<prefix>/processed/*` را می‌دهد)؛ فقط پس از اولین apply واقعی روی حساب AWS
      quarantine/private و serving processed از CloudFront تأیید شود. wiring محلی compose/MinIO
      هم اضافه شده اما runtime آن (Docker/WSL) تأیید نشده است.
- [ ] Seller photos (I-20): آداپتور S3 (`Storage:SellerPhotosProvider=S3`، گزینه‌های غیرحساس
      `Storage:SellerPhotosS3:Bucket/Region/ServiceUrl/ForcePathStyle/Prefix` و زنجیره‌ی
      اعتبارنامه‌ی پیش‌فرض AWS SDK) پیاده شده و با fake object client unit-tested است؛ پیکربندی
      نامعتبر در زمان resolve سرویس fail-closed است و هرگز به دیسک محلی fallback نمی‌کند.
      Terraform/compose هنوز bucket/IAM/متغیرهای این بخش را سیم‌کشی نکرده‌اند؛ پس از اولین apply
      باید bucket خصوصی (بدون public policy/CloudFront)، task role با
      `s3:GetObject/PutObject/DeleteObject` روی `<prefix>/*`، خواندن/حذف از طریق endpointهای
      مالک و حذف خودکار آپلودهای مصرف‌نشده تأیید شود.
- [ ] Redis: API task با `Cart__Provider=Redis` و connection string TLS به ElastiCache وصل است؛
      پس از apply تأیید کنید cart بین دو task مشترک است، `/health/ready` مقدار `cart=Healthy`
      دارد و در قطعی Redis `Degraded` می‌شود؛ auth token/RBAC در صورت نیاز ElastiCache از
      Secrets Manager سیم‌کشی و آزمون شود.
- [ ] Data Protection: Terraform اکنون EFS/KMS/access point را provision و `DataProtection__KeysPath`/`DataProtection__ApplicationName` را تزریق می‌کند؛ پس از اولین apply تأیید کنید: task API بدون خطای `DataProtection:KeysPath`/`ApplicationName` بالا می‌آید، `/var/velora/dp-keys/key-*.xml` با UID 1654 نوشته می‌شود، یک task دوم همان ردیف outbox/MFA را رمزگشایی می‌کند، سیاست TLS/IAM/SG برقرار است و یک recovery point در AWS Backup ساخته/بازیابی می‌شود. تا انجام این آزمون‌ها چند instance ECS تأییدنشده است (برای اولین staging یک API task کافی است).

## ۷. محدودیت‌ها و بدهی‌های شناخته‌شده

1. `terraform apply` واقعی هنوز اجرا نشده؛ خطاهای provider/سیاست AWS در اولین اجرا باید
   رفع شوند (به‌ویژه IAM، ALB، ElastiCache، CloudFront).
2. معافیت `/health/*` در کد پیاده و با تست واحد پوشش داده شده، اما روی ALB واقعی آزموده
   نشده است (apply هنوز انجام نشده).
3. `IMediaFileStore` محلی برای Development/تست؛ آداپتور S3 (`Media:Provider=S3`) پیاده
   شده و با static check Terraform و کد پوشش داده شده، اما runtime واقعی S3/CloudFront
   تا اولین apply روی حساب AWS تأیید نشده است. compose/MinIO و پروکسی `/media/processed/`
   نیز سیم‌کشی شده‌اند اما اجرای compose تأیید نشده است.
4. سبد خرید: آداپتور Redis (`Cart:Provider=Redis`، Lua برای add/remove اتمیک، TTL ۳۰روزه)
   و `RedisCartSessionStore` با fallback in-process و health `Degraded` پیاده و unit-tested
   شده است؛ Terraform متغیرها را تزریق می‌کند، اما auth token/RBAC در صورت نیاز ElastiCache
   هنوز سیم‌کشی نشده و رفتار واقعی Redis/ElastiCache چند task پس از apply و در برابر قطعی
   باید تأیید شود. در fallback، cart بین instanceها مشترک نیست.
5. OTel collector/backend در Terraform نیست؛ `otel_endpoint` خالی = صادرات خاموش. استک
   محلی compose (collector با exporter Prometheus، Prometheus، Alertmanager، blackbox-exporter)
   فقط config/static تأیید شده؛ scrape/firing واقعی و receiver paging/email تأیید نشده است و
   Alertmanager فقط sink محلی دارد. alert اختصاصی برای `Degraded` بودن cart وجود ندارد.
6. admin BFF/allowlist/step-up/impersonation در کد نیست (در MVP-0 مدیریت از طریق CLI/DB
   با کنترل عملیاتی انجام می‌شود و باید محدود بماند).
7. هیچ WAF/rate-limit لبه‌ای، image signing، cost alarm یا policy-as-code اضافه نشده است.
8. locale/افزونه‌های PG 17 در ایجاد دیتابیس واقعی باید تأیید شوند.
9. key ring مشترک Data Protection (EFS/KMS/access point) و تزریق `DataProtection__KeysPath`/`DataProtection__ApplicationName` در Terraform پیاده و با `validate`/بررسی ایستا تأیید شده است، اما **apply نشده** و mount واقعی Fargate با IAM auth/TLS، نوشتن کلید توسط UID 1654، رمزگشایی متقابل چند task و restore از backup EFS/AWS Backup هنوز روی AWS تأیید نشده‌اند؛ چند instance ECS تا این آزمون‌ها قابل اتکا نیستند. هزینه‌ی EFS/KMS CMK نیز باید در بودجه لحاظ شود.
10. PITR/بکاپ: رترنشن RDS، `delete_automated_backups` در prod، ابزار `tools/db/restore-pitr.mjs` و قالب/‏wrapper ‏pgBackRest فقط با `validate`/static و unit test تأیید شده‌اند؛ هیچ restore واقعی روی نمونه‌ی جدا، WAL archiving واقعی یا اندازه‌گیری RTO/RPO انجام نشده است. runtime compose (Docker/WSL) نیز اجرا نشده و CI روی HEAD فعلی پس از این تغییرات اجرا نشده است (آخرین CI سبز ثبت‌شده `48981884915` روی `c5f12d2`).
11. Seller photos (I-20): ذخیره‌ساز خصوصی S3/KMS جداگانه در Terraform وجود ندارد و task role فعلی فقط مسیرهای مدیای کاتالوگ را پوشش می‌دهد؛ فعال‌کردن `Storage:SellerPhotosProvider=S3` در staging نیازمند bucket خصوصی/سیاست IAM و تست runtime آپلود/خواندن/حذف/پاک‌سازی است. پیش‌فرض Development/تست همچنان دیسک محلی است.

## ۸. تکمیل/به‌روزرسانی

پس از اولین `apply` موفق staging: خروجی‌ها/زمان/نسخه‌ی Terraform را اینجا ثبت کنید و
موارد Checklist را تیک بزنید. تا آن زمان این runbook «آماده‌نشده برای Production» است.
