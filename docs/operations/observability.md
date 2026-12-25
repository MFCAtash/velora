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
  `velora.outbox.dead_lettered`, `velora.outbox.batch.duration`؛ `velora.cart.redis_fallback_active`
  (gauge)؛ و صندوق ایمیل: counterهای `velora.email.outbox.sent/.failed/.dead_lettered/.not_configured`
  و gaugeهای `velora.email.outbox.pending`, `velora.email.outbox.dead_lettered` (تعداد ردیف‌های
  فعلی dead-letter) و `velora.email.outbox.oldest_pending_age` (ثانیه)؛ به‌همراه ASP.NET Core،
  HttpClient و Runtime instrumentation. gaugeهای ایمیل از snapshot واحد `EmailOutboxHealthCheck`
  از طریق `VeloraDiagnostics.SetEmailOutboxBacklog` به‌روزرسانی می‌شوند (۲۰۲۶-۱۲-۲۵).
- **Export**: OTLP (gRPC) فقط وقتی `Otel:Enabled=true` و `Otel:Endpoint` معتبر باشد؛ در
  Development خاموش است تا local بدون collector کار کند. `docker/otel/config.yaml` برای
  collector محلی علاوه بر `debug`، متریک‌ها را با exporter `prometheus` روی `0.0.0.0:8889`
  (با `resource_to_telemetry_conversion.enabled=true` برای نگه‌داشتن `service.name`/environment
  به‌صورت label) ارائه می‌دهد؛ traces/logs همچنان فقط `debug` هستند.
- **Health**:
  - `/health/live` — بدون dependency (liveness).
  - `/health/ready` — checks با tag `ready`: `catalog-db`، `commerce-db`، `inventory-db`،
    `identity-db`، `identity-email` (pending/deadLettered/oldestPendingAt؛ در dead-letter یا
    pending قدیمی‌تر از آستانه `Degraded`)، `outbox` (pending/oldestSeconds/deadLetters)، `hangfire`
    (در حالت Hangfire) و `cart` (`provider`، `redisAvailable`، `fallbackActive`). خروجی JSON است
    و در Development جزئیات را نشان می‌دهد؛ در production فقط status/duration.
  - **Cart:** در Development/test پیش‌فرض `Cart:Provider=Memory` (Healthy، تک‌instance)؛ در compose
    و production `Redis` الزامی است. قطعی Redis باعث fallback in-process می‌شود و `cart` /
    کل `/health/ready` را `Degraded` می‌کند (نه Unhealthy؛ درخواست‌ها ادامه دارند ولی cart بین
    instanceها مشترک نیست و با restart از دست می‌رود). هشدار throttled هر ۳۰ثانیه در لاگ ثبت
    می‌شود و connection string/secret لاگ نمی‌شود.
- **Outbox SLO**: قدیمی‌ترین پیام pending ≤ ۵s (هدف)؛ health در ۶۰s به Degraded و در ۶۰۰s یا
  وجود dead-letter به Unhealthy می‌رود (پیکربندی در `Outbox:Health`).

## استک محلی compose (wiring؛ runtime تأییدنشده)
- `otel-collector` (`otel/opentelemetry-collector-contrib:0.114.0`) کانفیگ `docker/otel/config.yaml`
  را mount می‌کند؛ پورت‌های `4317/4318` ورودی OTLP و `8889` exporter متریک Prometheus است.
- `prometheus` (`prom/prometheus:v2.55.1`) طبق `docker/prometheus/prometheus.yml` این‌ها را
  scrape می‌کند: `otel-collector:8889`، job `blackbox` روی `http://api:8080/health/ready`
  (از طریق `blackbox-exporter:9115`، module `http_2xx` با کد مجاز فقط `200`)، خود
  `blackbox-exporter` و خود Prometheus؛ `infra/observability/alert-rules.yaml` را به‌عنوان
  `rule_files` mount می‌کند و alertها را به `alertmanager:9093` می‌فرستد.
- `alertmanager` (`prom/alertmanager:v0.27.0`) فقط یک receiver به نام `default` بدون paging/email
  دارد؛ alertها فقط در UI محلی `http://localhost:9093` دیده می‌شوند.
- **محدودیت صادقانه:** Docker/WSL در این محیط در دسترس نیست؛ `compose up` اجرا نشده و
  scrape واقعی، نام متریک‌ها، firing alertها و مسیر Alertmanager→receiver تأیید نشده‌اند.
  بررسی فعلی فقط static/config است (`node tools/security/check-runtime-wiring.mjs` + تست‌ها).
  `VeloraTelemetryPipelineDown` (`up{job="otel-collector"} == 0`) و
  `VeloraProbeExporterDown` (`up{job="blackbox-exporter"} == 0`) جای rule قبلی
  `VeloraApiInstanceDown` (job ناموجود `velora-api`) را گرفتند؛ `VeloraReadinessUnhealthy`
  روی `probe_success{instance=~".*/health/ready.*"} == 0` است.
- **شکاف Degraded:** probe فقط status غیر‌200 (مثل `Unhealthy`/503) را alert می‌کند؛ cart در
  fallback با `Degraded` همچنان 200 برمی‌گرداند، پس این حالت فعلاً alert جدا ندارد و فقط در
  payload سلامت (Development/جزئیات) و لاگ دیده می‌شود. متریک/alert اختصاصی cart و receiver
  واقعی on-call باید پیش از production اضافه/تأیید شوند.
- **بک‌اند ابری:** Terraform هنوز Prometheus/Alertmanager/collector را provision نمی‌کند؛
  `otel_endpoint` خالی یعنی صادرات OTLP خاموش و CloudWatch Logs تنها مسیر ابری است.
- **ایمیل (۲۰۲۶-۱۲-۲۵):** گروه هشدار `velora-slo-email` شامل `VeloraEmailOutboxDeadLettered`
  (page)، `VeloraEmailOutboxFailureRateHigh`، `VeloraEmailOutboxNotConfigured` و
  `VeloraEmailOutboxBacklogOld` (ticket) است؛ static wiring با `check-runtime-wiring.mjs` و تست
  منفی آن تأیید شده، اما scrape/firing واقعی روی Prometheus/Alertmanager هنوز تأییدنشده است.
  جزئیات در `docs/operations/email-delivery.md`.

## محدودیت صادقانه
- **OTLP export در این محیط اجرا نشده** (Docker daemon در دسترس نیست)؛ فقط wiring + collector
  config؛ اثبات runtime قبلی با collector مستقل native (۲۰۲۶-۱۲-۱۲) فقط traces/metrics را با
  exporter debug دید، نه scrape واقعی Prometheus.
- **EF Core/Npgsql tracing** اضافه نشده (نیازمند instrumentation بسته‌ی beta است)؛ کوئری‌های
  کند فعلاً از لاگ EF و متریک‌های DB پایش می‌شوند.
- **Grafana/dashboards و بک‌اند ابری** هنوز provisioning نشده‌اند؛ نام متریک‌ها و آستانه‌ها در
  `slo.md` و `alert-rules.yaml` ثابت شده‌اند و باید روی اولین scrape واقعی راستی‌آزمایی/تیون شوند.

## Golden Signals → منابع
| سیگنال | منبع |
|---|---|
| Latency | `http.server.request.duration` (AspNetCore instrumentation) |
| Traffic | همان + request logs |
| Errors | HTTP 5xx + `velora.outbox.failed` |
| Saturation | Runtime metrics (GC/thread pool) + DB pool + outbox backlog |
| Correctness | dead letters + saga/inbox (فازهای بعد) |
