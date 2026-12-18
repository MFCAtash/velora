# Compliance Checklist بازار لانچ + Legal Gate (§۲۷ + §۴۱.۳ + §۴۴.۵ + G4)

**قبل از Soft Launch / Production.** متخصص کشور/حوزه تأیید. پیشنهاد اولیه ≠ تأیید حقوقی (§۴۴.۴).
بریف آماده‌ی ارسال به مشاور: [`legal-gate-brief.md`](legal-gate-brief.md) (مشاوره هنوز انجام نشده).

## گزارشی
- [ ] **Legal Gate (G4):** مشاور بازار لانچ + اسناد حقوقی منتشر.
- [ ] **بازار لانچ (ADR-008) + نو (ADR-014).**

## حریم خصوصی + داده
- [ ] PII minimal + retention + **data-export + delete** + **Consent نسخه‌دار** + no PII logs + no-leak.
- [ ] **KYC** + تحریم + **no card data** + secure upload + secure storage.
- [ ] **VIN/KYC encryption + blind + audit + permission.**

## مالی + مالیات
- [ ] **مالیات/عوارض بازار (editable + source/date) + cost estimate «تخمینی» + ارز نمایش/معامله + snapshot + تطبیق.**
- [ ] **Dispute + Refund + Chargeback + SLA + Audit** (C1). گارانتی + conditions. **No auto refund MVP-1** (manual). 

## لجستیک + گمرک + تحریم
- [ ] مسیر انطباق + **Customs** + تحریم screening + **تحویل‌گیرنده** + DeliveryRecord + مجوز خودرو.
- [ ] **هزینه‌ی تخمینی** (حمل/بیمه حمل/گمرک/مالیات/ثبت/نگهداری) + ارز + منبع + تاریخ + بدون داده «محاسبه ممکن نیست».

## رسانه + محتوا
- [ ] **مجوز تصویر/ویدئو/۳D** + attribution + expiry + no unsafe + SSRF + ClamAV + XSS.
- [ ] Journal + FAQ + اسناد حقوقی + اطلاعات مالی و گارانتی.

## اطلاع‌رسانی + تحویل‌گیرنده
- [ ] **ماتریس اعلان (Notifications) + Delivery Log + Retry/DLQ + consent + language.**
- [ ] تحویل‌گیرنده شخص ثالث + identity + contract.

## مهاجرت داده + Helpdesk + SLA
- [ ] **مهاجرت داده + backfill + rollback.** Helpdesk خریداری‌شده + KB + **SLO/SLA + incident.**
