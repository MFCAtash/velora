# ADR-022 — Idempotency دوام‌آور در Schema infra (پاسخ‌محور، سرتاسری)

- **وضعیت:** پذیرفته‌شده و **پیاده‌سازی‌شده (گام ۰.۶)**
- **تاریخ:** ۲۰۲۶-۱۲-۱۵
- **تصمیم‌گیرنده:** تیم معماری

## زمینه

پیش از این یک `IdempotencyEndpointFilter` وجود داشت اما:

- **به هیچ endpointی وصل نبود** (کد مرده) و هیچ تستی آن را پوشش نمی‌داد.
- `IIdempotencyStore` صرفاً `bool TryReserveAsync` برمی‌گرداند؛ تکرار با همان کلید صرفاً `409`
  می‌داد و **پاسخ قبلی دوباره پخش نمی‌شد** (no stored response)، پس عملیات واقعاً idempotent
  نبود — فقط «یک‌بار».
- پیاده‌سازی singleton و **in-memory** بود و **دو بار** ثبت می‌شد
  (`BuildingBlocks.Infrastructure` و `Inventory.Infrastructure`)؛ با چند نمونه‌ی API یا restart،
  کلید گم می‌شد.
- `ReserveStockHandler` کلید را به‌صورت رشته‌ی خام می‌ساخت و store را دستی صدا می‌زد.

نقشه‌ی راه (§۶.۲.۱، §۷، §۸) و threat-model «Idempotency کامل: Scope/TTL/Fingerprint/Stored
Response/409» را الزام می‌کنند و ترتیب خط لوله را
`Authorization ← Idempotency ← Endpoint` می‌خواهند.

## تصمیم

- **جدول دوام‌آور `infra.idempotency_keys`** در همان schema مشترک `infra` (کنار outbox/inbox/audit).
  **مالک migration = Catalog** (ADR-006 بند ۶؛ همان الگوی ADR-017/۰۱۹)؛ سایر ماژول‌ها با
  `excludeFromMigrations: true` نگاشت می‌کنند و جدول را دوباره نمی‌سازند.
- **قرارداد غنی‌تر store:** `IIdempotencyStore` حالا `TryReserveAsync → IdempotencyReservation`
  با یکی از چهار **outcome**: `Started` (اجرا کن)، `Replay` (پاسخ ذخیره‌شده را پخش کن)،
  `InProgress` (هم‌اکنون در حال پردازش؛ ۴۰۹ + `Retry-After`)، `Conflict` (همان کلید، body متفاوت؛ ۴۰۹).
  به‌علاوه‌ی `CompleteAsync` (ذخیره‌ی status/body/content-type) و `ReleaseAsync` (آزادسازی کلیدِ
  ناموفق برای retry). نسخه‌ی production روی PostgreSQL یک `INSERT … ON CONFLICT DO NOTHING`
  اتمیک است، پس دو درخواست هم‌زمان با یک کلید نمی‌توانند هر دو اجرا شوند.
- **Idempotency به‌شکل middleware** بازنویسی شد (`IdempotencyMiddleware` در
  `Velora.BuildingBlocks.Api`) نه filter. endpoint با
  `RequireIdempotencyKeyAttribute` / `.RequireIdempotencyKey()` علامت می‌خورد و
  `app.UseVeloraIdempotency()` **بعد از** authorization و CSRF اجرا می‌شود، پس درخواست ردشده‌ی
  ۴۰۱/۴۰۰ هرگز کلید رزرو نمی‌کند. middleware پاسخ handler را بافر می‌کند و پس از اجرا ذخیره
  می‌کند؛ خطای ۵xx/exception کلید را **آزاد** می‌کند تا retry ممکن بماند.
- **دامنه‌ی محافظت = فقط mutationهای حساس (curated)**، نه همه‌ی POST/PUT: ایجاد/ویرایش/publish برند؛
  قیمت/approve/publish listing؛ purchase-request/قوطیشن (create/accept/reject/confirm-finance)؛
  گذار وضعیت سفارش و ثبت تحویل. همین مجموعه در OpenAPI با پارامتر هدر اجباری مستند می‌شود.
- **کلید ترکیبی سرتاسری:** `{method} {path}:{header}` و **fingerprint** = SHA-256 از
  method+path+query+body (بدنه مستقل از وجود `Content-Length`). پس یک کلید فقط برای همان endpoint
  و همان بدنه معنی دارد.
- **رزرو موجودی (`ReserveStock`)** idempotency را **در سطح دامنه** نگه می‌دارد (کلید در بدنه +
  یکتایی رزرو)، چون قرارداد دامنه‌ای است و به هدر HTTP گره نمی‌خورد.
- **کلاینت وب** روی هر فعل ناامن یک `Idempotency-Key` تازه می‌فرستد (`crypto.randomUUID()` با
  fallback؛ بدون هیچ web-storage API). رزرو فقط جایی که سرور اجبار کرده اعمال می‌شود.

## پیامدها

- تکرار واقعی (network retry / دکمه‌ی دوتایی / time-out سمت کلاینت) **اثر جانبی را تکرار نمی‌کند**؛
  همان status/body ذخیره‌شده دوباره پخش می‌شود و هدر `Idempotency-Replayed: true` می‌خورد.
- کلید پس از restart یا روی چند نمونه‌ی API پایدار می‌ماند (دوام + اتمیک DB)؛ ثبت تکراری singleton
  حذف شد و تنها مالک، Catalog است.
- problemهای idempotency با قرارداد RFC 9457 (ADR-020) یکدست‌اند:
  `idempotency-key.required` (۴۰۰)، `idempotency-key.conflict` (۴۰۹)، `idempotency-key.in-progress`
  (۴۰۹ + `Retry-After`).
- `IdempotencyEndpointFilter` مرده حذف و با قرارداد قابل‌تست/مستندِ OpenAPI جایگزین شد؛ روند
  «قیمت/سفارش/مالی» فقط یک اثر جانبی دارد.
- **هزینه:** یک جدول مشترک + یک write اتمیک به‌ازای هر mutation حساس؛ cleanup کلیدهای منقضی (TTL
  پیش‌فرض ۲۴ ساعت) بر عهده‌ی job نگهداری است.

## پیوندها

- [`ADR-017`](ADR-017-centralized-outbox.md)، [`ADR-019`](ADR-019-audit-log.md)،
  [`ADR-020`](ADR-020-unified-problem-details.md)، `docs/security/security-policy.md`،
  `docs/api/openapi-contract.md`، `docs/dod/g1-readiness.md`.
