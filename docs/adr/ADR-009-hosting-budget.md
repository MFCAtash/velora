# ADR-009 — میزبانی Production و بودجه

- **وضعیت:** پیشنهادی (مبنا + بودجه‌ی عددی + region نهایی نیازمند تأیید کاربر + ارائه‌دهنده)
- **تاریخ:** ۲۰۲۶-۱۲-۰۵
- **تصمیم‌گیرنده:** کاربر + DevOps + مالی
- **شماره‌ی نقشه راه:** ADR-009

## زمینه
میزبانی، مقیاس، DR، مرز محیطی، **سقف بودجه (§۴۴.۴)**، **Soft Launch هدف زمانی (§۴۲.۶)**، region. (کاربر «هنوز تصمیم نگرفتم» برای Soft Launch + بودجه و انتخاب IaC Terraform/Pulumi + Secret Manager داشت.)

## پیشنهاد
- **Container + Managed PostgreSQL + Redis + Object Storage + CDN + OTel + Hangfire/PG + Nginx.** **Modular Monolith**; no K8s تا نیاز. **IaC Terraform/Pulumi + Secret Manager** (`infra/`); **blue-green/rollback**; **backup/PITR + DR + RTO/RPO + restore drill G4**; **SLO + FinOps**; **no secrets in code**. 
- **PostgreSQL provisioning:** **UTF-8 + non-C LC_CTYPE + `CREATE EXTENSION pg_trgm/unaccent`.** 
- **Security baseline §۳۴.۲ + G4.**

## جایگزین‌های بررسی‌شده
self-managed VM; K8s اولیه; serverless; multi-cloud. (K8s C8 با نیاز.)

## پیامدها
**نیاز به: region (US/EU) + cloud + **بودجه‌ی ماهانه عددی** + **هدف Soft Launch عددی** + Legal + PSP + Secret + IaC apply + OTel + SLO. **پیش‌بینی هزینه §۴۴.۴ پیشنهادی نیازمند اعتبارسنجی.** 

## ارجاعات
ADR-008/010 + §۳۱ + §۴۴.۴ + `docs/operations/*` + `infra/`.
