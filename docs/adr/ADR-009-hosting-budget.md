# ADR-009 — میزبانی Production و بودجه

- **وضعیت:** پیشنهادی (مبنا + region/apply به تعویق تا تعیین بودجه؛ زمان Soft Launch: گزینه A — ۱۶ هفته از بستن G0/G1؛ بودجه: تعیین پس از Pricing Calculator رسمی — انتخاب‌های کاربر ۲۰۲۶-۱۲-۲۶)
- **تاریخ:** ۲۰۲۶-۱۲-۰۵
- **تصمیم‌گیرنده:** کاربر + DevOps + مالی
- **شماره‌ی نقشه راه:** ADR-009

## زمینه
میزبانی، مقیاس، DR، مرز محیطی، **سقف بودجه (§۴۴.۴)**، **Soft Launch هدف زمانی (§۴۲.۶)**، region. (کاربر «هنوز تصمیم نگرفتم» برای Soft Launch + بودجه و انتخاب IaC Terraform/Pulumi + Secret Manager داشت.)

## پیشنهاد
- **Container + Managed PostgreSQL + Redis + Object Storage + CDN + OTel + Hangfire/PG + Nginx.** **Modular Monolith**; no K8s تا نیاز. **IaC Terraform/Pulumi + Secret Manager** (`infra/`); **blue-green/rollback**; **backup/PITR + DR + RTO/RPO + restore drill G4**; **SLO + FinOps**; **no secrets in code**. 
- **PostgreSQL provisioning:** **UTF-8 + non-C LC_CTYPE + `CREATE EXTENSION pg_trgm/unaccent`.** 
- **Security baseline §۳۴.۲ + G4.**

### پیشنهاد مشخص ۲۰۲۶-۱۲-۱۸ (نیازمند تأیید کاربر؛ بدون apply)

> **به‌روزرسانی ۲۰۲۶-۱۲-۲۶ (G0-OD-10):** کاربر انتخاب کرد انتخاب ابر/ریجن و apply در staging تا
> تعیین بودجه (G0-OD-03/Pricing Calculator) به تعویق بیفتد؛ کارهای غیروابسته به ابر ادامه
> می‌یابد. این ADR همچنان «پیشنهادی» و apply انجام‌نشده است.

- **ابر/ریجن پیشنهادی:** AWS `eu-central-1` (فرانکفورت) — داده‌ی EU در EU، تأخیر مناسب
  US/EU، CloudFront `PriceClass_100` برای رسانه. «پیشنهاد» است تا امضای شما.
- **معماری مرجع:** VPC با ۲ AZ (public/private-app/private-data)، ALB عمومی با مسیر
  `/api/*` و `/health/*` به API و پیش‌فرض به Web (یک دامنه، same-origin)، ECS Fargate
  برای API و Web، RDS PostgreSQL 17 با `manage_master_user_password=true` (رمز در
  Secrets Manager، بدون رمز در state)، ElastiCache Redis 7 (فقط cache)، S3 خصوصی +
  CloudFront با OAC، ECR با scan-on-push و تگ IMMUTABLE، Secrets Manager برای
  `VELORA_DB_URL`، EFS رمزنگاری‌شده با KMS CMK برای key ring مشترک Data Protection (mount در
  API task با TLS/IAM و تزریق `DataProtection__KeysPath`/`DataProtection__ApplicationName`)،
  CloudWatch Logs. Terraform در [`infra/terraform/`](../../infra/terraform/).
- **برآورد هزینه‌ی ماهانه (تخمین مهندسی، on-demand، بدون WAF/SaaS/ایمیل/حقوقی/مالیات؛
  نیازمند Pricing Calculator رسمی):**
  - dev/آزمایشی: **۷۰–۱۲۰ دلار** (۱ API + ۱ Web، `db.t4g.micro` تک‌AZ، Redis ۱ نود، ۱ NAT)
  - staging: **۱۱۰–۱۸۰ دلار**
  - production HA: **۲۸۰–۵۰۰ دلار** (۲ API + ۲ Web، `db.t4g.small` Multi-AZ، Redis ۲ نود، ۲ NAT)
- **بودجه (انتخاب روش کاربر ۲۰۲۶-۱۲-۲۶ — G0-OD-03):** عدد سقف پس از **Pricing Calculator
  رسمی AWS** تعیین می‌شود؛ تا آن زمان فقط Staging (~۱۱۰–۱۸۰ دلار) فعال باشد و dev روی compose
  محلی بماند. پیشنهاد ثبت‌شده برای مقایسه: سقف ماهانه‌ی **≤ ۵۰۰ دلار آمریکا** برای Production HA
  + Staging. عدد نهایی همچنان باز است.
- **زمان Soft Launch (انتخاب کاربر ۲۰۲۶-۱۲-۲۶ — G0-OD-02):** گزینه‌ی A — **۱۶ هفته** از
  بستن G0/G1 (فاز ۲–۳ + فاز ۴ + MVP-0 با تیم ۴ نفره)؛ هیچ تاریخ تقویمی قطعی اعلام نمی‌شود و
  وابستگی به بستن G0/G1/اقلام مرتبط باقی است. گزینه‌های B (۱۲ هفته) و C (۲۴ هفته) در
  [`docs/discovery/g0-decision-pack.md`](../discovery/g0-decision-pack.md) آمده‌اند.
- **محدودیت‌های صادقانه:** Terraform فقط `fmt`/`validate` و static check شده و **apply نشده**؛
  adapter S3 برای رسانه پیاده‌شده (در کد و static check) و Redis برای سبد هنوز در کد نیست؛ معافیت `/health/*` از
  `HostAllowlist:AllowedHosts` پیاده شده اما روی ALB واقعی آزموده نشده؛ OTel collector/بک‌اند
  پایش در Terraform نیست؛ EFS/KMS key ring Data Protection تعریف شده اما mount واقعی Fargate،
  رمزگشایی متقابل چند task و restore از backup هنوز روی AWS تأیید نشده‌اند (هزینه‌ی EFS/KMS CMK
  باید در بودجه لحاظ شود)؛ locale/افزونه‌های PG در ایجاد دیتابیس عملیاتی باید تأیید شوند.

## جایگزین‌های بررسی‌شده
self-managed VM; K8s اولیه; serverless; multi-cloud. (K8s C8 با نیاز.)

## پیامدها
**نیاز به: region (US/EU) + cloud + **بودجه‌ی ماهانه عددی** + **هدف Soft Launch عددی** + Legal + PSP + Secret + IaC apply + OTel + SLO. **پیش‌بینی هزینه §۴۴.۴ پیشنهادی نیازمند اعتبارسنجی.** انتخاب/apply ابر و ریجن تا تعیین بودجه به تعویق افتاده است (`G0-OD-10`).

## ارجاعات
ADR-008/010 + §۳۱ + §۴۴.۴ + `docs/operations/*` + `infra/`.
