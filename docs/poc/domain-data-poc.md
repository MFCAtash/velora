# PoC مدل داده Vehicle/Listing/Inventory روی ۳ سناریوی واقعی (§۳.۱ + پیش‌نیاز ADR-006 + §۶.۱.۲)

## هدف
تأیید مدل مالکیت §۱۰ + ADR-006 روی **۳ سناریو**: **Stock**، **Build-to-Order**، **Allocation**. (MVP=نو.)

## سه سناریو
1. **Stock:** خودروی فیزیکی موجود (`Inventory.Vehicle` + `InventoryRecord` + location)؛ `InventoryHold`/`Reservation`. 
2. **Build-to-Order:** `Catalog.Variant/Trim/ModelYear` + `Inventory.Vehicle` پس از ساخت؛ `Listing` Commerce؛ `Reservation` پس از تأیید؛ `Delivery`. 
3. **Allocation:** چند `Listing` روی یک `Vehicle`؟ **no** — یک Vehicle یک Active Reservation؛ **Allocation** به `StockMovement`/مکان + `SalesAgent` + `Order`؛ Soft hold چندتایی قبل Hard. 

## مالکیت (§۱۰.۱ / ADR-006) — اثبات
- **Catalog هرگز VIN/مکان/قیمت/Listing ندارد. Inventory هرگز قیمت ندارد. Commerce snapshot و مالک محاسبه نیست.**
- **Vehicle=Inventory; Listing=Commerce; Price=Pricing; Search/Reporting=Read Model.**
- **VIN امن** + ISO3779. **رزرو دوسطحی ADR-015.**

## نمونه‌ها
`poc/domain-data/*.json`. 

## معیار
ERD + انتقال + concurrency + no price in Catalog + no VIN in Catalog + snapshot. 

## خروجی
**ADR-006 مالکیت بسته** + نیاز فاز ۳/۵. (کد Inventory فاز ۵.)
