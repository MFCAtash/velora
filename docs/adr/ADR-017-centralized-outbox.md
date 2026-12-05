# ADR-017 — Outbox متمرکز در Schema `infra`

- **وضعیت:** پذیرفته‌شده
- **تاریخ:** ۲۰۲۶-۱۲-۰۵
- **تصمیم‌گیرنده:** تیم معماری

## زمینه

دو گزینه وجود داشت: Outbox جداگانه در Schema هر ماژول، یا یک Outbox مشترک. نسخه‌ی
اولیه‌ی نقشه راه هر دو را به‌صورت متناقض ذکر کرده بود.

## تصمیم

- یک جدول مشترک `infra.outbox_messages` با ستون `module`.
- Dispatcher با `SELECT ... FOR UPDATE SKIP LOCKED` و `processed_at`/`next_attempt_at`.
- هر ماژول در همان تراکنش دامنه، پیام خود را می‌نویسد (`IOutbox`).
- `inbox_messages` و `idempotency_keys` نیز در همان Schema مشترک‌اند.
- ایندکس `(processed_at, next_attempt_at)` برای واکشی کارآمد.

## پیامدها

- یک Dispatcher و یک Dashboard مشاهده‌پذیری برای همه‌ی ماژول‌ها.
- `module` از اختلاط پیام‌ها و Poison Message جلوگیری می‌کند.
- Migration این جدول در ماژول اول (Catalog) تعریف شده و در آینده با Migration مشترک
  `infra` مدیریت می‌شود؛ تغییر Schema مشترک نیازمند هماهنگی همه‌ی ماژول‌ها است.
