import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { runtimeWiringFailures } from './runtime-wiring.mjs';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const read = (relative) => readFileSync(join(repoRoot, relative), 'utf8');

function actualFiles() {
  return {
    compose: read('compose.yaml'),
    nginx: read('docker/nginx/nginx.conf'),
    otelConfig: read('docker/otel/config.yaml'),
    prometheus: read('docker/prometheus/prometheus.yml'),
    alertmanager: read('docker/alertmanager/alertmanager.yml'),
    blackbox: read('docker/blackbox/blackbox.yml'),
    minioPolicy: read('docker/minio/processed-anonymous.json'),
    alertRules: read('infra/observability/alert-rules.yaml'),
    grafanaDatasource: read('infra/observability/grafana/provisioning/datasources/prometheus.yml'),
    grafanaDashboards: read('infra/observability/grafana/provisioning/dashboards/velora.yml'),
    grafanaDashboard: read('infra/observability/grafana/dashboards/velora-overview.json'),
    diagnostics: read('src/BuildingBlocks/Velora.BuildingBlocks.Application/Diagnostics/VeloraDiagnostics.cs'),
    cartStore: read('src/Modules/Commerce/Velora.Commerce.Api/Cart/RedisCartSessionStore.cs'),
    emailProcessor: read('src/Modules/Identity/Velora.Identity.Infrastructure/EmailOutboxProcessor.cs'),
    emailHealthCheck: read('src/Modules/Identity/Velora.Identity.Infrastructure/EmailOutboxHealthCheck.cs'),
    compute: read('infra/terraform/compute.tf'),
    cache: read('infra/terraform/cache.tf'),
    database: read('infra/terraform/database.tf'),
    variables: read('infra/terraform/variables.tf'),
    outputs: read('infra/terraform/outputs.tf'),
    pgbackrest: read('infra/backup/pgbackrest.conf.example'),
  };
}

test('runtime wiring passes static security checks', () => {
  assert.deepEqual(runtimeWiringFailures(actualFiles()), []);
});

test('rejects a MinIO policy that exposes quarantine or all actions', () => {
  const files = actualFiles();
  files.minioPolicy = JSON.stringify({
    Version: '2012-10-17',
    Statement: [{
      Effect: 'Allow',
      Principal: { AWS: ['*'] },
      Action: ['s3:GetObject', 's3:ListBucket'],
      Resource: ['arn:aws:s3:::velora-media/*', 'arn:aws:s3:::velora-media/quarantine/*'],
    }],
  });
  const failures = runtimeWiringFailures(files).join('\n');
  assert.match(failures, /s3:GetObject only/);
  assert.match(failures, /limited to arn:aws:s3:::velora-media\/processed\/\*/);
  assert.match(failures, /must not reference quarantine/);
});

test('rejects missing compose MinIO bootstrap and API media/Redis settings', () => {
  const files = actualFiles();
  files.compose = files.compose
    .replace('minio-init:\n        condition: service_completed_successfully', 'minio-init:\n        condition: service_started')
    .replace('Media__S3__ForcePathStyle: "true"\n', '')
    .replace('Cart__Provider: "Redis"\n', '');
  const failures = runtimeWiringFailures(files).join('\n');
  assert.match(failures, /wait for minio-init completion/);
  assert.match(failures, /path-style S3 access/);
  assert.match(failures, /Redis cart adapter in compose/);
});

test('rejects a nginx media proxy that drops the file name or leaks headers', () => {
  const files = actualFiles();
  files.nginx = files.nginx
    .replace('rewrite ^/media/processed/(.*)$ /velora-media/processed/$1 break;\n', '')
    .replace('proxy_pass http://$media_upstream;', 'proxy_pass http://$media_upstream/velora-media/;')
    .replace('expires 30d;', 'expires 30d;\n      add_header Cache-Control "public, immutable";');
  const failures = runtimeWiringFailures(files).join('\n');
  assert.match(failures, /rewrite to \/velora-media\/processed\/<name>/);
  assert.match(failures, /drops the object file name/);
  assert.match(failures, /must not set add_header/);
});

test('rejects observability wiring that misses the collector scrape or probe-based rule', () => {
  const files = actualFiles();
  files.otelConfig = files.otelConfig.replace('exporters: [prometheus, debug]', 'exporters: [debug]');
  files.prometheus = files.prometheus.replace('targets: ["otel-collector:8889"]', 'targets: ["otel-collector:4317"]');
  files.alertRules = files.alertRules
    .replace('expr: probe_success{instance=~".*/health/ready.*"} == 0', 'expr: up{job="velora-api"} == 0')
    .replace('expr: up{job="otel-collector"} == 0', 'expr: up{job="collector"} == 0');
  const failures = runtimeWiringFailures(files).join('\n');
  assert.match(failures, /metrics pipeline must include the prometheus exporter/);
  assert.match(failures, /scrape the collector exporter/);
  assert.match(failures, /VeloraReadinessUnhealthy must be driven by probe_success/);
  assert.match(failures, /no rule may depend on a velora-api job/);
  assert.match(failures, /VeloraTelemetryPipelineDown must watch the otel-collector scrape/);
});

test('rejects a missing cart fallback alert or gauge wiring', () => {
  const files = actualFiles();
  files.alertRules = files.alertRules
    .replace('alert: VeloraCartRedisFallback', 'alert: VeloraCartAlert')
    .replace('expr: max(velora_cart_redis_fallback_active) == 1', 'expr: up == 0');
  files.diagnostics = files.diagnostics.replace('"velora.cart.redis_fallback_active"', '"velora.cart.fallback"');
  files.cartStore = files.cartStore.replace(
    'VeloraDiagnostics.SetCartRedisFallbackActive(',
    'VeloraDiagnostics.SetFallback(');
  const failures = runtimeWiringFailures(files).join('\n');
  assert.match(failures, /VeloraCartRedisFallback must alert on the cart Redis fallback gauge/);
  assert.match(failures, /cart fallback gauge must be defined on the Velora meter/);
  assert.match(failures, /Redis cart store must update the cart fallback gauge/);
});

test('rejects missing or unsafe Grafana provisioning', () => {
  const files = actualFiles();
  files.compose = files.compose
    .replace('GF_AUTH_ANONYMOUS_ENABLED: "false"', 'GF_AUTH_ANONYMOUS_ENABLED: "true"')
    .replace('./infra/observability/grafana/dashboards:/var/lib/grafana/dashboards:ro', './infra/observability/grafana/dashboards:/var/lib/grafana/dashboards');
  files.grafanaDatasource = files.grafanaDatasource.replace('http://prometheus:9090', 'http://localhost:9090');
  files.grafanaDashboard = files.grafanaDashboard
    .replaceAll('velora_outbox_dead_lettered_total', 'outbox_dead_letters')
    .replace('velora_email_outbox_oldest_pending_age_seconds', 'email_oldest_pending');
  const failures = runtimeWiringFailures(files).join('\n');
  assert.match(failures, /must disable anonymous access/);
  assert.match(failures, /must not enable anonymous access/);
  assert.match(failures, /must mount dashboards read-only/);
  assert.match(failures, /datasource must point at the compose Prometheus service/);
  assert.match(failures, /must show outbox dead letters/);
  assert.match(failures, /must show email oldest pending age/);
});

test('rejects missing email outbox metrics, instrumentation, or alerts', () => {
  const files = actualFiles();
  files.alertRules = files.alertRules
    .replace('alert: VeloraEmailOutboxDeadLettered', 'alert: VeloraEmailAlert')
    .replace('expr: increase(velora_email_outbox_dead_lettered_total[5m]) > 0 or max(velora_email_outbox_dead_lettered) > 0', 'expr: up == 0')
    .replace('expr: sum(rate(velora_email_outbox_failed_total[5m])) > 0.1', 'expr: up == 0')
    .replace('expr: increase(velora_email_outbox_not_configured_total[5m]) > 0', 'expr: up == 0')
    .replace('expr: max(velora_email_outbox_oldest_pending_age_seconds) > 600 and max(velora_email_outbox_pending) > 0', 'expr: up == 0');
  files.diagnostics = files.diagnostics
    .replace('"velora.email.outbox.sent"', '"velora.email.sent"')
    .replace('"velora.email.outbox.oldest_pending_age"', '"velora.email.oldest_age"');
  files.emailProcessor = files.emailProcessor
    .replace('VeloraDiagnostics.EmailOutboxSent.Add(1);', '')
    .replace('VeloraDiagnostics.EmailOutboxFailed.Add(1);', '')
    .replace('VeloraDiagnostics.EmailOutboxNotConfigured.Add(1);', '');
  files.emailHealthCheck = files.emailHealthCheck
    .replace('VeloraDiagnostics.SetEmailOutboxBacklog(', 'VeloraDiagnostics.SetEmailBacklog(');
  const failures = runtimeWiringFailures(files).join('\n');
  assert.match(failures, /email metric velora\.email\.outbox\.sent must be defined/);
  assert.match(failures, /email metric velora\.email\.outbox\.oldest_pending_age must be defined/);
  assert.match(failures, /email outbox processor must increment the sent counter/);
  assert.match(failures, /email outbox processor must increment the failed counter/);
  assert.match(failures, /email outbox processor must increment the not-configured counter/);
  assert.match(failures, /email outbox health check must update the backlog gauges/);
  assert.match(failures, /VeloraEmailOutboxDeadLettered must alert/);
  assert.match(failures, /VeloraEmailOutboxFailureRateHigh must watch/);
  assert.match(failures, /VeloraEmailOutboxNotConfigured must watch/);
  assert.match(failures, /VeloraEmailOutboxBacklogOld must watch/);
});

test('rejects Redis cart credentials in Terraform and unencrypted cache', () => {
  const files = actualFiles();
  files.compute = files.compute.replace(
    'valueFrom = aws_secretsmanager_secret.redis_url.arn',
    'value = "cache:6379,password=secret"',
  );
  files.cache = files.cache
    .replace('auth_token                 = var.redis_auth_token', 'auth_token                 = "plaintext-token-value"')
    .replace('transit_encryption_enabled = true', 'transit_encryption_enabled = false');
  const failures = runtimeWiringFailures(files).join('\n');
  assert.match(failures, /Redis connection string from Secrets Manager/);
  assert.match(failures, /must not embed credentials/);
  assert.match(failures, /must require AUTH via the sensitive variable/);
  assert.match(failures, /in-transit encryption/);
});

test('rejects wiring that leaves the Hangfire outbox relay unconfigured or back on the timer', () => {
  const files = actualFiles();
  files.compose = files.compose.replace('Outbox__RelayMode: "Hangfire"', 'Outbox__RelayMode: "HostedService"');
  files.compute = files.compute
    .replace('{ name = "Outbox__Enabled", value = "true" },', '{ name = "Outbox__Enabled", value = "false" },')
    .replace('{ name = "Outbox__RelayMode", value = "Hangfire" },', '');
  const failures = runtimeWiringFailures(files).join('\n');
  assert.match(failures, /Hangfire outbox relay adapter in compose/);
  assert.match(failures, /compose must not keep the in-process timer relay active/);
  assert.match(failures, /API task must keep the outbox enabled/);
  assert.match(failures, /API task must use the Hangfire outbox relay adapter/);
});

test('rejects PITR regressions and secrets in the pgBackRest template', () => {
  const files = actualFiles();
  files.database = files.database
    .replace('backup_retention_period = var.db_backup_retention_days', 'backup_retention_period = 0')
    .replace('delete_automated_backups = var.environment == "prod" ? false : true', 'delete_automated_backups = true');
  files.pgbackrest = `${files.pgbackrest}\nrepo1-s3-key=AKIAEXAMPLE\n`;
  const failures = runtimeWiringFailures(files).join('\n');
  assert.match(failures, /configurable backup retention window/);
  assert.match(failures, /prod must retain automated backups/);
  assert.match(failures, /must not contain static S3 access keys/);
});
