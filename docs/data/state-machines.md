# State Machines — Order / Payment / Reservation (§۴۱.۵ + §۱۱ + §۲۰ + ADR-015)

هر انتقال: **جدول انتقال مجاز + انتقال اتمی + concurrency + StatusHistory + Domain Event + Integration Event + اعلان + Audit.** همروندی و Replay ممنوع. نمودار + جدول.

## Order (§۲۰.۱ + §۳۴.۸، شماره `VEL-2026-000001`)
`Inquiry → AvailabilityCheck → Quotation → CustomerApproval → Payment → OrderConfirmed → Preparation → Logistics → Delivered → Completed`; خروج `Cancelled`, `Refunded`. (§۳۴.۸ نام‌های دقیق PurchaseRequest/Quotation...). همه انتقال برای Customer فقط مجاز + Step-up تغییر حساب. Saga: `OrderRequested→HoldInventory→AuthorizeDeposit→CreateReservation→ConfirmOrder→IssueContract`; compensation `ReleaseHold/RefundDeposit/ReleaseReservation`. 

## Payment (§۲۰.۴ + C1 + ADR-007)
`Created → Pending → Authorized → Captured → (Refunded | PartiallyRefunded | Failed | Cancelled)`. IdempotencyKey + webhook امضاشده + Inbox + replay/race تست + **مجموع Refund ≤ paid + no card + Hosted Checkout + Escrow (C1)** + تطبیق روزانه. **MVP-1 حواله** + اثبات + تأیید دستی؛ **MVP-0 حواله‌ای**.

## Reservation / Hold (§۱۰.۴ + ADR-015)
**InventoryHold (Soft):** `Created → Active → Expired | Released | Converted`; TTL 24h/72h; capacity اتمی + Redis lock; چندتایی; no unique. **Reservation (Hard):** `Active → Released | Expired | Converted`; **UNIQUE(vehicle_id) WHERE status='Active'**; فقط پس از بیعانه/پرداخت; Job expiry + `ReservationExpired`; **Double-booking نشدنی (۱۰۰ هم‌زمان تست)**; Redis فقط هماهنگ‌کننده; PostgreSQL منبع حقیقت.

## Dispute / Refund (§۲۷ + §۴۴.۵ + C1)
`Opened → UnderReview → Resolved | Rejected` + `Refunded` state machine + **SLA + Audit + notifications + Dispute/Refund flow** (اکنون قالب؛ پیاده‌سازی C1). 
