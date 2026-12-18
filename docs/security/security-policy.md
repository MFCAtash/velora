# سیاست امنیت + Security Headers + Secrets + Rate Limiting (§۱۶/§۱۷/§۳۱/§۴۰)

## اصول
- امنیت چپ‌به‌جلو؛ **ASVS L2**؛ least privilege; no trust in client; no secrets in repo; no PII in logs; RFC9457 no-leak.
- **«قیمت کلاینت هرگز معتبر نیست؛ سرور محاسبه می‌کند»**؛ ارز نمایش ≠ ارز معامله.

## Security Headers (پیاده‌سازی `SecurityHeadersMiddleware`)
- `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `COOP`, `CORP`, `CSP`, `HSTS` (non-dev), حذف `Server`/`X-Powered-By`. **CSP سخت‌گیرانه روی SPA جدا.**
- **گیت خودکار هدرها:** `tools/security/check-headers.mjs` روی API و preview (آینهٔ nginx در `serve-ssg.mjs`)؛ قواعد و اجرای CI در [quality-gates.md](quality-gates.md).
- کوکی‌ها `HttpOnly + Secure + SameSite`, Host-only (admin), **Antiforgery** برای cookie + mutation. **XSS: no unsafe innerHTML; no raw HEX از ورودی; no localStorage برای داده‌ی حساس.**

## Idempotency + Correlation + Retry
- **`Idempotency-Key`** اجباری روی mutationهای حساس (پیاده‌سازی `IdempotencyMiddleware` + `.RequireIdempotencyKey()`، دوام در `infra.idempotency_keys`، ADR-022); ۴۰۹ با تکرار body متفاوت و تکرارِ همان body پاسخ ذخیره‌شده را replay می‌کند. **`X-Correlation-Id`** (پیاده‌سازی `CorrelationIdMiddleware`); `Retry-After`; **Saga idempotent + Inbox + Outbox**.
- **ETag/If-None-Match + Cache-Control + Surrogate-Key** (پیاده‌سازی `ETag`); **Accept-Language** (پیاده‌سازی `LocalizationMiddleware`).

## Rate Limiting (پیاده‌سازی)
- Global per-IP + `api` policy، `429`; **rate limit جستجو**؛ auth lockout; webhook; admin. 

## Secrets
- `.env.example` فقط مستند؛ secret واقعی **Secret Manager**; `dotnet user-secrets` dev; **never commit**; CI secret scan; no logs. برای VIN: `key_version` rotation.

## RFC 9457
- `type`,`title`,`status`,`detail`,`instance`,`traceId`,`code`; **no-leak** در production; `Accept-Language`; no PII.
- **پیاده‌سازی یکدست (ADR-020):** `Velora.BuildingBlocks.Api` — `title` عبارت خوانای status،
  `code` کد ماشینی، `traceId`/`instance` افزوده‌شده به همه‌ی problem‌ها؛ `detail` برای ۵xx در production عمومی.
- **اعتبارسنجی/throttle (ADR-021):** problem اعتبارسنجی استاندارد RFC با `errors`؛ ردِ rate limit
  با `code=rate_limit.exceeded` + `Retry-After`؛ `ValidationFilter<T>` مشترک در BuildingBlocks.

## گزارش آسیب‌پذیری
کانال امن + مهلت + عدم disclosure؛ `SECURITY` در مخزن. → `docs/security/threat-model.md`.
