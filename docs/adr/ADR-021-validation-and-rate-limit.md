# ADR-021 — اعتبارسنجی و محدودیت نرخ یکدست (RFC 9457) در BuildingBlocks

- **وضعیت:** پذیرفته‌شده و **پیاده‌سازی‌شده (گام ۰.۵)**
- **تاریخ:** ۲۰۲۶-۱۲-۱۵
- **تصمیم‌گیرنده:** تیم معماری

## زمینه

پس از ADR-020 (Problem Details یکدست) همه‌ی خطاهای دامنه به یک کارخانه‌ی مشترک منتقل
شدند، اما دو مسیر مهم هنوز خارج از قرارداد بودند:

- **اعتبارسنجی درخواست:** `ValidationFilter<T>` دو نسخه‌ی کپی در Catalog و Commerce داشت؛
  اگر کسی یکی را اصلاح می‌کرد دیگری عقب می‌ماند.
- **محدودیت نرخ:** `RateLimiter` فقط `RejectionStatusCode = 429` می‌داد؛ بدنه‌اش
  framework-default (تهی) بود، نه problem یکدست، و هدر `Retry-After` هم نداشت. یعنی
  مصرف‌کننده نمی‌دانست کِی دوباره تلاش کند و کد ماشینی برای backoff نداشت.

## تصمیم

- **`ValidationFilter<T>`** به `Velora.BuildingBlocks.Api` منتقل شد (تنها نسخه). خروجی آن
  همان **problem استاندارد اعتبارسنجی RFC 9457** است: `title = "One or more validation
  errors occurred."`، `status=400`، `errors` (کلید→پیام‌ها)؛ به‌علاوه‌ی `instance` و
  `traceId` که `AddVeloraProblemDetails` به همه‌ی problem‌ها اضافه می‌کند. برخلاف خطای
  دامنه، problem اعتبارسنجی `code` نمی‌گیرد (طبق نمونه‌ی RFC).
- **محدودیت نرخ:** `RateLimiterOptions.RejectWithVeloraProblem()` روی مسیر rejection:
  `RejectionStatusCode = 429`، بدنه‌ی problem با `code = rate_limit.exceeded`،
  `title = "Too Many Requests"`، و هدر **`Retry-After`** وقتی limiter مقدار آن را expose کند
  (`MetadataName.RetryAfter`). `Program.cs` فقط این extension را صدا می‌زند و policyها را
  تعریف می‌کند.
- **FluentValidation** فقط در ماژول‌هایی که validator دارند (Catalog، Commerce) ثبت می‌شود؛
  Identity/Inventory اعتبارسنجی را در سرویس/دامنه با `Result` انجام می‌دهند و نیازی به
  validator مصنوعی ندارند (از over-engineering پرهیز).

## پیامدها

- دو مسیر مسدودکننده‌ی درخواست (اعتبارسنجی و throttle) هم‌شکل بقیه‌ی خطاها پاسخ می‌دهند؛
  کلاینت با یک قرارداد کار می‌کند.
- کلاینت وب `errors` را در نوع `ProblemDetails` دارد؛ کد ماشینی و `traceId` مشترک‌اند.
- نسخه‌ی تکراری `ValidationFilter` حذف شد؛ محل واحد برای تغییر.
- رفتار framework-default 429 (بدنه‌ی تهی، بدون `Retry-After`) حذف شد؛ این یک تغییر
  مطلوب و سازگار با ADR-020 است.

## پیوندها

- [`ADR-020`](ADR-020-unified-problem-details.md)، `docs/security/security-policy.md`،
  `docs/api/openapi-contract.md`، `docs/dod/g1-readiness.md`.
