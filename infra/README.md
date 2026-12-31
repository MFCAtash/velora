# IaC (§۳۱ + §۶.۲.۴ + ADR-009)

زیرساخت به‌صورت **Infrastructure-as-Code** با **Terraform** برای AWS (پیشنهاد `eu-central-1`؛
نیازمند تأیید کاربر + حساب ابری). **وضعیت صادقانه:** کد با `terraform fmt` و
`terraform validate` (نسخه‌ی ۱.۱۷.۳؛ root و bootstrap) و بررسی ایستای
`node tools/security/check-terraform-data-protection.mjs`،
`node tools/security/check-terraform-media.mjs` و
`node tools/security/check-runtime-wiring.mjs` بررسی شده و در CI گیت می‌شود، اما
**هیچ‌بار `plan`/`apply` روی حساب واقعی انجام نشده است**؛ نه cloud account در دسترس بود و نه
credential. wiring محلی compose (MinIO/Redis/Observability) هم فقط static بررسی شده چون
Docker/WSL در این محیط در دسترس نیست.

مبنا: ADR-009، `docs/security/secrets-policy.md`، `docs/security/secrets-management.md`،
`docs/operations/runbooks/cloud-deploy.md`، `docs/discovery/g0-decision-pack.md`.

## ساختار

```
infra/
  terraform/
    versions.tf        # Terraform >= 1.9، provider aws pin 6.75.0، backend s3
    variables.tf       # ورودی‌ها + validation
    locals.tf          # نام‌گذاری، تگ‌ها، URL
    network.tf         # VPC 10.20.0.0/16، ۲ AZ، public/app/data subnets، NAT، S3 endpoint، SGs
    database.tf        # RDS PostgreSQL 17، پارامترها (force_ssl)، رمز مدیریت‌شده‌ی RDS
    cache.tf           # ElastiCache Redis 7.1 (cache/session)
    storage.tf         # S3 خصوصی رسانه + CloudFront با OAC + هدرهای امنیتی
    data_protection.tf # key ring مشترک Data Protection: EFS رمزنگاری‌شده با KMS CMK، access point، سیاست TLS، backup
    ecr.tf             # مخازن API/Web، IMMUTABLE، scan-on-push، lifecycle
    compute.tf         # CloudWatch Logs، IAM execution/task، ECS Fargate، ALB + routing، Route53
    migrate.tf         # task definition یک‌بارمصرف `<name>-migrate` (MigrateOnly؛ نه سرویس ECS) + log group
    alarms.tf          # SNS alerts، بودجه اختیاری AWS و CloudWatch alarmها (RDS/Redis/ALB/ECS)
    observability.tf   # AMP اختیاری (enable_cloud_observability): workspace، Alertmanager/SNS، rule namespace، IAM remote-write
    secrets.tf         # فقط «ظرف» secret برای VELORA_DB_URL و SMTP (مقدار خارج از state)
    outputs.tf         # خروجی‌های اتصال/استقرار
    bootstrap/main.tf  # یک‌بار: S3 state bucket + DynamoDB lock table
    envs/*.example     # نمونه‌ی tfvars برای dev/staging/prod (مقادیر جای‌نگهدار)
  backup/
    pgbackrest.conf.example # قالب S3 برای PostgreSQL خودمدیریت‌شده؛ بدون credential
  README.md
```

wiring محلی/ابری مرتبط بیرون از `infra/terraform` اینجاست: `compose.yaml` +
`docker/minio/processed-anonymous.json` (bucket `velora-media` و خواندن ناشناس فقط
`processed/*`)، `docker/nginx/nginx.conf` (پروکسی `/media/processed/` به MinIO)،
`docker/otel/config.yaml` + `docker/prometheus/prometheus.yml` +
`docker/alertmanager/alertmanager.yml` + `docker/blackbox/blackbox.yml` و
`infra/observability/alert-rules.yaml`.

> policy-as-code (OPA/conftest/checkov) هنوز اضافه نشده و پوشه‌ای برای آن ساخته نشده است.

## معماری مرجع (پیشنهادی)

- **شبکه:** VPC با ۲ AZ؛ سابنت‌های public (فقط ALB/NAT)، private-app (ECS tasks)،
  private-data (RDS/Redis). یک NAT در dev/staging و یک NAT به‌ازای هر AZ در prod
  (`single_nat_gateway=false`). S3 Gateway Endpoint برای ترافیک ECR/S3.
- **ورود ترافیک:** یک دامنه (`app_domain`) روی ALB: مسیرهای `/api/*` و
  `/health/*` → API (پورت 8080)؛ بقیه → Web (nginx، پورت 80)؛ `/media/*` دیگر به API نمی‌رود
  (رسانهٔ processed از CloudFront و mediaهای استاتیک از Web سروی می‌شود). HTTPS با ACM
  (`acm_certificate_arn`)؛ بدون آن فقط dev/آزمایشی HTTP.
- **API:** ایمیج `docker/Dockerfile` (پورت 8080، `curl` برای healthcheck). محیط:
  `ASPNETCORE_ENVIRONMENT=Production`, `HostAllowlist__AllowedHosts`, `Cors__AllowedOrigins__0`,
  `Seo__BaseUrl`, `Catalog__Visibility__RequirePublishedForPublicReads`,
  `Commerce__DatabaseApplied`, `Outbox__Enabled`, `Outbox__RelayMode=Hangfire` (یک job
  تکرارشونده‌ی `outbox-dispatcher` روی صف اختصاصی با schema `hangfire`؛ بدون dashboard)،
  `Otel__*`, `Media__Provider=S3` و
  `Media__S3__*` (آداپتور S3، ADR-028)، `Cart__Provider=Redis` و
  `Cart__Redis__ConnectionString` (TLS به endpoint الستیکی؛ بدون secret در state).
  رمز اتصال از Secrets Manager با نام `VELORA_DB_URL` تزریق می‌شود (Program.cs آن را به
  `ConnectionStrings__*` همه‌ی ماژول‌ها map می‌کند).
- **Web:** ایمیج `docker/web.Dockerfile` (nginx پورت 80، خروجی SSG ADR-003).
- **چرخهٔ استقرار ECS:** سرویس‌های `aws_ecs_service` (API/Web) در `compute.tf` روی
  `lifecycle.ignore_changes = [desired_count, task_definition]` تنظیم شده‌اند؛ Terraform فقط
  زیرساخت/تعریف اولیه را مدیریت می‌کند و به‌روزرسانی revision و rollback در `cd.yml` با
  `tools/deploy/ecs-deploy.mjs` (digest-pinned) انجام می‌شود. task definition یک‌بارمصرف
  `<project>-<env>-migrate` در `migrate.tf` فقط برای job مهاجرت است (نه سرویس/startup اپ) و با
  `Velora__MigrateOnly=true` هر شش ماژول را به‌ترتیب migrate/seed و سپس exit می‌کند؛
  `tools/deploy/ecs-migrate.mjs` آن را داخل subnet خصوصی اجرا می‌کند. جزئیات در
  [`docs/operations/runbooks/ci-cd.md`](../docs/operations/runbooks/ci-cd.md).
- **داده:** RDS PostgreSQL 17 با `manage_master_user_password=true` (رمز ساخته و چرخش‌شده
  توسط RDS در Secrets Manager؛ **رمز در state نیست**)، `rds.force_ssl=1`، `storage_encrypted=true`،
  `backup_retention_period=var.db_backup_retention_days` (اعتبارسنجی ۱–۳۵ روز، پیش‌فرض ۱۴؛
  output `db_backup_retention_days`)، `delete_automated_backups=false` فقط در prod و
  deletion protection در prod. ابزار برنامه‌ریزی/اجرای restore PITR:
  `tools/db/restore-pitr.mjs` (dry-run پیش‌فرض؛ `--execute` برای AWS CLI). Redis 7.1
  (ElastiCache) با رمزنگاری at-rest/in-transit؛ سبد خرید از طریق Redis adapter استفاده
  می‌کند و در قطعی به fallback in-process با health `Degraded` برمی‌گردد. auth token/RBAC
  در صورت نیاز ElastiCache هنوز سیم‌کشی نشده و باید پیش از production تأیید شود.
- **رسانه:** S3 خصوصی (Block Public Access، نسخه‌بندی، SSE-S3، lifecycle برای multipart
  ناتمام) + CloudFront با OAC (`PriceClass_100` = US/EU) و سیاست هدرهای امنیتی. قانون
  bucket فقط اجازه‌ی CloudFront برای خواندن `<prefix>/processed/*` را می‌دهد؛
  quarantine و هر کلید دیگری باقی می‌مانند (خواندن تنها روی processed).
- **Secrets:** `aws_secretsmanager_secret.db_url` فقط ظرف است؛ مقدار connection string
  توسط اپراتور/CD با `put-secret-value` نوشته می‌شود (runbook). هیچ secret در repo/tfvars/state.
- **Data Protection key ring:** یک EFS اختصاصی (`data_protection.tf`) با رمزنگاری at-rest توسط
  KMS CMK (rotation سالانه فعال، پنجره‌ی حذف ۷–۳۰ روز، سیاست کلید محدود به سرویس EFS با
  `kms:ViaService` و `kms:CallerAccount`)، `throughput_mode=elastic`، mount target در
  سابنت‌های `private-data` هر AZ و SG اختصاصی که فقط NFS/2049 را از SG تسک‌های ECS می‌پذیرد.
  سیاست file system اتصال بدون TLS را deny می‌کند و backup خودکار EFS فعال است. access point
  با UID/GID `1654` (کاربر non-root ایمیج .NET) و ریشه‌ی `/dp-keys` با مجوز `0700` تعریف شده
  است. task definition API این access point را با `transit_encryption=ENABLED` و
  `authorization_config.iam=ENABLED` در `/var/velora/dp-keys` mount می‌کند؛ task role فقط
  `elasticfilesystem:ClientMount` و `ClientWrite` روی همان file system/access point را دارد.
  `DataProtection__KeysPath` (پیش‌فرض `/var/velora/dp-keys`) و
  `DataProtection__ApplicationName` (پیش‌فرض `Velora`) به‌صورت environment غیرحساس تزریق
  می‌شوند. **هیچ کلید/فایل key ring در Terraform state نیست**؛ فقط ID/ARNها و policyها در
  state هستند. فایل‌های `key-*.xml` روی EFS ذخیره می‌شوند و امنیت آن‌ها به KMS at-rest،
  دسترسی `0700`/UID 1654، IAM auth و TLS/SG وابسته است؛ EFS و backupهای آن را باید مانند
  داده‌ی حساس محافظت کرد. تغییر `data_protection_application_name` یا حذف/غیرفعال‌کردن EFS/KMS
  ردیف‌های رمزنگاری‌شده‌ی قبلی outbox/MFA را غیرقابل‌بازگشایی می‌کند.
- **Observability:** CloudWatch Logs برای API/Web با نگهداشت قابل‌تنظیم. OTel فقط وقتی
  `otel_endpoint` غیرخالی باشد فعال می‌شود. بک‌اند ابری به‌صورت opt-in با
  `enable_cloud_observability=true` در `observability.tf` تعریف شده است: **Amazon Managed Service
  for Prometheus (AMP)** workspace، تعریف Alertmanager با receiver `sns_configs` روی SNS topic
  اختصاصی `prometheus_alerts` (page repeat 1h / ticket repeat 12h / `inhibit_rules` هم‌راستا با
  Alertmanager محلی)، rule group namespace از `infra/observability/alert-rules.yaml`، سیاست SNS
  محدود به `aps.amazonaws.com` + `SourceAccount`/`SourceArn` همین workspace، subscription اختیاری
  `alarm_email`، و اجازهٔ `aps:RemoteWrite` فقط روی همین workspace ARN برای task role API. خروجی‌ها
  (`prometheus_workspace_id/arn`، `prometheus_remote_write_endpoint`،
  `prometheus_alerts_topic_arn`) فقط با فعال‌بودن متغیر مقدار دارند. **collector/ADOT، Grafana و
  alert-forwarder ابری هنوز در Terraform نیستند و هیچ apply/runtime اثبات نشده است**؛ قواعد
  probe-based فقط با scraper/prober در مسیر ابری معنا دارند. API task definition در حالت فعال یک
  sidecar غیرحیاتی `adot-collector` (با `adot_collector_image` pin‌شده و validation ردکنندهٔ
  `:latest`) می‌گیرد که OTLP را از `http://127.0.0.1:4317` می‌گیرد و متریک‌ها را با SigV4 به AMP
  remote-write می‌کند؛ اگر `otel_endpoint` صریح خالی باشد API خودکار به همین sidecar وصل می‌شود.
  `aws_cloudwatch_dashboard.operations` وضعیت alarmها و نمودارهای ECS/ALB/RDS/Redis را نشان می‌دهد.
  Amazon Managed Grafana هم opt-in است (`enable_cloud_grafana`، پیش‌فرض `false`): workspace با
  `AWS_SSO`، `SERVICE_MANAGED` و datasource `PROMETHEUS` + IAM role با query محدود AMP
  (`grafana_workspace_endpoint/id`)؛ نیازمند IAM Identity Center و تأیید هزینهٔ per-user است و
  apply/ورود کاربر/import داشبورد آن تأییدنشده باقی مانده است.
  `alarms.tf` علاوه بر شش alarm قبلی، چهار alarm ECS CPU/Memory، `alb_target_response_time_high`
  (p95) و alarmهای شکست تحویل SNS (`sns_alerts_delivery_failed` و
  `sns_prometheus_alerts_delivery_failed`) را به SNS `alerts` وصل می‌کند.
  در سطح محلی، compose یک collector با exporter Prometheus (`:8889`)، Prometheus،
  Alertmanager و blackbox-exporter (probe `/health/ready`) دارد و `infra/observability/alert-rules.yaml`
  را load می‌کند؛ Alertmanager فقط sink محلی است و runtime این استک (Docker/WSL) تأیید نشده است.

## راه‌اندازی remote state (یک‌بار، نیازمند حساب AWS)

```powershell
cd infra/terraform/bootstrap
terraform init
terraform apply -var="state_bucket_name=velora-terraform-state-<account-id>"
# state محلی bootstrap را در جای امن نگه دارید (حاوی فهرست bucket/lock table است).
```

سپس در root:

```powershell
cd infra/terraform
terraform init `
  -backend-config="bucket=velora-terraform-state-<account-id>" `
  -backend-config="key=velora/prod/terraform.tfstate" `
  -backend-config="region=eu-central-1" `
  -backend-config="dynamodb_table=velora-terraform-locks" `
  -backend-config="encrypt=true"
Copy-Item envs/prod.tfvars.example envs/prod.tfvars   # مقادیر واقعی را پر کنید؛ commit نشود
terraform plan -var-file=envs/prod.tfvars -out=tfplan
terraform apply tfplan   # فقط پس از تأیید بودجه/حساب/حساب کاربری و بررسی plan
```

> `versions.tf` عمداً backend خالی (`backend "s3" {}`) دارد تا مقادیر حساب در repo نباشد؛
> `-backend-config` اجباری است. حالت `-backend=false` فقط برای `validate` در CI/محلی است.

### Pipeline دستی `infra-deploy.yml` (OIDC؛ static فقط)

`.github/workflows/infra-deploy.yml` فقط `workflow_dispatch` با `environment` (`staging`/`prod`) و
`action` (`plan`/`apply`) است. هر دو job با `id-token: write` یک role کوتاه‌مدت OIDC را assume
می‌کنند (هیچ کلید ثابت AWS ذخیره نمی‌شود). job `plan` با backend-config از
`vars.TF_STATE_BUCKET`/`vars.TF_LOCK_TABLE`/`vars.AWS_REGION`، نوشتن `secrets.TF_VARS` در
`envs/<env>.tfvars` و `TF_VAR_redis_auth_token: secrets.TF_REDIS_AUTH_TOKEN`، پلن را ساخته و
`tfplan-<env>` (شامل `tfplan`/`plan.txt`) را با retention ۷ روز آپلود می‌کند. job `apply` فقط
وقتی `action=apply` باشد اجرا می‌شود، همان آرتیفکت را دانلود و `terraform apply tfplan` را روی
plan ذخیره‌شده اجرا می‌کند و `tf-outputs-<env>` را آپلود می‌کند. `environment=prod` به GitHub
environment `production` (با required reviewers) نگاشت می‌شود. `cd.yml` با `vars.DEPLOY_TARGET=ecs`
از `vars.ECR_REGISTRY`/`vars.AWS_DEPLOY_ROLE_ARN`/`vars.AWS_REGION` استفاده می‌کند.
تا امروز این pipeline فقط YAML/static (`security:ci` و CI Guardian) بررسی شده و هیچ اجرای واقعی
روی GitHub/AWS نداشته است.

### تشخیص drift و preflight (فقط plan؛ static/unit-tested)

`.github/workflows/drift.yml` هفتگی (دوشنبه ۰۴:۰۰ UTC) و با `workflow_dispatch` (`staging`/`prod`)
همان backend/OIDC/`TF_VARS` را می‌گیرد و `terraform plan -detailed-exitcode` را **بدون apply**
اجرا می‌کند؛ exit code `2` (drift) job را fail می‌کند و `plan.txt`/`drift-summary.txt` در آرتیفکت
`drift-<env>` با retention ۱۴ روز ذخیره می‌شوند. CI Guardian وجود schedule/dispatch، OIDC،
نگاشت `prod` به environment `production`، `-detailed-exitcode`، آپلود آرتیفکت با `if: always()` و
ممنوعیت apply/destroy/state mutation را ایستا تست می‌کند.

`node tools/release/preflight.mjs --environment staging --deploy-target ecs|hook` نام متغیرها/secrets
لازم `cd.yml`/`infra-deploy.yml`/`drift.yml` را (فقط presence/placeholder، بدون چاپ مقدار)،
فایل‌های حیاتی repo و مالکان نقش‌های Go/No-Go را بررسی می‌کند؛ `--strict-owners` برای پیش از
Go/No-Go استفاده می‌شود. تست‌های این ابزار در `tools/quality/lib/release-preflight.test.mjs` و
بخشی از `pnpm quality:test` هستند. هیچ‌کدام جای اجرای واقعی GitHub/AWS را نمی‌گیرند.

## بررسی محلی و CI (بدون credential)

```powershell
terraform fmt -check -recursive
terraform -chdir=infra/terraform init -backend=false -input=false
terraform -chdir=infra/terraform validate
terraform -chdir=infra/terraform/bootstrap init -backend=false -input=false
terraform -chdir=infra/terraform/bootstrap validate
node tools/security/check-terraform-data-protection.mjs
node tools/security/check-terraform-media.mjs
node tools/security/check-terraform-seller-photos.mjs
node tools/security/check-terraform-budget.mjs
node tools/security/check-terraform-observability.mjs
node tools/security/check-terraform-policy.mjs
node tools/security/check-runtime-wiring.mjs
node tools/security/check-observability-wiring.mjs
node --test tools/security/lib/terraform-data-protection.test.mjs
node --test tools/security/lib/terraform-media.test.mjs
node --test tools/security/lib/terraform-observability.test.mjs
node --test tools/security/lib/terraform-policy.test.mjs
node --test tools/security/lib/runtime-wiring.test.mjs
node --test tools/quality/lib/release-preflight.test.mjs
```

همین مراحل در job `infra` در `.github/workflows/ci.yml` با `hashicorp/setup-terraform@v3`
و نسخه‌ی pin‌شده اجرا می‌شوند؛ بررسی‌های ایستای Data Protection، media، policy سراسری و runtime
wiring (بدون credential) هم در همان job و در `pnpm quality:test` (تست‌های
`tools/security/lib/terraform-data-protection.test.mjs`، `terraform-media.test.mjs`،
`terraform-policy.test.mjs`، `runtime-wiring.test.mjs` و `release-preflight.test.mjs`) هستند.
`pnpm security:terraform` همهٔ گاردهای Terraform از جمله `check-terraform-policy.mjs` را اجرا
می‌کند و `pnpm security:runtime` فقط بررسی ایستای runtime wiring را.
**`validate` و بررسی ایستا به‌معنای بررسی ابری/apply نیست**؛ workflow دستی
`infra-deploy.yml`، `drift.yml` (فقط plan) و مسیر ECS در `cd.yml` نوشته و با تست‌های ایستا/واحد
بررسی شده‌اند، اما `terraform plan/apply` واقعی و اجرای AWS/ECS/ECR پس از تأمین حساب، OIDC role
و credential انجام نشده است؛ گارد سراسری `check-terraform-policy.mjs` (RDS/Redis خصوصی و رمزنگاری،
S3 block-public/SSE/logging، ECR IMMUTABLE/scan-on-push، TLS/WAF، ECS خصوصی با circuit-breaker،
migrate task یک‌بارمصرف، retention لاگ‌ها، autoscaling، secret container و پیش‌فرض‌های prod tfvars)
یک اسکن متنی داخلی است و جای checkov/tfsec/OPA یا `terraform plan` واقعی را نمی‌گیرد.

## محدودیت‌های شناخته‌شده (صادقانه)

1. **apply نشده:** هیچ منبع واقعی ساخته نشده؛ صحت نهایی (به‌ویژه IAM/ALB/ElastiCache/CloudFront/KMS/EFS)
   باید در اولین `plan/apply` staging تأیید شود.
2. **ALB health check و `HostAllowlist:AllowedHosts`:** معافیت `/health/*` در
   `HostAllowlistMiddleware` پیاده شده (تست واحد دارد) و target group API فقط `200` را
   موفق می‌شمارد؛ اما این رفتار روی ALB واقعی آزموده نشده است، چون `apply` انجام نشده
   (`docs/operations/runbooks/cloud-deploy.md`).
3. **Media adapter:** پیاده‌سازی آداپتور S3 در کد (`S3MediaFileStore` با AWS SDK 4.1.100.2،
   تنظیم `Media:Provider=S3` و `Media__S3__*`) و static check جدا انجام شده؛
   apply روی حساب واقعی هنوز انجام نشده است. bucket/CDN ساخته می‌شوند و API task
   فقط روی `<prefix>/quarantine/*` و `<prefix>/processed/*` دسترسی S3 دارد. compose/MinIO
   (init bucket + سیاست خواندن فقط `processed/*` + پروکسی nginx) اکنون به API وصل است، اما
   چون Docker/WSL در این محیط نیست اجرای runtime آن تأیید نشده است.
4. **Redis:** آداپتور Redis سبد خرید (`RedisCartSessionStore` با fallback in-process و health
   `Degraded`) پیاده و unit/integration (مسیر fallback) تست شده؛ ElastiCache provision می‌شود
   و compute.tf متغیرهای `Cart__Provider`/`Cart__Redis__ConnectionString` (TLS) را تزریق
   می‌کند. auth token/RBAC در صورت نیاز ElastiCache هنوز سیم‌کشی نشده، apply/runtime چند task
   و رفتار واقعی قطعی Redis تأیید نشده و alert اختصاصی برای cartِ `Degraded` وجود ندارد.
5. **OTel/Observability ابری:** AMP workspace/Alertmanager/rules/SNS/IAM remote-write در
   `observability.tf` تعریف شده‌اند (opt-in، بدون apply واقعی) و collector/ADOT/Grafana/alert-forwarder
   ابری هنوز deploy/provision نشده‌اند؛ `otel_endpoint` خالی یعنی صادرات خاموش (بدون ادعای پایش).
   قواعد probe-based در AMP فقط با scraper/prober واقعی fire می‌شوند و تحویل SNS/email/pager روی
   حساب واقعی آزموده نشده است. استک محلی compose (collector Prometheus exporter، Prometheus،
   Alertmanager، blackbox) فقط static تأیید شده و runtime/firing آن تأیید نشده؛ Alertmanager
   receiver واقعی paging/email ندارد. هزینهٔ AMP/CloudWatch/SNS باید در بودجه لحاظ شود.
6. **پیکربندی دیتابیس:** locale/افزونه‌های PG 17 (UTF-8، `LC_CTYPE` غیر-C، `pg_trgm`,
   `unaccent`) باید در ایجاد/مهاجرت پایگاه‌داده‌ی واقعی تأیید و مستند شوند.
7. **WAF/DAST/امضا/FinOps:** WAF، image signing و cost alarms در Terraform/workflow تعریف
   شده‌اند (فقط static؛ apply/اجرای واقعی تأییدنشده)؛ گارد سیاست داخلی
   `check-terraform-policy.mjs` اضافه شده اما ابزارهای خارجی policy-as-code (checkov/tfsec/OPA)
   و plan/apply واقعی هنوز نه.
8. **PostgreSQL extensions:** RDS اجازه‌ی `CREATE EXTENSION` برای `pg_trgm`/`unaccent` را
   می‌دهد اما باید در migration/دیتابیس عملیاتی اجرا و تست شود.
9. **Data Protection روی AWS:** EFS/KMS/access point/سیاست‌ها/تزریق متغیرها در Terraform
   نوشته و با `validate` و تست ایستا بررسی شده‌اند، اما **mount واقعی EFS روی Fargate با IAM auth/TLS،
   نوشتن `key-*.xml` توسط UID 1654، رمزگشایی متقابل دو API task و restore از backup EFS/AWS Backup
   هنوز روی حساب AWS تأیید نشده‌اند** (apply انجام نشده). هزینه‌ی EFS و KMS CMK هم باید در
   Pricing Calculator/بودجه‌ی تأییدشده لحاظ شود. key ring بین همه‌ی taskها مشترک است، ولی تا
   انجام این آزمون‌ها چند instance ECS «تأییدنشده» است؛ برای اولین استقرار staging یک API task
   کافی است و پس از تأیید mount/key ring می‌توان به ۲ task رساند.
10. **PITR:** retention/delete-backups در Terraform و ابزار restore/pgBackRest آماده‌اند اما
    apply ابری، WAL archiving واقعی، اجرای restore روی نمونه‌ی جدا و اندازه‌گیری RTO/RPO
    انجام نشده؛ فقط dry-run/command builder و تست‌ها بررسی شده‌اند.
11. **ECS deploy/migrate، drift و presign UI:** pipeline `infra-deploy.yml` (OIDC plan/apply)،
    `drift.yml` (فقط plan هفتگی/دستی با `-detailed-exitcode`)، `migrate.tf`،
    `ecs-deploy.mjs`/`ecs-migrate.mjs` و `tools/release/preflight.mjs` فقط static/unit-tested
    هستند؛ `terraform plan/apply`، تشخیص drift واقعی، ثبت task definition جدید، اجرای migrate
    task در subnet خصوصی با دسترسی RDS/EFS/Secrets Manager، انتظار stability و rollback خودکار
    روی ECS واقعی تأیید نشده‌اند. UI آپلود رسانهٔ خودرو (presign + multipart fallback) با
    MSW/Playwright تست شده اما اتصال به presign واقعی S3/MinIO و اسکن/پردازش end-to-end در
    مرورگر واقعی تأیید نشده است.

## پیوندها

- [`docs/discovery/g0-decision-pack.md`](../docs/discovery/g0-decision-pack.md)
- [`docs/operations/runbooks/cloud-deploy.md`](../docs/operations/runbooks/cloud-deploy.md)
- [`docs/security/secrets-management.md`](../docs/security/secrets-management.md)
- [`docs/adr/ADR-009-hosting-budget.md`](../docs/adr/ADR-009-hosting-budget.md)
