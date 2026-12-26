# §۴۲ تصمیم‌های لازم از سمت کاربر (G0) — باید تأیید شوند

**وضعیت: پیشنهاد/پیش‌فرض نقشه‌راه + ADR موجود؛ نیازمند تأیید شما.** تا بستن **G0** فاز ۰ (G1) متوقف است (§۳۴.۱/۳۶).

> **لاگ تصمیم‌های باز G0:** [`docs/governance/open-decisions.md`](../governance/open-decisions.md) — رجیستر ۱۱ تصمیم باز با گزینه‌ها، مالک پیشنهادی، موعد، وابستگی و وضعیت.

| # | سؤال (§۴۲) | پیشنهاد نقشه‌راه/ADR | وضعیت |
|---|---|---|---|
| 1 | نو یا کارکرده؟ | **نو (MVP); کارکرده C1** (ADR-014 پذیرفته) | **نیاز تأیید شما** |
| 2 | بازار(های) لانچ + مشتری اصلی | ADR-008 (باز) | ⛔ |
| 3 | مدل تیم: الف۴/ب۱-۲/ج برون‌سپاری | §۳۳ (باز) | ⛔ |
| 4 | Direct Sales + مالکیت موجودی vs واسطه‌گری | **Direct Sales + مالکیت** (ADR-006) | پیشنهاد؛ تأیید |
| 5 | منبع داده + تصویر (قرارداد/دستی/تأمین‌کننده + مجوز) | §۲۴ (باز) | ⛔ |
| 6 | هدف Soft Launch + بودجه‌ی ماهانه | ADR-009 (باز) | ⛔ |
| 7 | تأیید معماری سه‌ردیفه + حذف/تعویق ۳D/AI | ADR-013 + MoSCoW Won't | پیشنهاد؛ تأیید |
| 8 | تأیید MVP-0/MVP-1 + معیار خروج | **ADR-018** | پیشنهاد؛ تأیید |
| 9 | انتخاب SEO/SSR (ADR-003) تا هفته‌ی ۱ فاز ۰ | **ADR-003 + PoC** | ✅ پذیرفته: گزینه A (React Router + Prerender ایستا) |
| 10 | تأیید BFF ادمین (ADR-004) یا token | **ADR-004** | پذیرفته؛ تأیید |
| 11 | تأیید Search/Reporting Read Model (ADR-016) | **ADR-016** | پذیرفته؛ تأیید |

## ADRهای P0 پیش از G1
ADR-001✅ ADR-002✅ **ADR-003✅** ADR-004✅ **ADR-005✅** ADR-006✅ **ADR-008⛔ ADR-009⛔ ADR-007⛔** ADR-013✅ ADR-014✅ + (ADR-012 فاز۳) + (ADR-010/011 پس MVP). **ارزیابی ۲ ارائه‌دهنده‌ی پرداخت/Escrow + لجستیک + PoC داده ۳ سناریو (Stock/Build-to-Order/Allocation) + PoC جستجو✅ + PoC SEO✅ + مشورت حقوقی + Data Strategy + KPI/MVP success + Roadmap Now/Next/Later + Risk.**

---

## انتخاب‌های کاربر (ثبت‌شده، G0 در حال بستن)

| # | سؤال | انتخاب کاربر |
|---|---|---|
| پایه | معماری + پشته | **Modular Monolith سه‌ردیفه (ADR-013) + Clean + DDD انتخابی + Dispatcher داخلی + .NET10/PG/Redis + React+TS+Vite + Python AI پس MVP + پیشنهادی کامل من** |
| 1 | نو/کارکرده | **فقط نو MVP-0/1 (ADR-014)** |
| 2 | بازار لانچ + ارز | **آمریکا + اروپا بر مبنای USD** (docs/discovery/market-selection.md + **ADR-008**) |
| 2b | کشور/ایالت عملیاتی اول (G0-OD-01) | **آلمان + یک ایالت آمریکا به انتخاب مشاور حقوقی آمریکا** (انتخاب ۲۰۲۶-۱۲-۲۶؛ ترجیح ثبت‌شده، مشروط به Legal Gate و تعیین ایالت) |
| 3 | مدل تیم | **الف) تیم ۴ نفره** |
| 3b | RACI تیم ۴ نفره (G0-OD-04) | **تأیید RACI پیشنهادی §۲.۴ (۲۰۲۶-۱۲-۲۶)**: Product/PO + Data & Content؛ Tech Lead/Backend؛ Frontend/Full-stack؛ QA/DevOps/Platform + نقش‌های بیرونی |
| 4 | Direct Sales + مالکیت | **Direct Sales + مالکیت موجودی (ADR-006)** |
| 5 | منبع داده + مجوز | **کاربر CSV/JSON + pipeline من + عکاسی اختصاصی + ≥۸ تصویر + ≥۱۶۰۰px + مجوز** + **~۵۰ Trim Verified**؛ **انتخاب ۲۰۲۶-۱۲-۲۶ (G0-OD-08): تعویق برنامهٔ دقیق تا قرارداد تأمین‌کننده/عکاس**؛ **انتخاب ۲۰۲۶-۱۲-۲۶ (G0-OD-09): تعویق/بازنگری ورود دادهٔ واقعی و هدف ≥۵۰ Trim Verified تا امضای قرارداد تأمین‌کننده و دادهٔ واقعی** |
| 6 | Soft Launch + بودجه | **Soft Launch: گزینه A — ۱۶ هفته از بستن G0/G1 (انتخاب ۲۰۲۶-۱۲-۲۶)؛ بودجه: تعیین پس از Pricing Calculator رسمی (انتخاب روش ۲۰۲۶-۱۲-۲۶؛ تا آن زمان فقط Staging فعال؛ عدد باز)** |
| 6b | ابر/ریجن و اعمال IaC (G0-OD-10) | **تعویق انتخاب ابر/ریجن و apply تا تعیین بودجه (انتخاب ۲۰۲۶-۱۲-۲۶)؛ پیشنهاد مرجع AWS eu-central-1 + Terraform باز می‌ماند** |
| 7 | سه‌ردیفه + 3D/AI | **تأیید سه‌ردیفه** + **تعویق رسمی 3D/AI/LLM تا پس از MVP (انتخاب ۲۰۲۶-۱۲-۲۶ — G0-OD-11؛ بازگشایی فقط در C5/C6 با گیت‌ها و پیش‌فرض خاموش)** |
| 8 | MVP-0/1 | **تأیید + معیار خروج (ADR-018)** |
| 9 | SEO/SSR | **اجرای PoC جستجو + SEO + بستن ADR-003/005** → ADR-003 گزینه A (Prerender ایستا) و ADR-005 پذیرفته شدند |
| 9b | موتور جستجو | **PostgreSQL FTS + pg_trgm + CTYPE غیر-C + fallback (ADR-005)** |
| 10 | BFF ادمین | **BFF admin.* + Host-only + MFA (ADR-004)** |
| 11 | Read Model | **Search + Reporting مستقل (ADR-016)** |
| ADR P0 | بستن پیش G1 | **ADR-003✅/005✅/008/009/007/006-PoC** |
| PoCها | §۳ همه ۶ | **همه انتخاب** (جستجو/SEO/بازار/۲ پرداخت/لجستیک/PoC داده ۳ سناریو) |
| پرداخت | ADR-007 | **MVP-0 حواله+اثبات+تأیید دستی / MVP-1 Hosted Checkout+بیعانه / C1 Escrow + حواله بانکی دستی + کدام PSP؟ ۲ گزینه بررسی** (ADR-007)؛ **انتخاب ۲۰۲۶-۱۲-۲۶: ارزیابی موازی دو گزینه + درخواست Sandbox/نرخ‌نامه از ≥۲ ارائه‌دهنده + ماتریس وزن‌دار** |
| حواله/Escrow | مدل | **حواله بانکی دستی** baseline + PSP + Escrow |
| حقوقی | Legal Gate | **هنوز نمی‌دانم + G4**؛ **انتخاب ۲۰۲۶-۱۲-۲۶: Legal Gate باز بماند و کارهای غیروابسته ادامه یابد؛ Go/No-Go/Soft Launch تا نظر حقوقی مجاز نیست** |
| KPI | عدد | **پیشنهاد من + عدد من + G5** (docs/discovery/kpi.md)؛ **تعیین/بازنگری پس از دادهٔ واقعی و ۹۰ روز Soft Launch (انتخاب ۲۰۲۶-۱۲-۲۶؛ اعداد فعلی مقدماتی)** |
| Docker | runtime | **بدون Docker این محیط + Compose کامل + روی CI** |
| Compose | سرویس | **همه db/cache/minio/mailpit/nginx/otel/api** |
| Hangfire | jobs | **Hangfire(PostgreSQL) + Redis** (+ outbox relay خودمان) |
| OTel | obs | **OTel SDK + Collector + OTLP + dashboards + alerts + NU1902 pin** |
| Secret/IaC | infra | **Secret Manager + Terraform/Pulumi + UTF8 CTYPE + extensions** |
| امنیت | runtime | **actual SAST + DAST ZAP + SBOM + gitleaks + NU1902 + PenTest G4 + PITR restore G4 + SLO** (+SLO بدون همه CD/signed...) |
| فاز۱ | کامل | **تمام موارد §۶.۲.۶ + i18n + a11y + OpenAPI + Figma + Lighthouse** |
| مسیر | بحرانی | **A→0→2→3→4→5→6→7→Launch + فاز۱ موازی** |
| فاز۲..۷ | ماژول‌ها | **همه + اولویت G0→G1→مسیر بحرانی** |
| C1..C8 | پس MVP | **همه** |
| §۴۱/۴۰ | اسناد | **همه + link-check** (SLO/monthly انتخاب نشد؛ موجود) |

**بخش انتخابی این نوبت:** **بستن G0 + ADR-008/009/007 + PoCها** (بدون Docker/اینترنت + حقوقی/پرداخت نهایی + داده‌ی واقعی نهایی + موارد خارجی G1..G5 باقی‌مانده).

---

## بسته‌ی تصمیم‌های G0 (۲۰۲۶-۱۲-۱۸) — پیشنهادها، نه تأیید

بسته‌ی اجرایی با گزینه‌ها، پیشنهاد عددی، برآورد هزینه و وابستگی‌ها:
[`g0-decision-pack.md`](g0-decision-pack.md). وضعیت هر مورد:

| موضوع | وضعیت | مرجع |
|---|---|---|
| RACI تیم ۴ نفره | تأیید کاربر (۲۰۲۶-۱۲-۲۶): RACI پیشنهادی §۲.۴ | `g0-decision-pack.md` §۲.۴ + [`open-decisions.md`](../governance/open-decisions.md) |
| کشور/ایالت عملیاتی اول (US/EU) | انتخاب کاربر (۲۰۲۶-۱۲-۲۶): آلمان + یک ایالت آمریکا؛ باز و مشروط به Legal Gate و تعیین ایالت | `g0-decision-pack.md` §۲.۱ + [`legal-gate-brief.md`](../compliance/legal-gate-brief.md) + [`open-decisions.md`](../governance/open-decisions.md) |
| Soft Launch | انتخاب کاربر (۲۰۲۶-۱۲-۲۶): گزینه A — ۱۶ هفته از بستن G0/G1 (بدون تاریخ تقویمی قطعی) | ADR-009 + `g0-decision-pack.md` §۲.۲ + [`open-decisions.md`](../governance/open-decisions.md) |
| بودجه‌ی ماهانه | انتخاب روش کاربر (۲۰۲۶-۱۲-۲۶): تعیین پس از Pricing Calculator رسمی؛ تا آن زمان فقط Staging (~۱۱۰–۱۸۰ دلار) فعال؛ عدد نهایی باز | ADR-009 + `g0-decision-pack.md` §۲.۳ + [`open-decisions.md`](../governance/open-decisions.md) |
| اهداف عددی KPI | انتخاب کاربر (۲۰۲۶-۱۲-۲۶): تعیین پس از دادهٔ واقعی و ۹۰ روز Soft Launch؛ اهداف ۹۰ روزه فعلی مقدماتی | [`kpi.md`](kpi.md) + [`open-decisions.md`](../governance/open-decisions.md) |
| PSP/Escrow (ADR-007) | انتخاب روش کاربر (۲۰۲۶-۱۲-۲۶): ارزیابی موازی دو گزینه + ماتریس وزن‌دار؛ نیازمند Sandbox/نرخ‌نامه از ≥۲ ارائه‌دهنده و انتخاب نهایی | ADR-007 + [`open-decisions.md`](../governance/open-decisions.md) |
| داده/عکاسی/مجوز | انتخاب کاربر (۲۰۲۶-۱۲-۲۶): تعویق برنامهٔ دقیق تا قرارداد تأمین‌کننده/عکاس؛ برنامهٔ پیشنهادی/رجیستر برای مرجع | ADR-011 + [`media-licensing.md`](../data/media-licensing.md) + [`open-decisions.md`](../governance/open-decisions.md) |
| ورود دادهٔ واقعی/≥۵۰ Trim Verified (G0-OD-09) | انتخاب کاربر (۲۰۲۶-۱۲-۲۶): تعویق/بازنگری هدف تا امضای قرارداد تأمین‌کننده و دادهٔ واقعی؛ دادهٔ فعلی نمونه است | [`readiness.md`](../data/readiness.md) + [`media-licensing.md`](../data/media-licensing.md) + [`open-decisions.md`](../governance/open-decisions.md) |
| LLM/3D (G0-OD-11) | تأیید کاربر (۲۰۲۶-۱۲-۲۶): تعویق رسمی 3D/AI/LLM تا پس از MVP؛ بازگشایی فقط در C5/C6 با تحقق کامل گیت‌ها و پیش‌فرض خاموش | ADR-010 + ADR-011 + [`open-decisions.md`](../governance/open-decisions.md) |
| میزبانی AWS `eu-central-1` + Terraform | انتخاب کاربر (۲۰۲۶-۱۲-۲۶): تعویق انتخاب و apply تا تعیین بودجه؛ پیشنهاد مرجع باقی است؛ `fmt`/`validate` شده، **apply نشده** | ADR-009 + [`infra/README.md`](../../infra/README.md) + [`open-decisions.md`](../governance/open-decisions.md) |
| Legal Gate (G4) | ⛔ باز — مشاوره انجام نشده؛ انتخاب کاربر (۲۰۲۶-۱۲-۲۶): باز بماند و کارهای غیروابسته ادامه یابد؛ Go/No-Go/Soft Launch تا نظر حقوقی مجاز نیست | [`legal-gate-brief.md`](../compliance/legal-gate-brief.md) + [`open-decisions.md`](../governance/open-decisions.md) |

> **هیچ ردیف «پیشنهادی» در این جدول تأییدشده نیست.** پس از تأیید صریح شما، وضعیت همان ردیف
> به «تأییدشده» تغییر می‌کند و در صورت لزوم ADR مربوطه «پذیرفته‌شده» می‌شود.

---

## G1 — تصمیم‌های پیاده‌سازی (۲۰۲۶-۱۲-۰۵)

| موضوع | تصمیم | مرجع |
|---|---|---|
| Outbox | جدول مشترک `infra.outbox_messages`، claim اتمیک `SKIP LOCKED` + lease، dead-letter | ADR-017 |
| Inbox | `infra.inbox_messages` یکتا برای `(consumer, message_id)`؛ `ON CONFLICT DO NOTHING` | ADR-017 |
| Relay | `OutboxRelayHostedService` با `Outbox:Enabled` (پیش‌فرض) یا آداپتور Hangfire با `Outbox:RelayMode=Hangfire` (یک job تکرارشونده‌ی `outbox-dispatcher`، صف `outbox`، storage پستگرس)؛ `Outbox:Enabled=false` هر دو را خاموش می‌کند | ADR-017 + runbook |
| Config | `StartupConfigurationGuard` در production، aggregate errors، قبل از ساخت Host | secrets-management.md |
| Health | `/health/live` بدون dependency؛ `/health/ready` با tag `ready` (DB + outbox + check `hangfire` در حالت Hangfire) | observability.md |
| Telemetry | OTel 1.21 + OTLP؛ در Development خاموش؛ exporter واقعی در G4 | observability.md |
| DB locale | `C.UTF-8` + extensions + schemaها؛ init fail-fast اگر locale نادرست باشد | search-poc-report.md |
| Backup | logical `pg_dump` + sha256 + manifest؛ PITR در فاز hosting | runbooks/database-restore.md |
| Front i18n | دیکشنری واحد `fa`/`en`، `lang`/`dir` runtime، lint ضد متن hardcoded | `tools/lint/no-hardcoded-text.mjs` |
| SEO/SSR | گزینه A: React Router + Vite SSR/Prerender ایستا؛ دوزبانه: ۱۲۲ مسیر (۶۱ صفحه × fa/en، شامل ۲۹ آگهی)، Payload بیرونی هش‌دار، Hydration تعویقی پس از LCP، sitemap هم‌راستای Build/public/API با `fa/en/x-default`، `verify-ssr` و `ssr:check` در CI | ADR-003 + `docs/poc/results/seo-ssr-poc-report.md` |
| وضعیت | G1 runtime (compose/CI/OTLP/IaC) تأیید نشده و در g1-readiness صادقانه علامت‌گذاری شده | docs/dod/g1-readiness.md |