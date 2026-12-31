# Security Policy

VELORA handles account, seller-submission, order and payment-status data, so security reports are taken seriously.

## Reporting a vulnerability

- Please report vulnerabilities privately through GitHub Security Advisories on `MFCAtash/velora` (Security → Advisories → Report a vulnerability). Do not open a public issue for a suspected vulnerability.
- Include the affected route/endpoint, reproduction steps, impact and any suggested mitigation.
- You will receive an acknowledgement, a triage decision and coordinated-disclosure timing. Please allow time for a fix before public disclosure.

## Repository rules

- **No secrets in the repository.** Use a secret manager in deployment; see [`docs/security/secrets-management.md`](docs/security/secrets-management.md) and [`docs/security/secrets-policy.md`](docs/security/secrets-policy.md).
- Security is designed in from the start, aligned with OWASP ASVS L2; see [`docs/security/threat-model.md`](docs/security/threat-model.md), [`docs/security/security-policy.md`](docs/security/security-policy.md) and [`docs/security/quality-gates.md`](docs/security/quality-gates.md).
- Status: MVP / phase 0. An external penetration test, legal review and production Go/No-Go sign-off are still required before launch.

---

# سیاست امنیتی

VELORA داده‌های حساب، ارسال فروشنده، سفارش و وضعیت پرداخت را پردازش می‌کند؛ بنابراین گزارش‌های امنیتی جدی گرفته می‌شوند.

## گزارش آسیب‌پذیری

- لطفاً آسیب‌پذیری را به‌صورت خصوصی از طریق GitHub Security Advisories در مخزن `MFCAtash/velora` (بخش Security → Advisories → Report a vulnerability) گزارش کنید. برای آسیب‌پذیری مشکوک Issue عمومی باز نکنید.
- مسیر/Endpoint آسیب‌پذیر، مراحل بازتولید، اثر و هر راهکار پیشنهادی را بنویسید.
- تأیید دریافت، تصمیم Triage و زمان‌بندی افشای هماهنگ‌شده اعلام می‌شود. لطفاً پیش از انتشار عمومی، زمان اصلاح را در نظر بگیرید.

## قواعد مخزن

- **هیچ Secretی در مخزن نباشد.** در استقرار از Secret Manager استفاده کنید؛ جزئیات در [`docs/security/secrets-management.md`](docs/security/secrets-management.md) و [`docs/security/secrets-policy.md`](docs/security/secrets-policy.md).
- امنیت از ابتدا در طراحی لحاظ می‌شود و با OWASP ASVS L2 هم‌راستاست؛ به [`docs/security/threat-model.md`](docs/security/threat-model.md)، [`docs/security/security-policy.md`](docs/security/security-policy.md) و [`docs/security/quality-gates.md`](docs/security/quality-gates.md) مراجعه کنید.
- وضعیت: MVP / فاز ۰. Pen-Test بیرونی، بررسی حقوقی و تأیید نهایی Go/No-Go برای Production پیش از انتشار همچنان لازم است.
