# ADR-007 — پرداخت، ارائه‌دهنده و Escrow

- **وضعیت:** پیشنهادی (ارزیابی موازی ۲ گزینه + ماتریس وزن‌دار — انتخاب کاربر ۲۰۲۶-۱۲-۲۶؛ ارائه‌دهنده/قرارداد باز)
- **تاریخ:** ۲۰۲۶-۱۲-۰۵
- **تصمیم‌گیرنده:** کاربر + تیم معماری + مالی + حقوقی
- **شماره‌ی نقشه راه:** ADR-007

## زمینه
روش‌های پرداخت، ارائه‌دهنده، بیعانه/Escrow، ارز تسویه، تطبیق، بدون ذخیره‌ی کارت، KYC/تحریم. MVP-0 حواله‌ای؛ MVP-1 Hosted Checkout + بیعانه؛ C1 Escrow کامل. (کاربر MVP-0 حواله + MVP-1 PSP + Escrow و "کدام PSP؟ ۲ گزینه بررسی" انتخاب کرد.)

## معیار انتخاب (§۲۱ + §۳ + §۴۴.۴، انتخاب ۲ گزینه)
- **پوشش بازار US + EU + USD** + محلی. **Hosted Checkout** (no card storage) + **PCI SAQ-A**. **Webhook امضاشده + Inbox + Idempotent + replay/race**. **بیعانه/Escrow + استرداد + Chargeback + تطبیق روزانه**. **تحویل خودرو → Release** (§۲۱). **KYC/تحریم**. **هزینه + زمان ادغام + SLA + امنیت + حقوقی**. **Adapter `IPaymentMethod`.**
- **پله‌بندی پرداخت مبالغ بالا (§۲۱):** بیعانه + نقد + انتقال بانکی + حواله + **Escrow/LC** + قفل نرخ + تطبیق + KYC/تحریم. 

## انتخاب ۲ گزینه (نیازمند ارزیابی/تأیید؛ ارائه‌دهنده‌ی خاص unverified نام‌گذاری نشد)

> **رویکرد انتخاب‌شده کاربر (۲۰۲۶-۱۲-۲۶ — G0-OD-07):** ارزیابی موازی هر دو گزینه + درخواست
> Sandbox و نرخ‌نامه از حداقل دو ارائه‌دهنده و تکمیل ماتریس وزن‌دار پیش از فاز ۶/MVP-1؛ هیچ
> ارائه‌دهنده‌ای هنوز تأیید یا نام‌گذاری نهایی نشده است.
1. **PSP امضاشده‌ی بین‌المللی با Hosted Checkout + Escrow** (US+EU + USD + webhook + reconciliation).
   کاندیداهای بررسی (بدون تأیید/قرارداد): Stripe، Adyen. مزیت: اتصال سریع و PCI SAQ-A؛ ریسک:
   پوشش Escrow/مبالغ بالا محدود است و باید با Escrow/بانک جدا ترکیب شود.
2. **PSP محلی US/EU + ترکیب با Escrow/بانک دستی**.
   کاندیداهای بررسی (بدون تأیید/قرارداد): Mollie، Adyen، Airwallex و سرویس‌های Escrow مجاز در
   بازار هدف. مزیت: انطباق محلی و مبالغ بالا؛ ریسک: ادغام بیشتر و تجربه‌ی کاربری تکه‌تکه.
**حواله بانکی دستی** برای MVP-0/1 baseline + اثبات + تأیید مالی + تطبیق (کاربر «حواله بانکی دستی» انتخاب کرد). **ارزیابی ۲ ارائه‌دهنده (§۳/§۴۴.۴) + Legal + امنیت + PCI.**

### ماتریس ارزیابی پیشنهادی (وزن‌ها نیازمند تأیید)
| معیار | وزن پیشنهادی |
|---|---|
| پوشش US+EU و USD | ۲۰٪ |
| Hosted Checkout / no card data / PCI SAQ-A | ۱۵٪ |
| Escrow / بیعانه / استرداد / Chargeback | ۲۰٪ |
| Webhook امضاشده / Idempotency / Replay / Race | ۱۵٪ |
| تطبیق و گزارش‌گیری | ۱۰٪ |
| هزینه و زمان ادغام | ۱۰٪ |
| SLA / پشتیبانی / مجوز / تحریم | ۱۰٪ |

**اقدام لازم (خارج از این محیط):** درخواست Sandbox + نرخ‌نامه از حداقل دو ارائه‌دهنده، تکمیل
ماتریس و بررسی حقوقی ([`docs/compliance/legal-gate-brief.md`](../compliance/legal-gate-brief.md)).
تا آن زمان انتخاب نهایی PSP باز است و ADR «پیشنهادی» می‌ماند.

## تصمیم
- **MVP-0:** **حواله‌ای + اثبات آپلود + تأیید دستی مالی** (+ CSV تطبیق). 
- **MVP-1:** **Hosted Checkout + بیعانه + `IPaymentMethod` + webhook امضاشده + Idempotency + Inbox + تطبیق**. 
- **C1:** **Escrow کامل + Reconciliation خودکار + Refund + Chargeback + Webhook + KYC/تحریم.** 
- **no card data**; **no-leak**; secrets. **ارائه‌دهنده‌ی نهایی پس از ارزیابی ۲ گزینه + Legal + بازار.** 

## وضعیت پیاده‌سازی (۲۰۲۶-۱۲-۳۱)
- **MVP-0** (حواله‌ی دستی + تأیید مالی + CSV + PDF) پیاده‌سازی و تست شده است.
- **MVP-1 (بستر آماده، ارائه‌دهنده باز):** دامنه‌ی `PaymentIntent` (Deposit/Full/Balance، چرخه‌ی
  وضعیت، ایندکس‌های یکتای intent فعال و concurrency token)، `IPaymentMethod`، آداپتور غیرتولیدی
  `demo-hosted` (در Production مسدود)، آداپتور **کاندید sandbox-ready** `stripe` (Checkout Sessions،
  refund API، پارس رویدادهای `checkout.session.*` و هدر `Stripe-Signature`؛ هنوز با کلید واقعی
  Sandbox تأیید نشده)، تأیید امضای HMAC-SHA256 با پنجره‌ی replay، inbox تراکنشی
  `payment_webhook_receipts`، تأیید خودکار مالی در پرداخت کامل/Balance (و صلح‌سازی دستی در عدم
  تطابق)، webhook برای موفق/ناموفق/منقضی/اعتراض/استرداد، CSV تطبیق، فاکتور PDF پرداخت
  (`GET .../intents/{id}/invoice.pdf`) و endpoints با RBAC/CSRF/Idempotency/anti-IDOR پیاده و تست
  شده‌اند.
- **Refund (MVP-1):** فقط full-refund. در صورت پیاده‌سازی `IPaymentRefundGateway` توسط آداپتور فعال،
  refund ارائه‌دهنده پیش از ثبت وضعیت محلی درخواست می‌شود؛ خطای ارائه‌دهنده هیچ تغییری ذخیره
  نمی‌کند و موفقیت ارائه‌دهنده با شکست ذخیره‌ی محلی از طریق idempotency key و CSV/webhook برای
  تطبیق باقی می‌ماند. **هیچ rollback خودکار quotation/order در refund یا dispute وجود ندارد** و
  بازبینی دستی مالی/انبار لازم است. refund جزئی پشتیبانی نمی‌شود.
- **اعتراض/Chargeback:** ثبت دستی dispute و webhook `payment.disputed` وجود دارد؛ نگاشت کامل
  رویدادهای ارائه‌دهنده مانند `charge.refunded` / `charge.dispute.created` در آداپتور Stripe هنوز
  انجام/تأیید نشده و در MVP-1 مسیر دستی مالی مبناست.
- **باز و خارج از این محیط:** انتخاب و قرارداد PSP واقعی، Sandbox/PG و تأیید end-to-end، کلید
  webhook واقعی در Secret Manager، Escrow/Refund خودکار کامل/Chargeback خودکار، KYC/تحریم (C1)،
  تطبیق خودکار روزانه با صورت‌حساب PSP و فاکتور مالی/مالیاتی رسمی. تا آن زمان وضعیت ADR «پیشنهادی»
  است. جزئیات در [`docs/operations/payments-mvp1.md`](../operations/payments-mvp1.md).

## ارجاعات
ADR-008/015, §۲۱, §۲۷, §۳۴.۸, §۴۴.۵, `docs/data/state-machines.md`, `docs/security/*`.
