# ADR-006 — مدل Vehicle / Listing / Inventory و مالکیت دامنه

- **وضعیت:** پذیرفته‌شده
- **تاریخ:** ۲۰۲۶-۱۲-۰۵
- **تصمیم‌گیرنده:** تیم معماری
- **مشورت‌دهنده:** تیم محصول

## زمینه

در نسخه‌های اولیه‌ی نقشه راه، «خودرو» هم‌زمان در Catalog، Inventory و Commerce تعریف
می‌شد و Listing داخل Catalog قرار داشت. این ابهام باعث داده‌ی تکراری، Invariantهای متناقض
و شکست در گزارش‌گیری می‌شد.

## تصمیم

| مفهوم | ماژول مالک | معنا |
|---|---|---|
| Brand / Model / Generation / Variant / ModelYear | Catalog | الگوی فنی؛ بدون VIN، مکان یا قیمت |
| Vehicle | Inventory | واحد فیزیکی؛ VIN رمزنگاری‌شده، رنگ، آپشن، مکان |
| InventoryRecord | Inventory | وضعیت/مکان/تخصیص |
| InventoryHold | Inventory | رزرو نرم (Soft) چندتایی |
| Reservation | Inventory | رزرو سخت (Hard) یکتا |
| Listing | Commerce | پیشنهاد تجاری در یک بازار |
| PriceBook / Price | Pricing | قیمت، ارز، قواعد مالیات |
| SearchDocument | Search | Read Model نسخه‌دار |
| ReportFact | Reporting | Read Model رویدادمحور |

قواعد قطعی:

1. Catalog هرگز VIN، مکان یا قیمت ندارد.
2. Inventory هرگز قیمت ندارد.
3. Commerce قیمت را Snapshot می‌کند و مالک محاسبه‌ی قیمت نیست.
4. Listing به `Variant` (ساخت سفارشی) یا `Vehicle` (موجود فیزیکی) اشاره می‌کند، نه به
   هر دو به‌صورت هم‌زمان.
5. هیچ ماژولی به Schema ماژول دیگر Query مستقیم نمی‌زند؛ ارتباط فقط از Contracts و
   Integration Eventها.

## پیامدها

- «مدل خودرو» و «نمونه‌ی قابل فروش» دو زبان متفاوت دارند و گزارش‌ها شفاف می‌شوند.
- برای نمایش یک Listing کامل، Read Model جستجو/کاتالوگ از چند رویداد ساخته می‌شود.
- Architecture Testها وابستگی مستقیم بین ماژول‌ها را مسدود می‌کنند.
