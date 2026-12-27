# VELORA

پلتفرم کاتالوگ و تجارت خودرو با معماری **Modular Monolith** روی .NET 10 و React.

> وضعیت: **G1 (زیرساخت + CI + Observable + Backup) و بیشتر MVP-0 پیاده‌سازی شده‌اند**؛
> کاتالوگ، جست‌وجو، مقایسه، علاقه‌مندی/گاراژ، درخواست خرید/سفارش، CRM/ادمین، Auth/MFA،
> SEO/SSG دوزبانه (۱۳۴ مسیر) و Audit/Idempotency آماده‌اند. داده‌ی خودروها فعلاً **نمونه**
> (۲۹ خودرو/۱۳ برند) است و باید با داده‌ی تأییدشده جایگزین شود؛ پرداخت PSP/Escrow (MVP-1)
> و استقرار ابری/PITR واقعی (Terraform، ابزار PITR/pgBackRest و wiring محلی آماده‌اند اما
> `apply`/آزمون runtime انجام نشده) در فازهای بعدی هستند. تصمیم‌های معماری در
> [`docs/adr`](docs/adr/README.md) و وضعیت صادقانه در [`docs/dod/g1-readiness.md`](docs/dod/g1-readiness.md) ثبت شده‌اند.

## پیش‌نیازها

| ابزار | نسخه |
|---|---|
| .NET SDK | 10.0.101 (پین‌شده در `global.json`) |
| Node.js | 22 یا بالاتر |
| pnpm | 9.12.0 |
| PostgreSQL | ۱۷ — یا کلاستر پرتابل بدون Docker، یا `docker compose` (اختیاری) |

## شروع سریع

### مسیر پیشنهادی محلی (بدون Docker)

یک متغیر مشترک (`VELORA_DB_URL`) همه‌ی ماژول‌ها را به یک دیتابیس وصل می‌کند؛ همان
متغیری که ابزارهای `tools/db/*` استفاده می‌کنند. اسکریپت زیر کلاستر پرتابل
PostgreSQL را بالا می‌آورد، منتظر آمادگی دیتابیس می‌ماند، متغیرها را ست می‌کند و
API را اجرا می‌کند (مهاجرت و Seed در Development خودکار انجام می‌شود).

```powershell
# یک‌بار: نصب کلاستر پرتابل (F:\pg) — جزئیات در runbook
pnpm db:pg:setup

# هر بار: بالا آوردن دیتابیس + متغیرها + API روی http://127.0.0.1:5080
pnpm dev:up

# فرانت با Mock (MSW) — نیازی به بک‌اند ندارد
pnpm install
pnpm web:dev
```

- راهنمای کامل کلاستر پرتابل: [`docs/operations/runbooks/local-postgres-native.md`](docs/operations/runbooks/local-postgres-native.md)
- پورت پیش‌فرض کلاستر محلی همین مخزن `55432` است (روی برخی ماشین‌ها سرویس
  ویندوزی `postgresql-x64-*` پورت `5432` را اشغال می‌کند).
- Mailpit پرتابل (بدون Docker) برای تأیید واقعی SMTP/outbox: `pnpm mailpit:setup` و سپس
  `pnpm mailpit:start` (SMTP `127.0.0.1:1025`، UI/API `http://127.0.0.1:8025`) یا
  `pnpm dev:up -- -WithMailpit`؛ `dev:up` مسیر پایدار key ring را در
  `artifacts\dev\dp-keys` ست می‌کند تا ردیف‌های outbox بین rebuildها خوانا بمانند. جزئیات:
  [`docs/operations/email-delivery.md`](docs/operations/email-delivery.md).

### مسیر Docker (اختیاری)

```powershell
# ۱) دیتابیس و کش
docker compose up -d db cache

# ۲) بک‌اند (مهاجرت و Seed در Development خودکار اجرا می‌شود)
dotnet run --project src/Host/Velora.Api

# یا کل استک در کانتینر (API + وب پشت nginx روی http://localhost:8080)
# ایمیج وب خروجی Prerender‌شده را سرو می‌کند؛ ابتدا با API در حال اجرا:
#   $env:Seo__BaseUrl = 'https://velora.example'
#   pnpm --dir src/Clients/web run build:ssg
docker compose --profile app up --build
```

> کانتینر `api` فقط `VELORA_DB_URL` را می‌گیرد و همان یک مقدار به همه‌ی ماژول‌ها
> تزریق می‌شود؛ یک `ConnectionStrings__<Module>` صریح همیشه اولویت دارد.

- API: `http://localhost:5080` — OpenAPI در `/openapi/v1.json`، سلامت در `/health/live` و `/health/ready`
- وب: `http://localhost:5173`
- PostgreSQL: مسیر پرتابل `127.0.0.1:55432`، مسیر Docker `localhost:5432` / دیتابیس `velora` / کاربر `velora` / رمز `velora_dev`
- Redis: `localhost:6379` — در compose سبد خرید از adapter Redis استفاده می‌کند؛ در صورت قطعی Redis به fallback in-process برمی‌گردد و `/health/ready` وضعیت `Degraded` را گزارش می‌کند (carts بین instanceها مشترک نیستند). در Development/test پیش‌فرض `Memory` است.
- MinIO: API/کنسول `localhost:9000`/`localhost:9001` — سرویس `minio-init` bucket `velora-media` را می‌سازد و فقط `processed/*` را ناشناس‌خوان می‌کند؛ quarantine خصوصی است. رسانه‌ی processed در compose از همان قرارداد `http://localhost:8080/media/processed/...` (پروکسی nginx) سرو می‌شود.
- Observability (compose): Prometheus `http://localhost:9090`، Alertmanager `http://localhost:9093`، blackbox-exporter `http://localhost:9115`؛ collector متریک‌ها را روی `8889` و OTLP روی `4317/4318` ارائه می‌دهد. Alertmanager فقط sink محلی است (بدون receiver واقعی paging/email). Docker/WSL در این محیط در دسترس نبود، بنابراین این سرویس‌ها فقط از نظر config/static بررسی شده‌اند و runtime آن‌ها تأیید نشده است.

> دیتابیس با locale غیر-C (`C.UTF-8`) و extensionهای `pg_trgm`/`unaccent`/`citext`/`pgcrypto`
> و schemaهای `infra/catalog/identity/media/commerce/reporting` bootstrap می‌شود
> (`docker/initdb/00-verify-locale-and-extensions.sql`). اگر locale درست نباشد، init عمداً fail می‌شود.

برای اتصال فرانت به بک‌اند واقعی، `VITE_ENABLE_MOCKS=false` تنظیم کنید (پروکسی Vite به
`localhost:5080` می‌رود).

## دستورها

```powershell
dotnet build Velora.slnx
dotnet test tests/Velora.UnitTests
dotnet test tests/Velora.Architecture.Tests

# تست‌های یکپارچه به دیتابیس نیاز دارند؛ روی کلاستر پرتابل از پورت 55432 استفاده کنید
# (pnpm dev:up این متغیر را از قبل ست می‌کند)
$env:VELORA_TEST_DB = 'Host=127.0.0.1;Port=55432;Database=velora_test;Username=velora;Password=velora_dev'
dotnet test tests/Velora.IntegrationTests

# داده
pnpm data:validate
pnpm data:normalize
pnpm data:build

# وب
pnpm web:lint
pnpm lint:i18n
pnpm lint:forbidden
pnpm web:build
pnpm web:size          # بودجه‌ی gzip هر asset
pnpm web:quality       # Quality Suite محلی (mock) شامل visual
pnpm web:quality:visual # فقط Visual Regression؛ گیت محلی Windows/Chromium (در CI لینوکس نیست)

# SEO/SSR: نیازمند API در حال اجرا با Seo__BaseUrl = SITE_ORIGIN (پیش‌فرض https://velora.example)
pnpm --dir src/Clients/web run build:ssg     # Prerender ۱۳۴ مسیر دوزبانه (۶۷ صفحه × fa/en) از داده‌ی واقعی API
pnpm ssr:check                               # بازرسی HTML/Crawler، JSON-LD، payload، sitemap
pnpm --dir src/Clients/web run preview:ssg   # پیش‌نمایش خروجی SSG روی http://127.0.0.1:4173
node src/Clients/web/scripts/verify-ssr.mjs  # Hydration، ناوبری SPA، RTL/LTR (نیازمند preview:ssg)

# دیتابیس: بکاپ/بازیابی/صحت‌سنجی (نیازمند pg_dump/pg_restore/psql)
$env:VELORA_DB_URL = 'Host=localhost;Port=5432;Database=velora;Username=velora;Password=velora_dev'
pnpm db:backup

# OpenAPI (API در حال اجرا در Development)
pnpm openapi:export
```

## Messaging و سلامت
- Outbox/Inbox مقاوم در برابر خطا: claim با `FOR UPDATE SKIP LOCKED` + lease، backoff نمایی،
  dead-letter، و inbox یکتا برای هر consumer. جزئیات و triage:
  [`docs/operations/runbooks/outbox-relay.md`](docs/operations/runbooks/outbox-relay.md).
- `/health/live` فقط زنده بودن process را می‌گوید؛ `/health/ready` دیتابیس و backlog outbox را
  به‌صورت JSON برمی‌گرداند (در production بدون جزئیات حساس).
- پیکربندی production در startup اعتبارسنجی می‌شود (`StartupConfigurationGuard`)؛ جزئیات:
  [`docs/security/secrets-management.md`](docs/security/secrets-management.md).
- ایمیل تراکنشی (تأیید ثبت‌نام و بازیابی رمز): صف دوام‌آور `identity.email_outbox`، ارسال SMTP،
  retry/dead-letter و health check ‏`identity-email`؛ وضعیت تأییدشده/تأییدنشده و پیکربندی:
  [`docs/operations/email-delivery.md`](docs/operations/email-delivery.md).

## دیدِ عمومی کاتالوگ (ADR-027)

مسیرهای خواندن ناشناس کاتالوگ (فهرست، جست‌وجو، پیشنهادها، جزئیات، مشخصات/ویژگی‌ها،
facets و sitemap) همیشه `Archived` را پنهان می‌کنند و با
`Catalog:Visibility:RequirePublishedForPublicReads=true` فقط خودروی `Published` را نشان
می‌دهند. پیش‌فرضِ کد `true` (امن برای Production) است؛ `appsettings.Development.json`
آن را `false` می‌کند تا Seed نمونه تا پیش از دادهٔ تأییدشده قابل مرور بماند. مسیرهای
کارکنان (آپلود مدیا، چک‌لیست/گذار انتشار، import) از این فیلتر مستثنا هستند.

## جست‌وجوی کاتالوگ (ADR-005 / ADR-032)

جست‌وجوی متنی روی read model (`catalog.vehicle_search_documents`) با PostgreSQL FTS + `pg_trgm`
و نرمال‌سازی فارسی در لایهٔ برنامه اجرا می‌شود. مسیر خواندن **دو مرحله‌ای** است: ابتدا predicate
ارزان (FTS + زیررشته) تا سقف `Catalog:Search:CandidateCap` (پیش‌فرض `500`) سنجیده می‌شود؛
اگر نتیجه در سقف بود، COUNT دقیق و شاخهٔ trigram (بازیابی غلط املایی) اجرا می‌شود؛ وگرنه یک
مجموعهٔ کاندیدای کران‌دار رتبه‌بندی می‌شود و پاسخ `totalCount = cap` را همراه پرچم
`totalCapped = true` برمی‌گرداند (UI: «{count}+ نتیجه»). پوشش مقیاس پذیرفته‌شده: p95 ≤ 150ms
تا ~۵۰٬۰۰۰ سند؛ شرط بازبینی = عبور کاتالوگ از ~۵۰k سند.

## SEO/SSR و Prerender (ADR-003)

گزینهٔ پذیرفته‌شده **React Router + Vite SSR/Prerender ایستا** است: صفحات عمومی (`/`،
`/catalog`، `/about`، `/compare`، `/articles`، `/articles/:slug`، `/offline`، هر
`/vehicles/:id` و هر آگهی عمومی `/listings/:reference`) در زمان Build با دادهٔ واقعی API روی
سرور رندر می‌شوند — **دوزبانه:** نسخهٔ فارسی در ریشهٔ مسیر (`/...`) و نسخهٔ انگلیسی زیر
`/en/...` (جمعاً **۱۳۴ مسیر:** ۶۷ صفحه × ۲ زبان، **۲۵۸ بلوک JSON-LD**؛ مسیرهای محتوا/آفلاین
فقط وقتی پرچم عمومی متناظر روشن باشد پیش‌رندر می‌شوند) — و خروجی، HTML کامل با
title/description/canonical/hreflang/OG و JSON-LD (بدون `offers`/VIN) است. دادهٔ
Hydration در فایل هش‌دار بیرونی `/ssg-data/<route>.<hash>.js` با `defer` قرار می‌گیرد (سازگار با
CSP `script-src 'self'`) و Entry کوچک `main.tsx` بارگذاری React را پس از LCP/تعامل کاربر انجام
می‌دهد. پوستهٔ تمیز SPA در `dist/app-shell.html` نگهداری می‌شود و fallback مسیرهای غیرپیش‌رندر
در preview/nginx/SW است. `sitemap.xml` تولیدشده در Build، `public/sitemap.xml` و Endpoint API
(`/api/v1/catalog/seo/sitemap.xml`): `dist/sitemap.xml` از فهرست دقیق مسیرهای پیش‌رندر (۱۳۴ URL)
ساخته می‌شود، اما `public/sitemap.xml` و Endpoint API کاتالوگ هم‌چنان ۱۲۲ URL کاتالوگ را برمی‌گردانند
(هم‌راستاسازی آن‌ها با مسیرهای محتوا/مقایسه یک شکاف ثبت‌شده است)؛ همه با `fa`/`en`/`x-default` و
`lst_...` برای آگهی‌ها هستند و آگهی‌های Draft/Archived در Prerender و sitemap نیستند. زبان از
مسیر URL تعیین می‌شود؛ `?lang=` قدیمی به‌صورت کلاینتی به `/` یا `/en/...` عادی‌سازی می‌شود.
Prerender فقط وقتی موفق می‌شود که `Seo:BaseUrl` API با `SITE_ORIGIN` برابر باشد.

- پیش‌نمایش محلی: `node src/Clients/web/scripts/serve-ssg.mjs` (نگاشت Clean URL + gzip + پروکسی API)
- Production: `docker/nginx/nginx.conf` (`try_files $uri $uri/index.html $uri/ /app-shell.html`) و
  `docker/web.Dockerfile` که فقط `dist` پیش‌رندر‌شده را می‌پذیرد (ابتدا `build:ssg` اجرا شود).
- CI: job ‏`lighthouse` با PostgreSQL + API، `build:ssg`، `ssr:check`، `verify-ssr` و فاز
  Lighthouse محلی/CI با `node tools/perf/lighthouse/run.mjs` (۷ مسیر × fa/en × mobile/desktop =
  ۲۸ اجرا با آستانه‌های Performance ≥ 0.90، A11y ≥ 0.95، BP ≥ 0.95، SEO ≥ 0.95 و LCP ≤ 2.5s،
  CLS ≤ 0.1، TBT ≤ 200ms)؛ job ‏`web` فقط Build ساده + بودجهٔ حجم را اجرا می‌کند. گزارش اجرای
  محلی ۲۸/۲۸ در [`docs/quality/reports/2026-12-27-0216e69-local.md`](docs/quality/reports/2026-12-27-0216e69-local.md).
- نتیجه و محدودیت‌ها: [`docs/poc/results/seo-ssr-poc-report.md`](docs/poc/results/seo-ssr-poc-report.md)
  و [`ADR-003`](docs/adr/ADR-003-seo-ssr.md).

## ساختار مخزن

```
velora/
├─ src/
│  ├─ BuildingBlocks/          Domain / Application / Infrastructure / Contracts
│  ├─ Modules/Catalog/         Domain / Application / Infrastructure / Api / Contracts
│  ├─ Host/Velora.Api/         Composition Root
│  └─ Clients/web/             React + Vite + MSW
├─ tests/                      Unit / Architecture / Integration
├─ data/                       Schema، قالب ورودی و Seed
├─ tools/vehicle-data/         Validate / Normalize / Build seed / Image manifest
├─ docs/                       Roadmap، ADR، DoD، Risk Register، PoC
├─ docker/                     Dockerfile و initdb
├─ compose.yaml
└─ Velora.slnx
```

## قواعد معماری

- `Domain → ∅`، `Application → Domain`، `Infrastructure → Application`، `Api → Application`.
- هر ماژول Schema و Migration مستقل دارد؛ Outbox مشترک در Schema `infra`.
- ارتباط بین ماژول‌ها فقط از `Contracts` و Integration Eventها؛ بدون Query مستقیم به
  Schema ماژول دیگر.
- این قواعد با `NetArchTest` در هر Build بررسی می‌شوند.

جزئیات: [ADR-006](docs/adr/ADR-006-domain-ownership.md)،
[ADR-013](docs/adr/ADR-013-modular-monolith.md)،
[ADR-017](docs/adr/ADR-017-centralized-outbox.md).

## داده‌ی خودرو

1. داده را در قالب [`data/vehicle-intake.template.csv`](data/vehicle-intake.template.csv) یا
   JSON مطابق [`data/vehicle-intake.schema.json`](data/vehicle-intake.schema.json) آماده کنید.
2. `pnpm data:validate` — خطاها و هشدارها را برطرف کنید.
3. `pnpm data:normalize` و سپس `pnpm data:build` — Seed و Fixtureهای MSW ساخته می‌شوند.
4. تصاویر را با `node tools/vehicle-data/scripts/image-manifest.mjs <dir>` فهرست کنید تا
   نام‌های فارسی و ابعاد و SHA-256 درست ثبت شوند.

راهنمای کامل: [`data/README.md`](data/README.md).

## برش MVP

- **MVP-0 (Concierge، ۶ تا ۸ هفته):** کاتالوگ، جستجو، مقایسه، Lead، پیش‌فاکتور دستی، CRM
  حداقلی، پرداخت حواله‌ای، SEO پایه.
- **MVP-1 (Commerce، ۱۰ تا ۱۴ هفته):** قیمت‌گذاری چندارزی، Checkout، بیعانه/Escrow،
  رزرو سخت، قرارداد الکترونیک، CRM کامل.

جزئیات: [ADR-018](docs/adr/ADR-018-mvp-split.md) و
[نقشه راه v4.2](docs/roadmap/VELORA-Roadmap-v4.2.txt).

## مستندات

- [فهرست مستندات](docs/README.md)
- [ADRها](docs/adr/README.md)
- [Definition of Done](docs/definition-of-done.md)
- [Risk Register](docs/risk-register.md)
- [PoC جستجو](docs/poc/search-poc.md)
- [PoC SEO/SSR](docs/poc/seo-ssr-poc.md)
- [گزارش نتیجهٔ PoC SEO/SSR](docs/poc/results/seo-ssr-poc-report.md)

## مجوز

هنوز تعیین نشده است. تا تصمیم حقوقی، این مخزن خصوصی تلقی شود.
