# ADR-017 — Outbox متمرکز در Schema `infra`

- **وضعیت:** پذیرفته‌شده و **پیاده‌سازی‌شده (G1)**
- **تاریخ:** ۲۰۲۶-۱۲-۰۵
- **تصمیم‌گیرنده:** تیم معماری

## زمینه

دو گزینه وجود داشت: Outbox جداگانه در Schema هر ماژول، یا یک Outbox مشترک. نسخه‌ی
اولیه‌ی نقشه راه هر دو را به‌صورت متناقض ذکر کرده بود.

## تصمیم

- یک جدول مشترک `infra.outbox_messages` با ستون `module`.
- Claim اتمیک با `SELECT … FOR UPDATE SKIP LOCKED` + **lease** (`locked_until`/`locked_by`) تا
  چند relay موازی هر پیام را یک‌بار بردارند؛ اگر worker بمیرد، lease منقضی و پیام دوباره
  قابل claim می‌شود (at-least-once).
- `processed_at` / `next_attempt_at` / `dead_lettered_at`؛ backoff نمایی با سقف؛ پس از
  `MaxAttempts` پیام dead-letter می‌شود و دیگر claim نمی‌شود.
- ایندکس‌های partial: `(occurred_at) WHERE processed_at IS NULL AND dead_lettered_at IS NULL`
  و `(dead_lettered_at) WHERE dead_lettered_at IS NOT NULL`.
- هر ماژول در همان تراکنش دامنه، پیام خود را می‌نویسد (`IOutbox`)، با payload نوع‌دار (JSON).
- `infra.inbox_messages` با unique `(consumer, message_id)`؛ درج `ON CONFLICT DO NOTHING`
  باعث می‌شود تحویل تکراری transport به پردازش effectively-once تبدیل شود. `InboxConsumer`
  این قرارداد را پیاده می‌کند.
- mappingها در `BuildingBlocks.Infrastructure` (`PersistenceModelExtensions.ApplySharedInfrastructure`)
  قرار دارند و هر DbContext ماژول آن‌ها را اعمال می‌کند؛ migration اولیه در Catalog است.

## پیامدها

- یک Dispatcher و یک Dashboard مشاهده‌پذیری برای همه‌ی ماژول‌ها.
- `module` از اختلاط پیام‌ها و Poison Message جلوگیری می‌کند.
- تغییر Schema مشترک نیازمند هماهنگی همه‌ی ماژول‌ها و یک migration در ماژول مالک است.
- عملیات: runbook در [`docs/operations/runbooks/outbox-relay.md`](../operations/runbooks/outbox-relay.md)؛
  replay دستی dead-letterها فعلاً SQL-only است (Admin UI در فاز ۷).
- محدودیت فعلی: هر registration ماژول یک hosted relay اضافه می‌کند؛ چون claim اتمیک است
  مشکل صحت ندارد اما در آینده به یک worker اختصاصی (`Outbox:Enabled=false` در API) منتقل می‌شود.
