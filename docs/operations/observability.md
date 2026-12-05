# مشاهده‌پذیری (§۲۹ + §۳۴.۲/§۳۴.۱۰ + §۴۰)

## اصول
هر فاز: **log + trace + metric + alert + SLO**؛ no PII in logs; correlation; RFC9457 no-leak.
**Serilog** + **OpenTelemetry** + **OTel Collector** + dashboards. **Health checks**:
`/health/live` و `/health/ready`.

## پیاده‌سازی فعلی (G1)
- **Logs**: Serilog console با propertyهای `service`/`environment`؛ `UseSerilogRequestLogging` با
  `CorrelationId`/`RequestHost`/`RequestScheme`؛ health probes در سطح `Verbose` تا نویز نگیرند؛
  هیچ payload/email/توکن لاگ نمی‌شود.
- **Traces**: OTel `AddAspNetCoreInstrumentation` + `AddHttpClientInstrumentation` + source
  `Velora` (activity `outbox.process_batch`). health endpoints از tracing فیلتر می‌شوند.
- **Metrics**: meter `Velora` → `velora.outbox.processed`, `velora.outbox.failed`,
  `velora.outbox.dead_lettered`, `velora.outbox.batch.duration`؛ به‌همراه ASP.NET Core،
  HttpClient و Runtime instrumentation.
- **Export**: OTLP (gRPC) فقط وقتی `Otel:Enabled=true` و `Otel:Endpoint` معتبر باشد؛ در
  Development خاموش است تا local بدون collector کار کند. `docker/otel/config.yaml` برای
  collector محلی (exporter=debug؛ در prod به Tempo/Prometheus/backend واقعی تغییر می‌کند).
- **Health**:
  - `/health/live` — بدون dependency (liveness).
  - `/health/ready` — checks با tag `ready`: `catalog-db` و `outbox` (pending/oldestSeconds/deadLetters).
    خروجی JSON است و در Development جزئیات را نشان می‌دهد؛ در production فقط status/duration.
- **Outbox SLO**: قدیمی‌ترین پیام pending ≤ ۵s (هدف)؛ health در ۶۰s به Degraded و در ۶۰۰s یا
  وجود dead-letter به Unhealthy می‌رود (پیکربندی در `Outbox:Health`).

## محدودیت صادقانه
- **OTLP export در این محیط اجرا نشده** (Docker daemon در دسترس نیست)؛ فقط wiring + collector config.
- **EF Core/Npgsql tracing** اضافه نشده (نیازمند instrumentation بسته‌ی beta است)؛ کوئری‌های
  کند فعلاً از لاگ EF و متریک‌های DB پایش می‌شوند.
- **dashboards/alerts واقعی** (Grafana/Prometheus) هنوز provisioning نشده‌اند؛ نام متریک‌ها و
  آستانه‌ها در `slo.md` و runbookها ثابت شده‌اند تا در IaC مصرف شوند.

## Golden Signals → منابع
| سیگنال | منبع |
|---|---|
| Latency | `http.server.request.duration` (AspNetCore instrumentation) |
| Traffic | همان + request logs |
| Errors | HTTP 5xx + `velora.outbox.failed` |
| Saturation | Runtime metrics (GC/thread pool) + DB pool + outbox backlog |
| Correctness | dead letters + saga/inbox (فازهای بعد) |
