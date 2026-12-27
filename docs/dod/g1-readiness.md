# G1 Readiness — Phase 0 (واقعی)

وضعیت‌ها: **✅ انجام و تأییدشده در این محیط** · **◑ کد کامل، اجرای runtime تأیید نشده** ·
**⛔ مسدود به محیط/تأمین خارجی** · **▶ شروع نشده**.

آخرین به‌روزرسانی جدول پایه: ۲۰۲۶-۱۲-۱۲ (بستن اقلام G1 ‏۶ و ۱۴: بازسازی کلاستر PostgreSQL با locale‏ ICU ‏en-US + ‏restore drill اجراشده + suite انتگرایی ۴۵/۴۵ روی locale غیر-C + اثبات runtime ‏OTLP + تعریف SLO/alert پایه + ‏CI سبز روی GitHub)؛ به‌روزرسانی‌های تکمیلی ۲۰۲۶-۱۲-۲۱ (فرانت‌اند/برند/کیفیت)، ۲۰۲۶-۱۲-۲۳ (بک‌اند/Mailpit، Terraform Data Protection، آداپتور S3 رسانه، آماده‌سازی runtime محلی/ابری و پوشش E2E/دسترس‌پذیری)، ۲۰۲۶-۱۲-۲۴ (آداپتور Hangfire برای outbox) و ۲۰۲۶-۱۲-۲۵ (پاک‌سازی فرمت و هم‌ترازی محلی CI) در ادامه و پایان سند آمده‌اند.

> **تصمیم‌های باز G0:** [`docs/governance/open-decisions.md`](../governance/open-decisions.md) — رجیستر ۱۱ تصمیم باز با گزینه‌ها، مالک پیشنهادی، موعد، وابستگی و وضعیت (هیچ‌کدام تأییدشده فرض نشده‌اند).

> **به‌روزرسانی تکمیلی ۲۰۲۶-۱۲-۲۴:** آداپتور Hangfire برای outbox (یک job تکرارشونده‌ی
> `outbox-dispatcher` روی صف اختصاصی `outbox` با storage پستگرس در schema `hangfire` و health
> check آمادگی) پیاده و با PostgreSQL واقعی محلی تست شد؛ compose و Terraform API task هم روی
> همین حالت تنظیم شدند. Docker/WSL و apply ابری همچنان تأییدنشده‌اند و این تغییر هیچ‌یک از
> اقلام ⛔/◑ G1 را نمی‌بندد؛ جزئیات در بخش پایانی آمده است.

> **به‌روزرسانی تکمیلی ۲۰۲۶-۱۲-۲۳:** key ring Data Protection در بک‌اند قابل‌پیکربندی و
> محلی تأیید شد و Terraform هم EFS/KMS/access point و تزریق `DataProtection__*` را تعریف
> می‌کند (validate/static سبز)؛ جزئیات در دو بخش پایانی. apply ابری، آزمون runtime ابری و
> CI روی HEAD فعلی همچنان باز است.

> **به‌روزرسانی تکمیلی ۲۰۲۶-۱۲-۲۱:** tranche فرانت‌اند/برند/تم/کامپوننت‌ها پیاده‌سازی و روی
> API محلی + PostgreSQL تست شد (E2E کامل ۵۳/۵۳)؛ جزئیات در بخش پایانی
> «به‌روزرسانی — تحویل فرانت‌اند، برند، تم و کامپوننت‌ها (۲۰۲۶-۱۲-۲۱)». این به‌روزرسانی هیچ‌یک
> از اقلام ⛔ G1 (Docker compose، Secret/IaC apply، PITR، ZAP روی staging، runtime
> Redis/MinIO/Mailpit/Hangfire) را نمی‌بندد و وضعیت G0/G1/G2/G3/G4/G5 را تغییر نمی‌دهد.

> **به‌روزرسانی ۲۰۲۶-۱۲-۱۲ — رفع مسدودیت دیتابیس تست (گام ۱):**
> - **ریشه مشکل:** سرویس ویندوزی `postgresql-x64-18` پورت `5432` را روی `0.0.0.0` اشغال کرده بود؛
>   کلاستر قابل‌حمل پروژه با خطای `could not bind IPv4 address "127.0.0.1": Permission denied` بالا نمی‌آمد
>   (بدون دسترسی Administrator قابل‌توقف نبود).
> - **راه‌حل اعمال‌شده (طبق runbook):** `port = 5432` → `port = 55432` در `F:\pg\data\postgresql.conf`،
>   سپس `tools/db/pg.ps1 start`. ریشه‌یابی با `F:\pg\server.log`.
> - **تأییدشده در این محیط:** اتصال `velora@127.0.0.1:55432` موفق است؛ PostgreSQL **17.12**؛
>   `server_encoding=UTF8`؛ نصب بودن `pg_trgm`، `unaccent`، `citext`، `pgcrypto`، `pg_stat_statements`
>   با `SELECT extname FROM pg_extension` تأیید شد.
> - **بند ۶ بسته شد (همان روز):** ‏`C.UTF-8` روی Windows وجود ندارد (libc آن را رد می‌کند:
>   `invalid locale name`؛ ICU هم نام را به language tag تبدیل نمی‌کند — هر دو با خطای واقعی
>   ثابت شدند). معادل درست روی این پلتفرم ICU ‏en-US است. `setup-native-pg.ps1` اصلاح شد
>   (حذف `--locale=C`؛ افزودن `--locale-provider=icu --icu-locale=en-US --lc-collate=en-US
>   --lc-ctype=en-US`)، کلاستر قدیم C به `F:\pg\data-c-locale-backup-20261212` منتقل شد
>   (rename قابل‌بازگشت)، کلاستر جدید ساخته و دامپ پیش از بازسازی در آن restore شد؛
>   `datcollate/datctype=en-US` برای همهٔ دیتابیس‌ها تأیید شد و suite انتگرایی
>   **۴۵/۴۵ روی locale غیر-C** سبز اجرا شد.
> - **نتیجهٔ اجرای کامل suite انتگرایی (۲۰۲۶-۱۲-۱۲):**
>   `VELORA_TEST_DB=Host=127.0.0.1;Port=55432;Database=velora_test;Username=velora;Password=velora_dev`;
>   `ASPNETCORE_ENVIRONMENT=Development`; `dotnet test -c Release --no-build`.
>   **۴۵ / ۴۵ PASSED؛ ۰ Failed؛ ~۵٫۶ دقیقه.** ۴۵ `[DatabaseFact]` در ۱۲ کلاس؛
>   هر تست: reset per-class DB + ۴ migration + seed + شروع host + `[DatabaseReset]`.
>   `Phase6Mvp0SalesTests` **۲/۲**؛ `DurableMessagingTests` **۳/۳**؛ `RateLimitingTests` **۱/۱**؛
>   `AuthorizationApiTests` **۱۴/۱۴**؛ `AuthWebTests` **۲/۲**؛ `BrandsApiTests` **۵/۵**؛ `SecurityApiTests` **۴/۴**؛
>   `VerifyCountsApiTests` **۳/۳**؛ `Phase4*` **۹/۹**؛ `ListingPriceConcurrencyTests` **۲/۲**.
>   **۳ اصلاح root-cause (این session؛ commit ‏`9a1d2db`؛ هر سه پس از شکست اولیهٔ ۴۵/۴۵ لازم‌وکافی):**
>   ۱. `Velora.Identity.Api` — connection string **lazy** در ساخت `IdentityDbContext` (مثل Catalog/Commerce/Inventory)؛
>      eager read هنگام ثبت قبلاً مقدار خام `appsettings` (`velora@5432`) می‌گرفت → `28P01`؛
>   ۲. `OutboxRelayHostedService` — gate runtime `Outbox:Enabled=false` در `ExecuteAsync`؛ read زمان registration زودتر
>      از merge override بود (relay همیشه ON؛ race تست‌ها)؛ missing = ON؛ `Outbox relay disabled by configuration` در log تأیید شد؛
>   ۳. `Program.cs` — rate limiter: حذف policy شل test-only که *هرگز* enforced نمی‌شد؛ همیشه strict production policies؛
>      `RateLimiting:DisabledForTests` فقط در gate `UseRateLimiter` post-`Build` تصمیم‌ساز است.

| # | آیتم G1 (§۳۴.۲) | وضعیت | شاهد / یادداشت |
|---|---|---|---|
| 1 | Solution + BuildingBlocks + Catalog + Identity | ✅ | `dotnet build` 0/0؛ ۵ Architecture test |
| 2 | CPM + WaE + analyzers + `dotnet format` | ✅ | `Directory.Packages.props`, `Directory.Build.props` |
| 3 | Unit tests | ✅ | 122 passed |
| 4 | Architecture tests | ✅ | 8 passed (لایه‌ها + مالکیت) |
| 5 | Integration tests (PG) | ✅ | **۴۵ / ۴۵ passed**؛ ۰ failed؛ ~۵٫۶m؛ ۴۵ `[DatabaseFact]` در ۱۲ کلاس؛ per-class DB + reset + ۴ migration + seed؛ PG **17.12** @ `127.0.0.1:55432`؛ نیازمند ۳ اصلاح root-cause (Identity lazy conn، Outbox `Enabled` runtime gate، RateLimiting strict registration) — commit ‏`9a1d2db`؛ روی locale‏ ICU ‏en-US هم **۴۵/۴۵** تکرار شد؛ CI باید تکرار کند |
| 6 | PostgreSQL provisioning: locale غیر-C + extensions + schemas | ✅ | کلاستر بازسازی‌شده PG **17.12** @ `127.0.0.1:55432` با ICU ‏en-US؛ `datcollate/datctype=en-US` برای همهٔ دیتابیس‌ها؛ `C.UTF-8` روی Windows ناموجود است (با خطای واقعی ثابت شد) و `setup-native-pg.ps1` اصلاح شد؛ ۵ extension در velora؛ کلاستر C قدیم در `F:\pg\data-c-locale-backup-20261212` حفظ شده (rename قابل‌بازگشت) |
| 7 | Durable outbox: SKIP LOCKED + lease + backoff + dead-letter | ◑ | `EfOutboxRelaySource`, `OutboxProcessor`; unit ✅ |
| 8 | Durable inbox + dedupe | ◑ | `EfInboxStore`, `InboxConsumer`; unit ✅ |
| 9 | Outbox relay hosted service | ◑ | `OutboxRelayHostedService` (drain + backoff) |
| 10 | Health: live/ready + outbox lag | ◑ | `/health/live`, `/health/ready` JSON |
| 11 | Observability: OTel SDK + OTLP + metrics + correlation | ✅ | runtime اثبات شد (۲۰۲۶-۱۲-۱۲): ‏`otelcol-contrib 0.114.0` به‌صورت native (همان نسخهٔ pin در compose؛ SHA256 در برابر checksums رسمی `MATCH=True`) با کانفیگ loopback از `docker/otel/config.yaml`؛ API با `Otel__Enabled=true` رو به `127.0.0.1:4317`؛ ترافیک واقعی (brands/openapi/root، همه 200) رسید: collector ‏traces با `resource spans=1, spans=5` و metrics دوره‌ای (34 metrics/52 datapoints هر 5s) با `service.name=velora-api` ثبت کرد؛ خطای exporter در لاگ API نیست. Docker محلی خراب است پس collector مستقل native اجرا شد |
| 12 | Serilog no-PII + request correlation | ✅ | `Program.cs`, `CorrelationIdMiddleware` |
| 13 | Production config fail-fast | ✅ | `StartupConfigurationGuard` + 13 unit test (شامل الزام `DataProtection:KeysPath` مطلق و `DataProtection:ApplicationName`) |
| 14 | Backup / restore / verify tools | ✅ | `tools/db/*` روی PG واقعی اجراشده: backup (dump+SHA256) → restore در `velora_restore_check` → `verify --strict` سبز؛ و restore کامل دامپ در بازسازی کلاستر en-US (بند ۶) |
| 15 | CI: build/test/format/vulnerable/gitleaks/SBOM/CodeQL | ✅ | روی GitHub سبز (run ‏`48981884915` روی ‏`c5f12d2`، ۲۰۲۶-۱۲-۱۲): build/test/format/security (vuln+gitleaks+SBOM)/data/link-check/openapi/docker/lighthouse/migrations همه success؛ CodeQL روی private بدون GHAS ‏skip شد (gate ‏public-only در workflow؛ NetAnalyzers با warnings-as-errors در job ‏backend فعال است) |
| 16 | CI: integration با PG17 + locale غیر-C | ✅ | job ‏`backend` روی GitHub با سرویس PostgreSQL 17 ‏(‏`C.UTF-8`) سبز: کل suite ‏integration (48 تست) روی Linux runner پاس شد (run ‏`48981884915`) |
| 17 | OpenAPI artifact | ✅ | baseline روی ‏78 paths/71 schemas (پس از Phase B، ‏`1dd072b`)؛ `openapi:check` محلی و job ‏`openapi` روی GitHub هر دو بدون drift سبزند (run ‏`48981884915`) |
| 18 | Web build + lint + size budget | ✅ (build/lint/size) | `tools/perf/size-budget.mjs` → OK |
| 19 | k6 smoke + Lighthouse config | ◑ | فاز Lighthouse محلی روی `0216e69` با ۲۸ اجرا (۷ مسیر × fa/en × mobile/desktop) **۲۸/۲۸ PASS** شد (Perf 99–100، A11y 100، BP 96، SEO 100؛ LCP ≤ 2.1s، CLS ≤ 0.035، TBT ≤ 111ms) و job ‏`lighthouse` CI با `preview:ssg` و `tools/perf/lighthouse/run.mjs` به‌روز شد؛ اجرای `lhci` روی GitHub پس از push تأیید می‌شود؛ k6 هنوز اجرا نشده |
| 20 | `docker compose up` کل | ⛔ | config معتبر و build هر دو ایمیج روی GitHub سبز است (job ‏`docker`)، ولی اجرای محلی `compose up` هنوز مسدود است: Docker daemon ‏500 برمی‌گرداند (حتی با API version پایین‌تر)؛ WSL نصب نیست |
| 21 | Secret Manager + IaC apply | ⛔ (کد آماده) | Terraform شامل EFS/KMS/access point و تزریق `DataProtection__*` است؛ `fmt`/`validate`/static check سبز، اما apply/حساب/بودجه/آزمون runtime ابری باز است (بخش پایانی) |
| 22 | PITR / WAL archiving | ◑ (کد/ابزار؛ بدون apply/drill) | `database.tf` رترنشن ۱–۳۵ روزه (اعتبارسنجی)، `storage_encrypted=true` و `delete_automated_backups=false` فقط در prod را دارد؛ ابزار `tools/db/restore-pitr.mjs` (dry-run پیش‌فرض، `--execute`) و wrapper/قالب بدون credential ‏pgBackRest اضافه شدند و unit-tested‌اند؛ اما apply ابری، WAL archiving واقعی، restore روی نمونه‌ی جدا و اندازه‌گیری RTO/RPO انجام نشده است (بخش پایانی) |
| 23 | DAST (ZAP) روی staging | ⛔ (DAST-lite ✅) | staging وجود ندارد؛ در عوض `tools/security/dast-lite.mjs` + `check-headers.mjs` در CI روی API و preview اجرا می‌شوند (`docs/security/quality-gates.md`) — جایگزین کامل ZAP نیست |
| 24 | Redis/MinIO/Mailpit/Hangfire runtime | ◑ | Mailpit پرتابل native در ۲۰۲۶-۱۲-۲۳ با تحویل واقعی outbox→SMTP و restart تأیید شد؛ آداپتور S3 رسانه، آداپتور Redis سبد خرید (با fallback in-process و health `Degraded`) و آداپتور Hangfire برای outbox (یک job تکرارشونده روی صف اختصاصی، schema `hangfire`، health check `hangfire`) پیاده و تست شدند؛ compose (MinIO init/سیاست processed-only/پروکسی nginx، Redis، Prometheus/Alertmanager/blackbox، `Outbox__RelayMode=Hangfire`) و Terraform (`Outbox__RelayMode=Hangfire`) سیم‌کشی و static تأیید شد؛ آداپتور Hangfire روی PostgreSQL پرتابل محلی با تست integration واقعی تأیید شد؛ اما Docker/WSL اجرای compose را ممکن نکرد و runtime واقعی Redis/MinIO/observability/Hangfire در compose و apply/runtime ابری تأیید نشده است (بخش پایانی) |
| 25 | PoCهای P0 نهایی + ADR-003/005 | ✅ | PoC جستجو انجام و تکمیل شد (اصلاح سقف کاندیدا/رتبه‌بندی + منحنی مقیاس ۱۰k–۱M در `docs/poc/results/search-scale-curve.json`)؛ ADR-005 **پذیرفته‌شده با پوشش مقیاس**. ADR-003 **پذیرفته‌شده (گزینه A: Prerender ایستا)** با گزارش `docs/poc/results/seo-ssr-poc-report.md`؛ محدودیت‌های شناخته‌شده (زبان `?lang=en`، صفحهٔ آگهی، دادهٔ ایستا) ثبت شده |
| 26 | گیت پوشش تست (Phase 0 hardening) | ✅ | ادغام Unit + Architecture + Integration و آستانهٔ خط/شاخه در job `backend`؛ `tools/quality/coverage-gate.mjs` + تست‌های `quality:test` (`docs/security/quality-gates.md`) |
| 27 | گیت هدرهای امنیتی + DAST-lite | ✅ (محلی) | `tools/security/check-headers.mjs` و `dast-lite.mjs` روی API و preview؛ اتصال CI در job `lighthouse`؛ اجرای GitHub پس از push تأیید می‌شود |

## معیار خروج G1
1. CI سبز روی GitHub (شامل integration با PG non-C). ✅ (run ‏`48981884915` روی ‏`c5f12d2`، ۲۰۲۶-۱۲-۱۲)
2. `docker compose up` + `/health/ready` سالم + relay در حال drain.
3. OTLP در collector دیده شود و SLO/alert پایه ثبت شود. — بخش OTLP ✅ (collector مستقل native، ۲۰۲۶-۱۲-۱۲)؛ SLO/alert پایه تعریف و YAML آن اعتبارسنجی شد (`docs/operations/slo.md` + ‏`infra/observability/alert-rules.yaml`، ‏10 alert) — firing واقعی پس از استقرار بک‌اند مانیتورینگ (G4).
4. بکاپ/restore drill مستند و اجراشده. ✅ (محلی — ۲۰۲۶-۱۲-۱۲، بندهای ۶ و ۱۴)
5. هیچ‌کدام از موارد ⛔ باقی نماند (یا با ADR صریح به فاز بعد منتقل شود).

## به‌روزرسانی — ۲۰۲۶-۱۲-۰۵ (G1 پیشرفت‌های لحظه‌ای)
- **✅** پوشش unit تکمیل شد: `OutboxHealthCheck` (thresholds + dead-letter + empty backlog) با EF InMemory.
- **✅** `docker/web.Dockerfile` (اکنون بسته‌بندی `dist` پیش‌رندر‌شده + nginx؛ ADR-003) و compose service `web` (profile `app`) جایگزین `nginx` خام شد.
- **✅** CI: job `docker` (compose config + nginx -t) و lint gates وب (`lint:i18n` + `lint:forbidden` + build).
- **✅** `tools/lint/no-forbidden-patterns.mjs` (web-storage / eval / innerHTML).

## چه چیزی در این نوبت **تغییر نکرد**
- Identity همچنان InMemory است (EF `identity` + cookie auth باقی است).
- Catalog فقط Brands slice است؛ VehicleModel/Trim/Spec/Media/Import مربوط به مرحله ۴ است.
- داده‌ی واقعی/مجوز/عکاسی، Legal، PSP و بودجه همچنان ورودی شما هستند.

## به‌روزرسانی — گام ۰.۳ (Audit Log یکپارچه، ۲۰۲۶-۱۲-۱۴)

- **✅ تصمیم و پیاده‌سازی ADR-019:** یک جدول append-only مشترک `infra.audit_events`
  (‏`category=security|change`، ‏`changes` ‏jsonb با ماسک PII، hash chain SHA-256).
- **مالک migration:** Catalog (`AddSharedAuditEvents`)؛ Identity/Commerce/Inventory با
  `excludeFromMigrations` map می‌کنند. جدول قدیمی `identity.audit_events` با
  `RetireIdentityAuditEvents` حذف شد.
- **نوشتن:** `AuditChangeInterceptor` برای aggregateهای `IAuditable` در همان تراکنش؛
  `EfAuditRecorder` برای رخدادهای امنیتی (ورود/خروج/قفل/تغییر نقش).
- **خواندن:** `GET /api/v1/audit/events` با سیاست `Velora.AuditLogRead`
  (Finance/Support/Admin + MFA)؛ anonymous/customer رد می‌شوند.
- **گیت‌های اجراشده:** build 0/0؛ unit **۲۰۱/۲۰۱**؛ architecture **۸/۸**؛
  integration **۵۴/۵۴** (شامل ۳ تست جدید audit در `AuditLogApiTests`)؛ `check-sql`،
  `lint:i18n`، `lint:forbidden` و `link-check` سبز.
- **runbook:** [`docs/operations/runbooks/audit-log.md`](../operations/runbooks/audit-log.md).

## به‌روزرسانی — گام ۰.۴ (Problem Details یکدست / no-leak، ۲۰۲۶-۱۲-۱۵)

- **✅ ADR-020:** پروژه‌ی جدید `Velora.BuildingBlocks.Api` تنها تولیدکننده‌ی problem (RFC 9457) است؛
  شکل `type/title/status/detail/instance/code/traceId` با `title` خوانا و `code` ماشینی.
- **یکدست‌سازی:** تابع‌های تکراری Catalog/Commerce و تابع داخلی Identity و نگاشت دست‌ساز Inventory حذف
  شدند؛ هندلر جهانی، `AntiforgeryValidationMiddleware` و `IdempotencyEndpointFilter` هم به همان مرجع
  منتقل شدند. باگ نگاشت ۴۰۱/۴۰۳→۵۰۰ در Inventory رفع شد.
- **no-leak:** `detail` هر ۵xx در production عمومی می‌شود؛ فقط Development متن استثنا را افشا می‌کند.
- **کلاینت وب:** `problem.code` (به‌جای `problem.title`) خوانده می‌شود.
- **baseline OpenAPI** با schema توضیح‌داده‌شده‌ی `code`/`traceId` بازتولید شد (`pnpm openapi:export`).
- **گیت‌ها:** build 0/0؛ unit **۲۱۲/۲۱۲** (+۱۱ تست problem)؛ architecture ۸/۸؛ integration (شامل
  `ProblemDetailsApiTests` و به‌روزرسانی `AuthWebTests`)؛ `lint:i18n`/`lint:forbidden`/`web:lint`/`web:build`
  و `openapi:check` سبز.

## به‌روزرسانی — گام ۰.۵ (اعتبارسنجی + Rate Limit یکدست، ۲۰۲۶-۱۲-۱۵)

- **✅ ADR-021:** `ValidationFilter<T>` تکراری (Catalog/Commerce) به `Velora.BuildingBlocks.Api`
  منتقل شد؛ problem اعتبارسنجی استاندارد RFC با `errors` + `instance` + `traceId`.
- **Rate limit:** `RateLimiterOptions.RejectWithVeloraProblem()` بدنه‌ی problem یکدست با
  `code=rate_limit.exceeded` + هدر `Retry-After` تولید می‌کند (جایگزین 429 تهی framework).
- **کلاینت وب:** `errors` به نوع `ProblemDetails` اضافه شد.
- **گیت‌ها:** build 0/0؛ unit **۲۱۴/۲۱۴** (+۲ تست problem/rate-limit)؛ architecture ۸/۸؛
  integration (شامل `RateLimitingTests` به‌روزشده و تقویت تست اعتبارسنجی `BrandsApiTests`)؛
  `lint:i18n`/`lint:forbidden`/`web:lint`/`web:build` و `openapi:check` سبز.

## به‌روزرسانی — گام ۰.۶ (Idempotency دوام‌آور، ۲۰۲۶-۱۲-۱۵)

- **✅ ADR-022:** جدول دوام‌آور `infra.idempotency_keys` (مالک migration: Catalog)؛
  `IIdempotencyStore` غنی با outcomeهای `Started/Replay/InProgress/Conflict` + `CompleteAsync`/`ReleaseAsync`.
- **Middleware به‌جای filter:** `IdempotencyMiddleware` + `RequireIdempotencyKeyAttribute` /
  `.RequireIdempotencyKey()`؛ `app.UseVeloraIdempotency()` بعد از authorization/CSRF اجرا می‌شود، پس
  درخواست ۴۰۱/۴۰۰ کلید رزرو نمی‌کند. `IdempotencyEndpointFilter` مرده حذف شد.
- **پاسخ‌محور:** پاسخ handler بافر و ذخیره می‌شود؛ تکرارِ همان کلید+body پاسخ اصلی را با هدر
  `Idempotency-Replayed: true` replay می‌کند؛ ۵xx/exception کلید را آزاد می‌کند.
- **دامنه‌ی محافظت:** فقط mutationهای حساس (برندها، لیستینگ، فروش، سفارش‌ها)؛
  `ReserveStock` idempotency دامنه‌ای (کلید در بدنه) را نگه می‌دارد.
- **کلاینت وب/SDK:** `Idempotency-Key` تازه روی هر فعل ناامن (`crypto.randomUUID()`، بدون web-storage).
- **گیت‌ها:** build 0/0؛ unit **۲۱۷/۲۱۷** (+۳ تست store)؛ architecture ۸/۸؛
  integration (شامل `IdempotencyApiTests`: required/replay/conflict/optional)؛
  `check-sql`/`check-migrations`/`lint:i18n`/`lint:forbidden`/`web:build` و `openapi:check` سبز.

## به‌روزرسانی — بستن ADR-003 (SSR/SEO، ۲۰۲۶-۱۲-۱۷)

- **✅ تصمیم:** ADR-003 گزینه A (React Router + Vite SSR/Prerender ایستا) پذیرفته شد؛ گزارش کامل:
  `docs/poc/results/seo-ssr-poc-report.md`.
- **✅ پیاده‌سازی:** Prerender ۱۲۲ مسیر دوزبانه (۶۱ صفحه × fa/en: خانه/کاتالوگ/درباره/۲۹ خودرو/۲۹ آگهی) با Head کامل و JSON-LD، payload
  بیرونی هش‌دار، Hydration تعویقی پس از LCP، دادهٔ سرور برای قیمت مرجع/صفحات، تصاویر WebP واکنش‌گرا،
  CSP بدون اسکریپت Inline.
- **✅ گیت‌های محلی:** `build:ssg`، `ssr:check` (۲۳۸ JSON-LD، sitemap ۱۲۲ URL)، `verify-ssr` (Hydration،
  ناوبری SPA، RTL/LTR، بدون خطای اسکریپت)، Lighthouse موبایل ۳ اجرا/صفحه (خودرو Performance ۱.۰۰ و
  LCP ۱.۷s؛ خانه ۰.۹۹ و ۰.۹s؛ کاتالوگ ۱.۰۰ و ۰.۹s؛ CLS=۰)، `web:size`، e2e کامل ۴۱/۴۱.
- **✅ CI/Docker:** job ‏`web` فقط Build ساده + بودجهٔ حجم؛ job ‏`lighthouse` با PG + API، `build:ssg`،
  `ssr:check`، `verify-ssr`، Lighthouse خانه+خودرو و Build ایمیج وب؛ `docker/web.Dockerfile` بستهٔ
  Prerenderشده را با اعتبارسنجی `ssg-manifest.json` می‌سازد؛ nginx نگاشت Clean URL دارد.
- **◑ تأییدنشده/باز:** اجرای Workflow‏های CI/CD روی GitHub پس از push، `docker compose up`، هزینهٔ
  واقعی در بودجهٔ ADR-009، اعتبارسنجی خارجی Rich Results، دادهٔ واقعی/حقوقی و موارد خارجی قبلی.
  محدودیت‌های محتوایی شناخته‌شده: دادهٔ Prerenderشده در زمان Build ثابت است (نیازمند Build
  مجدد/Trigger). (موارد `?lang=en` و Prerender آگهی‌ها در به‌روزرسانی‌های بعدی بسته شدند.)

### به‌روزرسانی تکمیلی ADR-003 — Prerender صفحه‌های آگهی (۲۰۲۶-۱۲-۱۷)

- **✅ پیاده‌سازی:** ۲۹ صفحهٔ `/listings/:reference` هم Prerender می‌شوند (جمعاً **۶۱ صفحه / ۱۲۲ مسیر دوزبانه**، ۲۳۸
  بلوک JSON-LD: ۳ صفحهٔ ثابت + ۲×۲۹ خودرو + ۲×۲۹ آگهی، در دو زبان). Head آگهی با `buildListingSeoHead`
  (title/description/canonical/hreflang/OG/Twitter + JSON-LD `Vehicle` با `sku=reference` و
  بدون `offers`/`price`/VIN + `BreadcrumbList`)، دادهٔ سرور با `mapListing` مشترک و همگام‌سازی head
  در ناوبری SPA (`clientHead.ts`).
- **✅ Sitemap هم‌راستا:** `dist/sitemap.xml` از فهرست دقیق مسیرهای Prerender، `public/sitemap.xml`
  با `listing_id` واقعی (`lst_...`؛ باگ URL `/listings/<vehicleId>` رفع شد) و Endpoint API با منبع
  فقط‌خواندنی Commerce (`IPublicListingSitemapSource` → `CommerceListingSitemapSource`) همگی ۱۲۲ URL
  یکسان دارند؛ `CatalogVehicleSeoApiTests` به‌روزرسانی و سبز شد.
- **✅ گیت‌های محلی:** `typecheck`، `web:lint`، build ‏0/0، `build:ssg`، `ssr:check` (۱۲۲ مسیر، ۲۳۸
  JSON-LD، sitemap هم‌راستا)، `verify-ssr` (صفحات RTL/LTR دوزبانه + ناوبری SPA + سوییچ زبان؛ آگهی بدون
  fetch مجدد)، Lighthouse موبایل آگهی ۳ اجرا (Performance ۱.۰۰، A11y ۱.۰۰، SEO ۱.۰۰، LCP ۱.۷s،
  CLS ۰، ۲۶۲KB/۲۱ req)، `web:size`، e2e کامل، unit ۳۷۷/۳۷۷، architecture ۸/۸، integration
  ‏SEO ۳/۳، `lint:i18n`/`lint:forbidden`/`link-check`/`openapi:check`/`check-sql`/`check-migrations`.
- **◑ باقی‌مانده:** همان موارد خارجی قبلی (CI/CD روی GitHub، Docker/compose، هزینه/میزبانی
  ADR-009، Rich Results خارجی، دادهٔ واقعی/حقوقی)؛ محدودیت شناخته‌شده: دادهٔ Prerenderشده در زمان Build ثابت است.

## به‌روزرسانی — تحویل ایمیل تراکنشی Identity (۲۰۲۶-۱۲-۱۸)

- **✅ پیاده‌سازی:** `IEmailOutbox` دوام‌آور روی `identity.email_outbox` (migration ‏`AddEmailOutbox`؛
  بدنه با Data Protection محافظت و پس از ارسال/Dead-letter پاک می‌شود)، پردازشگر
  `EmailOutboxProcessor` با `FOR UPDATE SKIP LOCKED` + lease + backoff نمایی + dead-letter،
  `SmtpEmailSender` ‏(`System.Net.Mail` بدون بسته‌ی اضافه؛ Host خالی = `NotConfigured` بدون
  مصرف تلاش)، hosted service و health check آمادگی `identity-email`.
- **✅ جریان‌ها:** ثبت‌نام پاسخ `{ id, verificationEmailQueued }` می‌دهد (queued ≠ delivered)؛
  ‏`POST /api/v1/auth/email/resend` یکنواخت و rate-limited؛ forgot-password ایمیل بازیابی را در
  صف می‌گذارد؛ مسیر ناامن `POST /api/v1/auth/email/verify-token?userId=` حذف شد؛ مسیرهای
  توکن فقط Development پشت `Identity:ExposeDevTokens` باقی ماندند.
- **✅ UI:** `RegisterPage` صادقانه سه وضعیت (تأییدشده/در صف/صف‌نشده) را نشان می‌دهد و در حالت
  صف‌نشده «ارسال دوباره» با پیام موفقیت/خطای واقعی دارد؛ کلیدها در بلوک‌های fa/en `messages.ts`.
- **✅ پیکربندی/استقرار:** `StartupConfigurationGuard` در production نبود رله/فرستنده‌ی
  غیر `.local`/مبدأ https عمومی/پورت/جفت اعتبارنامه/اعتبارنامه بدون STARTTLS را رد می‌کند؛
  Terraform متغیرهای غیرحساس را تزریق می‌کند و رمز SMTP فقط از secret container
  `.../api/smtp-password` (خارج از state/tfvars) و در صورت تنظیم `smtp_username` خوانده می‌شود.
  `docs/operations/email-delivery.md` و به‌روزرسانی‌های `secrets-management`/`cloud-deploy` ثبت شد.
- **✅ گیت‌های اجراشده در این محیط:** `dotnet build Velora.slnx` 0 هشدار/0 خطا؛ unit
  **۴۰۴/۴۰۴** (شامل قواعد ایمیل/backoff/NotConfigured و guard)؛ architecture **۸/۸**؛
  integration ‏`TransactionalEmailApiTests` **۳/۳** و `AuthWebTests` **۲/۲** روی PostgreSQL پرتابل محلی
  (`127.0.0.1:55432`, دیتابیس `velora_test`)؛ `typecheck`/`web:lint`/`web:build`/`web:size`؛
  `lint:i18n`/`lint:forbidden`؛ `openapi:check` (baseline بازتولیدشده: ۹۸ path)؛
  ‏`terraform fmt -check -recursive` و `validate` ریشه و bootstrap (Terraform 1.17.3)؛
  `dotnet format` روی فایل‌های تغییریافته (کل solution به‌دلیل BOM قدیمی migrationهای قبلی
  همچنان خطا می‌دهد).
- **◑ تأییدنشده/باز:** اجرای runtime واقعی SMTP و Mailpit (Docker در این محیط در دسترس نبود)،
  key ring مشترک Data Protection برای چند instance در ECS (شکاف ثبت‌شده)، SPF/DKIM/DMARC و
  مدیریت bounce (خارجی)، تأیید اجرای CI پس از push، apply نشدن Terraform.

## به‌روزرسانی — تحویل فرانت‌اند، برند، تم و کامپوننت‌ها (۲۰۲۶-۱۲-۲۱)

- **✅ پیاده‌سازی‌شده و مستندشده (فرانت‌اند):**
  - **تم و شخصی‌سازی:** کاتالوگ ۲۳ تم در `themes.ts`/`styles.css`/`theme-init.js`/`messages.ts`؛
    شدت نور `soft`/`balanced`/`cinematic` با کوکی `velora_light`؛ تم خودکار روز/شب
    (`hour >= 7 && hour < 19 ? solar : sapphire`) و خروج از حالت خودکار با انتخاب دستی؛ پیش‌نمایش
    زنده در `ThemeSwitcher`؛ `CurrencySwitcher`/`MoneyText` برای تبدیل نمایشی تقریبی (`~`) با
    ثابت‌های `USD 1`, `EUR 0.92`, `AED 3.6725` که مبلغ منبع/تسویه را تغییر نمی‌دهد.
  - **برند:** کانسپت‌های برداری D (`Aperture V`) و E (`Velocity V`) در `docs/brand/concepts/`؛
    تولید آیکن‌های `icon-192.png`، `icon-512.png`، `maskable-512.png`، `apple-touch-icon.png` و
    `og-image.png` با اسکریپت بازتولید `pnpm web:brand`؛ `manifest.webmanifest`،
    `velora-watermark.svg`، متادیتای Shell/SEO و کتاب برند
    [`docs/brand/brand-book.md`](../brand/brand-book.md) به‌همراه به‌روزرسانی
    `docs/brand/{logo,themes,design-tokens,components}.md` و `docs/README.md`.
  - **کامپوننت‌ها:** `VehicleGalleryPro`، `MoneyText`/`PriceTag`، `ProvenanceBadge`،
    `CompareDock`، `StepProgress`، `UploadDropzone`، `CurrencySwitcher`، `DataGrid`،
    `KpiCard`/`Sparkline`، `StepUpDialog` (فقط تأیید UI؛ MFA/step-up سمت سرور وجود ندارد)،
    `NotificationCenter`، `CommandPalette`/`SiteCommandPalette` و `PreferencePanel`؛ اتصال به
    `Header`، `SiteLayout`، `VehicleDetailPage`، `AdminConsolePage`، `SalesPage`، صفحات سبد/آگهی/
    سفارش/کشف با حفظ سلکتورهای E2E موجود. `CompareTray.tsx` و `NotificationBell.tsx` رابط قبلی
    را re-export می‌کنند. هیچ Web Storage یا متن hardcoded خارج از `messages.ts` اضافه نشد.
  - **گیت کیفیت رنگ خام:** اسکن hex/rgb/hsl در `components/ui/*.tsx` به `tools/quality/lib/theme.test.mjs`
    اضافه شد؛ این یک تست کیفیت است، نه بسته/قانون Stylelint.
- **✅ گیت‌های اجراشده در این محیط (۲۰۲۶-۱۲-۲۱):**
  - Playwright کامل در حالت **API واقعی** (`VITE_ENABLE_MOCKS=false`) روی PostgreSQL پرتابل
    **17.12** در `127.0.0.1:55432`: **۵۳ / ۵۳ PASSED، ۰ Failed** (شامل جریان‌های واقعی
    auth/register/login/logout، notifications، sales purchase request، admin/crm authorization،
    listing/gallery، theme/preferences، compare، command palette و i18n/RTL/LTR).
  - `pnpm quality:test`: **۲۱/۲۱ PASSED** (شامل برند، برابری/کنتراست ۲۳ تم، تم خودکار، شدت نور،
    raw-color guard، هدرهای امنیتی/مستندات).
  - `typecheck`، `web:lint`، `web:build`، `web:size` (در بودجه)، `lint:i18n`، `lint:forbidden` و
    `link-check` سبز.
  - **runtime محلی:** `/health/live` = `200 Healthy`؛ `/health/ready` = `200` با وضعیت
    **`Degraded`** فقط برای `identity-email` (`deadLettered: 1`، `pending: 0`) چون SMTP/Mailpit
    در این محیط در دسترس نیست. این وضعیت به‌عنوان تحویل ایمیل واقعی تفسیر نمی‌شود.
- **◑ پیاده‌سازی‌نشده یا تأییدنشده در این tranche:**
  - Storybook/Histoire نصب و اجرا نشده؛ Visual Regression تصویری مبتنی بر baseline screenshot
    اضافه نشده (تست‌های Playwright رفتاری‌اند)؛ بسته/قانون Stylelint اضافه نشده؛ Service Worker
    و کش offline وجود ندارد (فقط manifest/آیکن‌ها)؛ رفتار `@view-transition` در مرورگر واقعی
    بصری تأیید نشده؛ قالب رسمی PDF/مهر و تأیید چاپی وجود ندارد.
  - suiteهای backend (unit/architecture/integration/OpenAPI/prerender SSR) در این نوبت دوباره
    اجرا نشدند؛ آخرین اجرای مستند CI روی `c5f12d2` (۲۰۲۶-۱۲-۱۲) است و CI روی HEAD فعلی تأیید
    نشده. `dotnet format` کل solution همچنان به‌دلیل BOM/CRLF قدیمی migrationهای Catalog خطا
    می‌دهد (بی‌ربط به این tranche).
- **⛔ موارد باز G1/G0 و پس از آن (بدون تغییر):**
  - G0 همچنان باز است (Legal Gate، PSP/Escrow، دادهٔ واقعی/عکاسی و مجوز، تأیید نهایی تیم/KPI).
  - از G1: `docker compose up` کامل، Secret Manager/IaC apply، PITR/WAL archiving، ZAP روی
    staging، runtime Redis/MinIO/Mailpit/Hangfire، SMTP واقعی/Mailpit و key ring مشترک Data
    Protection برای چند instance، اجرای CI روی HEAD فعلی.
  - G2/G3/G4/G5 برقرار نشده‌اند؛ Reporting، Passkey/OIDC، privacy HTTP endpoints، FX/tax/Cost
    Estimator، PSP/webhook/reconciliation، staging/Soft Launch/KPI و PenTest/Legal انجام یا
    تأیید نشده‌اند. این tranche فقط بخش فرانت‌اند انتخاب‌شده را تحویل می‌دهد و ادعای بستن
    هیچ Gate یا قابلیت backend/cloud را ندارد.

## به‌روزرسانی — دور کیفیت فرانت‌اند/UI (۲۰۲۶-۱۲-۲۱)

- **✅ پیاده‌سازی‌شده و اجراشده در این محیط:**
  - **Storybook 11 با Vite:** `.storybook/main.ts` و `.storybook/preview.tsx` با دکوراتور
    `MemoryRouter` + `I18nProvider`، نوار ابزار تم/زبان، افزونه‌های `addon-a11y` و
    `addon-docs`؛ استوری‌های `StyleGuidePage.stories.tsx` و
    `components/ui/Primitives.stories.tsx`؛ `build-storybook` موفق.
  - **Stylelint + قانون رنگ خام:** `stylelint.config.mjs` و پلاگین
    `stylelint.velora-no-raw-colors.mjs`؛ همهٔ ۷۱ خط رنگ خام غیرتوکنی `styles.css` به توکن
    (`--paper-*`, `--mask-ink`, `--wheel-*`, `--overlay-*`, `--ink-black`) مهاجرت کرد؛
    `lint:css` سبز.
  - **Visual Regression با Playwright:** ۹ مسیر (خانه fa/en، کاتالوگ fa/en، جزئیات خودرو،
    جزئیات آگهی، درباره، Style Guide، سبد خرید) با دادهٔ mock، تم `obsidian`،
    `reducedMotion: reduce` و بیس‌لاین‌های `*-chromium-win32.png`.
  - **axe-core:** صفر نقض serious/critical روی ۶ مسیر (خانه، کاتالوگ، جزئیات خودرو، درباره،
    Style Guide، سبد خرید) و همهٔ استوری‌های Storybook. نقض‌های واقعی رفع‌شده: `aria-label`
    روی لینک نشان برند، `aria-label` روی خلاصهٔ ThemeSwitcher، و کنتراست عنوان
    `.brochure-paper-title` (سلکتور خاص‌تر برای رنگ چاپی).
  - **View Transitions:** `src/navigation/viewTransition.ts` و `preloadRoute.ts`؛
    `canUseViewTransitions()` نیازمند وجود API و نبود reduced motion است؛
    `navigateWithViewTransition()` چانک مقصد را preload و به‌روزرسانی روتر را داخل
    `document.startViewTransition()` با `flushSync` انجام می‌دهد؛ اتصال به `LocalizedLink`،
    `useLocalizedNavigate` و تغییر زبان؛ `BrowserRouter useTransitions={false}`؛ CSS
    `::view-transition-*` با غیرفعال‌سازی در reduced motion.
  - **PWA/آفلاین:** `scripts/build-service-worker.mjs` → `dist/sw.js` با نسخهٔ hash؛ پیش‌کش
    فقط پوسته و assetهای هش‌دار؛ ناوبری network-first با fallback به کش مسیر → `index.html`
    → `offline.html`؛ حذف کش‌های قدیمی در activate؛ ثبت فقط در production و secure context؛
    **هیچ `/api/*` یا دادهٔ کاربر کش نمی‌شود** و `mockServiceWorker.js` پیش‌کش نمی‌شود.
  - **CI:** جاب `web` با `lint:css` و جاب جدید `web-quality` (axe مسیرها + View Transitions،
    Storybook a11y، PWA) به‌روزرسانی شد (اجرای واقعی روی GitHub تأییدنشده).
  - **مستندات:** `docs/engineering/frontend-quality.md` و به‌روزرسانی
    `docs/brand/{brand-book,components,design-tokens}.md`، `docs/security/quality-gates.md`،
    `docs/roadmap/development-plan.md` و `docs/README.md`.
- **✅ گیت‌های اجراشده در این محیط (۲۰۲۶-۱۲-۲۱):**
  - `pnpm --dir src/Clients/web run test:quality` — **۱۸/۱۸ PASSED** (۹ visual، ۶ axe،
    ۳ View Transitions).
  - `pnpm --dir src/Clients/web run test:storybook` — **۱/۱ PASSED**.
  - `pnpm --dir src/Clients/web run test:pwa` — **۳/۳ PASSED**.
  - `pnpm run quality:test` — **۲۹/۲۹ PASSED** (شامل ۸ تست جدید frontend/pwa).
  - `typecheck`، `lint`، `lint:css`، `build` (خروجی `dist/sw.js`)، `build-storybook`،
    `web:size`، `lint:i18n`، `lint:forbidden` و `link-check` سبز.
- **◑ تأییدنشده/محدود در این دور:**
  - Visual Regression فقط روی Windows (Chromium) بیس‌لاین دارد و در CI لینوکس اجرا نمی‌شود.
  - اجرای واقعی روی Firefox/Safari، دستگاه موبایل واقعی، صفحه‌خوان و PWA روی HTTPS/دامنهٔ
    production انجام نشده است.
  - CI روی GitHub برای HEAD فعلی اجرا نشده؛ `build:ssg` در این دور دوباره اجرا نشد.
  - محدودیت‌های باز G0/G1 و backend/cloud بدون تغییر است.

## به‌روزرسانی — قالب ایمیل و راهنمای برند (۲۰۲۶-۱۲-۲۱)

- **✅ پیاده‌سازی‌شده و اجراشده در این محیط:**
  - **قالب HTML ایمیل تراکنشی:** `EmailTemplates.Verification`/`PasswordReset` با هدر
    `email-header.png` (۱۲۰۰×۳۰۰، نمایش ۶۰۰×۱۵۰) از `PublicBaseUrl` مطلق، preheader پنهان،
    جدول‌های `role="presentation"` و استایل درون‌خطی، بخش فارسی RTL و انگلیسی LTR، پالت ثابت
    برند با کنتراست AA، meta `color-scheme: dark`، کدگذاری HTML لینک و fallback واردمارک متنی؛
    `IdentityEmailNotifier` نشانی `PublicBaseUrl` را به قالب می‌دهد.
  - **تست واحد:** `dotnet test tests/Velora.UnitTests --filter EmailDeliveryTests` — **۹/۹** سبز.
  - **راهنمای کاربرد برند:** `docs/brand/usage-guide.md` با جدول کانال‌ها، قواعد اندازه/فضای
    امن، نبایدها، بخش ایمیل، محدودیت‌ها و چک‌لیست؛ از `docs/README.md`، `logo.md`،
    `brand-book.md`، `design-tokens.md` و `components.md` لینک شده است.
  - **Brand Playground:** گالری پنج دارایی برداری + پیش‌نمایش `email-header.png` + خلاصهٔ کاربرد
    محصول/چاپ/ایمیل؛ `e2e/ui-components.spec.ts` و `e2e/theme.spec.ts` بارگذاری واقعی هر شش
    تصویر و ابعاد هدر را بررسی می‌کنند؛ `tools/quality/lib/brand.test.mjs` قالب ایمیل، گالری و
    راهنما را گارد می‌کند.
  - **اجراهای محلی:** `quality:test`، `dotnet test` (EmailDeliveryTests)، `typecheck`، `lint`،
    `lint:css`، `lint:i18n`، `lint:forbidden`، `link-check`، `test:quality` و e2e هدفمند روی
    mock محلی (جزئیات در گزارش همین دور ثبت شده است).
- **◑ تأییدنشده/محدود:**
  - ارسال واقعی SMTP/Mailpit و رندر دستی قالب در Gmail/Outlook/Apple Mail اجرا/تأیید نشده است.
  - حداقل‌های چاپی پیشنهاد عملیاتی‌اند و تأیید چاپخانه/قالب چاپی رسمی وجود ندارد.
  - CI روی HEAD فعلی، مرورگرهای غیر Chromium و محدودیت‌های باز G0/G1/backend/cloud بدون تغییر
    باز هستند.

## به‌روزرسانی — تم، استودیوی تم و خانوادهٔ برند (۲۰۲۶-۱۲-۲۱)

- **✅ پیاده‌سازی‌شده و اجراشده در این محیط:**
  - **۳۵ تم:** ۲۳ تم قبلی بدون تغییر + ۱۲ تم جدید (۱۰ تیره + ۲ روشن `pearl-daylight` و
    `ivory-sand`) با توکن کامل معنایی، `color-scheme` مناسب و کنتراست AA.
  - **کنترل‌های ظاهری:** جلای سطح (`velora_finish`)، سرعت هاله (`velora_halo`)، زاویهٔ بازتاب
    (`velora_angle`) و تم خودکار سیستم (`velora_auto_theme=system`؛ روشن → `pearl-daylight`،
    تیره → `obsidian`)؛ اعمال پیش از رنگ‌آمیزی در `public/theme-init.js` و هم‌گام با
    `themes.ts`/`themeStore.ts`.
  - **Theme Studio:** `/styleguide` — مقایسهٔ A/B، سنجش زندهٔ WCAG AA/AAA، کلیدهای Reduce
    Effects/High Contrast، لینک `?a=&b=` و کپی توکن‌های CSS.
  - **برند:** `BrandRibbon`، `BrandLockup` (افقی/عمودی/تک‌رنگ)، Brand Playground و دارایی‌های
    تطبیقی/لاک‌آپ/مونوگرام/هدر ایمیل؛ Aurelia V به‌عنوان نشان اصلی ثبت شد.
  - **گیت‌ها:** `quality:test` ۳۴/۳۴، `typecheck`، `lint`، `lint:css`، `build`،
    `build-storybook`، `web:size`، `lint:i18n`، `lint:forbidden`، `link-check` و `test:pwa` سبز؛
    `e2e/theme.spec.ts` و `e2e/ui-components.spec.ts` به‌روزرسانی و روی mock محلی اجرا شدند.
- **◑ تأییدنشده/محدود:**
  - بیس‌لاین‌های تصویری فقط Windows/Chromium است.
  - اجرای کامل E2E با API واقعی، CI روی HEAD فعلی، مرورگرهای غیر Chromium و سنجش دستی WCAG
    (فوکوس/صفحه‌خوان/حرکت) تأیید نشده است.
  - اتصال `email-header.png` به SMTP/قالب ایمیل واقعی و همهٔ موارد باز G0/G1 (Docker، IaC/Secret
    Manager، PITR، Redis/MinIO/Mailpit/Hangfire، ZAP روی staging، PSP/حقوقی/KPI) بدون تغییر باز
    هستند.

## به‌روزرسانی — تثبیت بصری تم‌های روشن (۲۰۲۶-۱۲-۲۱)

- **✅ پیاده‌سازی‌شده و اجراشده در این محیط:**
  - **بیس‌لاین تصویری تم‌های روشن:** ۱۰ بیس‌لاین جدید (`pearl-daylight` و `ivory-sand` روی
    `home-fa`، `catalog-en`، `vehicle-detail`، `styleguide`، `cart`)؛ مجموع ۱۹ بیس‌لاین Windows.
  - **axe روی تم‌های روشن:** هر دو تم روی هر شش مسیر `route-a11y` بررسی شدند (مجموع ۱۸ تست).
    نقض واقعی `color-contrast` در فوتر (`--footer-text` تیره روی `--brand-900`، نسبت ۲٫۲۴:۱)
    با اصلاح `--footer-text` به `#c8ced8`/`#d6c8b4` رفع شد.
  - **ممیزی کنتراست مرورگری:** `quality-tests/contrast.spec.ts` مقادیر `getComputedStyle` را
    برای ۳۵ تم می‌سنجد (۶ جفت معنایی + توقف‌های CTA ≥ ۴٫۵:۱، `color-scheme: light` برای
    تم‌های روشن).
  - **تثبیت تست:** `applyFixedTheme` هر شش کوکی مؤثر بر ظاهر را صریح ست می‌کند؛ CI جاب
    `web-quality` تست `contrast` را هم اجرا می‌کند؛ گارد ایستا وجود ۱۰ بیس‌لاین روشن، پوشش
    axe/کنتراست و جفت فوتر را تضمین می‌کند.
  - **گیت‌ها:** `test:quality` **۴۲/۴۲**، `quality:test` **۳۵/۳۵**، `typecheck`، `lint`،
    `lint:css`، `lint:i18n`، `lint:forbidden` و `link-check` سبز.
- **◑ تأییدنشده/محدود:**
  - بیس‌لاین‌ها فقط Windows/Chromium هستند و در CI لینوکس اجرا نمی‌شوند؛ CI روی HEAD فعلی،
    مرورگرهای غیر Chromium و سنجش دستی WCAG تأییدنشده است.
  - محدودیت‌های باز G0/G1 و backend/cloud بدون تغییر است.

## به‌روزرسانی — سیستم چاپ اسناد و کیت چاپ برند (۲۰۲۶-۱۲-۲۲)

- **✅ پیاده‌سازی‌شده و اجراشده در این محیط:**
  - **هدف چاپ و جداسازی:** `printDocument(sheet)` در `src/Clients/web/src/print/printDocument.ts`
    صفت `data-print-target` را تنظیم و پس از `afterprint` پاک می‌کند؛ برگه‌های `.print-sheet`
    بروشور (`data-print-sheet="brochure"`، `data-print-default`)، گزارش بازرسی (`inspection`، با
    `shareUrl`) و سربرگ A4 در Brand Playground (`brand-sheet`، `data-print-default`) فقط برگهٔ
    هدف را چاپ می‌کنند و صفحه‌های بدون برگه دست‌نخورده می‌مانند.
  - **CSS چاپ تجمیع‌شده:** `@page { size: A4; margin: 14mm 12mm 16mm; }`، یک بلوک
    `@media print`، پالت کاغذ روشن مستقل از تم (`--paper-*`، `--print-paper` از جمله رنگ‌های
    معنایی AA-safe)، جداسازی شاخه‌های غیرمرتبط DOM، بازنشانی ظرف‌های والد، حذف ترنزیشن/انیمیشن،
    `content-visibility: visible`، `print-color-adjust: exact` و قواعد صفحه‌بندی.
  - **سربرگ/واترمارک/فوتر:** `logo-mono.svg` در سربرگ چاپی، `velora-watermark.svg` با شفافیت کم
    و فوتر با یادداشت منشأ/مرجع و `shareUrl` (فقط در چاپ ظاهر می‌شوند).
  - **کیت چاپ Brand Playground:** کارت `[data-brand-print-kit]` با پیش‌نمایش A4 و دکمهٔ چاپ در
    `/styleguide`.
  - **تست و مستندات:** `quality-tests/print.spec.ts` ۳/۳، `tools/quality/lib/print.test.mjs`
    ۳/۳، `quality:test` **۳۹/۳۹**، `test:quality` **۴۵/۴۵** (۱۹ visual، ۱۸ axe، ۲ contrast،
    ۳ View Transitions، ۳ print)، e2e هدفمند بروشور/بازرسی/تم روی mock محلی؛ مستند جدید
    `docs/brand/print.md` و به‌روزرسانی `usage-guide.md`، `logo.md`، `brand-book.md`،
    `design-tokens.md`، `components.md`، `docs/engineering/frontend-quality.md` و CI
    (`web-quality` شامل فیلتر `print`).
  - **بازبینی PDF محلی:** خروجی سه سند با `page.pdf` (`preferCSSPageSize`, `printBackground`)
    تولید و با رندر MuPDF بررسی شد؛ هر سه یک‌صفحه A4 و متن‌ها داخل حاشیهٔ ۱۲mm بودند (بررسی
    دستی، نه تست خودکار).
- **◑ تأییدنشده/محدود:**
  - خروجی چاپ فقط از پنجرهٔ چاپ مرورگر/`Save as PDF` است؛ تولید PDF سمت سرور، امضای دیجیتال/
    PDF-A، CMYK/ICC/bleed/crop mark و تأیید چاپخانه وجود ندارد.
  - رفتار چاپ Firefox/Safari و چاپگر واقعی تأییدنشده؛ بیس‌لاین‌های تصویری فقط Windows/Chromium
    هستند و CI روی HEAD فعلی و سایر محدودیت‌های باز G0/G1/backend/cloud بدون تغییر باز است.

## به‌روزرسانی — کیت چاپ نمایشگاهی (۲۰۲۶-۱۲-۲۳)

- **✅ پیاده‌سازی‌شده و اجراشده در این محیط:**
  - **برگه‌های نمایشگاهی:** `VehicleLabelSheet` (برچسب QR خودرو A5 با دادهٔ واقعی صفحهٔ خودرو)،
    `BusinessCardSheet` (کارت ویزیت ۸۵×۴۸mm با فیلدهای خالی) و `EnvelopeSheet` (پاکت‌نامه/سربرگ
    A4 با فیلدهای خالی) در `components/print/`؛ هدف‌های `vehicle-label`، `business-card` و
    `envelope` در `printDocument.ts`؛ اتصال برچسب به `VehicleDetailPage` و سه نمونهٔ کیت
    نمایشگاهی به Brand Playground در `/styleguide` (`[data-brand-exhibition-kit]`).
  - **QR واقعی بدون سرویس خارجی:** `QrCode.tsx` با `qrcode-generator@2.0.4` (MIT، وابستگی
    runtime) ماتریس را به SVG درون‌خطی با `role="img"` و `aria-label` رندر می‌کند؛ بدون شبکه،
    `innerHTML` یا `dangerouslySetInnerHTML`؛ مقدار QR همان `shareUrl` متعارف خودرو است.
  - **صفحه‌های نام‌دار:** `@page label` (A5، حاشیهٔ ۱۰mm) و `@page card` (۸۵×۴۸mm، حاشیهٔ صفر)
    با انتساب نام صفحه به ریشهٔ `html[data-print-target]`؛ این کار صفحه‌های A4 خالی پیش/پس از
    برگه را که در Chromium با نام‌گذاری فقط روی برگه ایجاد می‌شد رفع کرد. کارت/پاکت‌نامه
    فیلدهای خالی دارند و اطلاعات تماس/نشانی ساختگی ندارند.
  - **تست و مستندات:** `quality-tests/print.spec.ts` **۵/۵**، `quality:test` **۳۹/۳۹**،
    `test:quality` **۴۷/۴۷** (۱۹ visual، ۱۸ axe، ۲ contrast، ۳ View Transitions، ۵ print)،
    `typecheck`، `lint`، `lint:css`، `build`، `lint:i18n`، `lint:forbidden`، `link-check` و
    `e2e/theme.spec.ts` **۱۱/۱۱** روی mock محلی؛ خروجی PDF سه برگهٔ جدید با `page.pdf`/MuPDF
    بازبینی شد (برچسب A5 ۱۴۸٫۲×۲۰۹٫۹mm، کارت ۸۵×۴۸mm، پاکت‌نامه A4 ۲۰۹٫۹×۲۹۷mm) و QR برچسب
    خودرو و نمونهٔ نمایشگاهی با `zxing-cpp` از رندر PDF خوانده شد (بررسی دستی، نه تست خودکار).
    مستندات `docs/brand/{print,usage-guide,components,logo,brand-book}.md`،
    `docs/engineering/frontend-quality.md`، `docs/roadmap/development-plan.md` و `docs/README.md`
    به‌روزرسانی شدند.
- **◑ تأییدنشده/محدود:**
  - پشتیبانی صفحه‌های نام‌دار در Firefox/Safari، چاپگر واقعی و اسکن فیزیکی QR تأییدنشده است.
  - آماده‌سازی چاپخانه‌ای (CMYK/ICC/bleed/crop mark)، تولید PDF سمت سرور و امضای دیجیتال/PDF-A
    وجود ندارد؛ حداقل‌های چاپی نیازمند تأیید چاپخانه‌اند.
  - بیس‌لاین‌های تصویری فقط Windows/Chromium هستند؛ CI روی HEAD فعلی و سایر محدودیت‌های باز
    G0/G1/backend/cloud بدون تغییر باز است (Docker compose، Secret/IaC apply، PITR، ZAP روی
    staging، runtime Redis/MinIO/Mailpit/Hangfire، SMTP واقعی/key ring، PSP/حقوقی/داده/عکاسی/KPI).

## به‌روزرسانی تکمیلی — رفع بدهی‌های فرانت‌اند و پوستهٔ دوزبانه (۲۰۲۶-۱۲-۲۳)

> این به‌روزرسانی هیچ‌یک از اقلام ⛔/◑ G1 را نمی‌بندد و وضعیت G0/G1/G2/G3/G4/G5 را تغییر
> نمی‌دهد؛ فقط پیشرفت لایهٔ وب را ثبت می‌کند.

- **✅ پیاده‌سازی و تأیید محلی (فرانت‌اند):**
  - اسکیپ‌لینک `SkipLink` در `SiteLayout`/`AuthLayout` با هدف `#main-content` روی همهٔ ۳۳
    `<main>`؛ نشانگر `data-hydrated="true"` در `AuthLayout`.
  - بومی‌سازی `NotFound`، `ErrorBoundary` و `public/offline.html` (دوزبانهٔ RTL/LTR، بدون
    اسکریپت درون‌خطی) و افزودن `formatDate`/`formatDateTime` مبتنی بر
    `Intl.DateTimeFormat('fa-IR'|'en-US')`؛ انتقال همهٔ تاریخ‌های بدون زبان به آن‌ها.
  - جایگزینی `window.prompt` در `SalesPage` با `TextPromptDialog` دسترس‌پذیر؛ حذف کامل
    `window.prompt` و `toLocale*` بدون زبان از `src`.
  - گسترش Storybook به ۹ فایل/۲۰ استوری (با استخراج `DefaultErrorFallback` و استوری‌های
    NotFound، ErrorFallback، PreferencePanel، FieldsAndPickers، LanguageSwitch و ThemeStudio)،
    axe مسیرها به ۲۲ مسیر × ۳ تم (۶۶ تست)، افزودن `e2e/a11y.spec.ts` (۴ تست شامل اسکیپ‌لینک
    `AuthLayout` و تنظیم `lang`/`dir` پیش از هیدریشن) و گاردهای ایستای جدید در
    `tools/quality/lib/frontend.test.mjs`.
  - دوزبانه‌شدن پوستهٔ ایستای `index.html` (عنوان/توضیحات/OG/noscript) و
    `manifest.webmanifest` (نام/توضیحات دوزبانه، `lang`/`dir`/`id`)؛ تنظیم `lang`/`dir`
    پیش از رنگ‌آمیزی برای مسیرهای `/en` در `public/theme-init.js` (هم‌راستا با
    `I18nProvider`)؛ مسیرهای prerenderشده همچنان head یک‌زبانهٔ خود را از `seo.ts` می‌گیرند.
  - افزودن جاب `e2e` به `.github/workflows/ci.yml` (PostgreSQL 17، بوت API، Chromium،
    `test:e2e` با `VITE_ENABLE_MOCKS=false`، آپلود artifact).
- **✅ اجراهای محلی این محیط:** `quality:test` **۴۴/۴۴**، `test:quality` **۹۵/۹۵** (۱۹ visual
  با بیس‌لاین‌های بدون تغییر، ۶۶ axe، ۲ contrast، ۳ View Transitions، ۵ print)،
  `test:storybook` **۱/۱** (۲۰ استوری)، `test:pwa` **۳/۳**، E2E کامل روی API محلی +
  PostgreSQL پرتابل ۱۷.۱۲ **۶۲/۶۲**، `typecheck`، `lint`، `lint:css`، `build`، `web:size`،
  `lint:i18n`، `lint:forbidden` و `link-check` سبز. `build:ssg` روی API محلی با
  `Seo__BaseUrl=https://velora.example` **۱۲۲ مسیر** را prerender کرد، `ssr:check` سبز بود
  (۱۲۲ URL، ۲۳۸ بلوک JSON-LD) و `verify-ssr.mjs` روی `preview:ssg` نتیجهٔ `verify-ssr: OK`
  داد (اجرای محلی؛ خروجی‌های بازتولیدشدهٔ `docs/poc/results` به حالت قبل برگردانده شد).
- **◑ تأییدنشده/محدود:** جاب جدید `e2e` هنوز روی GitHub اجرا نشده و CI روی HEAD فعلی
  تأییدنشده است؛ بیس‌لاین‌ها فقط Windows/Chromium؛ بدون JavaScript، سند ایستای `index.html`
  برای مسیرهای `/en` همچنان `fa`/`rtl` است (صفحه‌های prerenderشده مستثنا هستند)؛ بازبینی
  دستی صفحه‌خوان/کیبورد و Firefox/Safari انجام نشده؛ همهٔ اقلام باز G0/G1 (از جمله
  Docker compose، Secret/IaC apply، PITR، ZAP روی staging، runtime Redis/MinIO/Mailpit/Hangfire،
  SMTP/key ring، PSP/حقوقی/داده/عکاسی/KPI) بدون تغییر باقی است.

## به‌روزرسانی تکمیلی — بک‌اند و اجرای محلی: Mailpit پرتابل و key ring مشترک Data Protection (۲۰۲۶-۱۲-۲۳)

> این به‌روزرسانی فقط بخش محلی/کدی بک‌اند را ثبت می‌کند. هیچ‌یک از اقلام ⛔ G1 (Docker compose،
> Secret/IaC apply، PITR، ZAP روی staging، runtime Redis/MinIO/Hangfire، SMTP بیرونی/کلید ابری)
> بسته نمی‌شود و وضعیت G0–G5 تغییر نمی‌کند.

- **✅ پیاده‌سازی و تأیید محلی:**
  - **key ring قابل‌پیکربندی:** `IdentityDataProtection` مسیر `DataProtection:KeysPath` (پیش‌فرض
    توسعه: `<AppContext.BaseDirectory>/dp-keys`) و `DataProtection:ApplicationName` (خالی =
    discriminator پیش‌فرض framework/content root برای حفظ خوانایی payloadهای محلی قدیمی) را
    می‌خواند. `AddIdentityModule` از همین extension استفاده می‌کند.
  - **guard تولیدی:** `StartupConfigurationGuard` حالا `DataProtection:KeysPath` مطلق و
    `DataProtection:ApplicationName` غیرخالی را در محیط غیر Development الزامی می‌کند؛ تست‌های
    واحد موارد missing/relative/missing-name را پوشش می‌دهند. `ProductionValues()` به‌روز شد.
  - **compose محلی:** `compose.yaml` یک volume نام‌دار `dpkeys` را در `/var/velora/dp-keys`
    mount و `DataProtection__KeysPath`/`DataProtection__ApplicationName=Velora` را ست می‌کند
    (اجرای واقعی compose هنوز به‌دلیل نبود Docker/WSL تأیید نشده).
  - **Mailpit پرتابل بدون Docker:** `tools/dev/setup-native-mailpit.ps1` (دانلود v1.35.1،
    بررسی SHA-256 pinشده: `9d2c3cff…d708d27`؛ release فایل `checksums.txt` ندارد و digest از
    خود asset دانلودشده محاسبه و pin شد، استخراج `F:\mailpit`) و
    `tools/dev/mailpit.ps1` (`start`/`stop`/`status`/`log`، فقط `127.0.0.1:1025` و
    `127.0.0.1:8025`)؛ اسکریپت‌های `pnpm mailpit:*` در `package.json` و گزینهٔ `-WithMailpit`
    در `tools/dev/up.ps1` که `DataProtection__KeysPath=artifacts\dev\dp-keys` (git-ignored) را
    هم ست می‌کند.
  - **اثبات واقعی outbox→SMTP:** API محلی (Release، Development) ثبت‌نام کرد؛ ردیف
    `identity.email_outbox` با `attempts=0` و بدون `last_error` به `sent` رسید و Mailpit پیام
    را با لینک `/verify-email?token=…` (در متن و HTML؛ توکن در گزارش redact شد) دریافت کرد.
    در آزمون دوم، ردیف با `Email__Delivery__Enabled=false` در حالت `pending` صف شد، API متوقف و
    با همان مسیر key ring دوباره اجرا شد و process دوم ردیف را رمزگشایی و ارسال کرد (`sent`،
    Mailpit total=2) — یعنی key ring پایدار بین processها کار می‌کند.
  - **مستندات:** `docs/operations/email-delivery.md`،
    `docs/operations/runbooks/local-postgres-native.md`،
    `docs/operations/runbooks/cloud-deploy.md`، `docs/security/secrets-management.md`،
    `docs/engineering/tech-debt.md` و همین بخش.
  - **اصلاح دو تست integration هم‌راستا با قرارداد فعلی:** `HostAllowlistPipelineTests` در محیط
    Production تنظیمات جدید guard (SMTP/PublicBaseUrl و `DataProtection:KeysPath`/`ApplicationName`)
    را تزریق می‌کند؛ در `CatalogVehicleImportApiTests` تغییر فیلدهای CSV از DB خوانده می‌شود و
    خواندن عمومی پس از اتصال کاور بررسی می‌شود (apply ایمپورت CSV فهرست media را با snapshot
    خالی جایگزین می‌کند و طبق ADR-027 خواندن عمومی کاور می‌خواهد).
  - **گیت‌های اجراشده:** build ‏Release بدون هشدار/خطا؛ unit tests **۴۱۳/۴۱۳** (شامل
    `IdentityDataProtectionTests` و تست‌های جدید guard)؛ architecture tests **۸/۸**؛ integration
    tests روی PostgreSQL پرتابل محلی (`127.0.0.1:55432`, `velora_test`) **۱۱۳/۱۱۳** (بدون
    skip، ۱۹m31s)؛ `pnpm lint:forbidden`، `pnpm lint:i18n` و `pnpm link-check` سبز.
- **◑ تأییدنشده/محدود/باز:**
  - **Redis/MinIO/Hangfire:** (وضعیت این بخش در دورهای «آماده‌سازی runtime» و «آداپتور Hangfire
    برای Outbox» پایین به‌روز شد: آداپتورهای Redis cart، S3 media و Hangfire outbox اضافه شدند؛
    runtime واقعی compose و ابری همچنان تأیید نشده است.)
    در آن مقطع کد اپ adapter/مصرف‌کننده‌ای برای آن‌ها نداشت (سبد in-process،
    رسانه local، outbox خودنوشته روی PostgreSQL)؛ runtime آن‌ها با اپ قابل تأیید
    معنادار نبود و Docker/WSL هم در این محیط در دسترس نبود. compose فقط سرویس‌های آن‌ها را
    تعریف می‌کرد.
  - **key ring ابری/چند instance:** در این دور Terraform نه storage مشترک (EFS/KMS) را provision
    می‌کرد و نه `DataProtection__KeysPath`/`DataProtection__ApplicationName` را تزریق می‌کرد؛
    این شکاف در بخش پایانی «Terraform Data Protection key ring (۲۰۲۶-۱۲-۲۳)» در کد پوشش داده شد،
    اما apply و آزمون runtime ابری هنوز باز است. volume محلی compose جایگزین storage مشترک ECS نیست.
  - **SMTP بیرونی:** relay واقعی، SPF/DKIM/DMARC، مدیریت bounce و رندر دستی Gmail/Outlook/Apple
    Mail تأیید نشده است.
  - CI روی HEAD فعلی (از جمله جاب `e2e`) هنوز اجرا نشده؛ سایر اقلام باز G0/G1 بدون تغییر
    باقی است.

## به‌روزرسانی تکمیلی — زیرساخت: Terraform Data Protection key ring (۲۰۲۶-۱۲-۲۳)

> این به‌روزرسانی فقط لایه‌ی IaC را ثبت می‌کند. هیچ‌یک از اقلام ⛔ G1 (از جمله apply ابری،
> Secret/IaC apply، Docker compose، PITR، ZAP روی staging، runtime Redis/MinIO/Hangfire،
> SMTP بیرونی) بسته نمی‌شود و وضعیت G0–G5 تغییر نمی‌کند.

- **✅ پیاده‌سازی و بررسی محلی (بدون credential/apply):**
  - **EFS/KMS مشترک:** `infra/terraform/data_protection.tf` یک EFS اختصاصی با رمزنگاری at-rest
    توسط KMS CMK (rotation فعال، پنجره‌ی حذف ۷–۳۰ روز، سیاست کلید محدود به سرویس EFS با
    `kms:ViaService` و `kms:CallerAccount`)، `throughput_mode=elastic`، mount target در
    سابنت‌های `private-data` هر AZ، SG با NFS/2049 فقط از SG تسک‌های ECS، سیاست file system برای
    deny اتصال بدون TLS، backup خودکار EFS و access point با UID/GID `1654` و ریشه‌ی `/dp-keys`
    با مجوز `0700` تعریف می‌کند.
  - **اتصال ECS و تزریق متغیرها:** task definition API حجم `dp-keys` را با
    `transit_encryption=ENABLED` و `authorization_config.iam=ENABLED` در
    `/var/velora/dp-keys` mount می‌کند؛ task role فقط `elasticfilesystem:ClientMount` و
    `ClientWrite` روی همان file system/access point را دارد؛ `DataProtection__KeysPath` و
    `DataProtection__ApplicationName` از متغیرهای غیرحساس
    `data_protection_keys_path`/`data_protection_application_name` تزریق می‌شوند. tfvars
    نمونه‌ها و outputهای مربوطه اضافه شدند. هیچ key material در Terraform state نیست.
  - **گیت‌های اجراشده:** `terraform fmt -check -recursive` و `terraform validate` برای root و
    bootstrap (Terraform 1.17.3) سبز؛ `node tools/security/check-terraform-data-protection.mjs`
    سبز؛ تست‌های `tools/security/lib/terraform-data-protection.test.mjs` **۵/۵** سبز (شامل
    بررسی منفی حذف رمزنگاری/rotation/deny TLS/backup، بازکردن NFS به اینترنت، مجوز 0777، حذف
    mount/متغیرها و wildcard در task role)؛ job ‏`infra` در CI یک مرحله‌ی static check دارد.
  - **مستندات:** `infra/README.md`، `docs/operations/runbooks/cloud-deploy.md`،
    `docs/security/secrets-management.md`، `docs/operations/email-delivery.md`،
    `docs/engineering/tech-debt.md`، `docs/roadmap/development-plan.md`،
    `docs/discovery/g0-decision-pack.md`، `docs/operations/P5-P6-Deployment-Launch.md` و
    `docs/adr/ADR-009-hosting-budget.md`.
- **◑ تأییدنشده/محدود/باز:**
  - **apply و runtime ابری:** هیچ منبع AWS ساخته نشده؛ mount واقعی EFS روی Fargate با IAM
    auth/TLS، نوشتن `key-*.xml` توسط UID 1654، رمزگشایی متقابل دو API task، اعمال سیاست‌های
    SG/KMS/TLS و restore از backup EFS/AWS Backup باید در اولین استقرار staging تأیید شوند.
    تا آن زمان چند instance ECS «تأییدنشده» است (برای اولین staging یک API task کافی است).
  - **هزینه و تغییرپذیری:** هزینه‌ی EFS/KMS CMK باید در Pricing Calculator/بودجه لحاظ شود؛
    تغییر `data_protection_application_name` یا حذف/غیرفعال‌کردن EFS/KMS ردیف‌های
    رمزنگاری‌شده‌ی قبلی outbox/MFA را غیرقابل‌بازگشایی می‌کند.
  - CI روی HEAD فعلی اجرا نشده و سایر اقلام باز G0/G1 بدون تغییر است.

## به‌روزرسانی تکمیلی — آداپتور S3 رسانه (۲۰۲۶-۱۲-۲۳)

> این به‌روزرسانی فقط لایه‌ی کد/تست محلی/استاتیک آداپتور S3 را ثبت می‌کند. هیچ‌یک از اقلام ⛔/◑
> G1 (از جمله apply ابری، runtime S3/CloudFront، Docker compose/MinIO، Redis/Hangfire، PITR،
> ZAP روی staging) بسته نمی‌شود و وضعیت G0–G5 تغییر نمی‌کند.

- **✅ پیاده‌سازی و تأیید محلی:**
  - **آداپتور S3:** `Media:Provider` (`Local` پیش‌فرض توسعه/تست، `S3` تولید) با گزینه‌های غیرحساس
    `Media:S3:Bucket/Region/ServiceUrl/ForcePathStyle/Prefix/PublicBaseUrl` (بدون credential در
    configuration؛ زنجیره‌ی پیش‌فرض AWS SDK و ECS task role در AWS). `S3MediaFileStore` با
    `AWSSDK.S3 4.1.100.2`: quarantine با `Cache-Control: private, no-store`، processed با
    `public, max-age=31536000, immutable`، `GetProcessedPublicUrl` از PublicBaseUrl/CloudFront،
    `ReadAsync` با `NoSuchKey` → `null`، `DeleteAsync` idempotent، مسیرها فقط
    `quarantine/`/`processed/` یا نام ساده (بدون traversal).
  - **انتخاب backend و ثبت DI:** ثبت `IMediaFileStore` تنبل (lazy) بر اساس `IConfiguration`
    نهایی است تا overrideهای تست/محیط درست اعمال شوند؛ در حالت S3، مسیر استاتیک
    `/media/processed` در API ثبت نمی‌شود و URL ذخیره‌شده در DB مطلق (PublicBaseUrl) است؛ در
    حالت Local قرارداد قبلی `/media/processed/{name}` حفظ شده است.
  - **guard تولیدی:** `StartupConfigurationGuard` در محیط غیر Development الزام می‌کند
    `Media:Provider=S3`، `Media:S3:Bucket` غیرخالی و `Media:S3:PublicBaseUrl` مطلق https و
    غیر-localhost/`.local`.
  - **Terraform (static/validate بدون apply):** سیاست bucket فقط به CloudFront اجازه‌ی خواندن
    `<prefix>/processed/*` را می‌دهد (quarantine هرگز) و درخواست‌های بدون TLS را deny می‌کند؛
    task role فقط `s3:GetObject/PutObject/DeleteObject` روی `<prefix>/quarantine/*` و
    `<prefix>/processed/*` دارد؛ API task متغیرهای `Media__Provider=S3` و `Media__S3__*`
    (با PublicBaseUrl برابر دامنه‌ی CloudFront) را می‌گیرد؛ قاعده‌ی ALB برای `/media/*` حذف شد؛
    متغیر `media_key_prefix` (پیش‌فرض `velora-media`) و output `media_public_base_url` اضافه شدند؛
    tfvars نمونه‌ها به‌روزرسانی شدند.
  - **گیت‌های استاتیک:** `tools/security/lib/terraform-media.mjs` + `check-terraform-media.mjs` +
    تست‌ها (**۳/۳**)؛ `security:terraform` در `package.json` و job `infra` در CI به media check
    وصل شدند؛ `check-terraform-data-protection.mjs` و `terraform-media` هر دو سبز و
    `quality:test` **۵۲/۵۲** سبز؛ `terraform fmt -check -recursive`، `validate` root و bootstrap
    (Terraform 1.17.3) سبز؛ `lint:forbidden`، `lint:i18n` و `link-check` سبز.
  - **تست‌های backend:** `S3MediaStorageTests` (fake S3 loopback با `HttpListener` و کلاینت واقعی
    AWS SDK: PUT/GET/HEAD/DELETE، متادیتا، NoSuchKey، traversal، اعتبارسنجی options/provider،
    قرارداد Local) + تست‌های guard تولیدی؛ unit **۴۲۲/۴۲۲** و architecture **۸/۸** (Release) سبز؛
    تست integration `CatalogVehicleMediaS3ApiTests` (upload → quarantine خصوصی → process →
    processed عمومی از PublicBaseUrl → نبود `/media/processed` در S3 mode) و تست‌های
    media محلی و `HostAllowlistPipelineTests` (۸/۸ گروهی) سبز؛ کل suite integration روی
    PostgreSQL پرتابل محلی (`127.0.0.1:55432`, `velora_test`) **۱۱۴/۱۱۴** (۰ failed، ۰ skipped،
    31m38s) سبز.
- **◑ تأییدنشده/محدود/باز:**
  - **runtime ابری:** هیچ apply روی حساب AWS انجام نشده؛ IAM task role، bucket policy
    processed-only، CloudFront/OAC، CORS/CSP/`Cross-Origin-Resource-Policy` هنگام بارگذاری
    تصاویر از CDN و رفتار واقعی S3/CloudFront باید در اولین استقرار staging تأیید شوند.
  - **compose/MinIO:** در دور بعد (آماده‌سازی runtime، بخش پایانی) سرویس MinIO با
    `minio-init`، سیاست processed-only و `Media__Provider=S3` به API وصل شد؛ اما Docker/WSL
    هنوز در دسترس نیست و runtime آن تأیید نشده.
  - **CI روی HEAD فعلی:** اجرای مجدد CI روی GitHub پس از این commit انجام نشده؛ job `e2e`
    همچنان روی GitHub اجرا نشده است.
  - **مستندات:** `infra/README.md`، `docs/security/secrets-management.md`،
    `docs/adr/ADR-028-media-pipeline.md`، `docs/adr/ADR-009-hosting-budget.md`،
    `docs/operations/P5-P6-Deployment-Launch.md`، `docs/operations/runbooks/cloud-deploy.md`،
    `docs/engineering/tech-debt.md` و `docs/roadmap/development-plan.md` به‌روزرسانی شدند.

## به‌روزرسانی تکمیلی — آماده‌سازی runtime محلی/ابری (۲۰۲۶-۱۲-۲۳)

> این به‌روزرسانی لایه‌ی wiring/compose/Terraform/ابزار را ثبت می‌کند. هیچ‌یک از اقلام ⛔/◑
> G1 (از جمله Docker compose، apply ابری، PITR واقعی، runtime واقعی Redis/MinIO/Observability،
> SMTP بیرونی و ZAP روی staging) بسته نمی‌شود و وضعیت G0–G5 تغییر نمی‌کند.

- **✅ پیاده‌سازی و تأیید محلی/استاتیک (بدون credential/apply/Docker):**
  - **compose/MinIO و nginx:** `minio-init` (ایمیج `minio/mc`، alias، `mc mb --ignore-existing`
    و اعمال `docker/minio/processed-anonymous.json`) bucket `velora-media` را می‌سازد و فقط
    `s3:GetObject` ناشناس روی `arn:aws:s3:::velora-media/processed/*` می‌دهد (quarantine خصوصی،
    بدون recursive/whole-bucket public). API در compose با `Media__Provider=S3`، bucket،
    `ServiceUrl=http://minio:9000`، `ForcePathStyle=true`، prefix خالی و
    `PublicBaseUrl=http://localhost:8080/media` به `minio-init` و `cache` سالم وابسته است.
    nginx مسیر `/media/processed/` را با `rewrite ... /velora-media/processed/$1 break;` به
    MinIO پروکسی می‌کند (نام فایل حفظ می‌شود، quarantine هرگز سرو نمی‌شود و `add_header` در
    location نیست تا CSP/HSTS/CORP/nosniff ارثی حذف نشوند).
  - **Redis cart:** `CartStorage` (`Memory` پیش‌فرض Development/test، `Redis` در غیر آن، مقدار
    ناشناخته خطا)، `CartRedisOptions`، `ICartSessionStore` async، `InMemoryCartSessionStore`،
    `StackExchangeRedisCartBackend` (Lua اتمیک add/remove، TTL ۳۰روزه، connect تنبل) و
    `RedisCartSessionStore` (catch خطاهای Redis → fallback in-process، warning throttled ۳۰s
    بدون لاگ connection string/secret) پیاده شدند؛ `CartHealthCheck` (tag `ready`) در قطعی
    Redis وضعیت `Degraded` با `fallbackActive=true` می‌دهد. DI تنبل بر اساس `IConfiguration`
    نهایی است و `StartupConfigurationGuard` در غیر Development الزام می‌کند `Cart:Provider=Redis`،
    connection string غیرخالی/غیر-localhost و `ssl=true` باشد. compose API را با
    `Cart__Provider=Redis` و `Cart__Redis__ConnectionString=cache:6379,abortConnect=false` وصل
    می‌کند.
  - **Terraform:** `compute.tf` متغیرهای `Cart__Provider=Redis` و connection string TLS ساخته‌شده
    از `primary_endpoint_address` را تزریق و API service را به ElastiCache وابسته می‌کند (هیچ
    password/auth token در tfvars/state نیست)؛ `database.tf` رترنشن PITR را از
    `db_backup_retention_days` (اعتبارسنجی ۱–۳۵، پیش‌فرض ۱۴) می‌گیرد، `storage_encrypted=true`
    دارد و `delete_automated_backups=false` فقط در prod است؛ output ‏`db_backup_retention_days`
    اضافه شد. ElastiCache at-rest/in-transit encryption دارد.
  - **ابزار PITR/بکاپ:** `tools/db/lib/pitr.mjs` + `restore-pitr.mjs` (dry-run پیش‌فرض،
    `--execute` برای AWS CLI، `--at` با timezone یا `--latest`، رد target شبیه prod، زمان
    آینده/خارج از retention، عدم پذیرش/چاپ secret)؛ `tools/db/lib/pgbackrest.mjs` +
    `pgbackrest.mjs` (dry-run، restore فقط با `--execute --yes`)؛ قالب بدون credential
    `infra/backup/pgbackrest.conf.example` (S3 repo، `archive-async=y`)؛ تست‌ها **۲۴/۲۴** و
    `node tools/db/check-sql.mjs` سبز (catalog 16، commerce 4، inventory 3، identity 5).
  - **Observability محلی:** `docker/otel/config.yaml` علاوه بر debug، exporter ‏`prometheus` روی
    `0.0.0.0:8889` با `resource_to_telemetry_conversion` دارد؛ compose سرویس‌های `prometheus`
    (scrape ‏collector:8889، blackbox probe روی `http://api:8080/health/ready`، خود
    blackbox-exporter، mount ‏`alert-rules.yaml`، route به `alertmanager:9093`)،
    `alertmanager` (sink محلی) و `blackbox-exporter` (module ‏`http_2xx` فقط کد 200) را اضافه
    کرد. ruleها اصلاح شدند: `VeloraTelemetryPipelineDown` (`up{job="otel-collector"} == 0`)،
    `VeloraProbeExporterDown` (`up{job="blackbox-exporter"} == 0`) و
    `VeloraReadinessUnhealthy` (`probe_success{instance=~".*/health/ready.*"} == 0`)؛ rule مرده‌ی
    `VeloraApiInstanceDown` (job ناموجود) حذف شد.
  - **گیت استاتیک و تست‌ها:** `tools/security/lib/runtime-wiring.mjs` +
    `check-runtime-wiring.mjs` (compose/MinIO policy/nginx/observability/Redis cart/PITR/بدون
    secret در pgBackRest) + تست‌های **۷/۷** اضافه و به `pnpm security:runtime`، زنجیره‌ی
    `security:terraform` و job ‏`infra` در CI وصل شد. build Release **۰ warning/۰ error**؛
    unit **۴۳۱/۴۳۱** (شامل `CartStoreTests` و guardهای جدید)؛ architecture **۸/۸**؛
    `CartRedisFallbackTests` + `HostAllowlistPipelineTests` **۵/۵** (مسیر واقعی host: قطعی Redis
    → fallback → `/health/ready` با `cart=Degraded` و HTTP 200)؛ کل suite integration روی
    PostgreSQL پرتابل محلی **۱۱۵/۱۱۵** (۰ failed، ۰ skipped، ۲۳m۴۵s؛ شامل مسیر fallback Redis)
    سبز شد؛ اما مسیر Redis واقعی/MinIO واقعی (Docker) و nginx با MinIO هنوز اجرا نشده‌اند.
  - **CI/کیفیت:** `pnpm quality:test` **۵۹/۵۹**؛ `lint:forbidden`، `lint:i18n` و `link-check`
    (۱۰۱ فایل markdown) سبز؛ `terraform fmt -check -recursive` و `terraform validate` root و
    bootstrap (Terraform 1.17.3) سبز؛ `check-terraform-data-protection.mjs`،
    `check-terraform-media.mjs` و `check-runtime-wiring.mjs` سبز.
  - **اصلاح جانبی artifact:** بلوک idempotent مهاجرت `20261218161255_AddEmailOutbox` که در
    `artifacts/sql/identity.sql` جا افتاده بود اضافه شد تا `check-sql` دوباره با EF migrations
    هم‌خوان شود (این مشکل از قبل روی HEAD وجود داشت).
- **◑ تأییدنشده/محدود/باز:**
  - **runtime compose:** Docker/WSL در این محیط در دسترس نیست؛ `compose up` اجرا نشده و
    MinIO/minio-init/Redis/Prometheus/Alertmanager/blackbox/collector واقعی و nginx با MinIO
    آزموده نشده‌اند؛ tag ایمیج `minio/mc:RELEASE.2024-11-21T17-21-54Z` از registry بررسی نشده
    (فقط وجود release tag در GitHub دیده شده).
  - **PITR/بکاپ واقعی:** هیچ apply روی AWS انجام نشده؛ WAL archiving/PITR واقعی RDS،
    `restore-pitr.mjs --execute`، `pgbackrest.mjs --execute`، restore روی نمونه‌ی جدا و
    اندازه‌گیری RTO/RPO انجام نشده‌اند. auth token/RBAC الستیکی در صورت نیاز نسخه/پیکربندی
    هنوز از Secrets Manager سیم‌کشی نشده و اشتراک cart بین چند task پس از apply تأیید نشده.
  - **Observability واقعی:** scrape/firing واقعی، نام متریک‌های Prometheus و آستانه‌ها تأیید
    نشده‌اند؛ Alertmanager receiver واقعی paging/email ندارد (فقط UI محلی)؛ بک‌اند ابری
    Prometheus/Alertmanager در Terraform نیست؛ alert اختصاصی برای `Degraded` بودن cart وجود
    ندارد (probe فقط status غیر‌200 مثل 503 را می‌بیند)؛ EF tracing و Grafana dashboards
    همچنان نیستند.
  - **CI روی HEAD فعلی:** اجرای مجدد CI روی GitHub پس از این commit انجام نشده؛ آخرین CI
    سبز ثبت‌شده run ‏`48981884915` روی ‏`c5f12d2` است؛ job `e2e` همچنان روی GitHub اجرا نشده.
  - **باقی موارد باز:** SMTP بیرونی/SPF/DKIM/DMARC، ZAP روی staging، PSP/Escrow/Legal/KYC،
    داده/عکاسی دارای مجوز، تصمیم‌های G0 و استقرار ابری بدون تغییر باز هستند. alert/Degraded
    cart و auth token الستیکی به‌عنوان بدهی در `docs/engineering/tech-debt.md` ثبت شدند.

## به‌روزرسانی تکمیلی — پوشش E2E/دسترس‌پذیری فرانت‌اند (۲۰۲۶-۱۲-۲۳)

> این به‌روزرسانی فقط لایهٔ وب/تست‌های فرانت‌اند را ثبت می‌کند؛ هیچ‌یک از اقلام ⛔/◑ G0–G5
> (از جمله اجرای CI روی HEAD، Docker compose، apply ابری، PITR، ZAP، SMTP/PSP/حقوقی/KPI) را
> نمی‌بندد.

- **✅ پیاده‌سازی و تأیید محلی:**
  - **axe مسیرها (گسترش‌یافته):** `quality-tests/route-a11y.spec.ts` حالا ۲۲ مسیر را در هر سه تم
    (`obsidian`، `pearl-daylight`، `ivory-sand`) و در **هر دو زبان `en`/LTR و `fa`/RTL** اجرا
    می‌کند (**۱۳۲ تست**)؛ به‌علاوه ۱۲ تست reflow موبایل در ۳۲۰×۶۴۰ CSS px برای شش مسیر کلیدی
    (نبود سرریز افقی + صفر نقض serious/critical). قواعد axe با تگ `wcag22aa` هم اجرا می‌شوند.
  - **axe استوری‌ها (سه سناریو):** `quality-tests/storybook-a11y.spec.ts` همهٔ استوری‌های
    `index.json` را در سه سناریوی «فارسی/Obsidian»، «انگلیسی/Pearl Daylight» و «فارسی/Ivory Sand»
    بررسی می‌کند و تنظیم واقعی `data-theme`/`lang`/`dir` را روی `<html>` تأیید می‌کند
    (**۳ تست، ۲۳ استوری × ۳ سناریو**).
  - **Storybook گسترش‌یافته:** `CommandPalette.stories.tsx` (حالت باز با آیتم‌ها و حالت خالی) و
    استوری `EmptyGrid` در `Primitives.stories.tsx` اضافه شد؛ مجموع **۱۰ فایل و ۲۳ استوری**.
    همین استوری خالی یک نقض واقعی ARIA پیدا کرد: در حالت بدون نتیجه، `aria-controls` ورودی
    جست‌وجو به listbox رندرنشده اشاره می‌کرد (`aria-valid-attr-value`). `CommandPalette.tsx`
    اصلاح شد تا در حالت خالی `aria-expanded=false` باشد و `aria-controls`/`aria-activedescendant`
    حذف شوند.
  - **تست‌های کیبورد/فوکوس/لایه‌های بازشو:** فایل جدید `quality-tests/keyboard-a11y.spec.ts`
    (**۷ تست**، mock/MSW، بدون API/PostgreSQL): اسکیپ‌لینک به‌عنوان اولین توقف `Tab` و انتقال
    فوکوس به `#main-content` در `en` و `fa`؛ پالت فرمان با `Ctrl+K` (فوکوس اولیه، تلهٔ فوکوس
    `Tab`/`Shift+Tab`، `aria-activedescendant` با `ArrowDown`/`Home`/`End`، حالت خالی با
    `role="status"` و نبود `aria-controls`، بستن با `Escape` و بازگشت فوکوس/`overflow`)؛ axe روی
    پالت باز در `en`/`pearl-daylight` و `fa`/`ivory-sand`؛ و `StepUpDialog` در `/en/styleguide`
    (فوکوس اولیه روی تأیید، تلهٔ فوکوس، axe در حالت باز، بستن با `Escape` و بازگشت فوکوس).
  - **اتصال به CI و گارد ایستا:** `keyboard-a11y` به `playwright.quality.config.ts` و گام
    `web-quality` در `.github/workflows/ci.yml` اضافه شد؛ تست جدید در
    `tools/quality/lib/frontend.test.mjs` همهٔ مسیرهای `App.tsx` را با فهرست axe تطبیق می‌دهد و
    پوشش دو زبان/دو پالت روشن/reflow ۳۲۰px، مارکرهای تست کیبورد، سه سناریوی Storybook،
    ۱۰ فایل/۲۳ استوری و گام CI را تضمین می‌کند. مستندات `frontend-quality.md` و `tech-debt.md`
    به‌روز شدند.
- **✅ اجراهای محلی این محیط (۲۰۲۶-۱۲-۲۳):** `pnpm run quality:test` **۶۰/۶۰**؛
  `test:quality` **۱۸۰/۱۸۰** (۱۹ visual با بیس‌لاین‌های بدون تغییر، ۱۴۴ axe/reflow، ۷ keyboard،
  ۲ contrast، ۳ View Transitions، ۵ print؛ ۱٫۲m)؛ `test:storybook` **۳/۳** (۲۳ استوری × ۳ سناریو؛
  ۱٫۵m)؛ E2E کامل روی API محلی + PostgreSQL پرتابل **۶۲/۶۲** (۳۸٫۸s)؛ `typecheck`، `lint`،
  `lint:css`، `build` و `web:size` (JS 206.1/380 kB، CSS 26.8/60 kB) سبز؛ `lint:i18n`،
  `lint:forbidden` و `link-check` (۱۰۱ فایل) سبز.
- **◑ تأییدنشده/محدود/باز:** جاب‌های CI روی GitHub برای HEAD فعلی (از جمله `e2e`) اجرا نشده‌اند؛
  بیس‌لاین‌های تصویری فقط Windows/Chromium هستند؛ بازبینی دستی صفحه‌خوان/کیبورد و
  Firefox/Safari انجام نشده؛ همهٔ صفحات/حالت‌ها در Storybook پوشش ندارند؛ بدون JavaScript سند
  ایستای `index.html` برای `/en` همچنان `fa`/`rtl` است؛ و همهٔ اقلام باز G0/G1 (Docker compose،
  Secret/IaC apply، PITR، ZAP روی staging، SMTP/key ring، PSP/حقوقی/داده/عکاسی/KPI) بدون تغییر
  باقی است.

## به‌روزرسانی تکمیلی — آداپتور Hangfire برای Outbox (۲۰۲۶-۱۲-۲۴)

> این به‌روزرسانی فقط لایه‌ی کد/تست محلی/static آداپتور Hangfire و wiring آن را ثبت می‌کند.
> هیچ‌یک از اقلام ⛔/◑ G1 (از جمله اجرای CI روی HEAD، Docker compose، apply ابری، PITR، ZAP،
> runtime واقعی Redis/MinIO/observability/Hangfire در compose یا ECS، SMTP بیرونی و PSP/حقوقی/
> داده/عکاسی/KPI) بسته نمی‌شود و وضعیت G0–G5 تغییر نمی‌کند.

- **✅ پیاده‌سازی و تأیید محلی:**
  - **حالت relay و پیاده‌سازی:** `OutboxRelayConfiguration` حالت `HostedService` (پیش‌فرض و حفظ
    رفتار Development/تست) و `Hangfire` را تعریف می‌کند؛ هر مقدار دیگر در registration خطا
    می‌دهد. در حالت Hangfire فقط **یک** job تکرارشونده‌ی `outbox-dispatcher`
    (`OutboxHangfireJob.ExecuteAsync`، cron پنج‌فیلدی UTC با پیش‌فرض `* * * * *`) روی صف
    اختصاصی `outbox` با `Hangfire.PostgreSql` در schema `hangfire` ثبت/به‌روزرسانی می‌شود؛
    هیچ job به‌ازای هر پیام outbox ساخته نمی‌شود. `OutboxRelayRunner` مشترک بین تایمر
    in-process و Hangfire است و هر batch را در یک scope تازه با همان claim اتمیک
    (`FOR UPDATE SKIP LOCKED` + lease) و processor قبلی پردازش می‌کند.
  - **گزینه‌ها و محدودیت‌ها:** `OutboxHangfireOptions` مقادیر `Cron`، `QueueName` (پیش‌فرض
    `outbox`، الگوی امن `^[a-z0-9_-]+$`)، `SchemaName` (پیش‌فرض `hangfire`، الگوی
    `^[A-Za-z_][A-Za-z0-9_]*$`)، `WorkerCount` (کلامپ ۱–۲۰) و `MaxBatchesPerPass` (کلامپ
    ۱–۱۰۰۰، پیش‌فرض ۱۰۰) را نرمال/اعتبارسنجی می‌کند. سرور Hangfire با `WorkerCount = 1`،
    `Queues = [QueueName]` و `SchedulePollingInterval = 5s` اجرا می‌شود؛ dashboard نقشه
    نمی‌شود؛ متد job دارای `[AutomaticRetry(Attempts = 3)]` است و `Outbox:Enabled` را در زمان
    اجرا دوباره بررسی می‌کند؛ `Outbox:Enabled=false` هر دو حالت را خاموش می‌کند.
  - **رفع باگ صف شغل تکرارشونده:** در `Hangfire.PostgreSql 1.21.1` فیلد `Queue` در hash
    شغل تکرارشونده از `RecurringJobOptions.QueueName` (منسوخ در Hangfire.Core 1.8.25) پر
    می‌شد و مقدار پیش‌فرض `default` ذخیره می‌شد؛ registrar اکنون هم صف صریح
    `AddOrUpdate(..., queue, ...)` و هم `RecurringJobOptions.QueueName` را روی صف تنظیم‌شده
    قرار می‌دهد تا hash ذخیره‌شده، job فعال‌شده و سرور isolated روی یک صف توافق داشته باشند.
  - **Health/آمادگی:** `AspNetCore.HealthChecks.Hangfire` با `MinimumAvailableServers = 1`،
    نام `hangfire` و tagهای `ready`/`hangfire` ثبت شد؛ `/health/ready` در حالت Hangfire
    علاوه بر `outbox` (lag/dead-letter) سالم بودن heartbeat سرور Hangfire را هم می‌سنجد.
  - **Wiring:** `appsettings.json` پیش‌فرض `RelayMode=HostedService` را نگه می‌دارد؛
    `compose.yaml` و API task در `infra/terraform/compute.tf` مقدار
    `Outbox__RelayMode=Hangfire` را تزریق می‌کنند؛ `tools/security/lib/runtime-wiring.mjs`
    (چک دهم) و تست منفی آن در `runtime-wiring.test.mjs` این wiring را تضمین می‌کنند؛
    `tools/db/reset-test-db.ps1` schema `hangfire` را نیز drop می‌کند تا تست integration
    تکرارپذیر باشد.
  - **اجرای محلی API در حالت Hangfire:** API با `ASPNETCORE_ENVIRONMENT=Development`، دیتابیس
    محلی `velora` و `Outbox__RelayMode=Hangfire` اجرا شد؛ schema `hangfire` ساخته شد، سرور روی
    صف `outbox` بالا آمد، شغل تکرارشونده با `Queue=outbox` در `hangfire.hash` ثبت شد و یک اجرای
    آن با وضعیت `Succeeded` در `hangfire.job`/`hangfire.state` ثبت گردید؛ `/health/ready` پاسخ
    ۲۰۰ داد و checkهای `hangfire` و `outbox` سالم بودند (وضعیت کلی به‌دلیل dead-letterهای قبلی
    صندوق ایمیل در دیتابیس dev برابر `Degraded` بود). Docker/compose در این اجرا دخیل نبود.
  - **تست‌ها و گیت‌های اجراشده در این محیط:** build ‏Release **۰ warning/۰ error**؛
    `dotnet test` unit **۴۵۱/۴۵۱** (شامل `OutboxHangfireTests`: پارس/رد حالت نامعتبر،
    defaults/کلامپ/شناسه‌های ناامن، ثبت درست timer در برابر Hangfire، health check، ثبت
    تک‌شغل تکرارشونده، drain از runner مشترک، no-op هنگام خاموشی و کران batch)؛
    architecture **۸/۸**؛ `HangfireOutboxRelayTests` روی PostgreSQL پرتابل ۱۷.۱۲ واقعی
    (`127.0.0.1:55432`, `velora_test`) **۱/۱** (ساخت جدول‌های `hangfire`، وجود job تکرارشونده
    و نبود job به‌ازای هر پیام، drain پنج ردیف واقعی با یک اجرا، terminal شدن ردیف‌ها و
    سالم بودن readiness شامل `hangfire`؛ ۱m۰۸s) و کل suite integration **۱۱۶/۱۱۶**
    (۰ failed، ۰ skipped؛ شامل مسیر جدید؛ ۳۲m۵۸s)؛ `pnpm quality:test` **۶۱/۶۱** (شامل
    `runtime-wiring.test.mjs` **۸/۸**)؛ `node tools/security/check-runtime-wiring.mjs`،
    `check-terraform-data-protection.mjs`، `check-terraform-media.mjs` و
    `node tools/db/check-sql.mjs` سبز؛ `terraform fmt -check -recursive` و `validate` root و
    bootstrap (Terraform 1.17.3، AWS provider 6.75.0) سبز؛ `lint:forbidden`، `lint:i18n` و
    `link-check` سبز؛ `git diff --check` سبز. `dotnet format --verify-no-changes` روی
    فایل‌های تغییر‌یافته/جدید این دور سبز است؛ چک کل solution روی Windows روی ۲۴ فایل خارج از
    این دور (از دورهای قبلی پس از آخرین CI سبز: ۳ فایل تست با ۷۳ خطای `WHITESPACE`،
    migrationها با `CHARSET`/`ENDOFLINE` و ۱۰ فایل با `FINALNEWLINE`) fail می‌شود؛ پاکسازی فرمت
    این فایل‌ها جداگانه باز است و CI روی HEAD فعلی اجرا نشده است.
  - **مستندات:** `docs/operations/runbooks/outbox-relay.md`،
    `docs/operations/runbooks/local-postgres-native.md`، `docs/adr/ADR-017-centralized-outbox.md`،
    `docs/discovery/decisions.md`، `infra/README.md`، `docs/engineering/tech-debt.md` و
    `docs/roadmap/development-plan.md` به‌روزرسانی شدند.
- **◑ تأییدنشده/محدود/باز:**
  - **runtime compose/ECS:** Docker/WSL در این محیط در دسترس نیست؛ `compose up` با API در
    حالت Hangfire، Redis/MinIO/Prometheus/Alertmanager/blackbox اجرا نشده و apply/آزمون ابری
    ECS انجام نشده است؛ schema `hangfire` در محیط واقعی باید توسط کاربر DB با مجوز `CREATE`
    ساخته شود یا در گام ops آماده شود؛ جداسازی worker (API با `Outbox:Enabled=false` + worker
    host)، dashboard، retention/purge تاریخچه‌ی job و alert عملیاتی مخصوص Hangfire وجود ندارد.
  - **CI روی HEAD فعلی:** اجرای مجدد CI روی GitHub پس از این commit انجام نشده؛ آخرین CI
    سبز ثبت‌شده run ‏`48981884915` روی ‏`c5f12d2` است و job `e2e` هنوز روی GitHub اجرا نشده
    است. jobهای `format`/`backend`/`infra` در صورت push باید آداپتور جدید، تست Hangfire و
    wiring آن را روی لینوکس تأیید کنند؛ job `format` پیش از آن به پاکسازی ۲۴ فایل فرمت‌نشده‌ی
    دورهای قبلی هم نیاز دارد.
  - **باقی موارد باز:** سایر اقلام ⛔/◑ G0–G5 (Docker compose، Secret/IaC apply، PITR، ZAP
    روی staging، runtime Redis/MinIO/observability، SMTP/key ring، PSP/حقوقی/داده/عکاسی/KPI و
    Soft Launch) بدون تغییر باز هستند.

## به‌روزرسانی تکمیلی — مشاهده‌پذیری fallback سبد و آماده‌سازی schema ‏Hangfire (۲۰۲۶-۱۲-۲۵)

> این به‌روزرسانی فقط gauge/alert سبد خرید در Redis fallback، static wiring آن و اسکریپت
> آماده‌سازی schema ‏Hangfire را ثبت می‌کند. هیچ‌یک از اقلام ⛔/◑ G1 (از جمله اجرای CI روی
> HEAD، Docker compose، apply ابری، PITR، ZAP، runtime واقعی Redis/MinIO/observability/Hangfire
> در compose یا ECS، SMTP بیرونی و PSP/حقوقی/داده/عکاسی/KPI) بسته نمی‌شود و وضعیت G0–G5
> تغییر نمی‌کند.

- **✅ پیاده‌سازی و تأیید محلی:**
  - **Gauge وضعیت fallback سبد:** `VeloraDiagnostics.CartRedisFallbackActive` یک
    `ObservableGauge<int>` با نام `velora.cart.redis_fallback_active` (بدون unit تا exporter
    ‏Prometheus پسوند واحد اضافه نکند) روی meter ‏`Velora` است. `RedisCartSessionStore` در
    constructor و هر گذار fallback/بازیابی (`SetFallbackActive` در `MarkFallback`، عملیات
    موفق و `CheckHealthAsync`) مقدار آن را به‌روزرسانی می‌کند؛ در هر process یک cart store
    ثبت می‌شود و آخرین وضعیت گزارش‌شده مقدار gauge است.
  - **Alert:** `VeloraCartRedisFallback` در گروه `velora-slo-availability` با
    `expr: max(velora_cart_redis_fallback_active) == 1`، `for: 1m`، شدت `ticket` و
    `slo: availability` اضافه شد تا حالت `Degraded` (که probe روی HTTP 200 نمی‌بیند) هشدار
    بدهد. توضیح هشدار به بررسی اتصال/TLS Redis و لاگ‌های fallback ارجاع می‌دهد.
  - **Static wiring:** `tools/security/check-runtime-wiring.mjs` فایل‌های diagnostics/cartStore
    را می‌خواند و `runtime-wiring.mjs` وجود gauge در `VeloraDiagnostics.cs`، فراخوانی
    `SetCartRedisFallbackActive` در `RedisCartSessionStore.cs` و alert/expr را تضمین می‌کند؛
    تست منفی جدید در `runtime-wiring.test.mjs` حذف/تغییر هر سه را رد می‌کند.
  - **آماده‌سازی schema ‏Hangfire:** اسکریپت idempotent ‏`tools/db/prepare-hangfire-schema.sql`
    (با پارامترهای psql ‏`schema_name` پیش‌فرض `hangfire` و `app_role`) schema را می‌سازد و
    owner آن را به نقش app تغییر می‌دهد تا نقش app بدون `CREATE` روی database بتواند جدول‌های
    Hangfire را بسازد؛ روی PostgreSQL پرتابل محلی دو بار اجرا شد (بار دوم با NOTICE
    «already exists»)، مالکیت `velora` تأیید و schema آزمایشی حذف شد. runbookهای
    `outbox-relay.md` و `local-postgres-native.md` به آن ارجاع می‌دهند؛ این اسکریپت بخشی از
    EF migrations نیست و Hangfire همچنان جدول‌ها را در runtime می‌سازد/migrate می‌کند.
  - **تست‌ها و گیت‌های اجراشده در این محیط:** build ‏Release **۰ warning/۰ error**؛
    `dotnet test` unit **۴۵۲/۴۵۲** (شامل تست جدید `CartStoreTests` برای گذارهای gauge:
    ۰ اولیه → ۱ در fallback → ۰ پس از بازیابی)؛ architecture **۸/۸**؛
    `CartRedisFallbackTests` روی PostgreSQL پرتابل ۱۷.۱۲ واقعی (`127.0.0.1:55432`,
    `velora_test`) **۱/۱** (fallback واقعاً فعال، readiness با HTTP 200 و `Degraded`، و مقدار
    gauge برابر ۱؛ ۲۶s)؛ `pnpm quality:test` **۶۲/۶۲** (شامل `runtime-wiring.test.mjs` **۹/۹**)؛
    `check-runtime-wiring.mjs`، `check-terraform-data-protection.mjs`،
    `check-terraform-media.mjs`، `check-sql.mjs`، `lint:forbidden`، `lint:i18n` و
    `link-check` (۱۰۱ فایل Markdown) سبز؛ `git diff --check` سبز؛
    `dotnet format --verify-no-changes` روی چهار فایل تغییر‌یافته‌ی C# سبز. کل suite
    integration در این دور دوباره اجرا نشد (آخرین اجرای کامل روی commit قبلی
    `3f5fe49`: ۱۱۶/۱۱۶)؛ فقط تست هدفمند cart fallback اجرا شد.
  - **مستندات:** `docs/operations/slo.md`، `infra/observability/alert-rules.yaml`،
    `docs/operations/runbooks/outbox-relay.md`،
    `docs/operations/runbooks/local-postgres-native.md`، `docs/engineering/tech-debt.md` و
    `docs/roadmap/development-plan.md` به‌روزرسانی شدند.
- **◑ تأییدنشده/محدود/باز:**
  - **runtime observability:** Docker/WSL در این محیط در دسترس نیست؛ collector/Prometheus/
    Alertmanager اجرا نشده و scrape واقعی، نام خروجی gauge و firing `VeloraCartRedisFallback`
    مشاهده نشده‌اند؛ آستانه `1m` و شدت `ticket` نیز با baseline واقعی تیون نشده‌اند.
  - **Hangfire:** retention/purge تاریخچه‌ی job، dashboard، جداسازی worker و اجرای اسکریپت
    آماده‌سازی schema روی محیط واقعی/کم‌دسترسی همچنان باز است؛ runtime compose/ECS تأیید
    نشده.
  - **CI روی HEAD فعلی:** اجرای مجدد CI روی GitHub پس از این تغییرات انجام نشده؛ آخرین CI
    سبز ثبت‌شده run ‏`48981884915` روی ‏`c5f12d2` است و job `e2e` هنوز روی GitHub اجرا نشده؛
    پاکسازی ۲۴ فایل فرمت‌نشده‌ی دورهای قبلی هم باز است.
  - **باقی موارد باز:** سایر اقلام ⛔/◑ G0–G5 (Docker compose، apply/PITR، ZAP روی staging،
    runtime واقعی Redis/MinIO/observability/Hangfire، SMTP/key ring، PSP/حقوقی/داده/عکاسی/KPI
    و Soft Launch) بدون تغییر باز هستند.

## به‌روزرسانی تکمیلی — پاک‌سازی فرمت و هم‌ترازی محلی CI (۲۰۲۶-۱۲-۲۵)

> این به‌روزرسانی پاک‌سازی بدهی فرمت ۲۴ فایل C#، رفع drift آستانه‌های `verify.mjs --strict`
> پس از کاهش کاتالوگ به ۲۹ خودرو/۱۰۵ رسانه و هم‌ترازی محلی jobهای CI را ثبت می‌کند. اجرای CI
> روی GitHub برای HEAD فعلی انجام نشده و job `e2e` هنوز روی GitHub اجرا نشده است؛ این تغییر
> هیچ‌یک از اقلام ⛔/◑ G1 (Docker compose، apply ابری، PITR، ZAP روی staging، runtime واقعی
> Redis/MinIO/observability/Hangfire، SMTP بیرونی و PSP/حقوقی/داده/عکاسی/KPI) را نمی‌بندد و
> وضعیت G0–G5 تغییر نمی‌کند.

- **✅ پیاده‌سازی و تأیید محلی:**
  - **پاک‌سازی فرمت ۲۴ فایل:** با `dotnet format Velora.slnx --no-restore` کل بدهی فرمت باقی‌مانده
    رفع شد: ۱۲ migration (۱۰ فایل Catalog + migrationهای Identity و Inventory) با حذف BOM
    ابتدای فایل، ۹ فایل C# با افزودن newline پایانی و ۳ فایل تست
    (`FakeS3Server.cs`، `InventoryVehicleInspectionApiTests.cs`، `S3MediaStorageTests.cs`) با
    اصلاح تورفتگی/فاصله. diff فقط encoding/newline/whitespace است (`+۹۳/−۹۳`؛ با
    `git diff -w` فقط ۱۲ تغییر BOM می‌ماند). `dotnet format Velora.slnx --verify-no-changes
    --no-restore` کل solution اکنون در این محیط **exit 0** است.
  - **رفع drift تأیید داده در job مهاجرت:** `dataProblems` در `tools/db/lib/inspect.mjs` هنوز
    اعداد قدیمی ۳۰ خودرو/۸۴ رسانه/۳۰ listing/۸۴ تصویر را انتظار داشت، در حالی که از commit
    `03711f7` کاتالوگ ۲۹ خودرو/۱۰۵ رسانه/۲۹ listing/۱۰۵ تصویر است؛ strict verify محلی روی
    دیتابیس تازه با ۴ اختلاف شکست می‌خورد. انتظارها به ۲۹/۱۰۵/۲۹/۱۰۵ اصلاح شد، تست
    `tools/db/lib/inspect.test.mjs` (۳ تست) اضافه شد که انتظارها را با `data/seed/vehicles.sample.json`
    و `data/listings/veloxia-30.listings.json` می‌سنجد و drift را می‌گیرد، `smoke.ps1` برای
    `-RequireSeed` عدد ۲۹ را چک می‌کند و `docs/operations/runbooks/migration-job.md` هم به‌روز شد.
  - **اجرای معادل jobهای CI در این محیط:**
    - backend/build: build ‏Release **۰ warning/۰ error**؛ unit **۴۵۲/۴۵۲**؛ architecture **۸/۸**؛
      integration کامل **۱۱۶/۱۱۶** (۰ failed، ۰ skipped؛ ۱۴m۲۰s) با collect پوشش؛ coverage gate
      با سه گزارش تازه Cobertura سبز: **۸۱٫۷۵٪** خط (۱۲۲۰۷/۱۴۹۳۳، آستانه ۸۱٪) و **۶۵٫۵۵٪**
      شاخه (۳۰۷۸/۴۶۹۶، آستانه ۶۲٪).
    - migrations (معادل PowerShell چون Git Bash/WSL نیست): `node --test "tools/db/lib/*.test.mjs"`
      **۲۷/۲۷**؛ `check-sql.mjs` سبز؛ `apply-migrations.ps1 -SkipBuild -Seed` روی PostgreSQL
      پرتابل ۱۷٫۱۲ و دیتابیس scratch ‏`velora_ci_mig` سبز و marker با `applied=true`/`seed=true`،
      ۲۹ خودرو/۲۹ listing/۱۰۵ رسانه و ۴ ماژول (Catalog 16، Commerce 4، Inventory 3، Identity 5)
      نوشته شد؛ `verify.mjs --strict` سبز؛ backup گرفته شد و restore به `velora_ci_restore` با
      checksum OK و strict verify سبز بود؛ smoke ‏API محلی با `-RequireSeed` سبز (۲۹ خودرو/۲۹
      listing). دیتابیس‌های scratch پس از تأیید حذف شدند.
    - web: ‏`lint`، `lint:css`، `typecheck`، `build`، `web:size` (JS ۲۰۶٫۱/۳۸۰kB، CSS ۲۶٫۸/۶۰kB،
      bootstrap ۱۳۴٫۵/۲۲۰kB)، `lint:i18n`، `lint:forbidden`، `quality:test` **۶۲/۶۲** و
      `link-check` (۱۰۱ فایل Markdown) سبز.
    - web-quality: ‏Playwright ‏Chromium **۱۶۱/۱۶۱** (`route-a11y`/`keyboard-a11y`/`print`/
      `view-transition`/`contrast`؛ ۴٫۹m)، Storybook ‏**۳/۳** (۱٫۵m) و PWA ‏**۳/۳** (۱۵٫۶s) سبز.
    - data: ‏`data:validate` (۲۹ intake)، `data:normalize` (۱۳ برند/۲۹ مدل/۲۹ خودرو)، `data:build`
      (۱۳ برند/۲۹ مدل/۲۹ trim/۲۹ خودرو/۲۹ تصویر/۲۹ قیمت، verified=۰) سبز و بدون تغییر tracked.
    - infra: ‏Terraform 1.17.3 با AWS provider 6.75.0: ‏`fmt -check -recursive` و
      `init -backend=false` + `validate` root و bootstrap سبز؛ `check-terraform-data-protection.mjs`،
      `check-terraform-media.mjs`، `check-runtime-wiring.mjs`، `check-sql.mjs` سبز.
    - security: ‏`dotnet list Velora.slnx package --vulnerable --include-transitive` هیچ بسته
      آسیب‌پذیری نداشت؛ `gitleaks git .` (8.30.1) روی ۱۵۸ commit/حدود ۲۱٫۱۱MB تمیز بود. SBOM
      action به‌صورت محلی اجرا نشد و CodeQL طبق workflow فقط روی مخزن public اجرا می‌شود.
    - openapi/headers/DAST: ‏`node tools/openapi/export.mjs --check` روی API محلی بدون drift
      (۹۸ path) سبز؛ `check-headers.mjs --no-web --api-env development` و `dast-lite.mjs --no-web`
      برای سطح API سبز؛ سطح وب/پیش‌نمایش SSG در این دور اجرا نشد.
    - docker: فقط `docker compose config -q` سبز؛ daemon در این محیط در دسترس نیست.
  - **مستندات:** `docs/operations/runbooks/migration-job.md`، `docs/engineering/tech-debt.md`،
    `docs/security/quality-gates.md`، `docs/dod/g1-readiness.md` و
    `docs/roadmap/development-plan.md` به‌روزرسانی شدند.
- **◑ تأییدنشده/محدود/باز:**
  - **CI روی GitHub:** HEAD فعلی هنوز push/CI نشده؛ آخرین CI سبز ثبت‌شده run ‏`48981884915` روی
    `c5f12d2` است و job `e2e` هرگز روی GitHub اجرا نشده. اجرای اسکریپت bash مهاجرت،
    `nginx -t`/docker build، `anchore/sbom-action` و runnerهای Linux فقط در صورت push تأیید
    می‌شوند.
  - **jobهای lighthouse/e2e/وب:** `build:ssg`/`check-ssr`/`verify-ssr`/lhci و job `e2e` در این
    دور محلی دوباره اجرا نشدند؛ بررسی هدر/DAST سطح وب با `preview:ssg` هم اجرا نشد. Docker/WSL
    در دسترس نیست و `compose up`/nginx/build image تأیید نشده.
  - **باقی موارد باز:** سایر اقلام ⛔/◑ G0–G5 (Docker compose، apply/PITR، ZAP روی staging،
    runtime واقعی Redis/MinIO/observability/Hangfire، SMTP/key ring، PSP/حقوقی/داده/عکاسی/KPI و
    Soft Launch) بدون تغییر باز هستند.

## به‌روزرسانی تکمیلی — داده/انتشار/ایمیل/مشاهده‌پذیری (۲۰۲۶-۱۲-۲۵)

> این به‌روزرسانی لایهٔ کد/تست محلی/static مشاهده‌پذیری ایمیل، گیت کارکنان و صف/چک‌لیست
> انتشار و UI ادمین و اصلاح lookup دسته‌ای listing را ثبت می‌کند. CI روی GitHub برای HEAD
> فعلی اجرا نشده (آخرین run سبز `48981884915` روی `c5f12d2`؛ job `e2e` هرگز روی GitHub اجرا
> نشده) و هیچ‌یک از اقلام ⛔/◑ G1 (Docker compose، apply/PITR، ZAP روی staging، runtime واقعی
> Redis/MinIO/observability/Hangfire، SMTP بیرونی و PSP/حقوقی/داده/عکاسی/KPI) را نمی‌بندد؛
> وضعیت G0–G5 تغییر نمی‌کند.

- **✅ پیاده‌سازی و تأیید محلی:**
  - **ایمیل/مشاهده‌پذیری:** شمارنده‌های `velora.email.outbox.sent`، `.failed`،
    `.dead_lettered` و `.not_configured` و gaugeهای `velora.email.outbox.pending`،
    `velora.email.outbox.dead_lettered` و `velora.email.outbox.oldest_pending_age` (ثانیه) روی
    meter ‏`Velora` اضافه شدند. `EmailOutboxProcessor` شمارنده‌ها را در پیامدهای تحویل افزایش
    می‌دهد و `EmailOutboxHealthCheck` با یک snapshot و یک `now` مشترک، gaugeها را از طریق
    `VeloraDiagnostics.SetEmailOutboxBacklog` به‌روزرسانی می‌کند و نتیجهٔ readiness را می‌سازد.
    گروه `velora-slo-email` با چهار alert (`VeloraEmailOutboxDeadLettered` page؛
    `VeloraEmailOutboxFailureRateHigh`/`VeloraEmailOutboxNotConfigured`/
    `VeloraEmailOutboxBacklogOld` ticket) به `infra/observability/alert-rules.yaml` اضافه شد.
    تست‌ها: `EmailOutboxMetricsTests` **۲/۲**،
    `TransactionalEmailApiTests.Processor_and_health_check_expose_email_outbox_metrics`،
    `runtime-wiring.test.mjs` **۱۰/۱۰** و `check-runtime-wiring.mjs` سبز.
  - **انتشار خودرو:** `GET .../publication-checklist` اکنون احراز هویت + `Catalog:read` می‌خواهد
    (۴۰۱ ناشناس، ۴۰۳ مشتری/پشتیبانی) و `GET .../publication-queue` (کارکنان، `Catalog:read`)
    همهٔ وضعیت‌های انتشار را با `canPublish`/شمارش بلاکر و هشدار/`unsatisfiedBlockers` برمی‌گرداند؛
    قواعد آن با `GetChecklistAsync` یکسان و با تست برابری صف/چک‌لیست تأیید شده است. UI بخش
    `#admin-publication` در `AdminConsolePage` (صف، چک‌لیست ۷ قلمی fa/en، دکمه‌های گذار بر اساس
    وضعیت/نقش، خطای ۴۰۰/۴۰۳/۴۰۹، حالت بدون دسترسی) اضافه شد؛ نوشتن‌ها با CSRF/`Idempotency-Key`
    از `api.post` عبور می‌کنند.
  - **کارایی/داده:** `ListListingsHandler` از lookup تک‌تک به `IVehicleInfoLookup.GetManyAsync`
    دسته‌ای (یک `WHERE id IN (...)`) منتقل شد؛ ۱۲ درخواست هم‌زمان listing در اجرای محلی همه ۲۰۰
    برگرداندند.
  - **گیت‌های محلی:** build ‏Release **۰ warning/۰ error**؛ unit **۴۵۴/۴۵۴**؛ architecture
    **۸/۸**؛ integration هدفمند `TransactionalEmailApiTests` +
    `CatalogVehiclePublicationApiTests` **۱۱/۱۱** (۲m۱۹s)؛
    `dotnet format Velora.slnx --verify-no-changes --no-restore` سبز؛
    `typecheck`/`lint`/`lint:css`/`lint:i18n`/`lint:forbidden` سبز؛ `quality:test` **۶۳/۶۳**؛
    تست MSW جدید `quality-tests/admin-publication.spec.ts` **۲/۲** (۶٫۷s، شامل axe)؛
    OpenAPI بدون drift (**۹۹ path**)؛ E2E کامل روی دیتابیس تازه **۶۲/۶۲** (۳۲٫۴s) و
    `admin-console` جدا **۲/۲** (۱۰٫۴s)؛ تحویل ایمیل E2E از outbox به Mailpit محلی تأیید شد
    (`sent=8`، `pending=0`، `dead=0`؛ مجموع Mailpit ۱۰).
  - **مستندات:** `docs/adr/ADR-027-vehicle-publication.md`،
    `docs/operations/email-delivery.md`، `docs/operations/observability.md`،
    `docs/operations/slo.md`، `docs/api/openapi.json`، `docs/roadmap/development-plan.md` و
    `docs/engineering/tech-debt.md` به‌روزرسانی شدند.
- **◑ تأییدنشده/محدود/باز:**
  - **مشاهده‌پذیری واقعی:** Docker/WSL در این محیط نیست؛ scrape/firing واقعی alertهای
    `velora-slo-email` روی Prometheus/Alertmanager و تأیید نام خروجی هم‌خانواده‌ی
    `velora.email.outbox.dead_lettered` (counter با پسوند `_total` و gauge بدون پسوند) در اولین
    scrape تأییدنشده است؛ Alertmanager فقط sink محلی دارد.
  - **تست E2E انتشار:** E2E واقعی جریان انتشار با نقش کارمند اضافه نشد چون مسیر bootstrap نقش
    کارمند در E2E وجود ندارد (نقش‌دهی نیازمند Admin + StepUp است)؛ پوشش در سطح integration و
    تست MSW است، نه E2E واقعی.
  - **CI روی GitHub:** HEAD فعلی push/CI نشده؛ jobهای `e2e`/lighthouse و runnerهای Linux فقط با
    push تأیید می‌شوند.
  - **باقی موارد باز:** سایر اقلام ⛔/◑ G0–G5 (Docker compose، apply/PITR، ZAP روی staging،
    runtime واقعی Redis/MinIO/observability/Hangfire، SMTP بیرونی، PSP/حقوقی/داده/عکاسی/KPI و
    Soft Launch) بدون تغییر باز هستند.

## به‌روزرسانی تکمیلی — بستهٔ بصری: پالت‌ها، Light Recipes و استودیوی تم (۲۰۲۶-۱۲-۲۷)

> این به‌روزرسانی فقط لایهٔ فرانت‌اند/تجربهٔ بصری را ثبت می‌کند و وضعیت G0–G5 یا گیت‌های
> حقوقی/زیرساختی را تغییر نمی‌دهد؛ CI روی GitHub برای HEAD این دور اجرا نشده و commit بدون
> push است.

- **✅ پیاده‌سازی و تأیید محلی:**
  - **کاتالوگ تم:** سه پالت روشن جدید (`zarrin-qalam`، `mah-kavir`، `firouzeh-dawn`) و چهار
    پالت تیرهٔ جدید (`orosi-night`، `abnus-silver`، `anar-yalda`، `sahar-baran`) اضافه شدند؛
    مجموع **۴۲ تم** (۲۳ قبلی + ۱۴ تیره + ۵ روشن) در `themes.ts`، `theme-init.js`،
    `themeLabels.ts`، `styles.css`، پیام‌های fa/en، `public/theme-init.js` و گاردهای ایستا
    هم‌گام‌اند. `--footer-text` هر پنج تم روشن روشن است و کنتراست AA همهٔ جفت‌های معنایی و
    توقف‌های CTA حفظ شد.
  - **Light Recipes:** هفت دستور در `src/Clients/web/src/theme/lightRecipes.ts` با پالت +
    جلای سطح + شدت نور + زاویهٔ بازتاب + سرعت هاله تعریف شدند. `themeStore` کنش اتمیک
    `applyLightRecipe` و تشخیص دستور فعال را دارد؛ `ThemeSwitcher` فهرست سریع دستورها را کنار
    ۴۲ پالت نشان می‌دهد و `ThemeStudio` کارت‌های دستور، پیش‌نمایش جلوه‌ها، اعمال اتمیک، اشتراک
    `?a=&b=&recipe=`، نشان «فعال» و override گزینهٔ Reduce Effects را پوشش می‌دهد. هر پنج
    کنترل بعد از اعمال دستور همچنان مستقل‌اند و هیچ Web Storage استفاده نشد.
  - **تست/گیت‌های محلی:** `pnpm quality:test` **۶۴/۶۴**؛ `node --test
    tools/quality/lib/theme.test.mjs tools/quality/lib/brand.test.mjs
    tools/quality/lib/frontend.test.mjs` **۳۰/۳۰**؛ `web` ‏`typecheck`/`lint`/`lint:css`/
    `build` سبز؛ `lint:i18n`/`lint:forbidden` سبز؛ `web:size` سبز (JS ۲۴۸٫۴/۳۸۰، CSS
    ۳۵٫۴/۶۰، بزرگ‌ترین asset ۱۵۶٫۳/۲۲۰ KiB gzip)؛ `pnpm web:quality` **۴۳۰/۴۳۰**
    (۲٫۱m؛ visual **۳۴/۳۴** شامل ۱۵ بیس‌لاین جدید Windows، route-a11y **۲۸۸/۲۸۸** شامل
    پنج تم روشن + پنل باز تم/Light Recipes و contrast **۳/۳** شامل ۴۲ تم و تعامل دستورها)؛
    `web:quality:storybook` **۳۵/۳۵** و `web:quality:pwa` **۳/۳**؛ E2E تم با mock محلی
    **۱۳/۱۳**؛ `link-check` (۱۱۸ فایل) و `git diff --check` سبز.
  - **مستندات:** `docs/brand/themes.md`، `design-tokens.md`، `components.md`، `brand-book.md`،
    `logo.md`، `usage-guide.md`، `docs/README.md`، `docs/engineering/frontend-quality.md`،
    `docs/security/quality-gates.md` و `docs/roadmap/reality-matrix.md` به‌روزرسانی شدند.
- **◑ تأییدنشده/محدود/باز:**
  - **پلتفرم/CI:** بیس‌لاین‌های Visual (۳۴ فایل: ۹ پایه + ۲۵ روشن) فقط Windows/Chromium هستند و
    در CI لینوکس اجرا نمی‌شوند؛ CI روی GitHub برای HEAD فعلی اجرا نشده (آخرین run سبز مستند
    `48981884915` روی `c5f12d2`، job `e2e` هرگز روی GitHub اجرا نشده)؛ Lighthouse و بازبینی
    دستی صفحه‌خوان/Firefox/Safari/موبایل واقعی انجام نشده است.
  - **E2E واقعی:** تست‌های E2E تم در این دور با mock محلی اجرا شدند، نه با backend/PG زنده؛
    Docker/WSL در این محیط نیست و runtime واقعی compose/S3/Redis/MinIO/Hangfire/observability
    تأیید نشده است.
  - **دامنه:** موارد انتخاب‌نشده (FeatureFlagGate، OfflineShelf، MediaAccentProvider،
    ContrastLens، ThemeGallery، Mvp0PaymentTimeline و لوگوهای پیشنهادی) اضافه نشدند؛ 6C
    همچنان پیش‌فرض-خاموش/معوق است؛ سایر اقلام ⛔/◑ G0–G5 و Soft Launch بدون تغییر باز هستند.
