# IaC (§۳۱ + §۶.۲.۴ + ADR-009)

زیرساخت به‌صورت **Infrastructure-as-Code** با **Terraform** برای AWS (پیشنهاد `eu-central-1`؛
نیازمند تأیید کاربر + حساب ابری). **وضعیت صادقانه:** کد با `terraform fmt` و
`terraform validate` (نسخه‌ی ۱.۱۷.۳) بررسی شده و در CI گیت می‌شود، اما **هیچ‌بار `plan`/`apply`
روی حساب واقعی انجام نشده است**؛ نه cloud account در دسترس بود و نه credential.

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
    ecr.tf             # مخازن API/Web، IMMUTABLE، scan-on-push، lifecycle
    compute.tf         # CloudWatch Logs، IAM execution/task، ECS Fargate، ALB + routing، Route53
    secrets.tf         # فقط «ظرف» secret برای VELORA_DB_URL (مقدار خارج از state)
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
- **ورود ترافیک:** یک دامنه (`app_domain`) روی ALB: مسیرهای `/api/*`، `/health/*` و
  `/media/*` → API (پورت 8080)؛ پیش‌فرض → Web (nginx، پورت 80). HTTPS با ACM
  (`acm_certificate_arn`)؛ بدون آن فقط dev/آزمایشی HTTP.
- **API:** ایمیج `docker/Dockerfile` (پورت 8080، `curl` برای healthcheck). محیط:
  `ASPNETCORE_ENVIRONMENT=Production`, `AllowedHosts`, `Cors__AllowedOrigins__0`,
  `Seo__BaseUrl`, `Catalog__Visibility__RequirePublishedForPublicReads`,
  `Commerce__DatabaseApplied`, `Outbox__Enabled`, `Otel__*`. رمز اتصال از Secrets Manager
  با نام `VELORA_DB_URL` تزریق می‌شود (Program.cs آن را به `ConnectionStrings__*` همه‌ی
  ماژول‌ها map می‌کند).
- **Web:** ایمیج `docker/web.Dockerfile` (nginx پورت 80، خروجی SSG ADR-003).
- **داده:** RDS PostgreSQL 17 با `manage_master_user_password=true` (رمز ساخته و چرخش‌شده
  توسط RDS در Secrets Manager؛ **رمز در state نیست**)، `rds.force_ssl=1`، بکاپ/PITR،
  deletion protection در prod. Redis 7.1 با رمزنگاری at-rest/in-transit (فقط cache).
- **رسانه:** S3 خصوصی (Block Public Access، نسخه‌بندی، SSE-S3، lifecycle برای multipart
  ناتمام) + CloudFront با OAC (`PriceClass_100` = US/EU) و سیاست هدرهای امنیتی.
- **Secrets:** `aws_secretsmanager_secret.db_url` فقط ظرف است؛ مقدار connection string
  توسط اپراتور/CD با `put-secret-value` نوشته می‌شود (runbook). هیچ secret در repo/tfvars/state.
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
```

همین مراحل در job `infra` در `.github/workflows/ci.yml` با `hashicorp/setup-terraform@v3`
و نسخه‌ی pin‌شده اجرا می‌شوند. **`validate` به‌معنای بررسی ابری/apply نیست**؛ policy
scan (checkov/tfsec/OPA) و `plan` واقعی در CI/CD پس از تأمین حساب و credential اضافه می‌شوند.

## محدودیت‌های شناخته‌شده (صادقانه)

1. **apply نشده:** هیچ منبع واقعی ساخته نشده؛ صحت نهایی (به‌ویژه IAM/ALB/ElastiCache/CloudFront)
   باید در اولین `plan/apply` staging تأیید شود.
2. **ALB health check و `AllowedHosts`:** ALB هنگام health check هدر `Host` را IP خصوصی
   target می‌فرستد و `HostFilteringMiddleware` پاسخ 400 می‌دهد. تا افزودن معافیت `/health/*`
   در کد، target group API موقتاً `200-499` را موفق می‌شمارد. این یک بدهی فنی ثبت‌شده است
   (`docs/operations/runbooks/cloud-deploy.md`).
3. **Media adapter:** کد فعلی `IMediaFileStore` محلی/ephemeral است؛ adapter S3 در کد
   پیاده نشده. bucket/CDN ساخته می‌شوند اما API تا آن زمان از ذخیره‌ی محلی استفاده می‌کند.
4. **Redis:** سبد خرید فعلاً in-process است؛ ElastiCache برای adapter آینده provision می‌شود.
5. **OTel:** collector/backend و داشبورد/هشدار در Terraform نیست؛ `otel_endpoint` خالی
   یعنی صادرات خاموش (بدون ادعای پایش).
6. **پیکربندی دیتابیس:** locale/افزونه‌های PG 17 (UTF-8، `LC_CTYPE` غیر-C، `pg_trgm`,
   `unaccent`) باید در ایجاد/مهاجرت پایگاه‌داده‌ی واقعی تأیید و مستند شوند.
7. **WAF/DAST/امضا/FinOps:** WAF، image signing، cost alarms و policy-as-code هنوز اضافه
   نشده‌اند.
8. **PostgreSQL extensions:** RDS اجازه‌ی `CREATE EXTENSION` برای `pg_trgm`/`unaccent` را
   می‌دهد اما باید در migration/دیتابیس عملیاتی اجرا و تست شود.

## پیوندها

- [`docs/discovery/g0-decision-pack.md`](../docs/discovery/g0-decision-pack.md)
- [`docs/operations/runbooks/cloud-deploy.md`](../docs/operations/runbooks/cloud-deploy.md)
- [`docs/security/secrets-management.md`](../docs/security/secrets-management.md)
- [`docs/adr/ADR-009-hosting-budget.md`](../docs/adr/ADR-009-hosting-budget.md)
