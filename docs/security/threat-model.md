# Threat Model — VELORA (STRIDE)

مبنا: OWASP ASVS L2، STRIDE. تهدید = فعل؛ کاهش = کنترل قبل از Production. مالک + وضعیت.

## مرزهای اعتماد
- کاربر → Web (SPA) → **BFF/API** → Modules → PostgreSQL/Redis/MinIO/OTel.
- **Admin** روی `admin.*` + MFA + IP Allowlist/VPN؛ BFF ادمین کوکی Host-only (ADR-004).
- **داده‌ی ورودی** (CSV/JSON/تصویر/Webhook) **untrusted**.
- **ماژول‌ها** فقط از Contracts/Integration Event؛ Outbox/Inbox.
- **Secrets** فقط Secret Manager؛ هرگز commit/PR/لاگ.

## STRIDE

| تهدید | بردار | کاهش |
|---|---|---|
| Spoofing | سرقت نشست، Brute Force، Webhook جعلی، Admin token | Argon2id، MFA (کارکنان)، HttpOnly+Antiforgery+SameSite، **Webhook امضاشده + Inbox + replay تست**، Lockout، rate limit، پیام خطای یکسان |
| Tampering | دستکاری قیمت/سفارش/رزرو/VIN/رسید، CSV/SSRF | **قیمت سرور + snapshot، allowed-transitions + atomic + concurrency، رزرو unique partial، Audit، signed URL، Idempotency-Key، SSRF block (no private ranges/redirect)، Import validation + diff + rollback، RFC9457 no-leak** |
| Repudiation | انکار تغییر حساس | **Audit Log (who/what/when/before-after، پارتیشن ماهانه)، StatusHistory، correlation/trace، تغییر حساب Step-up، Impersonation audited** |
| Information Disclosure | PII/VIN/KYC/کارت، لاگ نشتی، IDOR، OpenAPI prod | **حداقل اختیار، Object-level auth + **ماتریس IDOR**، **VIN blind index + encryption + Permission + Audit**، **no card data**، no PII logs، no-leak errors، OpenAPI فقط non-prod، RLS/least-privilege DB** |
| Denial of Service | rate-limit، scraping، آپلود بزرگ، ReDoS، queue flood | rate limit، pagination cap، body size، **scraping جستجو**، upload limits + MIME + ClamAV، Hangfire retry/DLQ، health + backpressure |
| Elevation of Privilege | RBAC دور زدن، admin، Impersonation | **RBAC + Object-level + Policy، admin BFF + MFA + allowlist + step-up، Impersonation کنترل‌شده، least privilege DB، feature flags** |

## امنیت داده‌ی خاص
- **VIN**: ciphertext + blind index (HMAC) + last4 + key_version + rotation; full-view permission; audit. (ADR-006.)
- **کارت**: هرگز ذخیره (no card data); Hosted Checkout + PSP.
- **KYC/PII**: encryption + minimal + retention + data-export/delete + consent نسخه‌دار.
- **رسانه**: MIME + ClamAV + SSRF + signed URL + license.

## گیت‌های امنیتی
SAST + Dependency/Vuln scan (**NU1902 + SBOM**) + Secret scan + DAST (ZAP staging) + **Pen Test (G4) + ASVS L2** + Threat Model review هر فاز + `SECURITY` policy + **SLO + incident + runbook**. → بخش `docs/security/security-policy.md`.
