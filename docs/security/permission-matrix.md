# ماتریس مجوز — نقش × منبع × عملیات (§۴۱.۱۰، §۱۶، §۱۷، §۳۴.۴/۳۴.۹)

> **مرجع حقیقت، کد فعلی است:** این سند در ۲۰۲۶-۱۲-۲۸ با RBAC واقعی کد محصول در موج ۱.۴
> (روی پایهٔ `d03fbd6` و به‌روزرسانی‌های موج ۱.۱–۱.۳) هم‌تراز شد: منابع صرفاً اعلان‌شده از
> ماتریس کد حذف شدند، تأیید دو‌نفرهٔ قیمت با Step-up اجرا شد و تست‌های HTTP میزبان
> `AdminBff` اضافه شدند.
> منابع اصلی:
> [`MiscStores.cs`](../../src/Modules/Identity/Velora.Identity.Infrastructure/MiscStores.cs)
> (`AuthorizationService.Matrix`)،
> [`ObjectLevelAuthorization.cs`](../../src/Modules/Identity/Velora.Identity.Api/Security/ObjectLevelAuthorization.cs)،
> [`Policies.cs`](../../src/Modules/Identity/Velora.Identity.Api/Security/Policies.cs)،
> [`RoleAssignment.cs`](../../src/Modules/Identity/Velora.Identity.Api/Security/RoleAssignment.cs)،
> [`IdentityEnums.cs`](../../src/Modules/Identity/Velora.Identity.Domain/IdentityEnums.cs)،
> [`Sales.cs`](../../src/Modules/Commerce/Velora.Commerce.Application/Sales/Sales.cs) (`SalesActorScope`) و
> endpointهای ماژول‌ها. این ماتریس **سیاست مطلوب** نیست؛ هر تغییر نقش/عملیات باید هم‌زمان در
> کد، تست‌ها و این سند اعمال شود.

## ۱. مدل اجرا (خلاصهٔ دقیق کد)

- **۱۰ نقش کانونی:** `Customer`، `SalesAgent`، `SalesManager`، `InventoryManager`،
  `ContentEditor`، `DataReviewer`، `ContentManager`، `Finance`، `Support`، `Admin`.
  ثبت‌نام عمومی نقش `Customer` می‌دهد. **۹ نقش staff** همه به‌جز `Customer` هستند
  (`Roles.Staff`). فهرست کامل در `Roles.All` است.
- **انتساب نقش:** `Roles.Canonicalize` ورودی را trim و بدون حساسیت به حروف بزرگ/کوچک با
  allowlist کانونی تطبیق می‌دهد و نام کانونی را برمی‌گرداند؛ نقش ناشناخته با خطای
  `role.invalid` (۴۰۰) رد و هرگز ذخیره نمی‌شود. `User.AssignRole` و
  `IdentityService.AssignRoleAsync` هر دو همین قاعده را اعمال می‌کنند.
- **چندنقشی:** یک کاربر می‌تواند چند نقش داشته باشد؛ `ObjectLevelAuthorization` مجوزها را
  اجتماع (union) همهٔ نقش‌ها حساب می‌کند، نه فقط اولین نقش.
- **`*` در ماتریس:** `Resource: ["*"]` یعنی همهٔ اکشن‌های آن منبع؛ `"*": ["*"]` (فقط
  `Admin`) یعنی همهٔ منابع و همهٔ اکشن‌های آن‌ها. **هیچ نقش غیر از `Admin` ردیف منبع
  `"*"` ندارد**؛ wildcard قبلی `SalesManager` (`*: read/update`) حذف شد و `SalesManager`
  اکنون فقط مجوزهای صریح `Lead`/`Order`/`Quotation`/`Listing`، `Report:read` و
  `Price:read` را دارد (بخش ۲ و ۶). `Match` همچنان ابتدا منبع دقیق و سپس منبع `*` را با OR
  بررسی می‌کند.
- **Object-level:** در `AuthorizationService.CanAccess(role, resource, action, ownerId, userId)`:
  - `Admin` همیشه مجاز است؛
  - نقش باید `action` را روی `resource` داشته باشد؛
  - اگر نقش در `Roles.Staff` باشد، مالکیت شیء لازم نیست؛
  - نقش غیرstaff (`Customer`) فقط وقتی مجاز است که `ownerId` و `userId` هر دو مقدار داشته
    باشند و برابر باشند؛ `ownerId = null` هرگز دور زدن مالکیت نیست.
  - `ObjectLevelAuthorization` اگر هیچ role claimی نبیند، برای ارزیابی `CanAccess` نقش
    `Customer` را فرض می‌کند؛ endpointهای محافظت‌شده پیش از handler با
    `.RequireAuthorization()` پاسخ ۴۰۱ می‌دهند. `IsInRole` برای تشخیص نقش کانونی (بدون
    حساسیت به حروف) اضافه شده و در تعیین scope فروش/سفارش استفاده می‌شود.
- **Object-level در سرویس‌ها:** برخی مسیرها به‌جای `RequireAccess`، مالکیت را در سرویس
  بررسی می‌کنند (سفارش/پیش‌فاکتور با `OwnerUserId` و پاسخ ۴۰۴ برای عدم افشای وجود؛
  مجموعه‌ها/هشدارهای کاربر با `ICurrentUser` و `UnauthorizedAccessException`).
  **scope فروش:** `SalesActorScope` برای `SalesAgent` (بدون نقش گسترده‌تر) فقط رکوردهایی
  را می‌بیند/تغییر می‌دهد که `AssignedTo` لید برابر ایمیل یا `UserId` خودِ کاربر جاری (عامل فروش) باشد
  (بدون حساسیت به حروف)؛ رکورد غیرمجاز با ۴۰۴ پاسخ می‌گیرد. `SalesManager`، `Admin` و
  (در لید/سفارش) `Support` scope نامحدود دارند. الگوهای `ILIKE` با escape کاراکترهای
  `\`، `%` و `_` ساخته می‌شوند تا ایمیل‌های دارای wildcard دامنهٔ دسترسی را گسترده نکنند
  (`SalesActorScope.EscapeLikePattern`). جزئیات در بخش ۴ و ۵.
- **CSRF/Auth:** احراز هویت با کوکی HttpOnly؛ گروه‌های نوشتن ماژول‌ها metadata
  `RequireAntiforgeryTokenAttribute` دارند و نبود `X-CSRF-TOKEN` در تست‌های یکپارچگی رد
  می‌شود. ورود staff در `IdentityService.LoginAsync` MFA را الزامی می‌کند
  (`user.MfaEnabled || user.IsStaff`) و سیاست‌های مدیریتی claim `amr=mfa` را می‌خواهند.
  **Step-up:** سیاست `Velora.StepUp` علاوه بر `amr=mfa`، claim عددی `step_up_at` (Unix
  seconds) با حداکثر سن `Identity:StepUp:MaxAge` (پیش‌فرض ۱۵ دقیقه؛ پیکربندی باید >۰ و
  ≤۲۴ ساعت باشد و در startup اعتبارسنجی می‌شود) می‌خواهد. `step_up_at` در ورود موفق و در
  `POST /api/v1/auth/step-up` (ورود مجدد با رمز + کد MFA در صورت ثبت/الزام) صادر و در
  کوکی تازه جایگزین می‌شود؛ claim کهنه حتی با کوکی معتبر معتبر نیست و پاسخ ۴۰۳ می‌گیرد.
  `StepUpAuthorizationHandler` با `TimeProvider` کار می‌کند و اختلاف ساعت آینده بیش از
  ۱ دقیقه را رد می‌کند.
- **Audit:** تغییرهای حساس/`IAuditable` و رویدادهای امنیتی در Audit Log ثبت می‌شوند؛
  خواندن Audit فقط با سیاست `Velora.AuditLogRead` ممکن است (بخش ۳). انتساب نقش در هر دو
  مسیر Identity API و AdminBff از `RoleAssignment.AssignAsync` عبور می‌کند و نتیجهٔ واقعی
  (`success`/`failure`) را با actor، correlation id و IP ثبت می‌کند؛ `POST /auth/step-up`
  نیز `auth.step-up` را با outcomeهای `success`/`failure`/`mfa_required` ثبت می‌کند.

### سیاست‌های نام‌دار (`Policies.cs`)

| سیاست | شرط دقیق | کاربرد فعلی |
|---|---|---|
| `Velora.Authenticated` | هر کاربر احرازشده | تعریف‌شده؛ بیشتر endpointها از `.RequireAuthorization()` پیش‌فرض استفاده می‌کنند |
| `Velora.Admin` | نقش `Admin` + claim `amr=mfa` | همراه `Velora.StepUp` روی انتساب نقش در Identity و AdminBff |
| `Velora.Finance` | `Finance` یا `Admin` + `amr=mfa` | ۵ endpoint مالی/فاکتور/اثبات پرداخت در `SalesEndpoints` |
| `Velora.StepUp` | کاربر احرازشده + `amr=mfa` + `step_up_at` تازه (≤ `Identity:StepUp:MaxAge`) | همراه `Velora.Admin` روی انتساب نقش؛ `step_up_at` در ورود و `POST /api/v1/auth/step-up` به‌روز می‌شود |
| `Velora.AuditLogRead` | `Finance`، `Support` یا `Admin` + `amr=mfa` | `GET /api/v1/audit/events` |

> سیاست‌های بی‌استفادهٔ قبلی `Velora.Staff`، `Velora.Sales` و `Velora.InventoryManager`
> در فاز ۲ امنیتی حذف شدند؛ در صورت نیاز آینده باید سیاست صریح جدید تعریف و تست شود.
>
> `AdminBff` یک سطح جدا با `/admin/users/{userId}/roles` دارد که `Admin` + `StepUp` +
> antiforgery می‌خواهد و اکنون با `RoleAssignment.AssignAsync` نقش را واقعاً از طریق
> `IIdentityService` منتسب و نتیجه را Audit می‌کند (۴۰۰ برای نقش نامعتبر، ۴۰۴ برای کاربر
> ناموجود، ۲۰۴ در موفقیت).

## ۲. ماتریس واقعی نقش → منبع/عملیات (عین `AuthorizationService.Matrix`)

| نقش | منابع و اکشن‌های اعطاشده در کد |
|---|---|
| `Customer` | `Order: read` · `Catalog: read` · `SellerSubmission: read, create, withdraw` (فقط مالک) |
| `SalesAgent` | `Lead: read, update` · `Order: read, update` · `Catalog: read` · `Quotation: read, create, update` · `Listing: read` · `SellerSubmission: read` |
| `SalesManager` | `Lead: *` · `Order: *` · `Quotation: *` · `Listing: *` · `Price: read` · `SellerSubmission: read, review` |
| `InventoryManager` | `Reservation: *` · `Inspection: *` · `Catalog: read` · `Listing: read` · `SellerSubmission: read` |
| `ContentEditor` | `Catalog: *` · `Media: *` · `Content: read, write, submit` · `Listing: read` |
| `DataReviewer` | `Catalog: read, update` · `Listing: read` |
| `ContentManager` | `Catalog: *` · `Media: *` · `Content: *` · `FeatureFlag: read, update` · `Listing: read` |
| `Finance` | `Payment: read, confirm` · `Price: read, approve` · `Listing: read` |
| `Support` | `Lead: read, update` · `Order: read` · `Outbox: read` · `Listing: read` · `SellerSubmission: read` |
| `Admin` | `*: *` (همهٔ منابع/اکشن‌ها) |

**نکتهٔ wildcard:** فقط `Admin` منبع `*` دارد. `SalesManager` دیگر `FeatureFlag`، `Outbox`،
`Media`، `Catalog`، `Payment`، `Content`، `Verification` یا `Price:approve` را ندارد؛
`Price:read` را به‌صورت صریح دارد و دسترسی‌های فروش/آگهی آن از منابع صریح
`Lead`/`Order`/`Quotation`/`Listing` می‌آید. `Support` فقط `Order:read` دارد (نه
`Quotation` و نه `Order:update`).

**پاک‌سازی منابع صرفاً اعلان‌شده (موج ۱.۴):** grant‌های بدون endpoint یا بدون کنترل
اجراشده از ماتریس کد حذف شدند تا ماتریس فقط دسترسی‌های واقعی را نشان دهد:
`Customer` (`Order:request`، `Favorites`، `Consent`، `User`)؛ `SalesManager` (`Report`)؛
`InventoryManager` (`Inventory`، `Vehicle`)؛ `ContentEditor` و `ContentManager` (`Cms`)؛
`DataReviewer` (`Verification`)؛ `ContentManager` (`Journal`)؛ `Finance` (`Refund`،
`Reconciliation`، `Report`)؛ `Support` (`Kb`، `Dispute`). شکاف‌های عمدی (`Support` بدون
`Payment`/`Catalog`/`Quotation`، `Finance` بدون `Catalog`) دست‌نخورده ماندند. هر منبع
جدیدی که در آینده endpoint پیدا کند باید همراه با تست و همین جدول اضافه شود.

## ۳. ماتریس منابع/اکشن‌های enforce‌شده در endpointها

فقط ردیف‌هایی که کد endpoint واقعاً `RequireAccess` یا `CanAccess` را برای آن‌ها صدا می‌زند.
نقش‌های فهرست‌شده یعنی `CanAccess(role, resource, action)` در کد `true` می‌دهد (با احتساب
wildcard)؛ محدودیت‌های اضافه‌شده با policy/مالکیت/scope در ستون یادداشت آمده است.
مسیرهای نسبی در جدول با پیشوند ماژول (`/api/v1/catalog`، `/api/v1/commerce`،
`/api/v1/inventory`، `/api/v1/content`، `/api/v1/platform`) خوانده می‌شوند.

| منبع:اکشن | نقش‌های مجاز طبق ماتریس | محل/یادداشت |
|---|---|---|
| `Catalog: read` | `Customer`، `SalesAgent`، `InventoryManager`، `ContentEditor`، `DataReviewer`، `ContentManager`، `Admin` | `publication-queue`/`publication-checklist` و `GET vehicle-imports/{batchId}`؛ endpoint بدون `ownerId` صدا می‌زند، پس `Customer` با وجود grant در ماتریس چون غیرstaff است ۴۰۳ می‌گیرد (تست دارد)؛ `Support`/`Finance`/`SalesManager` بدون grant ۴۰۳؛ خواندن‌های عمومی کاتالوگ بدون `RequireAccess`/عمومی‌اند |
| `Catalog: create` | `ContentEditor`، `ContentManager`، `Admin` | ایجاد برند (`POST /api/v1/catalog/brands`) |
| `Catalog: update` | `ContentEditor`، `DataReviewer`، `ContentManager`، `Admin` | برند/خودرو/ایمپورت(preview/apply)؛ `DataReviewer` فقط submit/reject/ایمپورت، نه publish |
| `Catalog: publish` | `ContentEditor`، `ContentManager`، `Admin` | publish برند/خودرو، rollback ایمپورت، زمان‌بندی/آرشیو |
| `Media: update` | `ContentEditor`، `ContentManager`، `Admin` | آپلود/پردازش مدیای خودرو؛ `DataReviewer` مجاز نیست (تست منفی دارد) |
| `Listing: read` | `SalesAgent`، `SalesManager`، `InventoryManager`، `ContentEditor`، `DataReviewer`، `ContentManager`، `Finance`، `Support`، `Admin` | دیدن Draft/غیرعمومی؛ `Customer` این grant را ندارد و فقط خواندن عمومی Active/Reference با تصویر دارد |
| `Listing: approve` | `SalesManager`، `Admin` | تأیید حقوقی آگهی؛ actor از سرور |
| `Listing: publish` | `SalesManager`، `Admin` | انتشار آگهی |
| `Price: read` | `SalesManager` (grant صریح)، `Finance`، `Admin` | `GET /api/v1/commerce/price-book` |
| `Price: approve` | `Finance`، `Admin` | پیشنهاد (`POST /listings/{id}/price`)، تأیید (`/price/approve`) و رد (`/price/reject`) تغییر قیمت؛ همه با policy `Velora.StepUp` + Idempotency؛ `SalesManager` فقط read دارد و approve ندارد؛ تأییدکننده باید کاربر متفاوت از پیشنهاددهنده باشد |
| `Lead: read` | `SalesAgent` (فقط assigned)، `SalesManager`، `Support`، `Admin` | فهرست/خروجی/فعالیت لید و فهرست سفارش staff؛ `SalesAgent` با `SalesActorScope` محدود به لیدهای assignشده به خودش (۴۰۴ برای بقیه) |
| `Lead: update` | `SalesAgent` (فقط assigned)، `SalesManager`، `Support`، `Admin` | contacted/lost/closed/assign/follow-up؛ همان محدودیت scope برای `SalesAgent` |
| `Quotation: create` | `SalesAgent` (فقط لید assigned)، `SalesManager`، `Admin` | ساخت پیش‌فاکتور از لید؛ `Support` grant ندارد |
| `Quotation: read` | `SalesAgent` (فقط assigned)، `SalesManager`، `Admin` | فهرست پیش‌فاکتورهای staff و بررسی staff برای جزئیات/سند؛ `Support` grant ندارد (۴۰۳ در فهرست، ۴۰۴ در جزئیات غیرمالک) |
| `Quotation: update` | `SalesAgent` (فقط assigned)، `SalesManager`، `Admin` | بررسی staff برای `accept`/`reject`؛ غیرمجاز ۴۰۴ |
| `Order: read` | `Customer` (فقط own)، `SalesAgent` (فقط assigned)، `SalesManager`، `Support`، `Admin` | `GET /sales/orders` برای staff با `Order:read` و scope؛ `GET /sales/orders/{id}` و timeline: `isStaff = CanAccess("Order","read")` و scope؛ `Support` همه را می‌خواند ولی mutation ندارد |
| `Order: update` | `SalesAgent` (فقط assigned)، `SalesManager`، `Admin` | transitions/delivery؛ `Support`/`Customer` ۴۰۳؛ `SalesAgent` روی سفارش غیرassigned ۴۰۴ |
| `Payment: read` | `Finance`، `Admin` | `finance-export.csv`/`finance-quotations`/`GET finance-proof/{assetId}` همراه policy `Velora.Finance` |
| `Payment: confirm` | `Finance`، `Admin` | `POST finance-proof` و `POST quotations/{id}/confirm-finance` همراه policy `Velora.Finance` |
| `Reservation: create` | `InventoryManager`، `Admin` | `POST /api/v1/inventory/reservations` |
| `Inspection: record` | `InventoryManager`، `Admin` | `PUT /api/v1/inventory/vehicles/{vehicleId}/inspection`؛ `GET` عمومی است |
| `Content: read` | `ContentEditor`، `ContentManager`، `Admin` | صف/جزئیات/preview/revisions/diff کارکنان؛ `DataReviewer`/`SalesManager` ندارند |
| `Content: write` | `ContentEditor`، `ContentManager`، `Admin` | ایجاد/ویرایش/restore؛ `ContentEditor` grant دارد اما publish ندارد |
| `Content: submit` | `ContentEditor`، `ContentManager`، `Admin` | `submit-review` |
| `Content: publish` | `ContentManager`، `Admin` | publish/reject/schedule/cancel/archive؛ `ContentEditor` نمی‌تواند publish کند (تست دارد) |
| `FeatureFlag: read` | `ContentManager`، `Admin` | admin list/single؛ `ContentEditor`/`Customer`/`SalesManager` ۴۰۳ (تست دارد) |
| `FeatureFlag: update` | `ContentManager`، `Admin` | PUT admin با ETag/If-Match/audit |
| `SellerSubmission: read` | `Customer` (فقط own)، `SalesAgent`، `SalesManager`، `InventoryManager`، `Support`، `Admin` | `GET /api/v1/commerce/seller/submissions*` و `GET /api/v1/commerce/seller/notifications` با `ownerId=userId` (Customer فقط رکوردهای خودش؛ غیرمالک ۴۰۴ یکنواخت)؛ فهرست/جزئیات/عکس staff با `ownerId=null` (فقط staff)؛ `Finance`/`ContentEditor`/`DataReviewer` بدون grant ۴۰۳؛ همه پاسخ‌ها `Cache-Control: no-store` |
| `SellerSubmission: create` | `Customer` (فقط own)، `Admin` | `POST /api/v1/commerce/seller/photos` و `POST /api/v1/commerce/seller/submissions`؛ `ownerId` همیشه `ICurrentUser.UserId` است؛ staff بدون grant صریح `create` نیست (Admin wildcard دارد) |
| `SellerSubmission: withdraw` | `Customer` (فقط own)، `Admin` | `POST /api/v1/commerce/seller/submissions/{id}/withdraw` با Idempotency + `If-Match`؛ بررسی مالکیت پیش از ETag (نبود/غیرمالک ۴۰۴ یکنواخت)؛ فقط Submitted/InReview/ChangesRequested وگرنه ۴۰۹ `seller_submission.not_withdrawable` |
| `SellerSubmission: review` | `SalesManager`، `Admin` | `POST /api/v1/commerce/staff/seller-submissions/{id}/start-review`، `/approve`، `/reject`، `/changes-requested` با Idempotency + `If-Match` (428/412)؛ reviewer از `ICurrentUser` نه body؛ دلیل رد/درخواست تغییر الزامی trimmed ≤۵۰۰؛ تأیید هیچ Listing عمومی یا خودروی کاتالوگ نمی‌سازد (ADR-006) |
| `Outbox: read` | `Support`، `Admin` | stats/dead-letters/detail؛ `SalesManager` ۴۰۳ (تست دارد) |
| `Outbox: replay` | `Admin` | فقط Admin؛ Support ۴۰۳ (تست دارد) |
| `Outbox: purge` | `Admin` | فقط Admin؛ Support/Customer ۴۰۳ (تست دارد) |

> **منابع حذف‌شده از ماتریس (موج ۱.۴):** `Order:request`، `Favorites`، `Consent`، `User`،
> `Cms`، `Journal`، `Verification`، `Kb`، `Dispute`، `Refund`، `Reconciliation`، `Report`،
> `Inventory` و `Vehicle` دیگر در `AuthorizationService.Matrix` نیستند (چون endpoint
> متناظر یا control اجراشده‌ای ندارند)؛ مالکیت داده‌های شخصی (گاراژ/جست‌وجوهای ذخیره‌شده/
> رضایت) در handler/query با `ICurrentUser` اعمال می‌شود، نه با RBAC. این‌ها را نباید
> «کنترل اجراشده» حساب کرد و افزودن مجددشان نیازمند endpoint + تست + به‌روزرسانی سند است.

## ۴. نقشهٔ endpointها (احراز هویت، RBAC، مالکیت/سیاست)

| حوزه | endpoint/خانواده | کنترل اجراشده | نکته |
|---|---|---|---|
| Auth | `POST /api/v1/auth/register`، `/email/resend`، `/email/verify`، `/login`، `/forgot-password`، `/reset-password`، `/logout`، `/refresh`، `GET /antiforgery` | عمومی/AllowAnonymous؛ antiforgery روی unsafe verbs؛ rate limit روی login/password | ثبت‌نام نقش `Customer` می‌دهد؛ خطای ورود یکنواخت؛ MFA برای staff الزامی است؛ ورود موفق `amr=mfa` و `step_up_at` را در کوکی می‌نشاند؛ توکن‌های dev فقط `Development` + `Identity:ExposeDevTokens` |
| Auth | `GET /api/v1/auth/me` | احراز هویت | فقط کاربر جاری |
| Auth | `POST /api/v1/auth/step-up` | احراز هویت + antiforgery (گروه) + rate limit `password` | ورود مجدد با رمز و در صورت نیاز کد TOTP؛ در موفقیت کوکی تازه با `step_up_at` جدید و ۲۰۴، در خطا ۴۰۱ با problem code متناظر خطای ورود یا `auth.step_up_mfa_required`/`auth.step_up_failed`؛ Audit `auth.step-up`؛ فقط برای کاربر جاری |
| Auth | `POST /api/v1/auth/logout-all`، `/mfa/totp/enroll`، `/mfa/totp/verify` | احراز هویت + بررسی `IsCurrentUser` | فقط برای حساب خود کاربر؛ درخواست userId دیگر ۴۰۳ |
| Auth/Admin | `POST /api/v1/auth/users/{userId}/roles` | `Policies.Admin` + `Policies.StepUp` (تازگی MFA) + antiforgery + Audit | فقط Admin با `amr=mfa` تازه؛ `RoleAssignment.AssignAsync` نقش را کانونیکال/allowlist می‌کند؛ نقش ناشناخته ۴۰۰ `role.invalid`؛ هر تلاش با outcome واقعی Audit می‌شود |
| Auth/AdminBff | `GET /admin/antiforgery` | احراز هویت | توکن CSRF میزبان AdminBff را برمی‌گرداند (`{ token, headerName }`)؛ کوکی‌ها در غیر Development با `Secure` صادر می‌شوند |
| Auth/AdminBff | `POST /admin/users/{userId}/roles` | `Policies.Admin` + `Policies.StepUp` + antiforgery (`Velora.BuildingBlocks.Api`) | همان `RoleAssignment.AssignAsync`: انتساب واقعی نقش از طریق `IIdentityService` + Audit success/failure؛ ۲۰۴ + نقش‌ها؛ ۴۰۰ `antiforgery.invalid`/`role.invalid`؛ ۴۰۴ `user.notFound`؛ ۴۰۳ برای مشتری/بدون MFA/Step-up کهنه. تست HTTP اختصاصی: `AdminBffApiTests` (۲ تست) |
| Audit | `GET /api/v1/audit/events` | `Policies.AuditLogRead` (`Finance`/`Support`/`Admin` + MFA) | Customer/ناشناس رد می‌شوند (تست دارد) |
| Catalog (عمومی) | `GET /api/v1/catalog/brands*`، `GET /api/v1/catalog/vehicles*`، مدل/تریم/فاست/SEO، `GET /api/v1/catalog/engagement/summary`، `POST /engagement` | عمومی (engagement POST با CSRF) | بدون `Catalog:read`؛ فیلترهای انتشار عمومی در handler/query اعمال می‌شود |
| Catalog (برند) | `POST /brands`، `PUT /brands/{id}`، `POST /brands/{id}/publish` | `Catalog:create` / `Catalog:update` / `Catalog:publish` + احراز هویت + antiforgery | ایجاد/ویرایش/انتشار؛ `DataReviewer` فقط update |
| Catalog (خودرو) | `GET /vehicles/publication-queue`، `/vehicles/{id}/publication-checklist` | `Catalog:read` + احراز هویت | ناشناس ۴۰۱؛ `Support`/`Finance`/`SalesManager` بدون grant ۴۰۳؛ `Customer` با وجود grant ماتریس چون non-staff است و endpoint بدون `ownerId` صدا می‌زند ۴۰۳ می‌گیرد (تست دارد) |
| Catalog (خودرو) | `POST /vehicles/{id}/submit-review`، `/vehicles/{id}/reject` | `Catalog:update` + احراز هویت + antiforgery | `DataReviewer`/`ContentEditor`/`ContentManager`/`Admin` |
| Catalog (خودرو) | `POST /vehicles/{id}/publish`، `/vehicles/{id}/archive`، `/vehicles/{id}/schedule`، `/vehicles/{id}/schedule/cancel` | `Catalog:publish` + احراز هویت + antiforgery | `ContentEditor`/`ContentManager`/`Admin`؛ `DataReviewer` ۴۰۳ (تست دارد) |
| Catalog (مدیا) | `POST /vehicles/{id}/media`، `/media/{mediaId}/process` | `Media:update` + احراز هویت + antiforgery | `DataReviewer`/`SalesManager` ۴۰۳؛ S3 واقعی تأییدنشده |
| Catalog (ایمپورت) | `POST /api/v1/catalog/vehicle-imports`، `/{batchId}/apply`، `/{batchId}/rollback` | preview/apply `Catalog:update`؛ rollback `Catalog:publish`؛ احراز هویت + antiforgery + Idempotency | `DataReviewer` rollback ۴۰۳ (تست دارد) |
| Catalog (ایمپورت) | `GET /api/v1/catalog/vehicle-imports/{batchId}` | `Catalog:read` + احراز هویت | ناشناس ۴۰۱؛ `Customer`/`Support`/`SalesManager`/`Finance` ۴۰۳ (تست دارد)؛ طبق ماتریس `SalesAgent`/`ContentEditor`/`DataReviewer`/`ContentManager`/`Admin` مجازند (تست یکپارچگی برای `SalesAgent`/`ContentEditor`/`Admin`) |
| Catalog (Garage/Alerts) | `/api/v1/catalog/me/*` (مجموعه‌ها، جست‌وجوهای ذخیره‌شده، قواعد هشدار، اعلان‌ها) | احراز هویت handler-level با `ICurrentUser`/مالکیت + antiforgery | از ماتریس `Favorites`/`Consent` استفاده نمی‌کند؛ مالکیت در handler/query اعمال می‌شود |
| Commerce (آگهی) | `GET /api/v1/commerce/listings*` | عمومی برای Active/Reference دارای تصویر؛ `Listing:read` برای Draft/غیرعمومی | درخواست status غیرعمومی بدون grant ۴۰۳؛ جزئیات غیرمجاز ۴۰۴ (no existence leak) |
| Commerce (آگهی) | `POST /listings/{id}/price` | `Price:approve` + `Policies.StepUp` + Idempotency + احراز هویت | `Finance`/`Admin` با MFA تازه؛ تغییر قیمت را **فقط stage می‌کند** (قیمت فعال و price book دست‌نخورده)؛ requester/verifier از سرور (نه body)؛ یک تغییر در انتظار به‌ازای هر آگهی با revision |
| Commerce (آگهی) | `POST /listings/{id}/price/approve` | `Price:approve` + `Policies.StepUp` + Idempotency + احراز هویت | تأیید دو‌نفره: `changeId`+`revision` دقیق، تأییدکننده باید متفاوت از پیشنهاددهنده باشد (۴۰۳ `listing.price_change.two_person_required`)؛ کهنه ۴۰۹ `listing.price_change.stale`؛ بدون درخواست ۴۰۹ `listing.price_change.none`؛ موفق قیمت را اعمال و `PriceBookEntry` را یک‌بار ثبت می‌کند |
| Commerce (آگهی) | `POST /listings/{id}/price/reject` | `Price:approve` + `Policies.StepUp` + Idempotency + احراز هویت | رد درخواست در انتظار با `changeId`+`revision` و دلیل اختیاری؛ قیمت فعال تغییر نمی‌کند؛ همان خطاهای ۴۰۹ |
| Commerce (آگهی) | `POST /listings/{id}/approve`، `/publish` | `Listing:approve` / `Listing:publish` + احراز هویت + Idempotency | `SalesManager`/`Admin`؛ `SalesAgent` approve ۴۰۳ (تست دارد) |
| Commerce (قیمت) | `GET /api/v1/commerce/price-book` | `Price:read` + احراز هویت | `Finance`/`SalesManager` (grant صریح)/`Admin`؛ Customer/ناشناس رد (تست دارد) |
| Commerce (فروشنده) | `POST /api/v1/commerce/seller/photos` | `SellerSubmission:create` (`ownerId=userId`) + احراز هویت + antiforgery | آپلود تک‌فایلی `file` (JPEG/PNG/WebP ≤۱۰MB، ≤۴۰ مگاپیکسل)؛ مالک فقط آپلودهای خودش را در submit مصرف می‌کند؛ سقف ۲۴ آپلود مصرف‌نشده/۲۴ ساعت؛ پردازش SkiaSharp به WebP بدون متادیتا؛ ذخیره‌ساز خصوصی با انتخاب `Storage:SellerPhotosProvider=Local|S3` (پیش‌فرض محلی؛ S3 با `Storage:SellerPhotosS3:*` غیرحساس و زنجیرهٔ اعتبارنامهٔ پیش‌فرض AWS؛ پیکربندی نامعتبر fail-closed و بدون fallback محلی)؛ ۴۰۱ ناشناس/۴۰۳ غیرمجاز، ۴۰۹ سقف، ۴۰۰ نوع/حجم نامعتبر؛ `no-store` |
| Commerce (فروشنده) | `POST /api/v1/commerce/seller/submissions`، `GET /api/v1/commerce/seller/submissions`، `GET /submissions/{id}`، `POST /submissions/{id}/withdraw`، `GET /submissions/{id}/photos/{photoId}` | `SellerSubmission:read/create/withdraw` (`ownerId=userId`) + احراز هویت + antiforgery + Idempotency (mutation) + `If-Match` (withdraw) | فقط داده‌های خود کاربر؛ مالکیت در handler هم بررسی می‌شود و پاسخ غیرمالک/نبود یکنواخت ۴۰۴ `seller_submission.not_found` است (ضد IDOR)؛ حداقل ۳ و حداکثر ۱۲ عکس، اسلات `front` الزامی، uploadId یکتا/متعلق به مالک/مصرف‌نشده؛ `If-Match` غایب ۴۲۸ و کهنه ۴۱۲؛ پاسخ/جزئیات ETag قوی `"seller-submission-{id}-{revision}"`؛ `no-store` |
| Commerce (اعلان فروشنده) | `GET /api/v1/commerce/seller/notifications`، `POST /api/v1/commerce/seller/notifications/read-all`، `POST /api/v1/commerce/seller/notifications/{notificationId}/read` | `SellerSubmission:read` (`ownerId=userId`) + احراز هویت + antiforgery (mutation) | فقط اعلان‌های مالک؛ e.g. non-owner/missing یکنواخت ۴۰۴؛ `limit` بین ۱ تا ۱۰۰ و `unreadOnly` اختیاری؛ پاسخ فهرست/تعداد خوانده‌شده و ۲۰۴ خواندن تک‌مورد؛ اعلان‌ها در تصمیم staff به‌صورت اتمیک ساخته می‌شوند و VIN/تماس/عکس ندارند؛ `no-store` |
| Commerce (بازبینی staff) | `GET /api/v1/commerce/staff/seller-submissions`، `GET /{id}`، `GET /{id}/photos/{photoId}`، `POST /{id}/start-review`، `/approve`، `/reject`، `/changes-requested` | `SellerSubmission:read` برای خواندن و `SellerSubmission:review` برای اقدام‌ها (`ownerId=null`) + احراز هویت + antiforgery + Idempotency + `If-Match` روی mutationها | `SalesManager`/`Admin` مجاز؛ `SalesAgent`/`InventoryManager`/`Support` فقط خواندن (۴۰۳ روی اقدام)؛ `ContentEditor`/`Finance`/`DataReviewer` ۴۰۳؛ فیلتر وضعیت نامعتبر ۴۰۰ validation روی `status`؛ دلیل رد/درخواست تغییر الزامی (trimmed ≤۵۰۰)؛ گذارهای مجاز: `Submitted→InReview→Approved/Rejected/ChangesRequested` (دیگر وضعیت‌ها ۴۰۹ `not_reviewable`)؛ reviewer از سرور؛ Approve/Reject/RequestChanges یک اعلان مالک‌محور Commerce با index یکتا `(submission_id,event_type)` در همان تراکنش می‌سازند (start-review اعلان ندارد)؛ تأیید خودکار Listing/کاتالوگ نمی‌سازد (ADR-006)؛ `no-store` |
| Commerce (سبد) | `/api/v1/commerce/cart/*` | نشست کوکی `velora_cart` (HttpOnly)؛ عمومی؛ antiforgery | بدون RBAC/ورود؛ سبد مهمان با session id |
| Commerce (فروش) | `POST /sales/purchase-requests`، `GET /sales/me/quotations`، `GET /sales/me/orders` | احراز هویت + مالکیت با `currentUser.UserId` | هر کاربر احرازشده درخواست خرید می‌سازد؛ فقط داده‌های خود را در `me` می‌بیند |
| Commerce (CRM) | `GET /sales/leads`، `/leads/export.csv`، `/leads/{id}/activities` | `Lead:read` + احراز هویت + scope | `SalesAgent` فقط لیدهای assigned خود را در فهرست/CSV/فعالیت‌ها می‌بیند و برای غیرassigned ۴۰۴ می‌گیرد؛ `SalesManager`/`Support`/`Admin` همه را می‌بینند |
| Commerce (CRM) | `POST /sales/leads/{id}/contacted`، `/sales/leads/{id}/lost`، `/sales/leads/{id}/closed`، `/sales/leads/{id}/assign`، `/sales/leads/{id}/follow-up` | `Lead:update` + احراز هویت + antiforgery + scope | `SalesAgent` فقط assigned؛ `SalesManager`/`Support`/`Admin` نامحدود |
| Commerce (پیش‌فاکتور) | `POST /sales/leads/{id}/quotations`؛ `GET /sales/quotations` | `Quotation:create` / `Quotation:read` + احراز هویت + Idempotency (ساخت) + scope | `SalesAgent` فقط روی لید assigned؛ `SalesManager`/`Admin` نامحدود؛ `Support` ۴۰۳ |
| Commerce (پیش‌فاکتور) | `GET /sales/quotations/{id}`، `/sales/quotations/{id}/document.html`، `/sales/quotations/{id}/document.pdf` | احراز هویت؛ مالکیت `OwnerUserId` یا `isStaff = CanAccess("Quotation","read")` + scope | `SalesManager`/`Admin` نامحدود؛ `SalesAgent` فقط assigned (غیرassigned ۴۰۴)؛ `Support` staff محسوب نمی‌شود و به‌عنوان غیرمالک ۴۰۴ می‌گیرد؛ مشتری غیرمالک ۴۰۴ (تست IDOR دارد) |
| Commerce (پیش‌فاکتور) | `POST /sales/quotations/{id}/accept`، `POST /sales/quotations/{id}/reject` | احراز هویت؛ مالکیت `OwnerUserId` یا `isStaff = CanAccess("Quotation","update")` + scope | مشتری مالک یا `SalesManager`/`Admin`/`SalesAgent` assigned؛ `Support` ۴۰۴؛ غیرمالک ۴۰۴ |
| Commerce (مالی) | `GET /sales/leads/finance-export.csv`، `/finance-quotations` | `Policies.Finance` + `Payment:read` | فقط `Finance`/`Admin` با MFA؛ `SalesManager`/`Support`/`SalesAgent`/`Customer` ۴۰۳ (تست دارد) |
| Commerce (مالی) | `POST /sales/finance-proof`، `POST /sales/quotations/{id}/confirm-finance` | `Policies.Finance` + `Payment:confirm` + antiforgery/Idempotency (مطابق endpoint) | فقط `Finance`/`Admin` با MFA؛ اثبات پرداخت خصوصی است؛ آپلود/خواندن/تأیید غیرمجاز ۴۰۳ |
| Commerce (مالی) | `GET /sales/finance-proof/{assetId}` | `Policies.Finance` + `Payment:read` | فقط `Finance`/`Admin` با MFA؛ خواندن برای دیگر نقش‌ها ۴۰۳ (تست دارد) |
| Commerce (سفارش) | `GET /sales/orders` | `Order:read` + احراز هویت + scope | `SalesAgent` فقط سفارش‌های لیدهای assigned؛ `SalesManager`/`Support`/`Admin` نامحدود؛ Customer ۴۰۳ |
| Commerce (سفارش) | `GET /sales/orders/{id}`، `/{id}/timeline` | احراز هویت؛ مالک `OwnerUserId` یا `isStaff = CanAccess("Order","read")` + scope | مشتری غیرمالک ۴۰۴؛ `SalesAgent` غیرassigned ۴۰۴؛ `SalesManager`/`Support`/`Admin` همه را می‌بینند (تست دارد) |
| Commerce (سفارش) | `POST /sales/orders/{id}/transitions`، `PUT /{id}/delivery` | `Order:update` + احراز هویت + Idempotency + scope | `SalesAgent` فقط assigned (غیرassigned ۴۰۴)؛ `SalesManager`/`Admin` نامحدود؛ `Support`/`Customer` ۴۰۳ (تست دارد) |
| Inventory | `GET /api/v1/inventory/vehicles/{vehicleId}/inspection` | عمومی (`Cache-Control: public, max-age=60`) | بدون RBAC؛ نبود بازرسی ۴۰۴ |
| Inventory | `PUT /inventory/vehicles/{vehicleId}/inspection` | `Inspection:record` + احراز هویت + Idempotency + antiforgery | `InventoryManager`/`Admin`؛ Customer ۴۰۳ (تست دارد) |
| Inventory | `POST /api/v1/inventory/reservations` | `Reservation:create` + احراز هویت + Idempotency + antiforgery | `InventoryManager`/`Admin` |
| Content (عمومی) | `GET /api/v1/content/articles`، `/{slug}`، `/offline-pack` | عمومی (`Cache-Control: public, max-age=60`)؛ گیت پرچم سمت سرور | فقط مقالهٔ Published/بستهٔ عمومی؛ endpointهای عمومی Content خودشان پرچم `content.articles`/`content.offline-pack` را با `IPublicFeatureFlagGate` enforce می‌کنند و در حالت خاموش ۴۰۴ `content.feature_disabled` می‌دهند (موج ۱.۱؛ تست دارد)؛ UI نیز `FeatureGate` دارد |
| Content (کارکنان) | `GET /api/v1/content/admin/articles`، `/articles/{id}`، `/articles/{id}/preview`، `/articles/{id}/revisions`، `/articles/{id}/revisions/{n}/diff` | `Content:read` + احراز هویت | `ContentEditor`/`ContentManager`/`Admin`؛ preview با `no-store`؛ Customer/DataReviewer/SalesManager ۴۰۳ (تست دارد) |
| Content (کارکنان) | `POST /api/v1/content/articles`، `PATCH /api/v1/content/articles/{id}`، `POST /api/v1/content/articles/{id}/revisions/{n}/restore` | `Content:write` + احراز هویت + antiforgery | `ContentEditor`/`ContentManager`/`Admin`؛ تغییرات با ETag/If-Match (به‌جز ایجاد) |
| Content (کارکنان) | `POST /api/v1/content/articles/{id}/submit-review` | `Content:submit` + احراز هویت + antiforgery | `ContentEditor`/`ContentManager`/`Admin` |
| Content (کارکنان) | `POST /api/v1/content/articles/{id}/publish`، `POST /api/v1/content/articles/{id}/reject`، `POST /api/v1/content/articles/{id}/schedule`، `POST /api/v1/content/articles/{id}/schedule/cancel`، `POST /api/v1/content/articles/{id}/archive` | `Content:publish` + احراز هویت + antiforgery | `ContentManager`/`Admin`؛ `ContentEditor` ۴۰۳ (تست دارد) |
| Platform (عمومی) | `GET /api/v1/platform/feature-flags` | AllowAnonymous؛ سویچ per-caller؛ `Cache-Control: private, max-age=15` | فقط کلیدهای عمومی allowlist؛ کلید خصوصی هرگز برنمی‌گردد (تست دارد) |
| Platform (Flags) | `GET /api/v1/platform/admin/feature-flags`، `/{key}` | `FeatureFlag:read` + احراز هویت؛ `no-store` | `ContentManager`/`Admin`؛ ContentEditor/Customer/SalesManager ۴۰۳ (تست دارد) |
| Platform (Flags) | `PUT /api/v1/platform/admin/feature-flags/{key}` | `FeatureFlag:update` + احراز هویت + antiforgery؛ ETag/If-Match؛ Audit | `ContentManager`/`Admin`؛ ساخت/به‌روزرسانی با قواعد ۴۱۲/۴۲۸/۴۰۹ |
| Platform (Outbox) | `GET /api/v1/platform/outbox/stats`، `/dead-letters`، `/{id}` | `Outbox:read` + احراز هویت؛ `no-store` | `Support`/`Admin`؛ `SalesManager` ۴۰۳ (تست دارد) |
| Platform (Outbox) | `POST /api/v1/platform/outbox/{id}/replay`، `/purge` | `Outbox:replay` / `Outbox:purge` + احراز هویت + antiforgery + Audit | فقط `Admin`؛ Support/Customer ۴۰۳ (تست دارد)؛ `no-store` و شرط‌های ۴۰۹ |

## ۵. مالکیت، Audit و دفاع‌های لایه‌ای

- **مالکیت:** `Customer` فقط سفارش/پیش‌فاکتور خود را می‌بیند/پاسخ می‌دهد؛ سرویس‌های
  `SalesService`/`OrderService` برای غیرمالک ۴۰۴ می‌دهند (تست‌های `Phase6Mvp0SalesTests` و
  `PhaseBOrdersTests`). `ObjectLevelAuthorization` مالکیت null را برای غیرstaff دور زدن
  نمی‌داند (`ResourceAuthorizationTests`).
- **Staff bypass و scope:** هر نقش داخل `Roles.Staff` که اکشن را داشته باشد از بررسی
  مالکیت معاف است، اما `SalesActorScope` دسترسی `SalesAgent` را به رکوردهای assignشده
  محدود می‌کند (فهرست‌ها، CSV، فعالیت‌ها، ساخت/تغییر پیش‌فاکتور، خواندن/گذار/تحویل سفارش)
  و رکورد غیرمجاز را با ۴۰۴ پنهان می‌کند. `Support` فقط `Lead:read/update` و
  `Order:read` دارد؛ فهرست/جزئیات/تایم‌لاین سفارش را می‌بیند، لیدها را به‌روزرسانی
  می‌کند، اما پیش‌فاکتور (grant ندارد) و mutation سفارش (۴۰۳) برایش ممنوع است. `isStaff`
  دیگر به `Lead:read` گره نخورده؛ برای پیش‌فاکتور `Quotation:read/update` و برای سفارش
  `Order:read/update` سنجیده می‌شود.
- **Wildcard در فیلترها:** تطبیق `AssignedTo` با `EF.Functions.ILike(..., "\\")` و
  الگوهای escapeشده انجام می‌شود؛ ایمیل‌هایی مثل `agent_1@example.com` یا
  `sales%agent@example.com` فقط خودشان را match می‌کنند (`SalesActorScopeTests` و تست
  یکپارچگی `Like_wildcard...`).
- **Audit:** `AuditLogRead` فقط Finance/Support/Admin با MFA؛ نوشتن رویدادهای امنیتی
  (login/logout/assign-role/step-up) و تغییرهای دامنه‌ای `IAuditable` در جدول Audit با
  زنجیرهٔ hash ثبت می‌شود. `RoleAssignment` نتیجهٔ واقعی انتساب نقش را با actor/correlation/
  IP ثبت می‌کند و `POST /auth/step-up` outcomeهای موفق/ناموفق/نیازمند MFA را Audit می‌کند.
  تست‌های `AuditLogApiTests`، `Phase2SecurityApiTests` و `Platform*ApiTests`/`Content*`
  شواهد محلی‌اند.
- **CSRF/overposting:** تست‌های `AuthorizationApiTests`، `SecurityApiTests` و
  `AdminBffApiTests` نبود CSRF (۴۰۰ `antiforgery.invalid` در هر دو میزبان)، نبود احراز
  هویت، دسترسی مشتری به Draft، و تلاش overposting نقش/وضعیت/قیمت/تأییدکننده را پوشش
  می‌دهند. `SetListingPrice`/`ApproveListing`/`ApproveListingPrice`/`RejectListingPrice`
  actor و requester/approver را از سرور می‌گیرند و middleware مشترک
  `AntiforgeryValidationMiddleware` در `Velora.BuildingBlocks.Api` قرار دارد.
- **تأیید دو‌نفرهٔ قیمت:** `ListingPriceChange` یک‌به‌یک با `Listing` (index یکتا روی
  `listing_id`) پیشنهاد را با قیمت/واریانت/درخواست‌کننده نگه می‌دارد؛ پیشنهاد جدید
  نسخهٔ قبلی را supersede می‌کند. تأیید با `changeId`+`revision` دقیق انجام می‌شود و
  تأییدکننده باید همان نقش `Price:approve` را داشته باشد ولی کاربر دیگری باشد؛ در موفقیت
  `Listing.SetPrice` اجرا و `PriceBookEntry` یک‌بار ثبت می‌شود. رد، درخواست را بدون تغییر
  قیمت پاک می‌کند. تست‌ها: `PriceApprovalApiTests` (۲ تست یکپارچگی) و `ListingTests`.
- **گارد پالت سمت سرور:** کوکی‌های پالت ذخیره‌شده (`velora_theme`، `velora_light`،
  `velora_finish`، `velora_halo`، `velora_angle`، `velora_contrast`،
  `velora_auto_theme`، `velora_experience`، `velora_focus_mode`، `velora_season`) و
  پارامترهای لینک اشتراکی `?a=&b=&recipe=` در `scripts/lib/palette-guard.mjs` با
  allowlist هم‌تراز با `themes.ts`/`lightRecipes.ts`/`experienceConfig.ts`/`seasonStore.ts`/
  `theme-init.js` اعتبارسنجی می‌شوند: `serve-ssg.mjs` لینک نامعتبر را با ۳۰۲ به URL
  کانونیکال هدایت و کوکی نامعتبر را با `Set-Cookie` منقضی می‌کند؛ `prerender.mjs`
  `data-theme` را فقط از allowlist می‌پذیرد؛ `ThemeStudio.tsx`/`paletteShare.ts` نیز همان
  کانونیکال‌سازی را سمت کلاینت انجام می‌دهند. تست‌ها: `tools/quality/lib/palette-guard.test.mjs`
  و سناریوی `theme.spec.ts`؛ لبهٔ تولیدی (CDN/nginx) باید همین گارد را آینه کند.
- **Idempotency:** روی مسیرهای حساس نوشتن (ایجاد/تغییر قیمت/سفارش/رزرو/بازرسی/ایمپورت/
  Content نوشتن‌ها) `Idempotency-Key` اعمال می‌شود؛ جزئیات در تست‌های `IdempotencyApiTests`
  و endpointها.
- **اثبات پرداخت:** فایل‌ها فقط از طریق endpointهای `Velora.Finance` + `Payment:confirm/read`
  قابل آپلود/خواندن‌اند و در تست پس از پایان پاک‌سازی می‌شوند؛ `.gitignore` مسیر
  `artifacts/proof/` را پوشش می‌دهد.

## ۶. شکاف‌ها و مغایرت‌های شناخته‌شده (باقی‌مانده پس از فاز ۲)

1. **منابع حذف‌شده از ماتریس:** `Favorites`، `Consent`، `User`، `Cms`، `Journal`،
   `Verification`، `Kb`، `Dispute`، `Refund`، `Reconciliation`، `Report`، `Inventory`،
   `Vehicle` و `Order:request` در موج ۱.۴ از `AuthorizationService.Matrix` حذف شدند چون
   endpoint/`RequireAccess` واقعی ندارند. تا زمانی که قابلیت واقعی (KB، Dispute،
   Refund/Reconciliation، Reporting، ...) ساخته نشود نباید هیچ‌کدام به‌عنوان قابلیت
   اجراشده گزارش شوند؛ افزودن مجدد grant باید هم‌زمان با endpoint، تست و این سند باشد.
2. **دامنهٔ Step-up:** `Velora.StepUp` اکنون روی انتساب نقش (Identity API و AdminBff) و هر
   سه endpoint قیمت Commerce (`price`، `price/approve`، `price/reject`) اعمال می‌شود.
   endpointهای VIN lookup، Impersonation و KYC **وجود ندارند**؛ بنابراین Step-up آن‌ها
   نیز پیاده/قابل‌ادعا نیست و هر سه صریحاً معوق/غایب‌اند (نیازمند تصمیم محصول/امنیت و
   پیاده‌سازی endpoint).
3. **AdminBff:** میزبان `Velora.AdminBff` اکنون `AddBuildingBlocksInfrastructure` (از جمله
   `IClock`)، `ProblemDetails` یکپارچه، سخت‌سازی Kestrel (بدون هدر Server)، کوکی امن در
   غیر Development، `UseAntiforgery` + middleware مشترک و `GET /admin/antiforgery` دارد.
   تست‌های HTTP اختصاصی (`AdminBffApiTests`، ۲ تست) روی PostgreSQL محلی: ۴۰۱ ناشناس،
   ۴۰۰ نبود CSRF، ۴۰۳ مشتری/بدون MFA/Step-up کهنه، ۴۰۰ نقش نامعتبر، ۴۰۴ کاربر ناشناس،
   ۲۰۴ + نقش‌ها + Audit. پوشش هنوز به همین endpoint محدود است (AdminBff فعلاً فقط نقش‌ها
   و antiforgery را ارائه می‌دهد).
4. **پوشش تست RBAC:** تست‌های واحد/یکپارچگی سناریوهای کلیدی (wildcard حذف‌شده/پاک‌سازی
   منابع اعلان‌شده، allowlist/canonicalization، Step-up/انقضا، scope `SalesAgent`، wildcard
   escape، Support، مالی/اثبات خصوصی، ایمپورت، تأیید دو‌نفرهٔ قیمت، AdminBff) را پوشش
   می‌دهند، نه تمام ترکیب‌های نقش×منبع×اکشن؛ PenTest/DAST مستقل و ZAP روی staging انجام
   نشده است.
5. **ویژگی‌های ماتریس قدیمی:** مواردی مثل Payment read برای Support، Order/Reports برای
   نقش‌هایی که در کد grant ندارند، Catalog read برای Finance/Support، VIN/Impersonation/KYC
   هنوز وجود ندارند و نباید ادعا شوند. تأیید دو‌نفرهٔ قیمت و Step-up قیمت اکنون در کد
   enforce می‌شوند؛ هر افزودن دیگری باید در گام محصولی/امنیتی جدا با کد، تست و
   به‌روزرسانی این سند انجام شود.
6. **6C/هویت تکمیلی:** Passkey/WebAuthn (ADR-039)، OIDC، Impersonation و KYC همچنان
   پیش‌فرض خاموش/معوق‌اند و نباید کنترل اجراشده گزارش شوند.
7. **گارد پالت در لبهٔ تولیدی:** گارد allowlist در `serve-ssg.mjs` و `prerender.mjs` و
   کلاینت پیاده و تست شده است؛ این یک سرور پیش‌نمایش/CI است. کانفیگ واقعی CDN/nginx
   تولید (یا معادل آن) باید همین رفتار (پاک‌سازی/رد پارامتر و کوکی غیرمجاز) را آینه کند
   و تا آن زمان تأیید لبهٔ تولیدی باز است.

## ۷. شواهد و محدودیت‌های تأیید

- **تست‌های واحد/کد:** [`ResourceAuthorizationTests.cs`](../../tests/Velora.UnitTests/Security/ResourceAuthorizationTests.cs)
  (grantها، union چندنقشی، ناشناس، مالکیت/IDOR، staff bypass، null owner، حذف wildcard
  `SalesManager`، `Support`)، [`RoleAssignmentTests.cs`](../../tests/Velora.UnitTests/Security/RoleAssignmentTests.cs)
  (انتساب/allowlist/audit)، [`StepUpAuthorizationTests.cs`](../../tests/Velora.UnitTests/Security/StepUpAuthorizationTests.cs)
  (تازگی/انقضا/amr/ساعت آینده)، [`SalesActorScopeTests.cs`](../../tests/Velora.UnitTests/Commerce/SalesActorScopeTests.cs)
  (escape wildcard/scope)، [`P4SecurityTests.cs`](../../tests/Velora.UnitTests/Identity/P4SecurityTests.cs)،
  [`TotpAndAuthorizationTests.cs`](../../tests/Velora.UnitTests/Identity/TotpAndAuthorizationTests.cs)،
  [`IdentityServiceTests.cs`](../../tests/Velora.UnitTests/Identity/IdentityServiceTests.cs)
  (canonical role).
- **تست‌های یکپارچگی:** [`Phase2SecurityApiTests.cs`](../../tests/Velora.IntegrationTests/Phase2SecurityApiTests.cs)
  (Step-up/انقضا/بازورود/allowlist/audit، scope `SalesAgent` و محدودیت `Support`،
  wildcard escape در ایمیل‌ها، مالی/اثبات خصوصی، حذف wildcard `SalesManager` و
  `Catalog:read` ایمپورت؛ ۵ تست روی PostgreSQL محلی)، به‌همراه
  [`AuthorizationApiTests.cs`](../../tests/Velora.IntegrationTests/AuthorizationApiTests.cs)،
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
  [`InventoryVehicleInspectionApiTests.cs`](../../tests/Velora.IntegrationTests/InventoryVehicleInspectionApiTests.cs)،
  [`PriceApprovalApiTests.cs`](../../tests/Velora.IntegrationTests/PriceApprovalApiTests.cs)،
  [`AdminBffApiTests.cs`](../../tests/Velora.IntegrationTests/AdminBffApiTests.cs).
- **تست‌های Quality/وب (موج ۱.۴):** `tools/quality/lib/palette-guard.test.mjs` (۵ تست: هم‌ترازی
  allowlist با کاتالوگ کلاینت، کانونیکال‌سازی لینک اشتراکی، اعتبارسنجی سخت‌گیرانهٔ کوکی‌ها،
  هدرهای درخواست/انقضای کوکی، `data-theme` پیش‌رندر) و سناریوی جدید `e2e/theme.spec.ts`.
- **گزارش کیفیت این دور:** [`2026-12-27-d03fbd6-local.md`](../quality/reports/2026-12-27-d03fbd6-local.md).
- **محدودیت‌ها:** این هم‌ترازی مبتنی بر کد و تست‌های محلی روی PostgreSQL پرتابل است، نه
  تست مستقل نفوذ/IDOR یا DAST؛ CI روی `HEAD` تأییدنشده و staging وجود ندارد؛ آخرین CI سبز
  مستندشده `c5f12d2` (run `48981884915`) است. شواهد محلی قبلی در
  [`docs/quality/reports/2026-12-26-a468200-local.md`](../quality/reports/2026-12-26-a468200-local.md)
  ثبت شده است.

## ۸. پیوندهای مرتبط

- [`ADR-019 — Audit Log`](../adr/ADR-019-audit-log.md)
- [`ADR-027 — Vehicle Publication`](../adr/ADR-027-vehicle-publication.md)
- [`ADR-033 — Feature Flags`](../adr/ADR-033-feature-flags.md)
- [`ADR-034 — Content Module`](../adr/ADR-034-content-module-versioning.md)
- [`ADR-037 — Data Honesty/Privacy`](../adr/ADR-037-data-honesty-privacy-k-anonymity.md)
- [`quality-gates.md`](quality-gates.md) · [`threat-model.md`](threat-model.md)
- [`reality-matrix.md`](../roadmap/reality-matrix.md)
- [`tech-debt.md`](../engineering/tech-debt.md)
