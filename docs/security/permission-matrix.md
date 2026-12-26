# ماتریس مجوز — نقش × منبع × عملیات (§۴۱.۱۰، §۱۶، §۱۷، §۳۴.۴/۳۴.۹)

> **مرجع حقیقت، کد فعلی است:** این سند در ۲۰۲۶-۱۲-۲۶ با RBAC واقعی کد محصول `a468200`
> هم‌تراز شد (تغییر مستندات‌محور؛ بدون تغییر کد محصول). منابع اصلی:
> [`MiscStores.cs`](../../src/Modules/Identity/Velora.Identity.Infrastructure/MiscStores.cs)
> (`AuthorizationService.Matrix`)،
> [`ObjectLevelAuthorization.cs`](../../src/Modules/Identity/Velora.Identity.Api/Security/ObjectLevelAuthorization.cs)،
> [`Policies.cs`](../../src/Modules/Identity/Velora.Identity.Api/Security/Policies.cs)،
> [`IdentityEnums.cs`](../../src/Modules/Identity/Velora.Identity.Domain/IdentityEnums.cs) و
> endpointهای ماژول‌ها. این ماتریس **سیاست مطلوب** نیست؛ هر تغییر نقش/عملیات باید هم‌زمان در
> کد، تست‌ها و این سند اعمال شود.

## ۱. مدل اجرا (خلاصهٔ دقیق کد)

- **۱۰ نقش کانونی:** `Customer`، `SalesAgent`، `SalesManager`، `InventoryManager`،
  `ContentEditor`، `DataReviewer`، `ContentManager`، `Finance`، `Support`، `Admin`.
  ثبت‌نام عمومی نقش `Customer` می‌دهد. **۹ نقش staff** همه به‌جز `Customer` هستند
  (`Roles.Staff`).
- **چندنقشی:** یک کاربر می‌تواند چند نقش داشته باشد؛ `ObjectLevelAuthorization` مجوزها را
  اجتماع (union) همهٔ نقش‌ها حساب می‌کند، نه فقط اولین نقش.
- **`*` در ماتریس:** `Resource: ["*"]` یعنی همهٔ اکشن‌ها روی آن منبع؛ `"*": ["*"]`
  (فقط `Admin`) یعنی همهٔ منابع و همهٔ اکشن‌های آن‌ها. `SalesManager` منبع `*` با اکشن‌های
  `read`/`update` دارد؛ `Match` ابتدا منبع دقیق و سپس منبع `*` را با OR بررسی می‌کند.
  بنابراین `SalesManager` در عمل روی **همهٔ منابع** حداقل `read`/`update` دارد (بخش ۶).
- **Object-level:** در `AuthorizationService.CanAccess(role, resource, action, ownerId, userId)`:
  - `Admin` همیشه مجاز است؛
  - نقش باید `action` را روی `resource` داشته باشد؛
  - اگر نقش در `Roles.Staff` باشد، مالکیت شیء لازم نیست؛
  - نقش غیرstaff (`Customer`) فقط وقتی مجاز است که `ownerId` و `userId` هر دو مقدار داشته
    باشند و برابر باشند؛ `ownerId = null` هرگز دور زدن مالکیت نیست.
  - `ObjectLevelAuthorization` اگر هیچ role claimی نبیند، برای ارزیابی `CanAccess` نقش
    `Customer` را فرض می‌کند؛ endpointهای محافظت‌شده پیش از handler با
    `.RequireAuthorization()` پاسخ ۴۰۱ می‌دهند.
- **Object-level در سرویس‌ها:** برخی مسیرها به‌جای `RequireAccess`، مالکیت را در سرویس
  بررسی می‌کنند (سفارش/پیش‌فاکتور با `OwnerUserId` و پاسخ ۴۰۴ برای عدم افشای وجود؛
  مجموعه‌ها/هشدارهای کاربر با `ICurrentUser` و `UnauthorizedAccessException`). جزئیات در
  بخش ۴.
- **CSRF/Auth:** احراز هویت با کوکی HttpOnly؛ گروه‌های نوشتن ماژول‌ها metadata
  `RequireAntiforgeryTokenAttribute` دارند و نبود `X-CSRF-TOKEN` در تست‌های یکپارچگی رد
  می‌شود. ورود staff در `IdentityService.LoginAsync` MFA را الزامی می‌کند
  (`user.MfaEnabled || user.IsStaff`) و سیاست‌های مدیریتی claim `amr=mfa` را می‌خواهند.
- **Audit:** تغییرهای حساس/`IAuditable` و رویدادهای امنیتی در Audit Log ثبت می‌شوند؛
  خواندن Audit فقط با سیاست `Velora.AuditLogRead` ممکن است (بخش ۳).

### سیاست‌های نام‌دار (`Policies.cs`)

| سیاست | شرط دقیق | کاربرد فعلی |
|---|---|---|
| `Velora.Authenticated` | هر کاربر احرازشده | تعریف‌شده؛ بیشتر endpointها از `.RequireAuthorization()` پیش‌فرض استفاده می‌کنند |
| `Velora.Admin` | نقش `Admin` + claim `amr=mfa` | انتساب نقش در Identity و AdminBff |
| `Velora.Staff` | هر یک از ۹ نقش staff + `amr=mfa` | تعریف‌شده؛ در endpointی مستقیماً ارجاع نشده است |
| `Velora.Finance` | `Finance` یا `Admin` + `amr=mfa` | ۵ endpoint مالی/فاکتور/اثبات پرداخت در `SalesEndpoints` |
| `Velora.InventoryManager` | `InventoryManager` یا `Admin` + `amr=mfa` | تعریف‌شده؛ در endpointی مستقیماً ارجاع نشده است |
| `Velora.Sales` | `SalesAgent`، `SalesManager` یا `Admin` + `amr=mfa` | تعریف‌شده؛ در endpointی مستقیماً ارجاع نشده است |
| `Velora.StepUp` | هر کاربر احرازشده + claim `amr=mfa` | همراه `Velora.Admin` روی انتساب نقش؛ **فقط claim، بدون تازگی/احراز مجدد** (شکاف بخش ۶) |
| `Velora.AuditLogRead` | `Finance`، `Support` یا `Admin` + `amr=mfa` | `GET /api/v1/audit/events` |

> `AdminBff` یک سطح جدا با `/admin/users/{userId}/roles` دارد که `Admin` + `StepUp` +
> antiforgery می‌خواهد؛ پیاده‌سازی فعلی آن فقط رویداد `requested` را Audit می‌کند و ۲۰۴
> برمی‌گرداند (stub؛ انتساب واقعی نقش را انجام نمی‌دهد — بخش ۶).

## ۲. ماتریس واقعی نقش → منبع/عملیات (عین `AuthorizationService.Matrix`)

| نقش | منابع و اکشن‌های اعطاشده در کد |
|---|---|
| `Customer` | `Order: read, request` · `Catalog: read` · `Favorites: *` · `Consent: *` · `User: read, update` |
| `SalesAgent` | `Lead: read, update` · `Order: read, update` · `Catalog: read` · `Quotation: read, create, update` · `Listing: read` |
| `SalesManager` | `*: read, update` (همهٔ منابع) · `Lead: *` · `Order: *` · `Quotation: *` · `Report: read` · `Listing: *` |
| `InventoryManager` | `Inventory: *` · `Reservation: *` · `Inspection: *` · `Vehicle: *` · `Catalog: read` · `Listing: read` |
| `ContentEditor` | `Catalog: *` · `Media: *` · `Cms: *` · `Content: read, write, submit` · `Listing: read` |
| `DataReviewer` | `Catalog: read, update` · `Verification: *` · `Listing: read` |
| `ContentManager` | `Catalog: *` · `Media: *` · `Cms: *` · `Journal: *` · `Content: *` · `FeatureFlag: read, update` · `Listing: read` |
| `Finance` | `Payment: read, confirm` · `Refund: *` · `Reconciliation: *` · `Report: read` · `Price: read, approve` · `Listing: read` |
| `Support` | `Lead: read, update` · `Order: read` · `Kb: read, update` · `Dispute: *` · `Outbox: read` · `Listing: read` |
| `Admin` | `*: *` (همهٔ منابع/اکشن‌ها) |

**نکتهٔ wildcard:** به‌خاطر `SalesManager` ردیف `*: read, update`، این نقش در عمل
`FeatureFlag:read/update`، `Outbox:read`، `Content:read`، `Media:update`،
`Catalog:update/read`، `Payment:read`، `Price:read` و مانند آن را نیز دارد؛ اما اکشن‌های
`create`، `write`، `submit`، `publish`، `approve` (Price)، `confirm` (Payment)،
`replay` و `purge` را نه (مگر در منابع `Lead`/`Order`/`Quotation`/`Listing` که `*` دارند).

## ۳. ماتریس منابع/اکشن‌های enforce‌شده در endpointها

فقط ردیف‌هایی که کد endpoint واقعاً `RequireAccess` یا `CanAccess` را برای آن‌ها صدا می‌زند.
نقش‌های فهرست‌شده یعنی `CanAccess(role, resource, action)` در کد `true` می‌دهد (با احتساب
wildcard)؛ محدودیت‌های اضافه‌شده با policy/مالکیت در ستون یادداشت آمده است.
مسیرهای نسبی در جدول با پیشوند ماژول (`/api/v1/catalog`، `/api/v1/commerce`،
`/api/v1/inventory`، `/api/v1/content`، `/api/v1/platform`) خوانده می‌شوند.

| منبع:اکشن | نقش‌های مجاز طبق ماتریس | محل/یادداشت |
|---|---|---|
| `Catalog: read` | `Customer`، `SalesAgent`، `SalesManager`، `InventoryManager`، `ContentEditor`، `DataReviewer`، `ContentManager`، `Admin` | فقط `publication-queue`/`publication-checklist`؛ endpoint بدون `ownerId` صدا می‌زند، پس `Customer` با وجود grant در ماتریس چون غیرstaff است ۴۰۳ می‌گیرد (تست دارد)؛ خواندن‌های عمومی کاتالوگ بدون `RequireAccess`/عمومی‌اند |
| `Catalog: create` | `ContentEditor`، `ContentManager`، `Admin` | ایجاد برند (`POST /api/v1/catalog/brands`) |
| `Catalog: update` | `SalesManager`، `ContentEditor`، `DataReviewer`، `ContentManager`، `Admin` | برند/خودرو/ایمپورت(preview/apply)؛ `DataReviewer` فقط submit/reject/ایمپورت، نه publish |
| `Catalog: publish` | `ContentEditor`، `ContentManager`، `Admin` | publish برند/خودرو، rollback ایمپورت، زمان‌بندی/آرشیو |
| `Media: update` | `SalesManager`، `ContentEditor`، `ContentManager`، `Admin` | آپلود/پردازش مدیای خودرو؛ `DataReviewer` مجاز نیست (تست منفی دارد) |
| `Listing: read` | `SalesAgent`، `SalesManager`، `InventoryManager`، `ContentEditor`، `DataReviewer`، `ContentManager`، `Finance`، `Support`، `Admin` | دیدن Draft/غیرعمومی؛ `Customer` این grant را ندارد و فقط خواندن عمومی Active/Reference با تصویر دارد |
| `Listing: approve` | `SalesManager`، `Admin` | تأیید حقوقی آگهی؛ actor از سرور |
| `Listing: publish` | `SalesManager`، `Admin` | انتشار آگهی |
| `Price: read` | `SalesManager` (wildcard)، `Finance`، `Admin` | `GET /api/v1/commerce/price-book` |
| `Price: approve` | `Finance`، `Admin` | تغییر قیمت؛ `SalesManager` فقط read/update دارد و approve ندارد |
| `Lead: read` | `SalesAgent`، `SalesManager`، `Support`، `Admin` | فهرست/خروجی/فعالیت لید، فهرست سفارش staff و proxy «staff» در سرویس‌های Sales/Orders |
| `Lead: update` | `SalesAgent`، `SalesManager`، `Support`، `Admin` | contacted/lost/closed/assign/follow-up |
| `Quotation: create` | `SalesAgent`، `SalesManager`، `Admin` | ساخت پیش‌فاکتور از لید |
| `Quotation: read` | `SalesAgent`، `SalesManager`، `Admin` | فهرست پیش‌فاکتورهای staff |
| `Order: update` | `SalesAgent`، `SalesManager`، `Admin` | transitions/delivery؛ `Customer` فقط own read/request دارد |
| `Payment: read` | `SalesManager` (wildcard)، `Finance`، `Admin` | `finance-export.csv`/`finance-quotations` علاوه بر آن policy `Velora.Finance` دارند؛ پس عملاً فقط `Finance`/`Admin` |
| `Reservation: create` | `InventoryManager`، `Admin` | `POST /api/v1/inventory/reservations` |
| `Inspection: record` | `InventoryManager`، `Admin` | `PUT /api/v1/inventory/vehicles/{vehicleId}/inspection`؛ `GET` عمومی است |
| `Content: read` | `SalesManager` (wildcard)، `ContentEditor`، `ContentManager`، `Admin` | صف/جزئیات/preview/revisions/diff کارکنان؛ `DataReviewer` ندارد |
| `Content: write` | `ContentEditor`، `ContentManager`، `Admin` | ایجاد/ویرایش/restore؛ `SalesManager` فقط read دارد |
| `Content: submit` | `ContentEditor`، `ContentManager`، `Admin` | `submit-review` |
| `Content: publish` | `ContentManager`، `Admin` | publish/reject/schedule/cancel/archive؛ `ContentEditor` نمی‌تواند publish کند (تست دارد) |
| `FeatureFlag: read` | `SalesManager` (wildcard)، `ContentManager`، `Admin` | admin list/single؛ `ContentEditor`/`Customer` ۴۰۳ (تست دارد) |
| `FeatureFlag: update` | `SalesManager` (wildcard)، `ContentManager`، `Admin` | PUT admin با ETag/If-Match/audit؛ **اعطای wildcard به SalesManager یک شکاف نیازمند تصمیم است** |
| `Outbox: read` | `SalesManager` (wildcard)، `Support`، `Admin` | stats/dead-letters/detail |
| `Outbox: replay` | `Admin` | فقط Admin؛ Support ۴۰۳ (تست دارد) |
| `Outbox: purge` | `Admin` | فقط Admin؛ Support/Customer ۴۰۳ (تست دارد) |

> منابع/اکشن‌های **اعلان‌شده در ماتریس ولی بدون فراخوانی مستقیم در endpoint فعلی**:
> `Order:read/request` (خواندن مشتری از طریق مالکیت سرویس انجام می‌شود)،
> `Quotation:update`، `Favorites:*`، `Consent:*`، `User:read/update`، `Cms:*`،
> `Journal:*`، `Verification:*`، `Kb:read/update`، `Dispute:*`، `Refund:*`،
> `Reconciliation:*`، `Report:read`، `Inventory:*`، `Vehicle:*` و `Payment:confirm`
> (تأیید مالی endpoint فعلاً با policy `Velora.Finance` محافظت می‌شود، نه `RequireAccess`).
> این‌ها را نباید «کنترل اجراشده» در endpointها حساب کرد.

## ۴. نقشهٔ endpointها (احراز هویت، RBAC، مالکیت/سیاست)

| حوزه | endpoint/خانواده | کنترل اجراشده | نکته |
|---|---|---|---|
| Auth | `POST /api/v1/auth/register`، `/email/resend`، `/email/verify`، `/login`، `/forgot-password`، `/reset-password`، `/logout`، `/refresh`، `GET /antiforgery` | عمومی/AllowAnonymous؛ antiforgery روی unsafe verbs؛ rate limit روی login/password | ثبت‌نام نقش `Customer` می‌دهد؛ خطای ورود یکنواخت؛ MFA برای staff الزامی است؛ توکن‌های dev فقط `Development` + `Identity:ExposeDevTokens` |
| Auth | `GET /api/v1/auth/me` | احراز هویت | فقط کاربر جاری |
| Auth | `POST /api/v1/auth/logout-all`، `/mfa/totp/enroll`، `/mfa/totp/verify` | احراز هویت + بررسی `IsCurrentUser` | فقط برای حساب خود کاربر؛ درخواست userId دیگر ۴۰۳ |
| Auth/Admin | `POST /api/v1/auth/users/{userId}/roles` | `Policies.Admin` + `Policies.StepUp` + antiforgery + Audit | فقط Admin با `amr=mfa`؛ `AssignRoleAsync` نام نقش را کانونیکال اعتبارسنجی نمی‌کند (شکاف ۶) |
| Auth/AdminBff | `POST /admin/users/{userId}/roles` | `Policies.Admin` + `Policies.StepUp` + antiforgery | stub: فقط Audit `requested` و ۲۰۴؛ انتساب واقعی انجام نمی‌شود |
| Audit | `GET /api/v1/audit/events` | `Policies.AuditLogRead` (`Finance`/`Support`/`Admin` + MFA) | Customer/ناشناس رد می‌شوند (تست دارد) |
| Catalog (عمومی) | `GET /api/v1/catalog/brands*`، `GET /api/v1/catalog/vehicles*`، مدل/تریم/فاست/SEO، `GET /api/v1/catalog/engagement/summary`، `POST /engagement` | عمومی (engagement POST با CSRF) | بدون `Catalog:read`؛ فیلترهای انتشار عمومی در handler/query اعمال می‌شود |
| Catalog (برند) | `POST /brands`، `PUT /brands/{id}`، `POST /brands/{id}/publish` | `Catalog:create` / `Catalog:update` / `Catalog:publish` + احراز هویت + antiforgery | ایجاد/ویرایش/انتشار؛ `DataReviewer` فقط update |
| Catalog (خودرو) | `GET /vehicles/publication-queue`، `/vehicles/{id}/publication-checklist` | `Catalog:read` + احراز هویت | ناشناس ۴۰۱؛ `Support`/`Finance` بدون grant ۴۰۳؛ `Customer` با وجود grant ماتریس چون non-staff است و endpoint بدون `ownerId` صدا می‌زند ۴۰۳ می‌گیرد (تست دارد) |
| Catalog (خودرو) | `POST /vehicles/{id}/submit-review`، `/vehicles/{id}/reject` | `Catalog:update` + احراز هویت + antiforgery | `DataReviewer`/`ContentEditor`/`ContentManager`/`SalesManager`/`Admin` |
| Catalog (خودرو) | `POST /vehicles/{id}/publish`، `/vehicles/{id}/archive`، `/vehicles/{id}/schedule`، `/vehicles/{id}/schedule/cancel` | `Catalog:publish` + احراز هویت + antiforgery | `ContentEditor`/`ContentManager`/`Admin`؛ `DataReviewer` ۴۰۳ (تست دارد) |
| Catalog (مدیا) | `POST /vehicles/{id}/media`، `/media/{mediaId}/process` | `Media:update` + احراز هویت + antiforgery | `DataReviewer` ۴۰۳ (تست دارد)؛ S3 واقعی تأییدنشده |
| Catalog (ایمپورت) | `POST /api/v1/catalog/vehicle-imports`، `/{batchId}/apply`، `/{batchId}/rollback` | preview/apply `Catalog:update`؛ rollback `Catalog:publish`؛ احراز هویت + antiforgery + Idempotency | `DataReviewer` rollback ۴۰۳ (تست دارد) |
| Catalog (ایمپورت) | `GET /api/v1/catalog/vehicle-imports/{batchId}` | فقط `RequireAuthorization` (بدون `RequireAccess`) | **شکاف:** هر کاربر احرازشده با داشتن batchId می‌تواند گزارش را بخواند؛ نیازمند تصمیم/اصلاح |
| Catalog (Garage/Alerts) | `/api/v1/catalog/me/*` (مجموعه‌ها، جست‌وجوهای ذخیره‌شده، قواعد هشدار، اعلان‌ها) | احراز هویت handler-level با `ICurrentUser`/مالکیت + antiforgery | از ماتریس `Favorites`/`Consent` استفاده نمی‌کند؛ مالکیت در handler/query اعمال می‌شود |
| Commerce (آگهی) | `GET /api/v1/commerce/listings*` | عمومی برای Active/Reference دارای تصویر؛ `Listing:read` برای Draft/غیرعمومی | درخواست status غیرعمومی بدون grant ۴۰۳؛ جزئیات غیرمجاز ۴۰۴ (no existence leak) |
| Commerce (آگهی) | `POST /listings/{id}/price` | `Price:approve` + احراز هویت + Idempotency | `Finance`/`Admin`؛ actor/verifier از سرور (نه body)؛ تست overposting دارد |
| Commerce (آگهی) | `POST /listings/{id}/approve`، `/publish` | `Listing:approve` / `Listing:publish` + احراز هویت + Idempotency | `SalesManager`/`Admin`؛ `SalesAgent` approve ۴۰۳ (تست دارد) |
| Commerce (قیمت) | `GET /api/v1/commerce/price-book` | `Price:read` + احراز هویت | `Finance`/`SalesManager` (wildcard)/`Admin`؛ Customer/ناشناس رد (تست دارد) |
| Commerce (سبد) | `/api/v1/commerce/cart/*` | نشست کوکی `velora_cart` (HttpOnly)؛ عمومی؛ antiforgery | بدون RBAC/ورود؛ سبد مهمان با session id |
| Commerce (فروش) | `POST /sales/purchase-requests`، `GET /sales/me/quotations`، `GET /sales/me/orders` | احراز هویت + مالکیت با `currentUser.UserId` | هر کاربر احرازشده درخواست خرید می‌سازد؛ فقط داده‌های خود را در `me` می‌بیند |
| Commerce (CRM) | `GET /sales/leads`، `/leads/export.csv`، `/leads/{id}/activities` | `Lead:read` + احراز هویت | `SalesAgent`/`SalesManager`/`Support`/`Admin`؛ فهرست همهٔ لیدها (بدون فیلتر assigned) |
| Commerce (CRM) | `POST /sales/leads/{id}/contacted`، `/sales/leads/{id}/lost`، `/sales/leads/{id}/closed`، `/sales/leads/{id}/assign`، `/sales/leads/{id}/follow-up` | `Lead:update` + احراز هویت + antiforgery | `SalesAgent`/`SalesManager`/`Support`/`Admin` |
| Commerce (پیش‌فاکتور) | `POST /sales/leads/{id}/quotations`؛ `GET /sales/quotations` | `Quotation:create` / `Quotation:read` + احراز هویت + Idempotency (ساخت) | `SalesAgent`/`SalesManager`/`Admin` |
| Commerce (پیش‌فاکتور) | `GET /sales/quotations/{id}`، `/sales/quotations/{id}/document.html`، `/sales/quotations/{id}/document.pdf`، `POST /sales/quotations/{id}/accept`، `POST /sales/quotations/{id}/reject` | احراز هویت؛ مالکیت `OwnerUserId` یا `isStaff` | `isStaff = CanAccess("Lead","read")`؛ مالک یا نقش‌های دارای Lead:read؛ غیرمالک ۴۰۴ (تست IDOR دارد) |
| Commerce (مالی) | `GET /sales/leads/finance-export.csv`، `/finance-quotations` | `Policies.Finance` + `Payment:read` | عملاً `Finance`/`Admin` با MFA |
| Commerce (مالی) | `POST /sales/finance-proof`، `GET /sales/finance-proof/{assetId}`، `POST /sales/quotations/{id}/confirm-finance` | `Policies.Finance` + antiforgery/Idempotency (مطابق endpoint) | `Finance`/`Admin` با MFA؛ `Payment:confirm` به‌صورت `RequireAccess` جدا صدا زده نمی‌شود |
| Commerce (سفارش) | `GET /sales/orders` | `Lead:read` + احراز هویت | فهرست همهٔ سفارش‌ها؛ `Support` هم Lead:read دارد |
| Commerce (سفارش) | `GET /sales/orders/{id}`، `/{id}/timeline` | احراز هویت؛ مالک `OwnerUserId` یا `isStaff` (`Lead:read`) | مشتری غیرمالک ۴۰۴؛ staff با Lead:read همه را می‌بیند (تست IDOR دارد) |
| Commerce (سفارش) | `POST /sales/orders/{id}/transitions`، `PUT /{id}/delivery` | `Order:update` + احراز هویت + Idempotency | `SalesAgent`/`SalesManager`/`Admin`؛ Customer ۴۰۳ (تست دارد) |
| Inventory | `GET /api/v1/inventory/vehicles/{vehicleId}/inspection` | عمومی (`Cache-Control: public, max-age=60`) | بدون RBAC؛ نبود بازرسی ۴۰۴ |
| Inventory | `PUT /inventory/vehicles/{vehicleId}/inspection` | `Inspection:record` + احراز هویت + Idempotency + antiforgery | `InventoryManager`/`Admin`؛ Customer ۴۰۳ (تست دارد) |
| Inventory | `POST /api/v1/inventory/reservations` | `Reservation:create` + احراز هویت + Idempotency + antiforgery | `InventoryManager`/`Admin` |
| Content (عمومی) | `GET /api/v1/content/articles`، `/{slug}`، `/offline-pack` | عمومی (`Cache-Control: public, max-age=60`) | فقط مقالهٔ Published/بستهٔ عمومی؛ اعمال پرچم `content.*` هنوز کامل نیست (خارج دامنهٔ RBAC) |
| Content (کارکنان) | `GET /api/v1/content/admin/articles`، `/articles/{id}`، `/articles/{id}/preview`، `/articles/{id}/revisions`، `/articles/{id}/revisions/{n}/diff` | `Content:read` + احراز هویت | `ContentEditor`/`ContentManager`/`SalesManager` (wildcard)/`Admin`؛ preview با `no-store`؛ Customer ۴۰۳ (تست دارد) |
| Content (کارکنان) | `POST /api/v1/content/articles`، `PATCH /api/v1/content/articles/{id}`، `POST /api/v1/content/articles/{id}/revisions/{n}/restore` | `Content:write` + احراز هویت + antiforgery | `ContentEditor`/`ContentManager`/`Admin`؛ تغییرات با ETag/If-Match (به‌جز ایجاد) |
| Content (کارکنان) | `POST /api/v1/content/articles/{id}/submit-review` | `Content:submit` + احراز هویت + antiforgery | `ContentEditor`/`ContentManager`/`Admin` |
| Content (کارکنان) | `POST /api/v1/content/articles/{id}/publish`، `POST /api/v1/content/articles/{id}/reject`، `POST /api/v1/content/articles/{id}/schedule`، `POST /api/v1/content/articles/{id}/schedule/cancel`، `POST /api/v1/content/articles/{id}/archive` | `Content:publish` + احراز هویت + antiforgery | `ContentManager`/`Admin`؛ `ContentEditor` ۴۰۳ (تست دارد) |
| Platform (عمومی) | `GET /api/v1/platform/feature-flags` | AllowAnonymous؛ سویچ per-caller؛ `Cache-Control: private, max-age=15` | فقط کلیدهای عمومی allowlist؛ کلید خصوصی هرگز برنمی‌گردد (تست دارد) |
| Platform (Flags) | `GET /api/v1/platform/admin/feature-flags`، `/{key}` | `FeatureFlag:read` + احراز هویت؛ `no-store` | `ContentManager`/`SalesManager` (wildcard)/`Admin`؛ ContentEditor/Customer ۴۰۳ (تست دارد) |
| Platform (Flags) | `PUT /api/v1/platform/admin/feature-flags/{key}` | `FeatureFlag:update` + احراز هویت + antiforgery؛ ETag/If-Match؛ Audit | `ContentManager`/`SalesManager` (wildcard)/`Admin`؛ ساخت/به‌روزرسانی با قواعد ۴۱۲/۴۲۸/۴۰۹ |
| Platform (Outbox) | `GET /api/v1/platform/outbox/stats`، `/dead-letters`، `/{id}` | `Outbox:read` + احراز هویت؛ `no-store` | `Support`/`SalesManager` (wildcard)/`Admin` |
| Platform (Outbox) | `POST /api/v1/platform/outbox/{id}/replay`، `/purge` | `Outbox:replay` / `Outbox:purge` + احراز هویت + antiforgery + Audit | فقط `Admin`؛ Support/Customer ۴۰۳ (تست دارد)؛ `no-store` و شرط‌های ۴۰۹ |

## ۵. مالکیت، Audit و دفاع‌های لایه‌ای

- **مالکیت:** `Customer` فقط سفارش/پیش‌فاکتور خود را می‌بیند/پاسخ می‌دهد؛ سرویس‌های
  `SalesService`/`OrderService` برای غیرمالک ۴۰۴ می‌دهند (تست‌های `Phase6Mvp0SalesTests` و
  `PhaseBOrdersTests`). `ObjectLevelAuthorization` مالکیت null را برای غیرstaff دور زدن
  نمی‌داند (`ResourceAuthorizationTests`).
- **Staff bypass:** هر نقش داخل `Roles.Staff` که اکشن را داشته باشد از بررسی مالکیت معاف
  است. در Orders/Quotations، `isStaff` با `Lead:read` سنجیده می‌شود؛ در نتیجه علاوه بر
  `SalesAgent`/`SalesManager`/`Admin`، نقش `Support` هم می‌تواند سفارش/پیش‌فاکتور هر
  مشتری را بخواند و در `accept`/`reject` پیش‌فاکتور او عمل کند (بدون نیاز به
  `Quotation:create/read`). این رفتار باید در بازبینی امنیتی تأیید یا محدود شود (بخش ۶).
- **Audit:** `AuditLogRead` فقط Finance/Support/Admin با MFA؛ نوشتن رویدادهای امنیتی
  (login/logout/assign-role) و تغییرهای دامنه‌ای `IAuditable` در جدول Audit با زنجیرهٔ
  hash ثبت می‌شود. تست‌های `AuditLogApiTests` و `Platform*ApiTests`/`Content*` شواهد
  محلی‌اند.
- **CSRF/overposting:** تست‌های `AuthorizationApiTests` و `SecurityApiTests` نبود CSRF،
  نبود احراز هویت، دسترسی مشتری به Draft، و تلاش overposting نقش/وضعیت/قیمت را پوشش
  می‌دهند. `SetListingPrice`/`ApproveListing` actor را از سرور می‌گیرند.
- **Idempotency:** روی مسیرهای حساس نوشتن (ایجاد/تغییر قیمت/سفارش/رزرو/بازرسی/ایمپورت/
  Content نوشتن‌ها) `Idempotency-Key` اعمال می‌شود؛ جزئیات در تست‌های `IdempotencyApiTests`
  و endpointها.

## ۶. شکاف‌ها و مغایرت‌های شناخته‌شده (بدون تغییر کد در این گام)

1. **Wildcard بیش‌ازحد `SalesManager`:** چون `*:read/update` دارد، عملاً
   `FeatureFlag:update`، `Outbox:read`، `Media:update`، `Catalog:update`،
   `Payment:read`، `Price:read`، `Content:read` و `Verification:read/update` را هم دارد.
   این با ماتریس قدیمی «Settings/FeatureFlag فقط Admin» ناسازگار است و باید در تصمیم
   امنیتی/محصولی آینده محدود یا مستند شود. `SalesManager` همچنان `FeatureFlag` را در
   endpoint admin می‌تواند تغییر دهد (کد) و تست منفی برای این نقش وجود ندارد.
2. **Endpoint بدون مجوز منبع:** `GET /api/v1/catalog/vehicle-imports/{batchId}` فقط
   `.RequireAuthorization()` دارد و `Catalog:read`/مالکیت batch را بررسی نمی‌کند؛ هر
   کاربر واردشده با دانستن `batchId` می‌تواند گزارش ایمپورت را بخواند.
3. **`isStaff` مبتنی بر `Lead:read`:** در `OrdersEndpoints`/`SalesEndpoints`،
   `IsStaff` برابر `CanAccess("Lead","read")` است؛ در نتیجه `Support` (و هر نقش آینده با
   `Lead:read`) روی سفارش/پیش‌فاکتور همهٔ مشتریان دسترسی staff پیدا می‌کند و می‌تواند
   `accept`/`reject` کند. همچنین `ListLeadsAsync` و `ListOrdersAsync` فیلتر
   `AssignedTo`/`OwnerUserId` ندارند؛ عبارت «assigned» در ماتریس قدیمی در کد فعلی برای
   `SalesAgent` اجرا نمی‌شود.
4. **منابع صرفاً اعلان‌شده:** `Favorites`، `Consent`، `User`، `Cms`، `Journal`،
   `Verification`، `Kb`، `Dispute`، `Refund`، `Reconciliation`، `Report`، `Inventory`،
   `Vehicle`، `Quotation:update` و `Order:read/request` در ماتریس کد هستند اما endpoint
   متناظر/`RequireAccess` مستقیمی در این snapshot ندارند. `Cms/Journal/Verification/...`
   نباید به‌عنوان قابلیت اجراشدهٔ endpoint گزارش شوند.
5. **Step-up واقعی نیست:** `Velora.StepUp` فقط claim `amr=mfa` را می‌خواهد؛ هیچ زمان
   صدور/تازگی یا احراز مجدد/چالش دوباره‌ای در کد نیست. در ماتریس قدیمی «step-up برای قیمت/
   VIN/Impersonation» آمده بود، اما endpoint قیمت فقط `Price:approve` دارد و endpoint
   VIN/Impersonation/KYC وجود ندارد؛ «تأیید دو‌نفره» قیمت نیز در کد enforce نمی‌شود.
6. **AdminBff و انتساب نقش:** `/admin/users/{userId}/roles` در `Velora.AdminBff` فقط
   Audit می‌نویسد و ۲۰۴ برمی‌گرداند (delegation واقعی ندارد). در endpoint Identity،
   `AssignRoleAsync`/`User.AssignRole` هر رشتهٔ غیرخالی را می‌پذیرد و در برابر نقش‌های
   کانونی allowlist نمی‌کند (فقط Admin می‌تواند صدا بزند؛ نقش ناشناخته در ماتریس مجوزی
   نمی‌گیرد).
7. **سیاست‌های بی‌استفاده/قدیمی:** `Velora.Staff`، `Velora.Sales` و
   `Velora.InventoryManager` تعریف شده‌اند ولی endpointی مستقیماً از آن‌ها استفاده نمی‌کند؛
   Keep/حذف/استفادهٔ آیندهٔ آن‌ها باید تصمیم‌گیری شود. همچنین `Velora.Finance` روی
   endpointهای مالی در کنار `Payment:read` اعمال می‌شود، اما `Payment:confirm` جداگانه
   enforce نمی‌شود.
8. **مستندات تاریخی:** بخش‌هایی از ماتریس قدیمی (Payment read برای Support، Order/Reports
   برای نقش‌هایی که در کد grant ندارند، Catalog read برای Finance/Support، VIN/Impersonation
   و KYC و step-up دو‌نفره) با کد `a468200` هم‌خوان نبودند و در این نسخه با وضعیت واقعی کد
   جایگزین شدند؛ تصمیم دربارهٔ افزودن آن قابلیت‌ها باید در گام محصولی/امنیتی جدا با کد و
   تست انجام شود.

## ۷. شواهد و محدودیت‌های تأیید

- **تست‌های واحد/کد:** [`ResourceAuthorizationTests.cs`](../../tests/Velora.UnitTests/Security/ResourceAuthorizationTests.cs)
  (grantهای نمونه، union چندنقشی، ناشناس، مالکیت/IDOR، staff bypass، null owner)،
  [`P4SecurityTests.cs`](../../tests/Velora.UnitTests/Identity/P4SecurityTests.cs)،
  [`TotpAndAuthorizationTests.cs`](../../tests/Velora.UnitTests/Identity/TotpAndAuthorizationTests.cs).
- **تست‌های یکپارچگی:** [`AuthorizationApiTests.cs`](../../tests/Velora.IntegrationTests/AuthorizationApiTests.cs)،
  [`SecurityApiTests.cs`](../../tests/Velora.IntegrationTests/SecurityApiTests.cs)،
  [`AuditLogApiTests.cs`](../../tests/Velora.IntegrationTests/AuditLogApiTests.cs)،
  [`ContentArticleApiTests.cs`](../../tests/Velora.IntegrationTests/ContentArticleApiTests.cs)،
  [`PlatformFeatureFlagApiTests.cs`](../../tests/Velora.IntegrationTests/PlatformFeatureFlagApiTests.cs)،
  [`PlatformOutboxAdminApiTests.cs`](../../tests/Velora.IntegrationTests/PlatformOutboxAdminApiTests.cs)،
  [`CatalogF5BApiTests.cs`](../../tests/Velora.IntegrationTests/CatalogF5BApiTests.cs)،
  [`CatalogVehicleMediaApiTests.cs`](../../tests/Velora.IntegrationTests/CatalogVehicleMediaApiTests.cs)،
  [`CatalogVehicleImportApiTests.cs`](../../tests/Velora.IntegrationTests/CatalogVehicleImportApiTests.cs)،
  [`CatalogVehiclePublicationApiTests.cs`](../../tests/Velora.IntegrationTests/CatalogVehiclePublicationApiTests.cs)،
  [`Phase6Mvp0SalesTests.cs`](../../tests/Velora.IntegrationTests/Phase6Mvp0SalesTests.cs)،
  [`PhaseBOrdersTests.cs`](../../tests/Velora.IntegrationTests/PhaseBOrdersTests.cs)،
  [`InventoryVehicleInspectionApiTests.cs`](../../tests/Velora.IntegrationTests/InventoryVehicleInspectionApiTests.cs).
- **محدودیت‌ها:** این هم‌ترازی یک بازبینی کد/مستندات در `a468200` است، نه تست مستقل
  نفوذ/IDOR یا DAST؛ همهٔ ترکیب‌های نقش×منبع×اکشن در تست پوشش کامل ندارند (تست واحد
  نمونه‌ای است و تست‌های integration نقش‌های کلیدی را می‌سنجند). CI روی `HEAD` تأییدنشده و
  staging وجود ندارد؛ شواهد محلی قبلی در
  [`docs/quality/reports/2026-12-26-a468200-local.md`](../quality/reports/2026-12-26-a468200-local.md)
  ثبت شده است. تغییر این سند هیچ کد محصول/تستی را تغییر نداده است.

## ۸. پیوندهای مرتبط

- [`ADR-019 — Audit Log`](../adr/ADR-019-audit-log.md)
- [`ADR-027 — Vehicle Publication`](../adr/ADR-027-vehicle-publication.md)
- [`ADR-033 — Feature Flags`](../adr/ADR-033-feature-flags.md)
- [`ADR-034 — Content Module`](../adr/ADR-034-content-module-versioning.md)
- [`ADR-037 — Data Honesty/Privacy`](../adr/ADR-037-data-honesty-privacy-k-anonymity.md)
- [`quality-gates.md`](quality-gates.md) · [`threat-model.md`](threat-model.md)
- [`reality-matrix.md`](../roadmap/reality-matrix.md)
