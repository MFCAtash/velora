# IaC (§۳۱ + §۶.۲.۴ + ADR-009)

زیرساخت به‌صورت **Infrastructure-as-Code** با **Terraform** برای AWS (پیشنهاد `eu-central-1`؛
نیازمند تأیید کاربر + حساب ابری). **وضعیت صادقانه:** کد با `terraform fmt` و
`terraform validate` (نسخه‌ی ۱.۱۷.۳؛ root و bootstrap) و بررسی ایستای
`node tools/security/check-terraform-data-protection.mjs` و
`node tools/security/check-terraform-media.mjs` بررسی شده و در CI گیت می‌شود، اما
**هیچ‌بار `plan`/`apply` روی حساب واقعی انجام نشده است**؛ نه cloud account در دسترس بود و نه
credential.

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
    secrets.tf         # فقط «ظرف» secret برای VELORA_DB_URL و SMTP (مقدار خارج از state)
    outputs.tf         # خروجی‌های اتصال/استقرار
    bootstrap/main.tf  # یک‌بار: S3 state bucket + DynamoDB lock table
    envs/*.example     # نمونه‌ی tfvars برای dev/staging/prod (مقادیر جای‌نگهدار)
  README.md
```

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
  `Commerce__DatabaseApplied`, `Outbox__Enabled`, `Otel__*`, `Media__Provider=S3` و
  `Media__S3__*` (آداپتور S3، ADR-028). رمز اتصال از Secrets Manager
  با نام `VELORA_DB_URL` تزریق می‌شود (Program.cs آن را به `ConnectionStrings__*` همه‌ی
  ماژول‌ها map می‌کند).
- **Web:** ایمیج `docker/web.Dockerfile` (nginx پورت 80، خروجی SSG ADR-003).
- **داده:** RDS PostgreSQL 17 با `manage_master_user_password=true` (رمز ساخته و چرخش‌شده
  توسط RDS در Secrets Manager؛ **رمز در state نیست**)، `rds.force_ssl=1`، بکاپ/PITR،
  deletion protection در prod. Redis 7.1 با رمزنگاری at-rest/in-transit (فقط cache).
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
  `otel_endpoint` غیرخالی باشد فعال می‌شود؛ collector/بک‌اند در این Terraform نیست (شکاف G4).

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

## بررسی محلی و CI (بدون credential)

```powershell
terraform fmt -check -recursive
terraform -chdir=infra/terraform init -backend=false -input=false
terraform -chdir=infra/terraform validate
terraform -chdir=infra/terraform/bootstrap init -backend=false -input=false
terraform -chdir=infra/terraform/bootstrap validate
node tools/security/check-terraform-data-protection.mjs
node tools/security/check-terraform-media.mjs
node --test tools/security/lib/terraform-data-protection.test.mjs
node --test tools/security/lib/terraform-media.test.mjs
```

همین مراحل در job `infra` در `.github/workflows/ci.yml` با `hashicorp/setup-terraform@v3`
و نسخه‌ی pin‌شده اجرا می‌شوند؛ بررسی ایستای Data Protection (بدون credential) هم در همان job
و در `pnpm quality:test` (تست‌های `tools/security/lib/terraform-data-protection.test.mjs`) است.
**`validate` و بررسی ایستا به‌معنای بررسی ابری/apply نیست**؛ policy
scan (checkov/tfsec/OPA) و `plan` واقعی در CI/CD پس از تأمین حساب و credential اضافه می‌شوند.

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
   فقط روی `<prefix>/quarantine/*` و `<prefix>/processed/*` دسترسی S3 دارد. سرویس MinIO در
   `compose.yaml` هنوز به API وصل نیست (عدم دسترسی Docker/WSL در این محیط).
4. **Redis:** سبد خرید فعلاً in-process است؛ ElastiCache برای adapter آینده provision می‌شود.
5. **OTel:** collector/backend و داشبورد/هشدار در Terraform نیست؛ `otel_endpoint` خالی
   یعنی صادرات خاموش (بدون ادعای پایش).
6. **پیکربندی دیتابیس:** locale/افزونه‌های PG 17 (UTF-8، `LC_CTYPE` غیر-C، `pg_trgm`,
   `unaccent`) باید در ایجاد/مهاجرت پایگاه‌داده‌ی واقعی تأیید و مستند شوند.
7. **WAF/DAST/امضا/FinOps:** WAF، image signing، cost alarms و policy-as-code هنوز اضافه
   نشده‌اند.
8. **PostgreSQL extensions:** RDS اجازه‌ی `CREATE EXTENSION` برای `pg_trgm`/`unaccent` را
   می‌دهد اما باید در migration/دیتابیس عملیاتی اجرا و تست شود.
9. **Data Protection روی AWS:** EFS/KMS/access point/سیاست‌ها/تزریق متغیرها در Terraform
   نوشته و با `validate` و تست ایستا بررسی شده‌اند، اما **mount واقعی EFS روی Fargate با IAM auth/TLS،
   نوشتن `key-*.xml` توسط UID 1654، رمزگشایی متقابل دو API task و restore از backup EFS/AWS Backup
   هنوز روی حساب AWS تأیید نشده‌اند** (apply انجام نشده). هزینه‌ی EFS و KMS CMK هم باید در
   Pricing Calculator/بودجه‌ی تأییدشده لحاظ شود. key ring بین همه‌ی taskها مشترک است، ولی تا
   انجام این آزمون‌ها چند instance ECS «تأییدنشده» است؛ برای اولین استقرار staging یک API task
   کافی است و پس از تأیید mount/key ring می‌توان به ۲ task رساند.

## پیوندها

- [`docs/discovery/g0-decision-pack.md`](../docs/discovery/g0-decision-pack.md)
- [`docs/operations/runbooks/cloud-deploy.md`](../docs/operations/runbooks/cloud-deploy.md)
- [`docs/security/secrets-management.md`](../docs/security/secrets-management.md)
- [`docs/adr/ADR-009-hosting-budget.md`](../docs/adr/ADR-009-hosting-budget.md)
