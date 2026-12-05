# ADR-015 — رزرو دو سطحی و Saga تأیید سفارش

- **وضعیت:** پذیرفته‌شده
- **تاریخ:** ۲۰۲۶-۱۲-۰۵
- **تصمیم‌گیرنده:** تیم معماری
- **مشورت‌دهنده:** تیم فروش

## زمینه

یک مفهوم «رزرو» هم برای «علاقه‌ی موقت چند مشتری» و هم برای «قفل قطعی یک خودرو پس از
بیعانه» استفاده می‌شد. این ابهام باعث Overbooking یا قفل‌شدن دائمی خودرو می‌شد.

## تصمیم

**InventoryHold (Soft)**

- `listing_id`، `user_id`، `quantity`، `expires_at`، `status`.
- بدون ایندکس یکتا؛ چند مشتری هم‌زمان مجاز.
- کاهش ظرفیت با `UPDATE` اتمی و قفل کوتاه Redis.
- TTL: ۲۴ ساعت (درخواست) / ۷۲ ساعت (پیش‌فاکتور).

**Reservation (Hard)**

- `vehicle_id`، `order_id`، `status`، `expires_at`.
- ایندکس یکتای جزئی: `UNIQUE (vehicle_id) WHERE status = 'Active'`.
- فقط پس از تأیید بیعانه/پرداخت.
- آزادسازی با Job و رویداد `ReservationExpired`.

**Saga تأیید سفارش**

`OrderRequested → HoldInventory → AuthorizeDeposit → CreateReservation → ConfirmOrder → IssueContract`

جبران: `ReleaseHold`، `RefundDeposit`، `ReleaseReservation`. هر مرحله Idempotent؛
Timeout و Dead-letter با هشدار ادمین.

## پیامدها

- PostgreSQL منبع حقیقت است؛ Redis فقط هماهنگ‌کننده.
- تست پذیرش: ۱۰۰ درخواست هم‌زمان روی یک Vehicle/Listing بدون Overbooking.
- UI باید وضعیت «در حال تأیید» را صریح نشان دهد (Eventual Consistency).
