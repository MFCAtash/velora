# VELORA

پلتفرم کاتالوگ و تجارت خودرو با معماری **Modular Monolith** روی .NET 10 و React.
این مخزن، اسکلت **فاز ۰** است: یک Vertical Slice کامل (Catalog / Brands) از دامنه تا API و
Mock فرانت، به‌همراه زیرساخت محلی، CI و مستندات مهندسی.

> وضعیت: اسکافولد فاز ۰ — داده‌ی خودروها فعلاً **نمونه** است و باید با داده‌ی تأییدشده
> جایگزین شود. تصمیم‌های معماری در [`docs/adr`](docs/adr/README.md) ثبت شده‌اند.

## پیش‌نیازها

| ابزار | نسخه |
|---|---|
| .NET SDK | 10.0.101 (پین‌شده در `global.json`) |
| Node.js | 22 یا بالاتر |
| pnpm | 9.12.0 |
| Docker + Compose | برای PostgreSQL و Redis |

## شروع سریع

```powershell
# ۱) دیتابیس و کش
docker compose up -d db cache

# ۲) بک‌اند (مهاجرت و Seed در Development خودکار اجرا می‌شود)
dotnet run --project src/Host/Velora.Api

# ۳) فرانت با Mock (MSW) — نیازی به بک‌اند ندارد
pnpm install
pnpm web:dev

# یا کل استک در کانتینر (API + SPA پشت nginx روی http://localhost:8080)
docker compose --profile app up --build
```

- API: `http://localhost:5080` — OpenAPI در `/openapi/v1.json`، سلامت در `/health/live` و `/health/ready`
- وب: `http://localhost:5173`
- PostgreSQL: `localhost:5432` / دیتابیس `velora` / کاربر `velora` / رمز `velora_dev`
- Redis: `localhost:6379`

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

# تست‌های یکپارچه به دیتابیس نیاز دارند
$env:VELORA_TEST_DB = 'Host=localhost;Port=5432;Database=velora_test;Username=velora;Password=velora_dev'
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

## مجوز

هنوز تعیین نشده است. تا تصمیم حقوقی، این مخزن خصوصی تلقی شود.
