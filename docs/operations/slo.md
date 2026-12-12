# سیاست SLO + گزارش ماهانه (§۴۱.۹ + §۲۹ + §۳۴.۱۰)

> **وضعیت (۲۰۲۶-۱۲-۱۲، G1):** اهداف زیر تعریف و alert ruleها نوشته و اعتبارسنجی (YAML) شدند
> (`infra/observability/alert-rules.yaml`). **هیچ بک‌اند مانیتورینگی هنوز اجرا نیست** (Docker در
> محیط فعلی خراب است؛ استقرار Prometheus/Alertmanager کار P5/G4 است — enforcement پس از
> استقرار). export واقعی OTLP در collector مستقل اثبات شده (قلم ۱۱ G1).

| سرویس | SLI | هدف SLO | پنجره |
|---|---|---|---|
| API کلی | availability | 99.9% | 30d |
| API latency | P95 | < 500ms | 30d |
| **Search** | P95 | **< 300ms** | 30d |
| Catalog SSR/صفحه | TTFB/LCP | TTFB≤800ms / LCP≤2.5s | 30d |
| **Outbox sync** | event→index lag P95 | **≤ 5s** | 30d |
| Payment/Order | correctness | no lost/double | 30d |
| Webhook | delivery success | ≥ 99% + retry/DLQ | 30d |
| Restore | RTO/RPO | تمرین واقعی (G4) | quarterly |

## سیگنال‌های واقعی موجود در کد (مبنای اندازه‌گیری)

| SLI | سیگنال | منبع در کد |
|---|---|---|
| Availability | نسبت 2xx/3xx/4xx به کل + probe روی `/health/ready` | متریک `http.server.request.duration` ‏(AspNetCore instrumentation)؛ readiness در `OutboxHealthCheck` |
| API latency ‏P95 ‏<500ms | هیستوگرام `http.server.request.duration` با بُعد `http_route` | `Observability.cs` ‏(`AddAspNetCoreInstrumentation`، به‌جز `/health`) |
| Search ‏P95 ‏<300ms | همان هیستوگرام روی routeهای `/api/v1/catalog/vehicles` و `.../search/suggestions` | قرارداد OpenAPI ‏(72 path)؛ route label در متریک با `/` انتهایی هم می‌آید |
| Outbox lag ‏P95 ‏≤5s | **proxy فعلی:** قدیمی‌ترین پیام pending ‏(`oldestSeconds` در payload ‏`/health/ready`) | `OutboxHealthCheck`: ‏Degraded ‏≥60s، ‏Unhealthy ‏≥600s یا dead-letter ‏≥1 |
| Outbox ‏سلامت ارسال | شمارنده‌های `velora.outbox.processed/.failed/.dead_lettered` و هیستوگرام `velora.outbox.batch.duration` ‏(ms) | `VeloraDiagnostics.cs` + ‏`OutboxProcessor.cs` ‏(activity: ‏`outbox.process_batch`) |
| Runtime/DB | ‏`process.runtime.dotnet.*`؛ ‏`pg_stat_statements` ‏(DB) | `AddRuntimeInstrumentation`؛ extension در provisioning |

**نکتهٔ صادقانهٔ outbox:** هدف ‏P95 ‏≤5s به‌معنای lag سرتاسری event→index است؛ امروز
اندازه‌گیری سرتاسری در consumer instrument نشده و `oldestSeconds` ‏(proxy سمت صف) مبناست.
gateهای readiness ‏(60s/600s) عمداً سست‌تر از SLO هستند تا readiness فقط در اشباع واقعی
بیفتد؛ alertها با burn-rate و شاخص‌های پیش‌رو (شکست ارسال، مدت batch) زودتر هشدار می‌دهند.

## Error budget و burn-rate alert

- بودجهٔ خطای 99.9% در 30 روز ≈ **43 دقیقه** downtime معادل.
- alertها در `infra/observability/alert-rules.yaml` (گروه‌های `velora-slo-availability`،
  ‏`velora-slo-latency`، ‏`velora-slo-outbox`) با روش multi-window/multi-burn-rate:
  ‏page سریع ‏14.4× ‏(1h+5m)، ‏page کند ‏6× ‏(6h+30m)، ‏ticket ‏3×/1× ‏(1d/3d).
- نام metricها در فایل rules، ترجمهٔ Prometheus از نام‌های OTel است (نقطه→`_`، پسوند `_total`
  برای counter، واحد `s→_seconds` و `ms→_milliseconds`) — **قبل از فعال‌سازی روی اولین scrape
  واقعی راستی‌آزمایی شود** (در هدر فایل rules هم ثبت شده).
- پیش‌نیازهای backend که هنوز مستقر نیستند: ‏Prometheus + ‏Alertmanager، ‏exporter ‏Prometheus
  در collector (مسیر P5 در `P5-P6-Deployment-Launch.md`) و ‏blackbox_exporter برای probe ‏`ready`.

## شدت‌بندی alert

| شدت | موارد | واکنش |
|---|---|---|
| **page** | burn-rate سریع/کند، dead-letter ‏>0، readiness probe ‏2m ناموفق، instance down ‏2m | اقدام فوری (on-call: تعیین‌نشده — مالکیت فعلی یک‌نفرهٔ توسعه) |
| **ticket** | latency ‏P95 ‏API/Search، نرخ شکست ارسال outbox، مدت batch ‏p95 ‏>5s، burn ‏3d ‏>1 | رسیدگی در ساعات کاری، قبل از اتمام بودجه |

## SLIهای آینده (تعریف آماده، فعال‌سازی با فاز مربوطه)

- **Payment/Order correctness (no lost/double):** سفارش از Phase B با saga ساخته و با timeline
  اندازه‌گیری می‌شود (ایجاد idempotent از تأیید مالی + رزرو hard خودرو + جبران لغو)؛ پرداخت
  PSP و reconciliation پس از MVP-1 به همین SLI اضافه می‌شوند.
- **Webhook delivery ≥99%:** پس از MVP-1 ‏(PSP) با متریک delivery/retry/DLQ.
- **Restore RTO/RPO:** drill فصلی طبق `runbooks/database-restore.md` (اولین drill اجراشده:
  2026-12-12، قلم ۱۴ G1 — restore در scratch + ‏verify ‏strict). اهداف عددی RTO/RPO در G4.

## گزارش ماهانه (چک‌لیست)

1. دستیابی هر SLI در پنجرهٔ 30 روزه و درصد بودجهٔ باقی‌مانده.
2. breachها: کدام alert، چه زمانی، علت و اقدام اصلاحی.
3. شمار firing هر alert و تیونینگ thresholdها بر اساس baseline واقعی.
4. وضعیت drill فصلی restore و backlog ‏dead-letterها.

**Error budget + burn-rate alert** + SLO فعال (G4) + on-call + runbook. **گزارش ماهانه** وضعیت + breach + اقدام. **Performance budget route-based** + Lighthouse CI + size-limit (§۴۴.۴) + k6 (G4).
