# Runbook — استقرار Cloud (AWS + ECS Fargate + Terraform)

**وضعیت:** آماده‌سازی/پیش‌نویس. **هیچ‌چیز تا امروز روی حساب AWS اعمال نشده است.**
در ۲۰۲۶-۱۲-۳۱ با Terraform پرتابل `1.17.3` (همان نسخهٔ CI، بدون credential) این‌ها محلی سبز شدند:
`terraform fmt -check -recursive infra/terraform`، `terraform init -backend=false` و
`terraform validate` برای root و `bootstrap`؛ به‌علاوهٔ بررسی‌های ایستای
`check-terraform-data-protection.mjs`، `check-terraform-media.mjs`،
`check-terraform-seller-photos.mjs`، `check-terraform-budget.mjs`،
`check-terraform-observability.mjs`، `check-terraform-policy.mjs` و `check-runtime-wiring.mjs`.
`plan/apply` واقعی نیازمند حساب AWS، credential و تأیید بودجه/Soft Launch است. این سند مراحل را
طوری می‌نویسد که هنگام تأیید قابل اجرا باشد.

**مسیر جدید P5 (فقط static/unit-tested، هنوز روی AWS/GitHub اجرا نشده):**
- `.github/workflows/infra-deploy.yml`: `workflow_dispatch` با ورودی `environment` (`staging`/`prod`) و
  `action` (`plan`/`apply`)؛ احراز هویت فقط با GitHub OIDC (`id-token: write`, بدون کلید ثابت AWS)؛
  plan با `secrets.TF_VARS` و `TF_VAR_redis_auth_token` و backend-config از `vars.TF_STATE_BUCKET`/
  `vars.TF_LOCK_TABLE` ساخته و `tfplan-<env>` را آپلود می‌کند؛ apply فقط برای `action=apply` و روی
  همان plan ذخیره‌شده اجرا می‌شود و `environment: production` برای `prod` لازم است (required reviewers).
- `infra/terraform/migrate.tf`: task definition یک‌بارمصرف `<name>-migrate` (نه سرویس ECS، نه startup اپ)
  با همان ECR API image، secrets و mount کلیدهای Data Protection؛ پیکربندی `Velora__MigrateOnly=true`
  در `Program.cs` ماژول‌ها را به ترتیب Catalog → Commerce → Inventory → Identity → Platform → Content
  migrate و seeders idempotent را اجرا می‌کند و بدون باز کردن پورت خارج می‌شود.
- `tools/deploy/ecs-deploy.mjs` و `tools/deploy/ecs-migrate.mjs`: استقرار digest-pinned روی ECS
  (register revision، update service، انتظار stability، rollback خودکار به revision قبلی) و اجرای
  migration task در subnet خصوصی با `aws ecs run-task` (نیازمند `DEPLOY_TARGET=ecs`، `vars.ECR_REGISTRY`،
  `vars.AWS_DEPLOY_ROLE_ARN`؛ جزئیات در [`ci-cd.md`](ci-cd.md)). تست‌های واحد این دو ابزار در
  `tools/quality/lib/deploy-ecs.test.mjs` با runner تزریقی AWS CLI اجرا می‌شوند؛ خود AWS CLI/ECS/ECR
  واقعی آزموده نشده است.
- `.github/workflows/drift.yml` (P0/P1، فقط static/unit-tested): هفتگی/دستی با همان OIDC و
  backend، `terraform plan -detailed-exitcode` بدون apply؛ exit code `2` به‌معنای drift است و
  job را fail می‌کند، خروجی plan/خلاصه در آرتیفکت `drift-<env>` (۱۴ روز) ذخیره می‌شود.
  `prod` به environment `production` نگاشت می‌شود.
- `tools/release/preflight.mjs` (P0/P1): بررسی presence/placeholder متغیرها/secrets لازم، فایل‌های
  حیاتی و مالکان Go/No-Go؛ هیچ secretی را چاپ نمی‌کند. پیش از `infra-deploy`/`cd` واقعی با
  `node tools/release/preflight.mjs --environment staging --deploy-target ecs` اجرا شود.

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
terraform plan -var-file=envs/staging.tfvars -out=tfplan
terraform apply tfplan
```

همین چرخه به‌صورت دستی از Actions → `infra-deploy` نیز قابل اجراست: `environment=staging` و
`action=plan` برای بازبینی plan artifact، سپس `action=apply` پس از تأیید (برای `prod` محیط
`production` باید required reviewers داشته باشد). پیش‌نیاز GitHub: در هر environment مقادیر
`vars.TF_STATE_BUCKET`، `vars.TF_LOCK_TABLE`، `vars.AWS_INFRA_ROLE_ARN` (OIDC role)، اختیاری
`vars.AWS_REGION` و secrets `TF_VARS` (محتوای کامل tfvars شامل مقدار `environment` صحیح) و
`TF_REDIS_AUTH_TOKEN`. اگر این متغیرها/secretها تنظیم نشده باشند workflow در گام check fail می‌کند.
هیچ کلید ثابت AWS در workflow ذخیره نمی‌شود؛ role باید `s3`/`dynamodb` state و سرویس‌های Terraform را
مجاز کند. plan ذخیره‌شده ممکن است مقادیر حساس (از جمله token موقتاً در TF_VAR) داشته باشد؛ artifact
با retention 7 روز و دسترسی محدود repo نگه‌داری می‌شود و نباید دانلود/بازنشر شود.
تا امروز این workflow فقط با `security:ci` و تست ایستای CI Guardian بررسی شده و روی GitHub/AWS اجرا نشده است.
همچنین `drift.yml` (plan هفتگی/دستی بدون apply) و `tools/release/preflight.mjs` (بررسی
پیکربندی/مالکان) اضافه شده‌اند اما آن‌ها نیز فقط static/unit-tested هستند و اجرای واقعی‌شان
نیازمند محیط GitHub/AWS است. `check-terraform-policy.mjs` گارد ایستای سراسری (RDS/Redis،
S3، ECR، TLS/WAF، ECS خصوصی/rollback، migrate task، لاگ‌ها، autoscaling، secrets و tfvars
تولید) را اضافه می‌کند؛ این اسکن متنی جای `terraform plan` یا ابزارهای خارجی policy-as-code را
نمی‌گیرد.

خروجی‌های مهم: `api_ecr_repository_url`, `web_ecr_repository_url`, `db_endpoint`,
`db_master_secret_arn`, `db_backup_retention_days`, `db_url_secret_arn`, `smtp_password_secret_arn`, `alb_dns_name`, `media_bucket_name`,
`media_cdn_domain`, `media_public_base_url`, `seller_photos_bucket_name`, `monthly_cost_budget_name`,
`data_protection_key_ring_efs_id`, `data_protection_key_ring_access_point_arn`,
`data_protection_kms_key_arn`, `data_protection_keys_path`, `data_protection_application_name`.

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
  `Cart__Provider=Redis` و `Cart__Redis__ConnectionString` از secret
  `aws_secretsmanager_secret.redis_url` (مقدار out-of-band پر می‌شود و باید با
  `TF_VAR_redis_auth_token` هم‌راستا باشد). `cache.tf` مقدار `auth_token = var.redis_auth_token`
  (sensitive، ۱۶–۱۲۸ کاراکتر بدون whitespace) را روی replication group تنظیم می‌کند؛ مقدار را
  فقط از `TF_VAR_redis_auth_token` در CI/محیط secret store تأمین کنید و هرگز در tfvars/repo
  قرار ندهید. ElastiCache رمزنگاری at-rest/in-transit دارد و task definition به آن وابسته است.
  (مقدار sensitive در state رمزنگاری‌شدهٔ remote backend ذخیره می‌شود؛ دسترسی به state را محدود کنید.)
- `StartupConfigurationGuard` در محیط غیر Development الزام می‌کند `Cart:Provider=Redis`،
  connection string غیرخالی و غیر-localhost و دارای `ssl=true` باشد.
- **محدودیت زمان apply:** باید پس از apply، مقدار secret `redis_url` را با توکن واقعی
  ElastiCache هم‌راستا کرد و TLS/auth را در اولین staging تأیید کرد. RBAC/ACL الستیکی هنوز
  پیاده نشده است. اگر Redis در دسترس نباشد، cart به fallback in-process برمی‌گردد،
  `/health/ready` وضعیت `Degraded` می‌دهد، متریک `velora.cart.redis_fallback_active` و alert
  `VeloraCartRedisFallback` (ticket) فعال می‌شوند و cart بین taskها مشترک نیست؛ برای اولین
  staging یک API task کافی است. firing واقعی این alert هنوز روی محیط واقعی تأیید نشده است.

### ۳.۴. عکس‌های فروشنده (I-20؛ S3 خصوصی + KMS)

Terraform (در `storage.tf`/`compute.tf`) و `compose.yaml` این بخش را سیم‌کشی می‌کنند:

- **Bucket اختصاصی:** `aws_s3_bucket.seller_photos` با نام
  `${local.name}-seller-photos-${account_id}`، `force_destroy=false` در prod،
  `BucketOwnerEnforced`، `public_access_block` کامل (چهار پرچم true)، versioning، رمزنگاری
  SSE-KMS با کلید اختصاصی `aws_kms_key.seller_photos` (rotation فعال؛ deletion window در prod
  ۳۰ روز و در غیر prod ۷ روز)، lifecycle برای abort کردن multipart ناتمام (۷ روز) و انقضای
  نسخه‌های غیرجاری (۳۰ روز؛ اشیای جاری منقضی نمی‌شوند)، access logging به bucket
  `media_logs` با پیشوند `seller-photos/` و سیاست bucket که فقط اتصال بدون TLS را deny می‌کند
  (هیچ دسترسی عمومی/CloudFront وجود ندارد).
- **IAM task role:** فقط `s3:GetObject/PutObject/DeleteObject` روی
  `<seller_photos_key_prefix>/*` (پیش‌فرض `seller-photos`) و `kms:Decrypt/GenerateDataKey` روی
  همان کلید؛ بدون `s3:ListBucket`، بدون ARN سطح bucket و بدون wildcard.
- **تزریق env به API task:** `Storage__SellerPhotosProvider=S3`،
  `Storage__SellerPhotosS3__Bucket`، `Storage__SellerPhotosS3__Region` و
  `Storage__SellerPhotosS3__Prefix` (از `seller_photos_key_prefix`؛ در هر سه tfvars نمونه
  تنظیم شده است). `ServiceUrl`/`ForcePathStyle` فقط در compose برای MinIO ست می‌شوند.
- **compose:** `minio-init` یک bucket خصوصی `velora-seller-photos` بدون هیچ policy عمومی می‌سازد
  و API با همان env به MinIO وصل می‌شود.
- **وضعیت:** `terraform validate` (root/bootstrap) و
  `node tools/security/check-terraform-seller-photos.mjs` سبزند؛ اما آپلود/خواندن/حذف واقعی،
  اعمال سیاست‌های KMS/S3 و پاک‌سازی اشیای مصرف‌نشده فقط پس از اولین apply روی AWS/MinIO قابل
  تأیید است و هنوز تأیید نشده‌اند (بخش ۶ و محدودیت ۱۱). هزینهٔ KMS CMK باید در بودجه لحاظ شود.

### ۳.۵. بودجه و هشدار هزینه (AWS Budgets اختیاری)

- متغیر `monthly_budget_limit_usd` پیش‌فرض `0` دارد (بودجه غیرفعال) و با validation فقط مقادیر
  نامنفی را می‌پذیرد. مقدار مثبت، `aws_budgets_budget.monthly_cost` از نوع `COST`، ماهانه و USD
  می‌سازد و اعلان‌های ۸۰٪ مصرف واقعی (`ACTUAL`) و ۱۰۰٪ پیش‌بینی‌شده (`FORECASTED`) را به
  SNS topic همان هشدارها (`alerts`) می‌فرستد؛ یک `aws_sns_topic_policy` هم انتشار
  `budgets.amazonaws.com` را فقط برای همین حساب مجاز می‌کند.
- بودجه **در سطح حساب** است (فیلتر هزینه بر اساس تگ ندارد)؛ اگر چند محیط روی یک حساب deploy
  می‌شوند، فقط یکی را فعال کنید یا بعداً فیلتر تگ اضافه شود. مقادیر نمونه‌ها (staging=200،
  prod=600، dev=0) فقط placeholder هستند و باید با سقف مصوب (ADR-009 / G0-OD-03) جایگزین
  شوند؛ تا زمان تأیید سقف، بودجهٔ واقعی اثبات‌شده‌ای وجود ندارد.
- بررسی ایستا: `node tools/security/check-terraform-budget.mjs` (شامل تست‌های واحد).

### ۳.۶. مانیتورینگ ابری اختیاری (AMP + Alertmanager/SNS)

- متغیر `enable_cloud_observability` پیش‌فرض `false` است؛ در نمونه‌های staging/prod روی `true` و در
  dev روی `false` تنظیم شده است. با مقدار `true`، `infra/terraform/observability.tf` این‌ها را
  می‌سازد: workspace از **Amazon Managed Service for Prometheus (AMP)** با نام
  `<project>-<environment>-prometheus`؛ تعریف Alertmanager با receiver `sns_configs` روی SNS topic
  اختصاصی `<project>-<environment>-prometheus-alerts` (SigV4 با `var.aws_region`،
  `send_resolved: true`، مسیر page با repeat 1h و ticket با repeat 12h و `inhibit_rules` هم‌راستا با
  Alertmanager محلی)؛ rule group namespace که فایل committed
  `infra/observability/alert-rules.yaml` را load می‌کند؛ SNS topic policy محدود به
  `aps.amazonaws.com` با شرط‌های `aws:SourceAccount` و `aws:SourceArn` همین workspace؛ subscription
  اختیاری `alarm_email`؛ و policy/attachment `aps:RemoteWrite` فقط روی همین workspace ARN برای
  task role API.
- خروجی‌های مرتبط: `cloud_observability_enabled`، `prometheus_workspace_id`،
  `prometheus_workspace_arn`، `prometheus_remote_write_endpoint`، `prometheus_alerts_topic_arn`.
- **ADOT collector sidecar:** با `enable_cloud_observability=true` به task definition API یک
  کانتینر غیرحیاتی `adot-collector` با `adot_collector_image` (پیش‌فرض pin‌شده
  `public.ecr.aws/aws-observability/aws-otel-collector:v0.40.0`؛ validation تگ `:latest` را رد
  می‌کند) اضافه می‌شود. `AOT_CONFIG_CONTENT` آن OTLP gRPC/HTTP را می‌گیرد و متریک‌ها را با
  `prometheusremotewrite` + `sigv4auth` (`service=aps`، `region=var.aws_region`) به endpoint همان
  AMP workspace می‌فرستد؛ task role API فقط `aps:RemoteWrite` روی همان workspace ARN دارد. اگر
  `otel_endpoint` خالی باشد API خودکار به `http://127.0.0.1:4317` وصل می‌شود. لاگ sidecar در log
  group `/ecs/<name>/adot-collector` است (خروجی `adot_collector_log_group_name`).
- **Dashboard:** `aws_cloudwatch_dashboard.operations` با نام `<name>-operations` (خروجی
  `cloudwatch_operations_dashboard_name`) widget وضعیت alarmها و نمودارهای native ECS/ALB/RDS/Redis
  را نشان می‌دهد. داشبورد SLO در AMP/Grafana نیازمند Amazon Managed Grafana یا Grafana Cloud است که
  هنوز provision نشده؛ dashboard محلی `infra/observability/grafana/dashboards/velora-overview.json`
  همچنان برای compose است.
- **Amazon Managed Grafana (اختیاری):** با `enable_cloud_grafana=true` (همراه
  `enable_cloud_observability=true`) workspace با `AWS_SSO`/`SERVICE_MANAGED`/دیتاسورس `PROMETHEUS`
  و IAM role با policy محدود AMP query ساخته می‌شود؛ خروجی‌ها `grafana_workspace_endpoint` و
  `grafana_workspace_id` هستند. پیش‌نیاز: IAM Identity Center فعال و تأیید هزینهٔ per-user. پس از
  apply، داده‌ی AMP را به‌عنوان datasource با SigV4 تنظیم و `velora-overview.json` را از طریق
  Grafana API/UI import کنید (API token در state نگه‌داری نمی‌شود). apply/ورود کاربر/import داشبورد
  تأییدنشده است.
- **تحویل و alarms:** `sns_alerts_delivery_failed` و `sns_prometheus_alerts_delivery_failed`
  (مشروط) شکست تحویل `AWS/SNS NumberOfNotificationsFailed` را به topic `alerts` alarm می‌کنند.
  CloudWatch Alarms شامل `ecs_api_cpu_high`، `ecs_api_memory_high`، `ecs_web_cpu_high`،
  `ecs_web_memory_high` و `alb_target_response_time_high` (علاوه بر شش alarm قبلی) به SNS `alerts`
  وصل‌اند.
- **محدودیت‌ها:** collector فقط pipeline متریک دارد و traces/logs را به AMP صادر نمی‌کند؛ تا اولین
  apply واقعی و remote-write موفق، AMP متریکی ندارد و قواعد probe-based (مانند
  `up{job="alertmanager"}` یا `probe_success`) بدون scraper/prober واقعی fire نمی‌شوند. تحویل واقعی
  SNS → email/pager/Slack باید پس از apply و تأیید subscription در AWS تست شود؛ Alertmanager ابری
  به `alert-forwarder` وصل نیست و WhatsApp/Slack/Chatbot خودکار نیست. AMP/CloudWatch/SNS هزینه دارند
  و باید در سقف بودجه لحاظ شوند.
- بررسی ایستا: `node tools/security/check-terraform-observability.mjs` (شامل تست‌های واحد).

## ۴. مهاجرت پایگاه‌داده (جدا از startup اپ)

1. اجرای job مهاجرت با ایمیج API (طبق `docs/operations/runbooks/migration-job.md`) روی
   سابنت private با دسترسی به RDS؛ ترتیب Catalog → Commerce → Inventory → Identity → Platform → Content.
   RDS `publicly_accessible=false` است، بنابراین GitHub runner نمی‌تواند مستقیم وصل شود. در مسیر
   AWS، `cd.yml` با `vars.DEPLOY_TARGET=ecs` در staging (job `deploy-staging`) و production (job
   `migrate-production`) دستور `node tools/deploy/ecs-migrate.mjs --image <api>@<digest> --environment ...`
   را اجرا می‌کند؛ این ابزار task definition `<name>-migrate` را با network configuration سرویس API
   (subnet خصوصی، SG، `assignPublicIp=DISABLED`) و override ایمیج digest جدید اجرا می‌کند و فقط با
   exit code صفر کانتینر `migrate` موفق اعلام می‌کند. task definition در `infra/terraform/migrate.tf`
   تعریف شده است و با `Velora__MigrateOnly=true` همان ترتیب migration + seeders را بدون باز کردن پورت
   اجرا می‌کند. مسیر مستقیم `apply-migrations.sh` فقط برای deploy با hook/دسترسی DB (غیر ECS) باقی است.
   وضعیت: کد و static/unit tests سبز، اجرای واقعی ECS run-task/RDS هنوز تأیید نشده است.
2. تأیید locale/افزونه‌ها (`UTF-8`، `LC_CTYPE` غیر-C، `pg_trgm`، `unaccent`) و سپس Seed
   داده‌ی معتبر (یا داده‌ی واقعی با مجوز).
3. پس از موفقیت و `verify`، متغیر `database_applied=true` (و `Commerce__DatabaseApplied=true`)
   را در tfvars اعمال کنید؛ تا آن زمان API باید بدون auto-migrate و با `DatabaseApplied=false`
   بالا بیاید.

## ۵. ایمیج‌ها و سرویس‌ها

1. build/push ایمیج‌های GitHub Actions (`.github/workflows/cd.yml`) به GHCR و (در صورت
   `vars.DEPLOY_TARGET=ecs` و login به ECR) به مخازن ECR همین Terraform
   (`velora-staging/api|web` و `velora-prod/api|web`) با تگ `git-sha`؛ digest هر دو رجیستری یکسان است.
2. `api_image` و `web_image` در tfvars فقط برای bootstrap اولیه/تعریف task definitionها استفاده
   می‌شوند (باید immutable/digest‌دار باشند). سرویس‌های ECS اکنون `lifecycle.ignore_changes =
   [desired_count, task_definition]` دارند تا pipeline مالک revision مستقر باشد؛ در هر انتشار
   `tools/deploy/ecs-deploy.mjs` task definition جدید با ایمیج digest-pinned ثبت می‌کند، هر دو سرویس
   را به آن اشاره می‌دهد، تا `services-stable`/COMPLETED صبر می‌کند و در خطا/timeout به revision قبلی
   برمی‌گردد. برای مسیر ECS باید یک بار Terraform را با task definitionهای پایه و `migrate.tf` apply
   کرده باشید تا خانواده‌ها و نقش‌های IAM وجود داشته باشند.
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
- [ ] CloudWatch Logs API/Web دریافت می‌شود؛ CloudWatch Alarms (شامل ECS CPU/Memory، ALB p95 و SNS delivery failures) در SNS `alerts` فعال‌اند؛ OTel فقط با `otel_endpoint` غیرخالی یا sidecar فعال است. در صورت `enable_cloud_observability=true`، وجود AMP workspace/rule namespace و Alertmanager definition و subscription تأییدشدهٔ SNS `prometheus_alerts`، اجرای sidecar `adot-collector` و remote-write موفق (SigV4) و داده‌داشتن dashboard عملیاتی بررسی شود؛ قواعد probe-based بدون scraper/prober fire نمی‌شوند. در صورت `enable_cloud_grafana=true`، workspace/ورود کاربر/import داشبورد Grafana از AMP بررسی شود. wiring محلی Prometheus/Alertmanager/blackbox/Grafana/alert-forwarder در compose فقط static و unit-tested است و runtime ابری/محلی آن تأیید نشده است. برای on-call واقعی، `ALERT_FORWARD_URL`/`ALERT_FORWARD_TOKEN` را از secret store تزریق و با synthetic alert تحویل page/ticket/resolved را تأیید کنید.
- [ ] بکاپ/PITR RDS فعال (`db_backup_retention_days` بین ۱–۳۵، پیشنهاد ≥۱۴)؛ رویهٔ فصلی و جدول شواهد در `docs/operations/runbooks/database-restore.md` آمده؛ یک restore drill با `tools/db/restore-pitr.mjs` روی نمونه‌ی جدا و سپس `tools/db/verify.mjs --strict` انجام و RTO/RPO ثبت شد (تا امروز فقط dry-run/مولد فرمان unit-tested است، نه اجرای AWS).
- [ ] smoke/k6 و تست rollback (deployment circuit breaker) مستند شد
- [ ] Media: آداپتور S3 پیاده‌سازی شده (`Media:Provider=S3`، task role scoped روی
      `<prefix>/quarantine/*` و `<prefix>/processed/*`، bucket policy فقط اجازه‌ی CloudFront
      برای `<prefix>/processed/*` را می‌دهد) و presigned direct-to-quarantine
      (`POST .../media/presign` → PUT → `/media/complete`) برای آن پیاده و روی S3 جعلی تست شده
      است؛ فقط پس از اولین apply واقعی روی حساب AWS quarantine/private، CORS/PUT presigned و
      serving processed از CloudFront تأیید شود. AVIF/tiles/360 صریحاً معوق‌اند. wiring محلی
      compose/MinIO هم اضافه شده اما runtime آن (Docker/WSL) تأیید نشده است.
- [ ] Seller photos (I-20): آداپتور S3 (`Storage:SellerPhotosProvider=S3`، گزینه‌های غیرحساس
      `Storage:SellerPhotosS3:Bucket/Region/ServiceUrl/ForcePathStyle/Prefix` و زنجیره‌ی
      اعتبارنامه‌ی پیش‌فرض AWS SDK) پیاده شده و با fake object client unit-tested است؛ پیکربندی
      نامعتبر در زمان resolve سرویس fail-closed است و هرگز به دیسک محلی fallback نمی‌کند.
      Terraform اکنون bucket خصوصی KMS-رمزنگاری‌شدهٔ `seller_photos`، IAM محدود task role و
      envهای `Storage__SellerPhotos*` را (بخش ۳.۴) و compose هم bucket خصوصی MinIO را سیم‌کشی
      کرده است؛ `node tools/security/check-terraform-seller-photos.mjs` این invariants را ایستا
      تضمین می‌کند. پس از اولین apply باید صحت واقعی این موارد تأیید شود: bucket خصوصی (بدون
      public policy/CloudFront)، کارکرد KMS key policy/rotation، task role با
      `s3:GetObject/PutObject/DeleteObject` روی `<prefix>/*`، خواندن/حذف از طریق endpointهای
      مالک و حذف خودکار آپلودهای مصرف‌نشده. این runtime هنوز تأیید نشده است.
- [ ] Redis: API task با `Cart__Provider=Redis` و connection string TLS (از Secrets Manager) به
      ElastiCache وصل است؛ پس از apply تأیید کنید cart بین دو task مشترک است، `/health/ready` مقدار
      `cart=Healthy` دارد، در قطعی Redis `Degraded` می‌شود و alert `VeloraCartRedisFallback` firing
      می‌شود؛ هم‌راستایی secret `redis_url` با `TF_VAR_redis_auth_token` آزمون شود (RBAC/ACL
      الستیکی هنوز پیاده نشده است).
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
   شده است؛ Terraform auth token را از `TF_VAR_redis_auth_token` روی ElastiCache تنظیم و
   connection string را از Secrets Manager تزریق می‌کند، اما مقدار واقعی secret/هم‌راستایی آن
   پس از apply باید تأیید شود؛ RBAC/ACL الستیکی پیاده نشده و رفتار واقعی Redis/ElastiCache چند
   task پس از apply و در برابر قطعی باید تأیید شود. در fallback، cart بین instanceها مشترک نیست.
5. مانیتورینگ ابری در Terraform تعریف شده (اختیاری با `enable_cloud_observability=true`:
   AMP workspace، Alertmanager/SNS، rule namespace از `alert-rules.yaml`، سیاست محدود
   `aps:RemoteWrite`، sidecar `adot-collector` با SigV4، CloudWatch operations dashboard و
   Managed Grafana اختیاری؛ به‌علاوه alarmهای ECS/ALB/SNS-delivery در `alarms.tf`) اما **apply
   نشده و remote-write/تحویل واقعی SNS آزموده نشده است**؛ `otel_endpoint` خالی فقط وقتی cloud
   observability خاموش است صادرات را خاموش می‌کند. استک محلی compose (collector با exporter
   Prometheus، Prometheus، Alertmanager، blackbox-exporter، Grafana و alert-forwarder) فقط
   config/static/unit تأیید شده؛ scrape/firing واقعی و تحویل به receiver paging/email/chat تأیید
   نشده است (`ALERT_FORWARD_URL` واقعی لازم است؛ بدون آن forwarder صریحاً local-sink است). alert
   `VeloraCartRedisFallback` اضافه شده اما firing آن تأیید نشده است.
6. admin BFF/allowlist/step-up/impersonation در کد نیست (در MVP-0 مدیریت از طریق CLI/DB
   با کنترل عملیاتی انجام می‌شود و باید محدود بماند).
7. WAFv2، autoscaling ECS، CloudWatch alarms/SNS، storage autoscaling، Performance Insights،
   Enhanced Monitoring، VPC flow logs، S3 lifecycle/access logging و DynamoDB PITR در Terraform
   اضافه شده‌اند (فقط static؛ apply نشده)؛ image signing/provenance/SBOM attestation و Trivy gate
   روی digest در `cd.yml` (cosign/attestation) تعریف شده‌اند اما اجرای واقعی GitHub Actions
   تأییدنشده است (رویه/تنظیمات در [`ci-cd.md`](ci-cd.md)). مسیر واقعی Terraform plan/apply
   (`.github/workflows/infra-deploy.yml` با OIDC) و مسیر ECS deploy/migrate/rollback
   (`DEPLOY_TARGET=ecs`، `tools/deploy/ecs-deploy.mjs`، `tools/deploy/ecs-migrate.mjs`،
   `infra/terraform/migrate.tf`) اضافه و با CI Guardian/تست واحد/`terraform validate` بررسی شده‌اند
   اما هیچ‌کدام روی GitHub/AWS اجرا نشده‌اند؛ OIDC roleها، ECR push واقعی، run-task مهاجرت روی RDS
   خصوصی، register/update سرویس ECS و rollback واقعی همچنان تأییدنشده‌اند؛ هشدار هزینه اکنون از طریق AWS Budgets
   اختیاری (`monthly_budget_limit_usd`، بخش ۳.۵؛ سطح حساب و بدون فیلتر تگ) پشتیبانی می‌شود اما
   مقدار مصوب بودجه هنوز باز است (G0-OD-03) و اجرای واقعی آن روی حساب AWS تأییدنشده است؛
   گارد سیاست داخلی `check-terraform-policy.mjs` اضافه شده اما ابزارهای خارجی policy-as-code،
   drift واقعی (اجرای هفتگی `drift.yml`) و rate-limit لبه‌ای هنوز کامل/تأییدنشده نیستند.
8. locale/افزونه‌های PG 17 در ایجاد دیتابیس واقعی باید تأیید شوند.
9. key ring مشترک Data Protection (EFS/KMS/access point) و تزریق `DataProtection__KeysPath`/`DataProtection__ApplicationName` در Terraform پیاده و با `validate`/بررسی ایستا تأیید شده است، اما **apply نشده** و mount واقعی Fargate با IAM auth/TLS، نوشتن کلید توسط UID 1654، رمزگشایی متقابل چند task و restore از backup EFS/AWS Backup هنوز روی AWS تأیید نشده‌اند؛ چند instance ECS تا این آزمون‌ها قابل اتکا نیستند. هزینه‌ی EFS/KMS CMK نیز باید در بودجه لحاظ شود.
10. PITR/بکاپ: رترنشن RDS، `delete_automated_backups` در prod، ابزار `tools/db/restore-pitr.mjs`، رویهٔ فصلی PITR/جدول شواهد در `database-restore.md` و قالب/‏wrapper ‏pgBackRest فقط با `validate`/static و unit test تأیید شده‌اند؛ هیچ restore واقعی روی نمونه‌ی جدا، WAL archiving واقعی یا اندازه‌گیری RTO/RPO انجام نشده است. runtime compose (Docker/WSL) نیز اجرا نشده و اجرای واقعی CI/GitHub Actions روی HEAD فعلی پس از این تغییرات انجام نشده است.
11. Seller photos (I-20): bucket خصوصی S3 با KMS CMK اختصاصی، سیاست TLS/بدون‌عمومی، logging، IAM محدود task role و envهای `Storage__SellerPhotos*` در Terraform و bucket خصوصی MinIO در compose سیم‌کشی و با `terraform validate`/`check-terraform-seller-photos.mjs` ایستا تأیید شده‌اند؛ اما apply نشده و تست runtime آپلود/خواندن/حذف/پاک‌سازی و کارکرد واقعی KMS/S3/MinIO هنوز انجام نشده است. پیش‌فرض Development/تست (بدون envهای compose) همچنان دیسک محلی است؛ در compose عمداً S3/MinIO خصوصی فعال شده است.

## ۸. تکمیل/به‌روزرسانی

پس از اولین `apply` موفق staging: خروجی‌ها/زمان/نسخه‌ی Terraform را اینجا ثبت کنید و
موارد Checklist را تیک بزنید. تا آن زمان این runbook «آماده‌نشده برای Production» است.
