# ADR-020 — Problem Details یکدست و no-leak (RFC 9457) در BuildingBlocks

- **وضعیت:** پذیرفته‌شده و **پیاده‌سازی‌شده (گام ۰.۴)**
- **تاریخ:** ۲۰۲۶-۱۲-۱۵
- **تصمیم‌گیرنده:** تیم معماری

## زمینه

قرارداد §۱۶/§۳۱ و `security-policy` فیلدهای `type,title,status,detail,instance,traceId,code` را
الزام کرده بود، اما عملاً **چهار تولیدکننده‌ی متفاوت** داشتیم: `ApiResultExtensions` تکراری در
Catalog و Commerce، تابع داخلی Identity، و problem دست‌ساز در Inventory؛ به‌علاوه هندلر جهانی
استثنا، `AntiforgeryValidationMiddleware` و `IdempotencyEndpointFilter`. پیامدها:

- شکل ناهمگون (بعضی `type` داشتند، بعضی `code`، بعضی هیچ‌کدام).
- نگاشت ناقص: Inventory برای `Unauthorized`/`Forbidden` به `500` می‌افتاد.
- `title` هم‌زمان هم کد ماشینی بود و هم ادعای عنوان انسانی.

## تصمیم

- پروژه‌ی جدید **`Velora.BuildingBlocks.Api`** مرجع واحد است:
  - `VeloraProblems`: نگاشت `ErrorType`→status (شامل ۴۰۱/۴۰۳)، و ساخت `ProblemDetails` با
    `type = {TypeBase}/{code}`، `title = ReasonPhrases.GetReasonPhrase(status)`، `status`،
    `detail` و extension ‏`code`.
  - **no-leak:** هر status ≥ `500` در production یک `detail` عمومی می‌گیرد
    («An unexpected error occurred.»)؛ فقط در Development متن استثنا/جزئیات داخلی افشا می‌شود.
  - `ApiResultExtensions` مشترک (`ToHttpResult` / `ToCreatedResult` / `Problem`).
  - `AddVeloraProblemDetails()` = `AddProblemDetails` + `CustomizeProblemDetails` که به هر problem
    ‏`instance` (مسیر درخواست) و `traceId` (`Activity.Current?.Id` یا request id) اضافه می‌کند.
  - `ProblemSchemaTransformer` که `code`/`traceId` را به schema ‏`ProblemDetails` در OpenAPI اضافه می‌کند.
- **همه‌ی تولیدکننده‌ها** به این مرجع منتقل شدند (پایان‌پوینت‌های ماژول، هندلر جهانی، آنتی‌فرجری،
  Idempotency) و نسخه‌های تکراری حذف شدند.
- `title` = عبارت خوانای متناظر status؛ کد ماشینی صرفاً در `code` (و در `type`) می‌آید (RFC-آلایند).
  کلاینت وب از `problem.code` می‌خواند (`src/Clients/web/src/auth/errors.ts`).

## پیامدها

- یک قرارداد برای همه؛ خطای ناشناخته بلعیده نمی‌شود و ۴۰۱/۴۰۳ هرگز به ۵۰۰ تبدیل نمی‌شوند.
- baseline ‏`docs/api/openapi.json` پس از افزودن Audit (گام ۰.۳) و این schema بازتولید شد.
- `ValidationProblem` (۴۰۰ اعتبارسنجی) همان شکل استاندارد RFC با `errors` را نگه می‌دارد (بدون `code`).
- رفتار breaking برای مصرف‌کننده‌ی `title` به‌عنوان کد: `title` حالا عنوان انسانی است → باید `code`
  خوانده شود. کلاینت وب به‌روزرسانی شد.

## پیوندها

- `docs/security/security-policy.md` (بخش RFC 9457)، `docs/api/openapi-contract.md`،
  `docs/analysis/VELORA-02-Phase-0-1-Playbook.md` (الگوی `AddProblemDetails`).
