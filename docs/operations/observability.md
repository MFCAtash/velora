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
- `alertmanager` (`prom/alertmanager:v0.27.0`) receiver به نام `oncall-webhook` دارد که همه‌ی
  alertها (با `send_resolved: true`) را به سرویس `alert-forwarder` (`node:22-alpine` +
  `tools/ops/alert-forwarder.mjs`، پورت محلی `127.0.0.1:9094`) می‌فرستد. forwarder همان payload را
  به مقصد واقعی pager/chat/email از `ALERT_FORWARD_URL`/`ALERT_FORWARD_TOKEN` (فقط از secret
  manager محیط استقرار) POST می‌کند و در نبود URL صریحاً در حالت `local-sink` فقط لاگ می‌کند.
  تست واحد forwarder در `tools/quality/lib/alert-forwarder.test.mjs` است.
- **محدودیت صادقانه:** Docker/WSL در این محیط در دسترس نیست؛ `compose up` اجرا نشده و
  scrape واقعی، نام متریک‌ها، firing alertها و مسیر Alertmanager→receiver تأیید نشده‌اند.
  بررسی فعلی فقط static/config است (`node tools/security/check-runtime-wiring.mjs` + تست‌ها).
  `VeloraTelemetryPipelineDown` (`up{job="otel-collector"} == 0`) و
  `VeloraProbeExporterDown` (`up{job="blackbox-exporter"} == 0`) جای rule قبلی
  `VeloraApiInstanceDown` (job ناموجود `velora-api`) را گرفتند؛ `VeloraReadinessUnhealthy`
  روی `probe_success{instance=~".*/health/ready.*"} == 0` است.
- **Degraded کارت:** probe فقط status غیر‌200 (مثل `Unhealthy`/503) را alert می‌کند؛ cart در
  fallback با `Degraded` همچنان 200 برمی‌گرداند، بنابراین متریک `velora.cart.redis_fallback_active`
  و alert `VeloraCartRedisFallback` (ticket) اضافه شدند و در `check-runtime-wiring` static تست
  می‌شوند. firing واقعی این alert و تحویل به on-call هنوز روی Docker/Prometheus واقعی تأیید نشده است.
- **بک‌اند ابری (تعریف‌شده در Terraform؛ apply تأییدنشده):** `infra/terraform/observability.tf` با
  متغیر opt-in `enable_cloud_observability` (پیش‌فرض `false`) یک workspace از
  **Amazon Managed Service for Prometheus** (AMP)، تعریف Alertmanager با receiver `sns_configs` روی SNS topic
  اختصاصی `<name>-prometheus-alerts` (SigV4، `send_resolved: true`؛ مسیر page با repeat 1h و ticket
  با repeat 12h و `inhibit_rules` هم‌راستا با Alertmanager محلی)، rule group namespace از همان
  `infra/observability/alert-rules.yaml`، سیاست SNS محدود به `aps.amazonaws.com` +
  `aws:SourceAccount`/`aws:SourceArn` همین workspace، و اجازهٔ `aps:RemoteWrite` روی همین workspace
  ARN برای task role API می‌سازد. خروجی‌ها (`prometheus_workspace_id/arn`،
  `prometheus_remote_write_endpoint`، `prometheus_alerts_topic_arn`) فقط با فعال‌بودن متغیر مقدار
  دارند و `alarm_email` (اگر غیرخالی باشد) به SNS topic هشدارهای AMP هم subscribe می‌شود.
  **هیچ plan/apply واقعی انجام نشده؛** جمع‌آوری متریک نیازمند collector/ADOT واقعی است (فعلاً فقط
  اجازهٔ IAM آماده است) و قواعد probe-based مانند `up{job="alertmanager"}`/`probe_success` فقط وقتی
  scrape/probe در مسیر ابری وجود داشته باشد fire می‌شوند. `otel_endpoint` خالی یعنی صادرات OTLP
  خاموش و CloudWatch Logs تنها مسیر ابری فعال‌شده است.
- **ایمیل (۲۰۲۶-۱۲-۲۵):** گروه هشدار `velora-slo-email` شامل `VeloraEmailOutboxDeadLettered`
  (page)، `VeloraEmailOutboxFailureRateHigh`، `VeloraEmailOutboxNotConfigured` و
  `VeloraEmailOutboxBacklogOld` (ticket) است؛ static wiring با `check-runtime-wiring.mjs` و تست
  منفی آن تأیید شده، اما scrape/firing واقعی روی Prometheus/Alertmanager هنوز تأییدنشده است.
  جزئیات در `docs/operations/email-delivery.md`.

## سخت‌سازی فاز ۴ — مانیتورینگ، هشدار و آمادگی عملیاتی (۲۰۲۶-۱۲-۳۱)

- **کاتالوگ alert و runbook:** `infra/observability/alert-rules.yaml` اکنون ۱۹ alert (۸ page +
  ۱۱ ticket) دارد؛ همه دارای `annotations.runbook_url` به runbook موجود هستند
  (`runbooks/on-call.md`، `runbooks/outbox-relay.md`، `docs/operations/email-delivery.md`).
  کاتالوگ کامل، مسیر page/ticket، ماتریس escalation و چک‌لیست incident در
  [`runbooks/on-call.md`](runbooks/on-call.md) است.
- **پوشش جدید:** `VeloraOutboxBacklogOld` (سن قدیمی‌ترین pending >۶۰s معادل Degraded در readiness؛
  `VeloraOutboxDeadLettered` هم gauge و هم counter را می‌بیند؛ `VeloraOutboxFailureRateHigh`
  برچسب `module` را حفظ می‌کند) و self-monitoring خط هشدار:
  `VeloraAlertmanagerDown` (`up{job="alertmanager"} == 0`) و `VeloraAlertForwarderDown`
  (probe blackbox روی `/healthz` سرویس alert-forwarder).
- **Prometheus:** jobهای جدید `alertmanager` و `blackbox-forwarder` (target
  `http://alert-forwarder:8080/healthz`) اضافه شدند؛ jobهای قبلی `otel-collector`، `blackbox`
  (روی `/health/ready`)، `blackbox-exporter` و `prometheus` حفظ شدند.
- **Alertmanager:** مسیر ریشه `oncall-webhook`، مسیر صریح `page` (repeat 1h) و `ticket`
  (repeat 12h)، `group_by` شامل `slo`، و `inhibit_rules` برای suppress کردن symptomها هنگام
  `VeloraReadinessUnhealthy` یا `VeloraTelemetryPipelineDown`. هیچ URL/token خارجی در فایل
  نیست؛ مقصد واقعی فقط از `ALERT_FORWARD_URL`/`ALERT_FORWARD_TOKEN` در secret manager محیط
  استقرار می‌آید. چون alertهای self-monitoring هم از همان مسیر forwarder عبور می‌کنند، یک
  external dead-man's switch برای تشخیص سکوت کامل مسیر هشدار لازم است (در `on-call.md` ثبت شده،
  **هنوز configure/test نشده**).
- **Grafana:** داشبورد `velora-overview.json` نسخهٔ ۲ با پنل‌های burn-rate (۱h/۶h/۳d مطابق آستانه‌های
  alert)، outbox oldest pending، P95 جست‌وجو (SLO ۳۰۰ms)، و سلامت Alertmanager/alert-forwarder
  تکمیل شد؛ provisioning همچنان فقط‌خواندنی است (`allowUiUpdates: false`، datasource `editable:
  false`).
- **گارد ایستا و تست:** `tools/security/lib/observability-wiring.mjs` +
  `tools/security/check-observability-wiring.mjs` + تست‌های Node (در `pnpm quality:test`) اضافه
  شد و با `pnpm security:observability` اجرا می‌شود. این گارد شکل قواعد، وجود فایل runbook برای
  هر `runbook_url`، حضور همهٔ alertها در کاتالوگ on-call، اشتقاق نام متریک‌های `velora_*` از
  `VeloraDiagnostics.cs`، وجود jobهای scrape ارجاع‌شده، route/receiver/inhibitها، نبود secret
  hardcode، JSON داشبورد/provisioning read-only و پنل‌های الزامی را بررسی می‌کند.
- **Drill/آمادگی:** `tools/ops/alert-drill.mjs` (`pnpm alerts:drill -- --url ...`) payloadهای
  synthetic Alertmanager برای page/ticket و firing/resolved را به `/alerts` می‌فرستد، `/healthz`
  را بررسی می‌کند و در حالت `--require-forward` اگر forwarder در `local-sink` باشد fail می‌شود.
  رویهٔ kill-switch drill و شکاف‌های شناخته‌شده (نبود kill-switch runtime برای پرداخت و انتشار
  عمومی کاتالوگ) در [`runbooks/on-call.md`](runbooks/on-call.md) ثبت شده است. **این drillها فقط
  محلی/آفلاین تست شده‌اند؛ اجرای واقعی روی staging با مقصد pager/chat/email هنوز تأییدنشده است.**

## بک‌اند مانیتورینگ ابری در Terraform (۲۰۲۶-۱۲-۳۱؛ تعریف‌شده، apply تأییدنشده)

- **AMP + Alertmanager:** `infra/terraform/observability.tf` (مشروط به `enable_cloud_observability`)
  شامل `aws_prometheus_workspace`، `aws_prometheus_alert_manager_definition` با receiver
  `sns_configs`، `aws_prometheus_rule_group_namespace` که فایل committed
  `infra/observability/alert-rules.yaml` را load می‌کند، `aws_sns_topic.prometheus_alerts` +
  subscription اختیاری `alarm_email` + topic policy محدود به `aps.amazonaws.com` و
  `aws:SourceAccount`/`aws:SourceArn`، و policy/attachment `aps:RemoteWrite` روی task role API است.
  در `envs/staging.tfvars.example` و `envs/prod.tfvars.example` مقدار `true` و در
  `envs/dev.tfvars.example` مقدار `false` نمونه‌سازی شده است.
- **ADOT collector sidecar:** با فعال‌بودن متغیر، در task definition API یک کانتینر غیرحیاتی
  `adot-collector` (با `var.adot_collector_image`، پیش‌فرض pin‌شده
  `public.ecr.aws/aws-observability/aws-otel-collector:v0.40.0` و validation که `:latest` را رد
  می‌کند) اضافه می‌شود. `AOT_CONFIG_CONTENT` آن OTLP (gRPC/HTTP) را می‌گیرد و متریک‌ها را از
  pipeline `otlp -> batch -> prometheusremotewrite` با `sigv4auth` (`region = var.aws_region`،
  `service = aps`) به endpoint همان AMP workspace remote-write می‌کند؛ credentials از task role API
  با اجازهٔ محدود `aps:RemoteWrite` می‌آید. اگر `otel_endpoint` صریح خالی باشد، API به‌صورت خودکار
  `Otel__Endpoint=http://127.0.0.1:4317` و `Otel__Enabled=true` می‌گیرد؛ لاگ‌ها به log group
  `/ecs/<name>/adot-collector` می‌روند. فقط pipeline متریک تعریف شده است؛ traces/logs توسط این
  sidecar به AMP صادر نمی‌شوند. خروجی: `adot_collector_log_group_name`.
- **CloudWatch operations dashboard:** `aws_cloudwatch_dashboard.operations` با نام
  `<project>-<environment>-operations` (فقط وقتی متغیر فعال است؛ خروجی
  `cloudwatch_operations_dashboard_name`) شامل widget وضعیت همهٔ CloudWatch alarmها و نمودارهای
  native برای ECS CPU/Memory، ALB API 5xx/p95/UnHealthyHostCount، RDS CPU/Connections/FreeStorageSpace
  و Redis CPU/CurrConnections است. متریک‌های SLO/outbox/email در AMP می‌مانند و در Grafana (محلی یا
  Amazon Managed Grafana) دیده می‌شوند.
- **Amazon Managed Grafana (opt-in؛ apply‌نشده):** با `enable_cloud_grafana=true` (در کنار
  `enable_cloud_observability=true`) یک `aws_grafana_workspace` با `account_access_type =
  CURRENT_ACCOUNT`، `authentication_providers = ["AWS_SSO"]`، `permission_type = SERVICE_MANAGED`،
  datasource `PROMETHEUS` و IAM role اختصاصی با policy محدود AMP query
  (`aps:QueryMetrics/GetLabels/GetSeries/GetMetricMetadata/DescribeWorkspace` روی workspace ARN و
  `aps:ListWorkspaces` فقط) تعریف می‌شود؛ خروجی‌ها `grafana_workspace_endpoint` و
  `grafana_workspace_id` هستند. پیش‌نیاز بیرونی: فعال‌بودن IAM Identity Center و تأیید هزینهٔ
  per-user؛ داشبورد `infra/observability/grafana/dashboards/velora-overview.json` باید پس از apply از
  طریق Grafana API/UI import شود (provider Grafana برای Terraform نیازمند API token در state است و
  اینجا نگه‌داری نمی‌شود). نمونه‌های tfvars این پرچم را `false` نگه می‌دارند و **هیچ apply/ورود
  کاربر/import داشبوردی تأیید نشده است**.
- **CloudWatch Alarms:** علاوه بر شش alarm قبلی (RDS CPU/فضا/اتصال، ALB 5xx/unhealthy targets، Redis
  CPU)، پنج alarm جدید `ecs_api_cpu_high`، `ecs_api_memory_high`، `ecs_web_cpu_high`،
  `ecs_web_memory_high` (namespace `AWS/ECS`، آستانه‌های ۸۰/۸۵٪ برای ۱۰ دقیقه) و
  `alb_target_response_time_high` (p95 پاسخ API >۱ ثانیه) با `alarm_actions`/`ok_actions` به SNS
  topic `alerts` اضافه شدند. دو alarm تحویل SNS هم اضافه شد: `sns_alerts_delivery_failed` و
  `sns_prometheus_alerts_delivery_failed` (مشروط به فعال‌بودن مانیتورینگ ابری) که
  `AWS/SNS NumberOfNotificationsFailed` را با `Sum >= 1` در بازهٔ ۵ دقیقه می‌پایند و اعلان را به
  topic `alerts` می‌فرستند. این‌ها CloudWatch-native هستند و به apply واقعی نیاز دارند.
- **گارد ایستا و تست:** `tools/security/lib/terraform-observability.mjs` +
  `tools/security/check-terraform-observability.mjs` + تست‌های Node در `pnpm quality:test`، متصل
  به `pnpm security:terraform`، job `infra` در CI، job `verify` در CD و CI Guardian. گارد presence
  و محدودیت‌های policy/شرط opt-in/خروجی‌ها/tfvars/alarmها/مستندات را بررسی می‌کند.
- **صادقانه:** `terraform fmt -check -recursive infra/terraform` و `terraform init -backend=false` +
  `terraform validate` (root و bootstrap، Terraform پرتابل 1.17.3) محلی سبزند، اما **هیچ
  `terraform plan/apply` روی AWS اجرا نشده**، هیچ collector/ADOT در مسیر ابری deploy نشده،
  workspace/Alertmanager/SNS واقعی ساخته نشده و firing/تحویل واقعی به SNS/email/pager تأیید نشده
  است. AMP/CloudWatch/SNS هزینه‌ی مصرفی دارند و باید در سقف بودجهٔ مصوب لحاظ شوند.

## محدودیت صادقانه
- **OTLP export در این محیط اجرا نشده** (Docker daemon در دسترس نیست)؛ فقط wiring + collector
  config؛ اثبات runtime قبلی با collector مستقل native (۲۰۲۶-۱۲-۱۲) فقط traces/metrics را با
  exporter debug دید، نه scrape واقعی Prometheus.
- **EF Core/Npgsql tracing** اضافه نشده (نیازمند instrumentation بسته‌ی beta است)؛ کوئری‌های
  کند فعلاً از لاگ EF و متریک‌های DB پایش می‌شوند.
- **Grafana (۲۰۲۶-۱۲-۳۱):** سرویس `grafana` (`grafana/grafana:11.3.0`) در compose اضافه شد و
  provisioning فقط‌خواندنی در `infra/observability/grafana/` قرار دارد: datasource پرومتئوس
  (`uid: velora-prometheus`) و داشبورد SLO `velora-overview.json` (availability 1h، readiness probe،
  dead-letter 24h، oldest pending ایمیل، نرخ/5xx/latency p50-p95-p99، outbox، ایمیل، cart fallback و
  سلامت pipeline scrape). مسیر: `http://localhost:3000` (کاربر `admin`، رمز از
  `GRAFANA_ADMIN_PASSWORD` با پیش‌فرض dev؛ ثبت‌نام عمومی و anonymous خاموش). چون Docker در این
  محیط در دسترس نیست، رندر واقعی داشبورد و تطابق نام متریک‌ها باید روی اولین `compose up` تأیید و
  تیون شود؛ static wiring با `node tools/security/check-runtime-wiring.mjs` بررسی می‌شود.
- **بک‌اند ابری** با `enable_cloud_observability=true` فقط AMP workspace/Alertmanager/rules/SNS و
  IAM remote-write را تعریف می‌کند؛ collector/Grafana/alert-forwarder ابری و scrape/firing/تحویل
  واقعی هنوز provision/تأیید نشده‌اند و `otel_endpoint` خالی یعنی صادرات OTLP خاموش است.
- **On-call / escalation:** نقش‌ها، مسیر page/ticket، معیارهای تشدید و چک‌لیست incident در
  [`runbooks/on-call.md`](runbooks/on-call.md) مستند شده و مسیر `Alertmanager -> alert-forwarder ->
  ALERT_FORWARD_URL` در کد/compose/config آماده است؛ اما مقصد واقعی pager/chat/email، شماره/کانال
  on-call و اثبات تحویل (synthetic alert) باید پیش از soft-launch توسط مالک محصول تنظیم و روی
  محیط واقعی تست شود.

## Golden Signals → منابع
| سیگنال | منبع |
|---|---|
| Latency | `http.server.request.duration` (AspNetCore instrumentation) |
| Traffic | همان + request logs |
| Errors | HTTP 5xx + `velora.outbox.failed` |
| Saturation | Runtime metrics (GC/thread pool) + DB pool + outbox backlog |
| Correctness | dead letters + saga/inbox (فازهای بعد) |
