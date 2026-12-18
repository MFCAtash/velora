# Data Strategy (§۲۴ + §۴۱.۲ + §۶.۱.۳) — فاز جاری

## منابع
ورود دستی رسمی سازنده + تأمین‌کننده‌ی داده‌ی خودرو (قرارداد/مجوز) + فید شرکا؛ **منبع برای هر مشخصه**. **مجوز تصویر/ویدئو** (License/Source/ExpiresAt) + خرید/اختصاصی. VIN decoding فقط کارکرده (C1).

## حجم + کیفیت
**۳–۵ برند × ۸–۱۰ مدل (≈۵۰–۱۰۰ Trim) کیفیت، نه ۲۰۰ کم‌کیفیت.** چک‌لیست انتشار: مشخصات اجباری + **حداقل ۸ تصویر** + **Verified** + منبع/مجوز. **دومرحله‌ای ویراستار←بازبین.** نقش‌ها Content Editor/Data Reviewer/Content Manager. **G2 (≥۵۰ Trim).**

## SLA
قیمت هفتگی/ماهانه؛ مشخصات سالانه/نسل. **تأیید تغییر.** جزئیات پیشنهادی SLA و رجیستر مجوز:
[`media-licensing.md`](media-licensing.md).

## ابزار ورود
**pipeline `tools/vehicle-data` (validate/normalize/build) + JSON Schema + CSV** + accurate image-manifest. **Import CSV + Validation + پیش‌نمایش Diff + گزارش خطا + Rollback دسته‌ای (ADR-012)** (پیاده‌سازی backend فاز ۳). 

## مهاجرت داده (§۴۴.۵)
Seed + Import + Schema + **Backfill + version + rollback**. 

## پیش‌فرض هدف
**MVP نو (ADR-014); 1–3 بازار; 2 زبان؛ 2 ارز؛ AED.** کارکرده C1. هر هزینه‌ی تخمینی «تخمینی» + منبع + تاریخ؛ بدون داده‌ی معتبر «امکان محاسبه‌ی دقیق وجود ندارد».

## وضعیت فعلی
pipeline + schema + sample + seeds + manifest + validate/normalize سبز؛ **داده‌ی واقعی Verified و مجوز تصویر هنوز تأمین نشده** (R-01/R-02/R-15); **sample نباید production.** `docs/analysis/VELORA-03-*`. 
