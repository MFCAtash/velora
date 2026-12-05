# G1 Readiness — Phase 0 (واقعی)

وضعیت‌ها: **✅ انجام و تأییدشده در این محیط** · **◑ کد کامل، اجرای runtime تأیید نشده** ·
**⛔ مسدود به محیط/تأمین خارجی** · **▶ شروع نشده**.

آخرین به‌روزرسانی: ۲۰۲۶-۱۲-۰۵ (پس از Durable Messaging + Observability + CI hardening).

| # | آیتم G1 (§۳۴.۲) | وضعیت | شاهد / یادداشت |
|---|---|---|---|
| 1 | Solution + BuildingBlocks + Catalog + Identity | ✅ | `dotnet build` 0/0؛ ۵ Architecture test |
| 2 | CPM + WaE + analyzers + `dotnet format` | ✅ | `Directory.Packages.props`, `Directory.Build.props` |
| 3 | Unit tests | ✅ | 73 passed |
| 4 | Architecture tests | ✅ | 5 passed (لایه‌ها + مالکیت) |
| 5 | Integration tests (PG) | ◑ | 8 test نوشته شد (شامل outbox/inbox)؛ اجرا نیازمند PG |
| 6 | PostgreSQL provisioning: locale غیر-C + extensions + schemas | ◑ | `docker/initdb/00-...sql` + CI؛ **اجرا نشده** |
| 7 | Durable outbox: SKIP LOCKED + lease + backoff + dead-letter | ◑ | `EfOutboxRelaySource`, `OutboxProcessor`; unit ✅ |
| 8 | Durable inbox + dedupe | ◑ | `EfInboxStore`, `InboxConsumer`; unit ✅ |
| 9 | Outbox relay hosted service | ◑ | `OutboxRelayHostedService` (drain + backoff) |
| 10 | Health: live/ready + outbox lag | ◑ | `/health/live`, `/health/ready` JSON |
| 11 | Observability: OTel SDK + OTLP + metrics + correlation | ◑ | OTel 1.21 wired؛ **export اجرا نشده** |
| 12 | Serilog no-PII + request correlation | ✅ | `Program.cs`, `CorrelationIdMiddleware` |
| 13 | Production config fail-fast | ✅ | `StartupConfigurationGuard` + 8 unit test |
| 14 | Backup / restore / verify tools | ◑ | `tools/db/*`؛ روی PG واقعی اجرا نشده |
| 15 | CI: build/test/format/vulnerable/gitleaks/SBOM/CodeQL | ◑ | `.github/workflows/ci.yml`؛ روی GitHub اجرا نشده |
| 16 | CI: integration با PG17 + locale غیر-C | ◑ | job `backend` |
| 17 | OpenAPI artifact | ◑ | job `openapi` + `tools/openapi/export.mjs` |
| 18 | Web build + lint + size budget | ✅ (build/lint/size) | `tools/perf/size-budget.mjs` → OK |
| 19 | k6 smoke + Lighthouse config | ◑ | `tools/perf/*`؛ ابزار نصب/اجرا نشده |
| 20 | `docker compose up` کل | ⛔ | Docker daemon خطای 500 می‌دهد؛ WSL نصب نیست |
| 21 | Secret Manager + IaC apply | ⛔ | تصمیم cloud/region و بودجه باز است |
| 22 | PITR / WAL archiving | ⛔ | نیازمند object storage + pgBackRest؛ طراحی در runbook |
| 23 | DAST (ZAP) روی staging | ⛔ | staging وجود ندارد |
| 24 | Redis/MinIO/Mailpit/Hangfire runtime | ⛔ | compose config موجود؛ runtime تأیید نشده |
| 25 | PoCهای P0 نهایی + ADR-003/005 | ◑ | PoC جستجو انجام شد؛ ADR-003/005 نهایی‌سازی باز |

## معیار خروج G1
1. CI سبز روی GitHub (شامل integration با PG non-C).
2. `docker compose up` + `/health/ready` سالم + relay در حال drain.
3. OTLP در collector دیده شود و SLO/alert پایه ثبت شود.
4. بکاپ/restore drill مستند و اجراشده.
5. هیچ‌کدام از موارد ⛔ باقی نماند (یا با ADR صریح به فاز بعد منتقل شود).

## به‌روزرسانی — ۲۰۲۶-۱۲-۰۵ (G1 پیشرفت‌های لحظه‌ای)
- **✅** پوشش unit تکمیل شد: `OutboxHealthCheck` (thresholds + dead-letter + empty backlog) با EF InMemory.
- **✅** `docker/web.Dockerfile` (SPA + nginx) و compose service `web` (profile `app`) جایگزین `nginx` خام شد.
- **✅** CI: job `docker` (compose config + nginx -t) و lint gates وب (`lint:i18n` + `lint:forbidden` + build).
- **✅** `tools/lint/no-forbidden-patterns.mjs` (web-storage / eval / innerHTML).

## چه چیزی در این نوبت **تغییر نکرد**
- Identity همچنان InMemory است (EF `identity` + cookie auth باقی است).
- Catalog فقط Brands slice است؛ VehicleModel/Trim/Spec/Media/Import مربوط به مرحله ۴ است.
- داده‌ی واقعی/مجوز/عکاسی، Legal، PSP و بودجه همچنان ورودی شما هستند.
