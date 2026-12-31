# P5 / P6 — Production Deployment + Launch (scaffold + checklist)

> **صادقانه:** این سند + scaffoldها انجام شد، اما **هیچ‌چیز روی cloud اعمال/اجرا نشده**. بدون Docker daemon، PostgreSQL، cloud account، secrets و CI runtime هیچ claim «deployed/verified» نیست. P5/P6 نیاز به انتخاب cloud/region و تصمیم تو دارد.

## محیط‌ها
local (compose) · CI (ephemeral PG 17) · staging (شبیه prod) · production.

## IaC
`infra/terraform/` شامل VPC/ALB/ECS Fargate/RDS PostgreSQL 17 (`manage_master_user_password=true`، `storage_encrypted=true`، `backup_retention_period` ۱–۳۵ روز با `delete_automated_backups=false` در prod)/ElastiCache (at-rest/in-transit encryption + تزریق `Cart__Provider=Redis` و connection string TLS)/S3+CloudFront/ECR/Secrets Manager/CloudWatch و EFS رمزنگاری‌شده با KMS CMK برای key ring مشترک Data Protection (access point با UID 1654، SG فقط NFS از ECS، سیاست TLS-only، backup خودکار، mount با TLS/IAM و تزریق `DataProtection__KeysPath`/`DataProtection__ApplicationName`)، bucket خصوصی جداگانه با KMS CMK اختصاصی/IAM محدود/تزریق `Storage__SellerPhotos*` برای عکس‌های فروشنده (I-20)، و بودجهٔ اختیاری AWS Budgets (`monthly_budget_limit_usd`؛ هشدار ۸۰٪ actual و ۱۰۰٪ forecasted به SNS alerts). remote state از `bootstrap/` (S3 + DynamoDB lock). **هیچ secret/key material در repo/tfvars/state**. `fmt`/`validate` (Terraform پرتابل 1.17.3، root + bootstrap، ۲۰۲۶-۱۲-۳۱) و static checkها سبز؛ **apply نشده** (نیازمند حساب/بودجه/تأیید و آزمون runtime ابری؛ auth token/RBAC الستیکی در صورت نیاز هنوز سیم‌کشی نشده؛ بودجه سطح حساب و فاقد فیلتر تگ است). جزئیات: [`infra/README.md`](../../infra/README.md) + [`runbooks/cloud-deploy.md`](runbooks/cloud-deploy.md).

## CI/CD
`.github/workflows/cd.yml`: verify (تست‌های Unit/Architecture/Integration + coverage gate + vuln/gitleaks/SBOM + گارد workflow) → staging migrate → build + Trivy scan (Critical/High gate روی digest) + تولید SBOM CycloneDX + cosign keyless + attestationهای provenance/SBOM برای هر دو ایمیج → push → **migration job جدا از app startup** → staging → smoke/k6 → ثبت `STAGING_LAST_GOOD_SHA` → rollback staging در خطا. مسیر production با تأیید دستی (GitHub environment `production`) جداست: `migrate-production` → deploy (payload بر اساس digest) → smoke/k6 → ثبت `PRODUCTION_LAST_GOOD_SHA` → rollback production در خطا. ترتیب تصحیح شد: migration staging قبل از build ایمیج web اجرا می‌شود (web image مسیرهای SSG را در برابر API مهاجرت‌شده prerender می‌کند) و deploy فقط بعد از build/push و migrate انجام می‌شود. هر دو job مهاجرت تست‌های آفلاین `tools/db/lib/*.test.mjs`، `check-sql` و `check-migration-safety` را قبل از apply اجرا می‌کنند؛ `SMOKE_BASE` در همهٔ jobهای smoke یکسان است و `verify` از PostgreSQL 17 با همان locale/checksums CI استفاده می‌کند. migration order: Catalog → Commerce → Inventory → Identity → Platform → Content. **production startup بدون auto-migrate.** همهٔ actionها در `ci.yml`/`nightly.yml`/`cd.yml` به SHA کامل با کامنت نسخه پین شده‌اند، همهٔ jobها `timeout-minutes` دارند و `permissions` سطح workflow خواندنی است. `ci.yml` یک job مستقل `infra` برای `terraform fmt -check -recursive` + `init -backend=false` + `validate` (root و bootstrap) + `node tools/security/check-terraform-data-protection.mjs` + `check-terraform-media.mjs` + `check-terraform-seller-photos.mjs` + `check-terraform-budget.mjs` + `check-terraform-observability.mjs` + `check-terraform-policy.mjs` (گارد سراسری P0/P1: RDS/Redis خصوصی و رمزنگاری‌شده، S3 block-public/SSE/logging، ECR IMMUTABLE/scan-on-push، TLS/WAF، ECS خصوصی با circuit-breaker، migrate task یک‌بارمصرف، retention لاگ‌ها، autoscaling، secret container و پیش‌فرض‌های prod tfvars) + `check-runtime-wiring.mjs` + `check-observability-wiring.mjs` + `check-ci-workflows.mjs` دارد. **مسیر P5 (فقط static/unit-tested؛ هنوز روی GitHub/AWS اجرا نشده):** `.github/workflows/infra-deploy.yml` برای `workflow_dispatch` با `environment` (`staging`/`prod`) و `action` (`plan`/`apply`) plan را با GitHub OIDC (بدون کلید ثابت AWS)، `secrets.TF_VARS` و `TF_VAR_redis_auth_token` می‌سازد و `tfplan-<env>` را ذخیره می‌کند؛ apply فقط روی همان plan ذخیره‌شده و با environment `production` برای `prod` اجرا می‌شود. در `cd.yml` با `vars.DEPLOY_TARGET=ecs` (به‌همراه `ECR_REGISTRY`/`AWS_DEPLOY_ROLE_ARN`/`AWS_REGION`) ایمیج‌های digest-pinned علاوه بر GHCR به ECR هم push می‌شوند، migration staging/production با task definition یک‌بارمصرف `<name>-migrate` در `infra/terraform/migrate.tf` و `tools/deploy/ecs-migrate.mjs` داخل subnet خصوصی اجرا می‌شود، و deploy/rollback با `tools/deploy/ecs-deploy.mjs` (revision پین‌شده به digest، انتظار stability و rollback خودکار) انجام می‌شود؛ در غیر این صورت مسیر legacy hook بدون تغییر باقی می‌ماند. `Velora__MigrateOnly=true` در `Program.cs` از طریق `StartupPlan` (با ۸ تست واحد) هر شش ماژول را به‌ترتیب Catalog → Commerce → Inventory → Identity → Platform → Content migrate/seed و سپس exit می‌کند. `security:ci` گارد ایستای workflowهاست و در jobهای `web`، `infra` و `verify` اجرا می‌شود. `.github/dependabot.yml` به‌روزرسانی هفتگی action/nuget/npm/docker را تعریف می‌کند. در دور P0/P1 (همان روز، بدون commit) `.github/workflows/drift.yml` (plan هفتگی/دستی با `-detailed-exitcode`، بدون apply، آرتیفکت `drift-<env>`، OIDC و نگاشت `prod` به `production`) و `tools/release/preflight.mjs` (بررسی presence/placeholder متغیرها/secrets، فایل‌های حیاتی و مالکان Go/No-Go؛ بدون چاپ مقدار) اضافه شدند و CI Guardian آن‌ها را static تست می‌کند؛ این‌ها نیز فقط static/unit-tested هستند. اجرای واقعی workflow روی GitHub/HEAD، Terraform plan/apply، drift واقعی، push به ECR و اجرای ECS هنوز تأییدنشده است (YAML/اسکریپت‌ها فقط static یا با runner تزریقی unit-tested شده‌اند)؛ تنظیمات branch protection/environments/secrets و رویهٔ انتشار/rollback در [`runbooks/ci-cd.md`](runbooks/ci-cd.md) آمده است.

## Data
managed Postgres 17 + PITR (retention در Terraform + ابزار `tools/db/restore-pitr.mjs`؛ apply/drill واقعی انجام نشده) + backup روزانه + **restore drill** (`docs/operations/runbooks/database-restore.md` شامل رویهٔ فصلی PITR و جدول شواهد RTO/RPO) · PgBouncer · Redis (سبد خرید با fallback in-process و health `Degraded`، `auth_token` از `TF_VAR_redis_auth_token` و connection string از Secrets Manager؛ RBAC/ACL الستیکی هنوز پیاده نشده) · object storage/CDN media (آداپتور S3 + presigned direct-to-quarantine برای `/media/presign` و `/media/complete`، UI آپلود رسانهٔ خودرو در کنسول ادمین با presign + PUT مستقیم و fallback خودکار multipart که با MSW/Playwright تست شده، wiring محلی MinIO؛ runtime واقعی S3/MinIO و اتصال UI به backend واقعی تأیید نشده؛ AVIF/tiles/360 صریحاً معوق) · ذخیره‌ساز خصوصی عکس فروشنده (bucket جداگانه KMS-رمزنگاری‌شده + IAM محدود در Terraform و bucket خصوصی MinIO در compose؛ runtime تأیید نشده) · `artifacts/db-apply.json`.

## Observability
OTel → Tempo/Jaeger + Prometheus + Grafana + Loki · dashboards latency/5xx/outbox lag/DB pool/readiness · alerts · SLO/error budget · runbooks incident/rollback/restore/outbox replay. **وضعیت:** compose محلی collector (exporter Prometheus :8889) + Prometheus + Alertmanager + blackbox + Grafana (provisioning داشبورد SLO) را سیم‌کشی می‌کند و `alert-rules.yaml` را load می‌کند. Alertmanager به receiver `oncall-webhook` و سرویس `alert-forwarder` (`tools/ops/alert-forwarder.mjs`) می‌فرستد که payload را به `ALERT_FORWARD_URL`/`ALERT_FORWARD_TOKEN` از secret manager محیط استقرار forward می‌کند؛ بدون URL فقط local-sink صریح است. runtime/firing/تحویل واقعی هنوز تأیید نشده است. بک‌اند ابری به‌صورت opt-in در `infra/terraform/observability.tf` (`enable_cloud_observability`: AMP workspace + Alertmanager با receiver SNS + rule namespace از همان `alert-rules.yaml` + policy محدود `aps:RemoteWrite` + CloudWatch operations dashboard) و sidecar `adot-collector` در task definition API (OTLP → `prometheusremotewrite` با SigV4) و alarmهای CloudWatch جدید ECS/ALB/SNS-delivery در `alarms.tf` تعریف شده‌اند، اما هیچ `terraform plan/apply`، remote-write واقعی، Amazon Managed Grafana (تعریف opt-in با `enable_cloud_grafana` ولی apply/import‌نشده) یا تحویل واقعی SNS/pager تأیید نشده است.

## Edge
TLS + WAF + CSP + rate limit + cache · DNS.

## P6 Launch checklist (Go/No-Go)
- [ ] compose --profile app سبز + `/health/ready`
- [ ] migration job + rollback تمرین
- [ ] backup/restore drill موفق
- [ ] k6 P95 قابل قبول
- [ ] E2E staging داده‌ی **معتبر** (قیمت/تصویر/legal) + ready>0
- [ ] Lighthouse A11y/SEO ≥95 + RTL/LTR mobile
- [ ] payment proof + manual finance + admin publish
- [ ] catalog public visibility gate on (`Catalog:Visibility:RequirePublishedForPublicReads=true`) and
      every browsable vehicle Published — archived/draft rows must not reach anonymous reads
- [ ] legal/privacy/terms + consent
- [ ] zero Critical/High + ASVS L2 + DAST + no secrets/PII
- [ ] soft launch + KPI + on-call/incident + Go/No-Go

## سوالات لازم (P5/P6) — با پیشنهاد، بدون تأیید
1. cloud/region؟ **پیشنهاد: AWS `eu-central-1` + CloudFront PriceClass_100.**
2. secret manager؟ **پیشنهاد: AWS Secrets Manager؛ RDS-managed master secret + `VELORA_DB_URL` جدا.**
3. CDN/object storage؟ **پیشنهاد: S3 خصوصی + CloudFront با OAC.**
4. registry؟ signing؟ **پیشنهاد: ECR IMMUTABLE + scan-on-push؛ در `cd.yml` فعلی رجیستری GHCR است و امضای keyless cosign + attestationهای provenance/SBOM و Trivy gate روی digest تعریف شده‌اند، اما اجرای واقعی روی GitHub/رجیستری تأیید نشده است.**
5. staging domain؟ **نیازمند تصمیم دامنه/گواهی ACM (خارج از repo).**
6. DBA/restore SLA؟ **پیشنهاد: RPO ≤۱۵ دقیقه، RTO ≤۶۰ دقیقه، drill فصلی (runbooks/database-restore.md)؛ نیازمند تأیید.**

> **شکاف‌های صادقانه تا Go/No-Go:** آداپتور S3 رسانه (شامل presigned upload) و آداپتور Redis سبد
> پیاده‌شده، UI آپلود رسانهٔ خودرو (presign/complete + multipart fallback) در کنسول ادمین اضافه و
> با MSW/Playwright تست شده، و wiring محلی compose (MinIO/Redis/Observability/alert-forwarder)
> static و با تست‌های واحد/integration روی fake S3 تأیید شده است؛ اما Docker/WSL اجرای compose را
> ممکن نکرده و runtime/firing/تحویل واقعی و اتصال UI به presign واقعی S3/MinIO تأیید نشده؛
> `infra-deploy.yml`، `drift.yml`، `tools/release/preflight.mjs` و مسیر ECS در `cd.yml` فقط
> static/unit-tested هستند و هیچ Terraform plan/apply، تشخیص drift واقعی یا deploy واقعی روی AWS
> انجام نشده؛ collector/backend ابری مستقر نیست؛ Alertmanager مسیر
> forwarder دارد ولی مقصد واقعی `ALERT_FORWARD_URL` و تست synthetic alert روی محیط واقعی انجام
> نشده؛ PITR retention/ابزار/رویهٔ drill آماده‌اند اما apply/restore drill واقعی انجام نشده؛
> alert `VeloraCartRedisFallback` اضافه شده اما firing واقعی آن تأیید نشده؛ AVIF/tiles/360 صریحاً
> معوق‌اند؛ معافیت `/health/*` از `HostAllowlist:AllowedHosts` در کد پیاده شده اما روی ALB واقعی
> آزموده نشده؛ Legal/PSP/داده‌ی واقعی هنوز بسته نشده‌اند.
