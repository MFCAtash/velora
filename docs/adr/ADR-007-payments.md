# ADR-007 — پرداخت، ارائه‌دهنده و Escrow

- **وضعیت:** پذیرفته‌شده (۲۰۲۶-۱۲-۳۱) — PSP اصلی: **Stripe**؛ مشروط به قرارداد، تأیید Sandbox واقعی و تأیید حقوقی/PCI. تا زمان تکمیل این پیش‌نیازها مسیر تولید MVP-0 «حواله بانکی دستی + تأیید مالی» است.
- **تاریخ:** ۲۰۲۶-۱۲-۰۵ (به‌روزرسانی تصمیم: ۲۰۲۶-۱۲-۳۱)
- **تصمیم‌گیرنده:** کاربر (مالک محصول/مهندسی) + تیم معماری + مالی + حقوقی (مالکان Security/Legal/Finance تا پیش از انتشار باید تخصیص یابند)
- **شماره‌ی نقشه راه:** ADR-007

## زمینه
روش‌های پرداخت، ارائه‌دهنده، بیعانه/Escrow، ارز تسویه، تطبیق، بدون ذخیره‌ی کارت، KYC/تحریم. MVP-0 حواله‌ای؛ MVP-1 Hosted Checkout + بیعانه؛ C1 Escrow کامل. (کاربر MVP-0 حواله + MVP-1 PSP + Escrow و "کدام PSP؟ ۲ گزینه بررسی" انتخاب کرد.)

## معیار انتخاب (§۲۱ + §۳ + §۴۴.۴، انتخاب ۲ گزینه)
- **پوشش بازار US + EU + USD** + محلی. **Hosted Checkout** (no card storage) + **PCI SAQ-A**. **Webhook امضاشده + Inbox + Idempotent + replay/race**. **بیعانه/Escrow + استرداد + Chargeback + تطبیق روزانه**. **تحویل خودرو → Release** (§۲۱). **KYC/تحریم**. **هزینه + زمان ادغام + SLA + امنیت + حقوقی**. **Adapter `IPaymentMethod`.**
- **پله‌بندی پرداخت مبالغ بالا (§۲۱):** بیعانه + نقد + انتقال بانکی + حواله + **Escrow/LC** + قفل نرخ + تطبیق + KYC/تحریم.

## ارزیابی وزن‌دار دو ارائه‌دهنده و تصمیم (۲۰۲۶-۱۲-۳۱)

> **رویکرد:** ارزیابی موازی دو گزینه و تکمیل ماتریس وزن‌دار پیش از MVP-1 (G0-OD-07).
> امتیازها **ارزیابی میزی (desk evaluation)** بر پایه‌ی مستندات عمومی و وضعیت کد فعلی هستند؛
> در این محیط Sandbox واقعی، نرخ‌نامه یا قرارداد در دسترس نبوده است. امتیاز قیمت/SLA/تحریم باید
> در قرارداد واقعی و بازبینی حقوقی تأیید شود و در صورت تغییر اساسی، ADR با اصلاحیه به‌روزرسانی می‌شود.

| معیار | وزن | Stripe (امتیاز ۱–۵) | Adyen (امتیاز ۱–۵) |
|---|---:|---:|---:|
| پوشش US+EU و USD | ۲۰٪ | ۵ | ۵ |
| Hosted Checkout / no card data / PCI SAQ-A | ۱۵٪ | ۵ | ۵ |
| Escrow / بیعانه / استرداد / Chargeback | ۲۰٪ | ۳ | ۴ |
| Webhook امضاشده / Idempotency / Replay / Race | ۱۵٪ | ۵ | ۵ |
| تطبیق و گزارش‌گیری | ۱۰٪ | ۵ | ۴ |
| هزینه و زمان ادغام | ۱۰٪ | ۵ | ۲ |
| SLA / پشتیبانی / مجوز / تحریم | ۱۰٪ | ۴ | ۵ |
| **امتیاز وزن‌دار (از ۵)** | **۱۰۰٪** | **۴٫۵۰ (۹۰/۱۰۰)** | **۴٫۴۰ (۸۸/۱۰۰)** |

- **دلیل انتخاب Stripe:**
  - پوشش کامل Hosted Checkout بدون تماس کارت با داده‌ی کارت (PCI SAQ-A) و webhook با امضای
    `Stripe-Signature` (`t=...,v1=...`) و Idempotency-Key بومی.
  - آداپتور `stripe` در همین مخزن از پیش **sandbox-ready** پیاده و با شبیه‌ساز قراردادی تست شده
    است (`StripeCheckoutPaymentMethod` + `StripeSandboxContractTests`)، پس زمان/ریسک ادغام کمتر است.
  - گزارش‌گیری/تطبیق (Balance/Settlement/Reporting API) برای چک‌لیست تطبیق روزانه کافی است.
- **ریسک‌های Stripe:** Escrow/LC واقعی برای خودروهای مبالغ بالا ارائه نمی‌دهد (مانند رقیب) و
  Chargeback ابزار مدیریتی دارد اما نگاشت خودکار رویدادهای `charge.dispute.*`/`charge.refunded`
  در این مخزن هنوز انجام/تأیید نشده است؛ مجوز/تحریم بازار هدف باید در بازبینی حقوقی تأیید شود.
- **Adyen** گزینه‌ی جایگزین با SLA سازمانی قوی‌تر است، اما ادغام از صفر زمان‌برتر ارزیابی می‌شود و
  هیچ کد آداپتوری برای آن وجود ندارد. در صورت پیشنهاد قراردادی بهتر، بازگشت به این ADR ممکن است.
- **Escrow/LC:** هیچ‌یک از دو PSP جایگزین کامل Escrow/LC برای مبالغ بالای خودرو نیست؛ این مورد
  صریحاً به فاز **C1** و با شریک Escrow/بانک/LC جداگانه موکول شد.

### تصمیم‌های دامنه‌ی MVP-1 (۲۰۲۶-۱۲-۳۱)
- **Stripe** به‌عنوان PSP اصلی انتخاب شد؛ مسیر تولید تا امضای قرارداد و تأیید Sandbox واقعی همچنان
  **MVP-0 حواله‌ی بانکی دستی + تأیید مالی** می‌ماند و `demo-hosted` در Production مسدود است.
- **Refund:** فقط **full-refund** در MVP-1. refund جزئی و چندمرحله‌ای خارج از دامنه‌ی MVP-1 است.
- **Escrow/LC:** خارج از دامنه‌ی MVP-1؛ در فاز C1 با شریک جداگانه.
- **تطبیق روزانه:** job خودکار دریافت صورت‌حساب PSP خارج از دامنه‌ی MVP-1 است؛ به‌جای آن چک‌لیست
  تطبیق روزانه‌ی دستی با `reconciliation.csv` + صورت‌حساب/داشبورد PSP در
  [`docs/operations/payments-mvp1.md`](../operations/payments-mvp1.md) اجرا می‌شود.
- **رویدادهای منشأ‌گرفته از ارائه‌دهنده (dispute/refund):** `charge.dispute.created` و
  `charge.refunded` فعلاً به `ignored.*` نرمال و با ۲۰۰ receipt می‌شوند تا ارائه‌دهنده retry بی‌پایان
  نداشته باشد؛ مسیر دستی مالی (`POST .../dispute`, `POST .../refund`) مسیر MVP-1 است. نگاشت خودکار
  پس از تأیید Sandbox و با lookup بر اساس `payment_intent` (نه `checkout.session.id`) اضافه می‌شود.

## تصمیم
- **MVP-0:** **حواله‌ای + اثبات آپلود + تأیید دستی مالی** (+ CSV تطبیق).
- **MVP-1:** **Stripe Hosted Checkout + بیعانه + `IPaymentMethod` + webhook امضاشده + Idempotency + Inbox + تطبیق دستی**.
- **C1:** **Escrow کامل + Reconciliation خودکار + Refund جزئی/چندمرحله‌ای + Chargeback خودکار + Webhook نگاشت‌شده + KYC/تحریم.**
- **no card data**; **no-leak**; secrets. **قرارداد/تأیید نهایی حقوقی و Sandbox پیش از Production.**

## وضعیت پیاده‌سازی (۲۰۲۶-۱۲-۳۱)
- **MVP-0** (حواله‌ی دستی + تأیید مالی + CSV + PDF) پیاده‌سازی و تست شده است.
- **MVP-1 (Stripe انتخاب‌شده؛ تأیید Sandbox/قرارداد باز):** دامنه‌ی `PaymentIntent`
  (Deposit/Full/Balance، چرخه‌ی وضعیت، ایندکس‌های یکتای intent فعال و concurrency token)،
  `IPaymentMethod`، آداپتور غیرتولیدی `demo-hosted` (در Production مسدود)، آداپتور **sandbox-ready**
  `stripe` (Checkout Sessions، refund API، پارس رویدادهای `checkout.session.*` و هدر
  `Stripe-Signature`)، تأیید امضای HMAC-SHA256 با پنجره‌ی replay، inbox تراکنشی
  `payment_webhook_receipts`، تأیید خودکار مالی در پرداخت کامل/Balance (و صلح‌سازی دستی در عدم
  تطابق)، webhook برای موفق/ناموفق/منقضی/اعتراض/استرداد، CSV تطبیق، فاکتور PDF پرداخت
  (`GET .../intents/{id}/invoice.pdf`) و endpoints با RBAC/CSRF/Idempotency/anti-IDOR پیاده و تست
  شده‌اند.
- **Harness و شبیه‌ساز Stripe:** [`tools/payments/stripe-sandbox-harness.mjs`](../../tools/payments/stripe-sandbox-harness.mjs)
  دو حالت دارد: `--simulator` (آفلاین؛ checkout create + idempotent replay، capture، full refund +
  replay، امضای webhook و نرمال‌سازی `completed`/`async_payment_*`/`expired`/dispute+refund) و
  حالت Sandbox واقعی با `STRIPE_SECRET_KEY`/`STRIPE_WEBHOOK_SECRET`/`--api` (تحویل webhook امضاشده
  و تأیید رد tampered/stale). تست‌های Node در `tools/quality/lib/stripe-sandbox-harness.test.mjs`
  و تست‌های قراردادی C# در `tests/Velora.UnitTests/Commerce/StripeSandboxContractTests.cs` هستند.
  **اجرای واقعی Sandbox با کلید Stripe هنوز انجام نشده است.**
- **Refund (MVP-1):** فقط full-refund. در صورت پیاده‌سازی `IPaymentRefundGateway` توسط آداپتور فعال،
  refund ارائه‌دهنده پیش از ثبت وضعیت محلی درخواست می‌شود؛ خطای ارائه‌دهنده هیچ تغییری ذخیره
  نمی‌کند و موفقیت ارائه‌دهنده با شکست ذخیره‌ی محلی از طریق idempotency key و CSV/webhook برای
  تطبیق باقی می‌ماند. **هیچ rollback خودکار quotation/order در refund یا dispute وجود ندارد** و
  بازبینی دستی مالی/انبار لازم است. refund جزئی پشتیبانی نمی‌شود.
- **اعتراض/Chargeback:** ثبت دستی dispute و webhook `payment.disputed` وجود دارد؛ رویدادهای
  `charge.dispute.created` / `charge.refunded` در آداپتور Stripe فعلاً به `ignored.*` نرمال
  می‌شوند و مسیر دستی مالی مبنای MVP-1 است (نگاشت خودکار پس از تأیید Sandbox).
- **باز و خارج از این محیط:** امضای قرارداد Stripe، اجرای واقعی Sandbox/PG و تأیید end-to-end،
  کلید webhook واقعی در Secret Manager، Escrow/Refund خودکار کامل/Chargeback خودکار، KYC/تحریم
  (C1)، تطبیق خودکار روزانه با صورت‌حساب PSP، refund جزئی و فاکتور مالی/مالیاتی رسمی. تا آن زمان
  مسیر تولید MVP-0 است و وضعیت ADR «پذیرفته‌شده مشروط» است. جزئیات در
  [`docs/operations/payments-mvp1.md`](../operations/payments-mvp1.md).

## ارجاعات
ADR-008/015, §۲۱, §۲۷, §۳۴.۸, §۴۴.۵, `docs/data/state-machines.md`, `docs/security/*`.
