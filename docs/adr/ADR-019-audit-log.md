# ADR-019 — Audit Log یکپارچه، Append-only و Hash-chained در Schema `infra`

- **وضعیت:** پذیرفته‌شده و **پیاده‌سازی‌شده (گام ۰.۳)**
- **تاریخ:** ۲۰۲۶-۱۲-۱۴
- **تصمیم‌گیرنده:** تیم معماری

## زمینه

پیش از این گام، فقط یک جدول حسابرسی ماژول‌محور (`identity.audit_events`) وجود داشت که مسیر
نوشتن آن (`EfAuditSink`) عملاً به رویدادهای امنیتی وصل نشده بود و هیچ سابقه‌ای از تغییرات
دامنه (قبل/بعد) ثبت نمی‌شد. الزامات (threat-model: Repudiation؛ permission-matrix؛ §۴۴.۵)
می‌خواهند «چه‌کسی، چه‌چیزی، کِی، قبل/بعد» با زنجیره‌ی دستکاری‌ناپذیر و ماسک PII ثبت شود.

دو گزینه مطرح بود: چند جدول حسابرسی در هر ماژول، یا یک جدول مشترک. تجربه‌ی ADR-017
(outbox/inbox) نشان داد جدول مشترک در `infra` ساده‌تر و قابل‌رصدتر است.

## تصمیم

- **یک جدول مشترک** `infra.audit_events` با ستون `category` = `security` | `change`.
  - `security`: ورود/خروج، قفل حساب، تغییر نقش، رخدادهای احراز/دسترسی.
  - `change`: تغییر خودکار aggregateهای علامت‌خورده با `IAuditable`.
- **Append-only**: هیچ API برای update/delete وجود ندارد؛ فقط append و read.
- **Hash chain**: هر ردیف `event_hash = SHA-256(فیلدها + previous_hash)`؛ ردیف اول
  `previous_hash = ''`. تغییر/حذف هر ردیف، hash تمام ردیف‌های بعدی را می‌شکند
  (`AuditHashChain`، `ux_audit_events_event_hash`).
- **تغییرات دامنه با Interceptor**: `AuditChangeInterceptor` روی `SaveChanges` هر DbContext
  ماژول نصب می‌شود و تغییرات aggregateهای `IAuditable` را **در همان تراکنش** می‌نویسد.
  - **opt-in** است؛ جدول‌های زیرساختی/outbox/inbox/audit/session خوانده نمی‌شوند.
  - فقط propertyهای تغییر‌یافته ثبت می‌شوند؛ `changes` یک آرایه‌ی JSON با
    `{ property, before, after, masked }` است.
  - propertyهای حساس (`[AuditMasked]` یا نام شامل password/secret/token/cipher/hash/
    recovery/securitystamp) با `masked=true` و **بدون مقدار** ثبت می‌شوند.
- **رویدادهای امنیتی صریح**: `IAuditRecorder` (پیاده‌سازی `EfAuditRecorder<TContext>`) برای
  رخدادهای Identity؛ قفل حساب داخل `IdentityService` و بقیه در endpointها.
- **Query فقط-خواندنی**: `GET /api/v1/audit/events` با فیلترهای
  `category/module/actorUserId/action/resource/from/to` و paging؛ سیاست
  `Velora.AuditLogRead` = Finance/Support/Admin + MFA (permission-matrix).
- **مالکیت Schema**: طبق ADR-006 قاعده‌ی ۶، migration اولیه‌ی جدول در **Catalog** است
  (`AddSharedAuditEvents`)؛ بقیه‌ی ماژول‌ها با `excludeFromMigrations: true` map می‌کنند.
- **بازنشستگی جدول قدیمی**: `identity.audit_events` با migration
  `RetireIdentityAuditEvents` حذف شد (contract). `Down` فقط ساختار خالی را برمی‌گرداند؛
  داده از backup.

## پیامدها

- یک لاگ واحد برای امنیت و تغییرات، قابل‌جست‌وجو با correlation id، و بدون PII/secret.
- هزینه‌ی نوشتن: هر SaveChanges دارای aggregate علامت‌خورده یک کوئری «آخرین hash» + insert
  دارد؛ قابل قبول برای MVP. اگر داغ شد: cache آخرین hash در تراکنش/استفاده از advisory lock.
- **محدودیت شناخته‌شده**: دو نویسنده‌ی هم‌زمان می‌توانند در `previous_hash` انشعاب ایجاد
  کنند. verify با پیمایش `id` انجام می‌شود؛ سریال‌سازی با
  `pg_advisory_xact_lock` به‌عنوان follow-up ثبت شده است.
- Retention/partition ماهانه و WORM در فاز ۷؛ فعلاً فقط append + verify.
- runbook: [`docs/operations/runbooks/audit-log.md`](../operations/runbooks/audit-log.md).

## پیوندها

- ADR-006 (مالکیت دامنه و جدول‌های `infra`)، ADR-017 (الگوی جدول مشترک `infra`).
- `docs/security/threat-model.md` (Repudiation/Tampering)، `docs/security/permission-matrix.md`.