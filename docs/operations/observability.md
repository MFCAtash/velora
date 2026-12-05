# مشاهده‌پذیری (§۲۹ + §۳۴.۲/§۳۴.۱۰ + §۴۰)

## اصول
هر فاز: **log + trace + metric + alert + SLO**؛ no PII in logs; correlation; RFC9457 no-leak. **Serilog** + **OpenTelemetry** + **OTel Collector** + dashboards. **Health checks**: `/health/live`, `/health/ready` (+ `/health/ready` DB). 

## سه نشانه (RED/USE + Golden Signals)
- **Logs**: Serilog JSON console → collector; level; `traceId`/`X-Correlation-Id`; **no PII**; no secrets; safe destructuring.
- **Traces**: OTel ASP.NET Core + Http + EF Core + Npgsql + Hangfire; `traceparent`; **traceId در RFC9457**.
- **Metrics**: request rate/latency/errors; queue; DB pool; outbox lag; reservation; cache; P95 budget (route-based); business KPI.

## Health
- `/health/live`, `/health/ready`, DB health, readiness probe; graceful shutdown.

## SLO + SLI + Alert
- SLI: availability, latency (P95 search <300ms؛ API), error rate, outbox lag ≤5s, sync. **SLO هدف + error budget + گزارش ماهانه (`docs/operations/slo.md`)** + `docs/operations/runbooks/`.
- **Alerts**: burn rate + symptom + runbook link + on-call. **Incident** + **FinOps**.

## پیاده‌سازی فعلی + محدودیت صادقانه
پیاده: **Serilog**, **health**, **`X-Correlation-Id`**, **RFC9457 traceId**, **`Surrogate-Key`**, **no-leak**, no-PII. **OTel SDK + OTLP + Compose `otel-collector` + dashboards/alerts** به‌عنوان پیکربندی اضافه شدند؛ **runtime export در این محیط (بدون Docker + تعارض NU1902 روی نسخه‌ی OTel در NuGet) تأیید نشده است** — نسخه‌ی OTel بدون آسیب‌پذیری باید در CI پین شود + DAST. → `docs/operations/slo.md`.
