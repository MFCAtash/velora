# سیاست SLO + گزارش ماهانه (§۴۱.۹ + §۲۹ + §۳۴.۱۰)

> **وضعیت (فاز ۴ — ۲۰۲۶-۱۲-۳۱):** اهداف و ۱۹ alert rule (۸ page + ۱۱ ticket) در چهار گروه
> `velora-slo-availability`، `velora-slo-latency`، `velora-slo-outbox`، `velora-slo-email`
> تعریف شده‌اند و wiring محلی آن‌ها در compose اضافه شد: collector متریک‌ها را روی `:8889`
> expose می‌کند، Prometheus همان‌جا + probe `/health/ready` + probe `/healthz` در alert-forwarder
> + scrape خود Alertmanager/blackbox را انجام می‌دهد و `infra/observability/alert-rules.yaml`
> را load و به Alertmanager می‌فرستد (`docker/otel/config.yaml`،
> `docker/prometheus/prometheus.yml`، `docker/alertmanager/alertmanager.yml`،
> `docker/blackbox/blackbox.yml`). در فاز ۴ این‌ها اضافه/سخت شدند:
> - هر ۱۹ alert دارای `annotations.runbook_url` به runbook موجود در repo است
>   (`runbooks/on-call.md`، `runbooks/outbox-relay.md`، `docs/operations/email-delivery.md`) و
>   کاتالوگ کامل alertها/مسیرها در [`runbooks/on-call.md`](runbooks/on-call.md) است.
> - هشدارهای `VeloraAlertmanagerDown`، `VeloraAlertForwarderDown` (self-monitoring خط هشدار) و
>   `VeloraOutboxBacklogOld` (سن قدیمی‌ترین pending outbox >۶۰s) اضافه شدند؛
>   `VeloraOutboxDeadLettered` هم counter و هم gauge ردیف‌های dead-letter را پوشش می‌دهد و
>   `VeloraOutboxFailureRateHigh` برچسب `module` را حفظ می‌کند.
> - Alertmanager مسیرهای صریح `page` (تکرار ۱h) و `ticket` (تکرار ۱۲h) و `inhibit_rules` برای
>   جلوگیری از نویز symptom هنگام `VeloraReadinessUnhealthy`/`VeloraTelemetryPipelineDown` دارد.
> - داشبورد Grafana پنل‌های burn-rate (۱h/۶h/۳d)، oldest pending outbox، P95 جست‌وجو، و سلامت
>   Alertmanager/alert-forwarder را دارد.
> - گارد ایستای جدید `pnpm security:observability` (`tools/security/check-observability-wiring.mjs` +
>   تست‌های Node) قواعد/runbookها/متریک‌ها/مسیرها/dashboard را enforce می‌کند و اسکریپت drill
>   `tools/ops/alert-drill.mjs` (`pnpm alerts:drill`) برای تست تحویل synthetic alert (page/ticket،
>   firing/resolved) اضافه شده است.
> **با این حال هیچ‌کدام runtime تأییدنشده‌اند:** Docker/WSL در این محیط در دسترس نیست،
> `compose up` اجرا نشده و scrape/firing واقعی مشاهده نشده؛ بررسی فعلی config/static است
> (`tools/security/check-runtime-wiring.mjs` و `security:observability`). alert-forwarder فقط
> sink محلی دارد (بدون paging/email واقعی). بک‌اند ابری به‌صورت opt-in در
> `infra/terraform/observability.tf` تعریف شده (AMP workspace + Alertmanager با receiver SNS +
> rule namespace از `alert-rules.yaml` + IAM remote-write) اما apply/ingestion/تحویل واقعی
> تأییدنشده است و collector ابری deploy نشده (کار P5/G4). export واقعی OTLP با exporter debug در collector مستقل native اثبات شده بود
> (قلم ۱۱ G1)، نه scrape Prometheus.
> در ۲۰۲۶-۱۲-۲۵ هشدار `VeloraCartRedisFallback` بر پایهٔ gauge
> `velora.cart.redis_fallback_active` اضافه شد؛ metric با unit/integration محلی و alert با
> static check تأیید شده‌اند، اما firing واقعی آن هم تا اجرای compose تأییدنشده است.
> در همان تاریخ گروه `velora-slo-email` (چهار alert برای dead-letter، نرخ شکست، relay
> پیکربندی‌نشده و backlog قدیمی) و متریک‌های `velora.email.outbox.*` اضافه شدند؛ metric با
> unit/integration محلی و alertها با static check تأیید شده‌اند، اما scrape/firing واقعی آن‌ها
> نیز تا اجرای compose تأییدنشده است.

| سرویس | SLI | هدف SLO | پنجره |
|---|---|---|---|
| API کلی | availability | 99.9% | 30d |
| API latency | P95 | < 500ms | 30d |
| **Search** | P95 | **< 300ms** | 30d |
| Catalog SSR/صفحه | TTFB/LCP | TTFB≤800ms / LCP≤2.5s | 30d |
| **Outbox sync** | event→index lag P95 | **≤ 5s** | 30d |
| **Email delivery** | dead-letter = 0 و سن قدیمی‌ترین pending | **< 300s** (readiness در ۳۰۰s `Degraded`؛ هشدار ticket در ۶۰۰s) | 30d |
| Payment/Order | correctness | no lost/double | 30d |
| Webhook | delivery success | ≥ 99% + retry/DLQ | 30d |
| Restore | RTO/RPO | تمرین واقعی (G4) | quarterly |

## سیگنال‌های واقعی موجود در کد (مبنای اندازه‌گیری)

| SLI | سیگنال | منبع در کد |
|---|---|---|
| Availability | نسبت 2xx/3xx/4xx به کل + probe روی `/health/ready` | متریک `http.server.request.duration` ‏(AspNetCore instrumentation)؛ readiness در `OutboxHealthCheck` و `CartHealthCheck` (قطع Redis → `Degraded` با status 200) |
| API latency ‏P95 ‏<500ms | هیستوگرام `http.server.request.duration` با بُعد `http_route` | `Observability.cs` ‏(`AddAspNetCoreInstrumentation`، به‌جز `/health`) |
| Search ‏P95 ‏<300ms | همان هیستوگرام روی routeهای `/api/v1/catalog/vehicles` و `.../search/suggestions` | قرارداد OpenAPI ‏(72 path)؛ route label در متریک با `/` انتهایی هم می‌آید |
| Outbox lag ‏P95 ‏≤5s | **proxy فعلی:** قدیمی‌ترین پیام pending ‏(`oldestSeconds` در payload ‏`/health/ready`) | `OutboxHealthCheck`: ‏Degraded ‏≥60s، ‏Unhealthy ‏≥600s یا dead-letter ‏≥1 |
| Outbox ‏سلامت ارسال | شمارنده‌های `velora.outbox.processed/.failed/.dead_lettered` و هیستوگرام `velora.outbox.batch.duration` ‏(ms) | `VeloraDiagnostics.cs` + ‏`OutboxProcessor.cs` ‏(activity: ‏`outbox.process_batch`) |
| Cart fallback | gauge `velora.cart.redis_fallback_active` (۱ = fallback فعال، ۰ = سالم/بازیابی‌شده) | `VeloraDiagnostics.cs` + ‏`RedisCartSessionStore.cs`؛ alert `VeloraCartRedisFallback` در `infra/observability/alert-rules.yaml` |
| Email delivery | counterهای `velora.email.outbox.sent/.failed/.dead_lettered/.not_configured` و gaugeهای `pending`، `dead_lettered` و `oldest_pending_age` (ثانیه) | `VeloraDiagnostics.cs` + ‏`EmailOutboxProcessor.cs` + `EmailOutboxHealthCheck.cs`؛ گروه `velora-slo-email` در `infra/observability/alert-rules.yaml` |
| Runtime/DB | ‏`process.runtime.dotnet.*`؛ ‏`pg_stat_statements` ‏(DB) | `AddRuntimeInstrumentation`؛ extension در provisioning |

**نکتهٔ صادقانهٔ outbox:** هدف ‏P95 ‏≤5s به‌معنای lag سرتاسری event→index است؛ امروز
اندازه‌گیری سرتاسری در consumer instrument نشده و `oldestSeconds` ‏(proxy سمت صف) مبناست.
gateهای readiness ‏(60s/600s) عمداً سست‌تر از SLO هستند تا readiness فقط در اشباع واقعی
بیفتد؛ alertها با burn-rate و شاخص‌های پیش‌رو (شکست ارسال، مدت batch) زودتر هشدار می‌دهند.

## Error budget و burn-rate alert

- بودجهٔ خطای 99.9% در 30 روز ≈ **43 دقیقه** downtime معادل.
- alertها در `infra/observability/alert-rules.yaml` (گروه‌های `velora-slo-availability`،
  ‏`velora-slo-latency`، ‏`velora-slo-outbox`، ‏`velora-slo-email`) با روش multi-window/multi-burn-rate:
  ‏page سریع ‏14.4× ‏(1h+5m)، ‏page کند ‏6× ‏(6h+30m)، ‏ticket ‏>1× ‏(3d+6h).
- برچسب `slo` در قواعد هشدار یکی از `availability`، `latency`، `search-latency`، `outbox`،
  `email` است؛ مسیر هر alert و runbook آن در [`runbooks/on-call.md`](runbooks/on-call.md) فهرست
  شده و با `pnpm security:observability` بررسی می‌شود.
- **سیاست error budget:** وقتی `VeloraApiFastBurnRate` firing است، انتشار/دیپلوی جدید تا رفع
  علت متوقف می‌شود؛ وقتی بودجه ۳۰روزه تمام شد، تمرکز تیم روی reliability freeze و اقدامات
  اصلاحی است تا بودجه دوباره پر شود (مالک تصمیم: incident commander + product owner).
- نام metricها در فایل rules، ترجمهٔ Prometheus از نام‌های OTel است (نقطه→`_`، پسوند `_total`
  برای counter، واحد `s→_seconds` و `ms→_milliseconds`) — **قبل از فعال‌سازی روی اولین scrape
  واقعی راستی‌آزمایی شود** (در هدر فایل rules هم ثبت شده).
- پیش‌نیازهای backend: ‏Prometheus + ‏Alertmanager + exporter ‏Prometheus در collector +
  ‏blackbox_exporter برای probe ‏`ready` در compose تعریف و با static check سیم‌کشی شده‌اند
  (`docker/otel/config.yaml`، `docker/prometheus/prometheus.yml`، `docker/blackbox/blackbox.yml`).
  اجرای واقعی آن‌ها روی Docker/WSL (در این محیط موجود نیست) و استقرار ابری (P5/G4) هنوز
  تأییدنشده است؛ اولین scrape باید نام متریک‌ها و آستانه‌ها را تأیید کند.
- ‏`VeloraTelemetryPipelineDown` و `VeloraProbeExporterDown` جای `VeloraApiInstanceDown` (job
  ناموجود `velora-api`) را گرفتند و `VeloraReadinessUnhealthy` روی
  `probe_success{instance=~".*/health/ready.*"} == 0` است. probe فقط status غیر‌200 را
  می‌بیند و `Degraded` بودن cart (fallback در قطعی Redis، همچنان HTTP 200) را نمی‌بیند؛
  برای همین gauge `velora.cart.redis_fallback_active` (بدون unit تا Prometheus پسوند واحد
  اضافه نکند و نام `velora_cart_redis_fallback_active` بماند) و alert
  `VeloraCartRedisFallback` (ticket، ‏`max(...) == 1` به‌مدت 1m) اضافه شد. نام gauge باید
  روی اولین scrape واقعی تأیید شود و firing واقعی این alert هنوز runtime تأییدنشده است
  (Docker/WSL در دسترس نیست).

## شدت‌بندی alert

| شدت | موارد (نام alert) | واکنش |
|---|---|---|
| **page** | `VeloraApiFastBurnRate`، `VeloraApiSlowBurnRate`، `VeloraReadinessUnhealthy`، `VeloraTelemetryPipelineDown`، `VeloraAlertmanagerDown`، `VeloraAlertForwarderDown`، `VeloraOutboxDeadLettered`، `VeloraEmailOutboxDeadLettered` | اقدام فوری (ack ظرف ۱۵ دقیقه، تشدید T+15/T+30؛ نقش‌ها و مسیر: [`runbooks/on-call.md`](runbooks/on-call.md)؛ receiver واقعی تا soft-launch تنظیم/تست شود) |
| **ticket** | `VeloraApiBudgetBurnTicket`، `VeloraApiLatencyP95High`، `VeloraSearchLatencyP95High`، `VeloraCartRedisFallback`، `VeloraProbeExporterDown`، `VeloraOutboxFailureRateHigh`، `VeloraOutboxBatchDurationHigh`، `VeloraOutboxBacklogOld`، `VeloraEmailOutboxFailureRateHigh`، `VeloraEmailOutboxNotConfigured`، `VeloraEmailOutboxBacklogOld` | رسیدگی در ساعات کاری، قبل از اتمام بودجه |

## بازبینی هفتگی KPI/SLO (weekly review)

- **مالک:** product owner + engineering on-call (تا پیش از soft-launch به‌صورت رسمی نام‌گذاری شود؛
  در [`launch-readiness.md`](launch-readiness.md) به‌عنوان آیتم باز ثبت شده است).
- **ورودی‌ها:** داشبورد Grafana `velora-overview`، شمار firing/مدت هر alert و alertهای inhibited،
  درصد بودجهٔ باقی‌مانده و burn rate، P95 API/Search، outbox lag/dead-letter، email
  backlog/dead-letter، cart fallback، سلامت scrape/Alertmanager/alert-forwarder و وضعیت backup.
- **خروجی:** تصمیم‌های اقدام‌پذیر (مالک/تاریخ)، تیونینگ آستانه‌ها فقط با baseline واقعی، و
  به‌روزرسانی runbook در همان هفته؛ صورت‌جلسه در incident log/issue ثبت شود.
- **بازبینی ماهانه:** گزارش کامل ماهانه طبق چک‌لیست پایین این سند.

## SLIهای آینده (تعریف آماده، فعال‌سازی با فاز مربوطه)

- **Payment/Order correctness (no lost/double):** سفارش از Phase B با saga ساخته و با timeline
  اندازه‌گیری می‌شود (ایجاد idempotent از تأیید مالی + رزرو hard خودرو + جبران لغو)؛ پرداخت
  PSP و reconciliation پس از MVP-1 به همین SLI اضافه می‌شوند.
- **Webhook delivery ≥99%:** پس از MVP-1 ‏(PSP) با متریک delivery/retry/DLQ.
- **Restore RTO/RPO:** drill فصلی طبق `runbooks/database-restore.md` (اولین drill اجراشده:
  2026-12-12، قلم ۱۴ G1 — restore logical در scratch + ‏verify ‏strict). RDS PITR retention در
  Terraform و ابزار `restore-pitr.mjs`/template ‏pgBackRest آماده‌اند اما apply/drill واقعی
  PITR انجام نشده؛ اهداف عددی RTO/RPO در G4.

## گزارش ماهانه (چک‌لیست)

1. دستیابی هر SLI در پنجرهٔ 30 روزه و درصد بودجهٔ باقی‌مانده.
2. breachها: کدام alert، چه زمانی، علت و اقدام اصلاحی.
3. شمار firing هر alert و تیونینگ thresholdها بر اساس baseline واقعی.
4. وضعیت drill فصلی restore و backlog ‏dead-letterها.

**Error budget + burn-rate alert** + SLO فعال (G4) + on-call + runbook. **گزارش ماهانه** وضعیت + breach + اقدام. **Performance budget route-based** + Lighthouse CI + size-limit (§۴۴.۴) + k6 (G4).
