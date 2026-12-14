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

## یادداشت اجرا (۲۰۲۶-۱۲-۰۶)

- `Listing`، `ListingPrice` و `ListingImage` در `Velora.Commerce.Domain.Listings` پیاده شدند؛
  `Listing` فقط `vehicle_id` را به‌صورت opaque نگه می‌دارد و هیچ FK/Query مستقیم به schema کاتالوگ ندارد.
- `PriceBookEntry` موقتاً در namespace `Velora.Commerce.Domain.Pricing` (مرز Pricing) قرار دارد تا
  ماژول Pricing مستقل شود؛ append-only است و تاریخچه را بازنویسی نمی‌کند.
- تصویر باینری خارج از DB می‌ماند؛ `ListingImage` فقط reference + `source`/`license`/`verified` را
  نگه می‌دارد. هیچ فایل تصویری داخل جدول‌های Commerce ذخیره نمی‌شود.
- `PublishListing` تا سبز شدن همه‌ی gateها (price کامل/تأییدشده، ≥۸ تصویر تأییدشده، legal approval،
  database-apply marker) با 409 رد می‌شود؛ فعال‌سازی خودکار وجود ندارد.

## یادداشت اجرا (۲۰۲۶-۱۲-۱۴) — تکمیل گام ۰.۱ (Contracts و رویدادهای یکپارچه)

- قانون ۵ («ارتباط فقط از Contracts و Integration Eventها») اکنون در کد اعمال شده است: رویدادهای
  بین‌ماژولی به‌صورت **رکوردهای تایپ‌دار** در `Velora.Commerce.Contracts.Events` و
  `Velora.Inventory.Contracts.Events` تعریف شدند و هم منتشرکننده و هم مصرف‌کننده از همان تایپ استفاده می‌کنند.
- نام سیمی رویدادها **بدون تغییر** حفظ شده است (`commerce.order.confirmed/cancelled`،
  `sales.*`، `inventory.vehicle_reservation.*`) از طریق ثابت `MessageType` و `EventName`.
  ردیف‌های قدیمی outbox (بدون فیلدهای پوششی) همچنان با موفقیت deserialize می‌شوند.
- مصرف‌کننده‌ها از پایه‌ی `TypedOutboxHandler<TEvent>` (در `Velora.BuildingBlocks.Application`)
  ارث می‌برند؛ handler دیگر رشتهٔ جادویی مقایسه نمی‌کند و payload را تایپ‌دار دریافت می‌کند.
- مرجع‌های بین‌ماژولی مجاز: `Commerce.Application → Inventory.Contracts` و
  `Inventory.Application → Commerce.Contracts` (فقط روی Contracts؛ هرگز روی Application/Infrastructure
  ماژول دیگر). این با Architecture Testها سازگار است.
- پیامد باقی‌مانده: `IntegrationEvent.EventId` و `Id` ردیف outbox هم‌اکنون یکی می‌شوند و
  `CorrelationId`/`CausationId` از پوشش رویداد به ستون‌های ردیف منتقل می‌شوند؛ انتشار واقعی
  correlation در سطح درخواست، گام بعدی (Audit/Observability) است.
