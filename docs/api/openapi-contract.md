# OpenAPI قرارداد-محور + SDK + MSW + قراردادها (§۲۶ + §۳۸ + §۴۴.۸ + ۶.۲.۳)

## هدف
**OpenAPI منبع حقیقت API.** UI مستقل از فریم‌ورک (ADR-003). 

## استانداردها
- `/api/v1/...` (فعلی `/api/v1/catalog/brands`; فاز۳ تطابق §۳۸ `/api/v1/brands`,`/api/v1/vehicles`,`/api/v1/admin/...`).
- **Pagination Cursor** (`CursorPage`,`Cursor`,`CursorPaginationRequest`) + offset `PagedResult` + cap. **filter/sort.**
- **`Idempotency-Key`** (`.RequireIdempotencyKey()` + `IdempotencyMiddleware`). **`X-Correlation-Id`.** **ETag/If-None-Match + Cache-Control + Surrogate-Key + Retry-After.** **`Accept-Language`.** **RFC 9457 no-leak.**
- **RFC 9457** + `traceId`. 
- **Auth** §۳۸ + admin BFF ADR-004. 

## تولید
- **SDK و Mock خودکار از OpenAPI** (`openapi-typescript` / generated C# client); **MSW از OpenAPI**. CI contract test + snapshot. (الان MSW دستی روی fixture تولیدی ورودی خودرو + `Cursor`.)
- **بدون raw HEX / no unsafe localStorage / no hardcoded i18n strings.**

## پیاده‌سازی فعلی
OpenAPI (dev `/openapi/v1.json`); `IEndpointFilter`; `Cursor`; `ETag`; `IdempotencyMiddleware`; `LocalizationMiddleware`; `CorrelationIdMiddleware`; RFC9457; `II18n`. (+ `docs/api`.)

- **RFC 9457 یکدست (ADR-020):** `Velora.BuildingBlocks.Api` تنها تولیدکننده‌ی problem است؛ شکل
  `type/title/status/detail/instance/code/traceId` (title = عبارت خوانا، code = کد ماشینی). baseline
  ‏`docs/api/openapi.json` با `pnpm openapi:export` بازتولید می‌شود و با `openapi:check` بررسی drift می‌شود.
- **اعتبارسنجی و throttle یکدست (ADR-021):** `ValidationFilter<T>` مشترک در `BuildingBlocks.Api`؛
  problem اعتبارسنجی استاندارد RFC با `errors` + `instance` + `traceId`؛ ردِ rate limit به‌صورت
  problem با `code=rate_limit.exceeded` و هدر `Retry-After` (نه بدنه‌ی تهی framework).
- **Idempotency دوام‌آور (ADR-022):** mutationهای حساس با `.RequireIdempotencyKey()` علامت می‌خورند؛
  `IdempotencyMiddleware` کلید را در `infra.idempotency_keys` رزرو می‌کند و پاسخ را برای replay
  ذخیره می‌کند (هدر `Idempotency-Replayed: true`). problemها: `idempotency-key.required` (۴۰۰)،
  `idempotency-key.conflict` (۴۰۹)، `idempotency-key.in-progress` (۴۰۹ + `Retry-After`). افزونه‌ی
  OpenAPI پارامتر هدر اجباری را روی همان operationها مستند می‌کند.
