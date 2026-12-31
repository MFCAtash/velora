# P5 / P6 — Production Deployment + Launch (scaffold + checklist)

> **صادقانه:** این سند + scaffoldها انجام شد، اما **هیچ‌چیز روی cloud اعمال/اجرا نشده**. بدون Docker daemon، PostgreSQL، cloud account، secrets و CI runtime هیچ claim «deployed/verified» نیست. P5/P6 نیاز به انتخاب cloud/region و تصمیم تو دارد.

## محیط‌ها
local (compose) · CI (ephemeral PG 17) · staging (شبیه prod) · production.

## IaC
`infra/terraform/` شامل VPC/ALB/ECS Fargate/RDS PostgreSQL 17 (`manage_master_user_password=true`، `storage_encrypted=true`، `backup_retention_period` ۱–۳۵ روز با `delete_automated_backups=false` در prod)/ElastiCache (at-rest/in-transit encryption + تزریق `Cart__Provider=Redis` و connection string TLS)/S3+CloudFront/ECR/Secrets Manager/CloudWatch و EFS رمزنگاری‌شده با KMS CMK برای key ring مشترک Data Protection (access point با UID 1654، SG فقط NFS از ECS، سیاست TLS-only، backup خودکار، mount با TLS/IAM و تزریق `DataProtection__KeysPath`/`DataProtection__ApplicationName`)، bucket خصوصی جداگانه با KMS CMK اختصاصی/IAM محدود/تزریق `Storage__SellerPhotos*` برای عکس‌های فروشنده (I-20)، و بودجهٔ اختیاری AWS Budgets (`monthly_budget_limit_usd`؛ هشدار ۸۰٪ actual و ۱۰۰٪ forecasted به SNS alerts). remote state از `bootstrap/` (S3 + DynamoDB lock). **هیچ secret/key material در repo/tfvars/state**. `fmt`/`validate` (Terraform پرتابل 1.17.3، root + bootstrap، ۲۰۲۶-۱۲-۳۱) و static checkها سبز؛ **apply نشده** (نیازمند حساب/بودجه/تأیید و آزمون runtime ابری؛ auth token/RBAC الستیکی در صورت نیاز هنوز سیم‌کشی نشده؛ بودجه سطح حساب و فاقد فیلتر تگ است). جزئیات: [`infra/README.md`](../../infra/README.md) + [`runbooks/cloud-deploy.md`](runbooks/cloud-deploy.md).

## CI/CD
`.github/workflows/cd.yml`: build+test+scan+SBOM+sign → push → **migration job جدا از app startup** → staging → smoke/k6 → ثبت `STAGING_LAST_GOOD_SHA` → rollback staging در خطا. مسیر production با تأیید دستی (GitHub environment `production`) جداست: `migrate-production` → deploy → smoke/k6 → ثبت `PRODUCTION_LAST_GOOD_SHA` → rollback production در خطا. ترتیب تصحیح شد: migration staging قبل از build ایمیج web اجرا می‌شود (web image مسیرهای SSG را در برابر API مهاجرت‌شده prerender می‌کند) و deploy فقط بعد از build/push و migrate انجام می‌شود. migration order: Catalog → Commerce → Inventory → Identity → Platform → Content. **production startup بدون auto-migrate.** `ci.yml` یک job مستقل `infra` برای `terraform fmt -check -recursive` + `init -backend=false` + `validate` (root و bootstrap) + `node tools/security/check-terraform-data-protection.mjs` + `check-terraform-media.mjs` + `check-terraform-seller-photos.mjs` + `check-terraform-budget.mjs` + `check-runtime-wiring.mjs` دارد؛ `plan/apply` عمداً فقط پس از تأمین credential/حساب و در محیط محافظت‌شده اجرا می‌شود. اجرای واقعی workflow روی GitHub/HEAD هنوز تأییدنشده است (YAML و منطق فقط static بازبینی شده‌اند).

## Data
managed Postgres 17 + PITR (retention در Terraform + ابزار `tools/db/restore-pitr.mjs`؛ apply/drill واقعی انجام نشده) + backup روزانه + **restore drill** (`docs/operations/runbooks/database-restore.md` شامل رویهٔ فصلی PITR و جدول شواهد RTO/RPO) · PgBouncer · Redis (سبد خرید با fallback in-process و health `Degraded`، `auth_token` از `TF_VAR_redis_auth_token` و connection string از Secrets Manager؛ RBAC/ACL الستیکی هنوز پیاده نشده) · object storage/CDN media (آداپتور S3 + presigned direct-to-quarantine برای `/media/presign` و `/media/complete`، wiring محلی MinIO؛ runtime واقعی تأیید نشده؛ AVIF/tiles/360 صریحاً معوق) · ذخیره‌ساز خصوصی عکس فروشنده (bucket جداگانه KMS-رمزنگاری‌شده + IAM محدود در Terraform و bucket خصوصی MinIO در compose؛ runtime تأیید نشده) · `artifacts/db-apply.json`.

## Observability
OTel → Tempo/Jaeger + Prometheus + Grafana + Loki · dashboards latency/5xx/outbox lag/DB pool/readiness · alerts · SLO/error budget · runbooks incident/rollback/restore/outbox replay. **وضعیت:** compose محلی collector (exporter Prometheus :8889) + Prometheus + Alertmanager + blackbox + Grafana (provisioning داشبورد SLO) را سیم‌کشی می‌کند و `alert-rules.yaml` را load می‌کند. Alertmanager به receiver `oncall-webhook` و سرویس `alert-forwarder` (`tools/ops/alert-forwarder.mjs`) می‌فرستد که payload را به `ALERT_FORWARD_URL`/`ALERT_FORWARD_TOKEN` از secret manager محیط استقرار forward می‌کند؛ بدون URL فقط local-sink صریح است. runtime/firing/تحویل واقعی و بک‌اند ابری/Grafana در Terraform هنوز تأیید/تأمین نشده‌اند.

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
4. registry؟ signing؟ **پیشنهاد: ECR IMMUTABLE + scan-on-push؛ امضای ایمیج/attestation هنوز اضافه نشده.**
5. staging domain؟ **نیازمند تصمیم دامنه/گواهی ACM (خارج از repo).**
6. DBA/restore SLA؟ **پیشنهاد: RPO ≤۱۵ دقیقه، RTO ≤۶۰ دقیقه، drill فصلی (runbooks/database-restore.md)؛ نیازمند تأیید.**

> **شکاف‌های صادقانه تا Go/No-Go:** آداپتور S3 رسانه (شامل presigned upload) و آداپتور Redis سبد
> پیاده‌شده و wiring محلی compose (MinIO/Redis/Observability/alert-forwarder) static و با تست‌های
> واحد/integration روی fake S3 تأیید شده است، اما Docker/WSL اجرای compose را ممکن نکرده و
> runtime/firing/تحویل واقعی تأیید نشده؛ collector/backend ابری مستقر نیست؛ Alertmanager مسیر
> forwarder دارد ولی مقصد واقعی `ALERT_FORWARD_URL` و تست synthetic alert روی محیط واقعی انجام
> نشده؛ PITR retention/ابزار/رویهٔ drill آماده‌اند اما apply/restore drill واقعی انجام نشده؛
> alert `VeloraCartRedisFallback` اضافه شده اما firing واقعی آن تأیید نشده؛ AVIF/tiles/360 صریحاً
> معوق‌اند؛ معافیت `/health/*` از `HostAllowlist:AllowedHosts` در کد پیاده شده اما روی ALB واقعی
> آزموده نشده؛ Legal/PSP/داده‌ی واقعی هنوز بسته نشده‌اند.
