// Static guardrails for the local/cloud runtime wiring (compose + observability +
// Redis cart + Hangfire outbox + database PITR). Text-level checks: no Docker,
// Terraform CLI or cloud credentials required. These assert the wiring that runtime
// verification still depends on: compose MinIO bootstrap and API S3/Redis settings,
// processed-only anonymous read policy, nginx processed media proxy,
// OTel -> Prometheus -> Alertmanager/blackbox, Redis cart injection/encryption,
// Hangfire outbox relay mode injection, RDS PITR retention, and no credentials in
// the pgBackRest template.

function requirePattern(failures, label, text, pattern, message) {
  if (text === null || text === undefined || !pattern.test(text)) failures.push(`${label}: ${message}`);
}

function requireAbsent(failures, label, text, pattern, message) {
  if (text !== null && text !== undefined && pattern.test(text)) failures.push(`${label}: ${message}`);
}

function minioPolicyFailures(failures, text) {
  if (!text) {
    failures.push('docker/minio/processed-anonymous.json: file is missing');
    return;
  }
  let policy;
  try {
    policy = JSON.parse(text);
  } catch (error) {
    failures.push(`docker/minio/processed-anonymous.json: invalid JSON (${error.message})`);
    return;
  }

  const statements = Array.isArray(policy.Statement) ? policy.Statement : [];
  if (statements.length === 0) {
    failures.push('docker/minio/processed-anonymous.json: at least one statement is required');
    return;
  }

  const allowedResource = 'arn:aws:s3:::velora-media/processed/*';
  for (const statement of statements) {
    const actions = Array.isArray(statement.Action) ? statement.Action : [statement.Action];
    const resources = Array.isArray(statement.Resource) ? statement.Resource : [statement.Resource];
    const principal = statement.Principal;
    const anonymousPrincipal = principal === '*'
      || (principal && Array.isArray(principal.AWS) && principal.AWS.includes('*'));
    if (statement.Effect !== 'Allow') {
      failures.push('docker/minio/processed-anonymous.json: only Allow statements are expected for the read-only policy');
    }
    if (!anonymousPrincipal) {
      failures.push('docker/minio/processed-anonymous.json: anonymous read policy must target Principal "*"');
    }
    if (actions.length === 0 || actions.some((action) => action !== 's3:GetObject')) {
      failures.push('docker/minio/processed-anonymous.json: anonymous access must be s3:GetObject only');
    }
    if (resources.length === 0 || resources.some((resource) => resource !== allowedResource)) {
      failures.push('docker/minio/processed-anonymous.json: anonymous read must be limited to arn:aws:s3:::velora-media/processed/*');
    }
  }
  requireAbsent(failures, 'docker/minio/processed-anonymous.json', text, /quarantine/i, 'anonymous policy must not reference quarantine objects');
}

export function runtimeWiringFailures(files = {}) {
  const failures = [];
  const {
    compose = '',
    nginx = '',
    otelConfig = '',
    prometheus = '',
    alertmanager = '',
    blackbox = '',
    minioPolicy = '',
    alertRules = '',
    grafanaDatasource = '',
    grafanaDashboards = '',
    grafanaDashboard = '',
    diagnostics = '',
    cartStore = '',
    emailProcessor = '',
    emailHealthCheck = '',
    compute = '',
    cache = '',
    database = '',
    variables = '',
    outputs = '',
    pgbackrest = '',
  } = files;

  // 1. Local compose: MinIO bucket bootstrap + API S3/Redis configuration.
  requirePattern(failures, 'compose.yaml', compose, /^\s{2}minio:\s*$/m, 'minio service is missing');
  requirePattern(failures, 'compose.yaml', compose, /^\s{2}minio-init:\s*$/m, 'minio-init bucket bootstrap service is missing');
  requirePattern(failures, 'compose.yaml', compose, /MC_HOST|mc alias set local http:\/\/minio:9000/, 'minio-init must configure the MinIO client alias');
  requirePattern(failures, 'compose.yaml', compose, /mc mb --ignore-existing local\/velora-media/, 'minio-init must create the velora-media bucket idempotently');
  requirePattern(failures, 'compose.yaml', compose, /mc anonymous set-json \/config\/processed-anonymous\.json local\/velora-media/, 'minio-init must apply the processed-only anonymous policy');
  requirePattern(failures, 'compose.yaml', compose, /\.\/docker\/minio\/processed-anonymous\.json:\/config\/processed-anonymous\.json:ro/, 'minio-init must mount the processed-only policy file read-only');
  requireAbsent(failures, 'compose.yaml', compose, /mc anonymous set\s+(?:download|public)\s+local\/velora-media/, 'minio-init must not make the whole bucket public');
  requireAbsent(failures, 'compose.yaml', compose, /mc anonymous set-json[^\n]*--recursive/, 'anonymous policy must not be applied recursively to an entire bucket');
  requirePattern(failures, 'compose.yaml', compose, /minio-init:\s*\n\s*condition:\s*service_completed_successfully/, 'api must wait for minio-init completion');
  requirePattern(failures, 'compose.yaml', compose, /cache:\s*\n\s*condition:\s*service_healthy/, 'api must wait for Redis health');
  requirePattern(failures, 'compose.yaml', compose, /Media__Provider:\s*"S3"/, 'api must use the S3 media adapter in compose');
  requirePattern(failures, 'compose.yaml', compose, /Media__S3__Bucket:\s*"velora-media"/, 'api must target the velora-media MinIO bucket');
  requirePattern(failures, 'compose.yaml', compose, /Media__S3__ServiceUrl:\s*"http:\/\/minio:9000"/, 'api must target the MinIO service endpoint');
  requirePattern(failures, 'compose.yaml', compose, /Media__S3__ForcePathStyle:\s*"true"/, 'api must use path-style S3 access for MinIO');
  requirePattern(failures, 'compose.yaml', compose, /Media__S3__PublicBaseUrl:\s*"http:\/\/localhost:8080\/media"/, 'api must publish processed URLs through the web /media origin');
  requireAbsent(failures, 'compose.yaml', compose, /Media__S3__Prefix:\s*"\S+"/, 'compose media prefix must stay empty (policy and nginx proxy assume bucket root)');
  requirePattern(failures, 'compose.yaml', compose, /Cart__Provider:\s*"Redis"/, 'api must use the Redis cart adapter in compose');
  requirePattern(failures, 'compose.yaml', compose, /Cart__Redis__ConnectionString:\s*"cache:6379,abortConnect=false"/, 'api must reach the compose Redis service');

  // 2. MinIO anonymous read policy: processed objects only, no quarantine.
  minioPolicyFailures(failures, minioPolicy);

  // 3. nginx: only processed media is proxied; filename is preserved; headers inherited.
  requirePattern(failures, 'docker/nginx/nginx.conf', nginx, /location \/media\/processed\/\s*\{/, 'processed media proxy location is missing');
  requirePattern(failures, 'docker/nginx/nginx.conf', nginx, /rewrite \^\/media\/processed\/\(\.\*\)\$ \/velora-media\/processed\/\$1 break;/, 'media proxy must rewrite to /velora-media/processed/<name>');
  requirePattern(failures, 'docker/nginx/nginx.conf', nginx, /proxy_pass http:\/\/\$media_upstream;/, 'media proxy must use the variable upstream to keep startup DNS-independent');
  requireAbsent(failures, 'docker/nginx/nginx.conf', nginx, /location \/media\/quarantine/, 'nginx must never expose quarantine media');
  requireAbsent(failures, 'docker/nginx/nginx.conf', nginx, /proxy_pass http:\/\/\$media_upstream\/velora-media/, 'variable proxy_pass with a literal URI drops the object file name; rewrite instead');
  const mediaBlock = /location \/media\/processed\/\s*\{([\s\S]*?)\n    \}/.exec(nginx);
  if (!mediaBlock) {
    failures.push('docker/nginx/nginx.conf: media proxy location block could not be inspected');
  } else {
    const mediaDirectives = mediaBlock[1]
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line !== '' && !line.startsWith('#'))
      .join('\n');
    if (/\badd_header\b/.test(mediaDirectives)) {
      failures.push('docker/nginx/nginx.conf: media location must not set add_header (it would drop inherited CSP/HSTS/CORP headers)');
    }
  }

  // 4. OTel collector: real Prometheus exporter carrying metrics.
  requirePattern(failures, 'docker/otel/config.yaml', otelConfig, /^\s+prometheus:\s*$/m, 'collector prometheus exporter is missing');
  requirePattern(failures, 'docker/otel/config.yaml', otelConfig, /endpoint:\s*0\.0\.0\.0:8889/, 'collector prometheus exporter must listen on :8889');
  requirePattern(failures, 'docker/otel/config.yaml', otelConfig, /resource_to_telemetry_conversion:\s*\n\s*enabled:\s*true/, 'collector must convert resource attributes to metric labels');
  requirePattern(failures, 'docker/otel/config.yaml', otelConfig, /metrics:\s*\{[^}]*exporters:\s*\[[^\]]*prometheus/, 'metrics pipeline must include the prometheus exporter');

  // 5. Prometheus: scrapes collector + readiness probe, loads rules, routes to Alertmanager.
  requirePattern(failures, 'docker/prometheus/prometheus.yml', prometheus, /-\s*\/etc\/prometheus\/velora-alerts\.yaml/, 'prometheus must load the committed alert rules');
  requirePattern(failures, 'docker/prometheus/prometheus.yml', prometheus, /targets:\s*\["alertmanager:9093"\]/, 'prometheus must route alerts to Alertmanager');
  requirePattern(failures, 'docker/prometheus/prometheus.yml', prometheus, /job_name:\s*otel-collector\s*\n\s*static_configs:\s*\n\s*-\s*targets:\s*\["otel-collector:8889"\]/, 'prometheus must scrape the collector exporter');
  requirePattern(failures, 'docker/prometheus/prometheus.yml', prometheus, /job_name:\s*blackbox\s*\n\s*metrics_path:\s*\/probe/, 'prometheus must run a blackbox probe job');
  requirePattern(failures, 'docker/prometheus/prometheus.yml', prometheus, /targets:\s*\["http:\/\/api:8080\/health\/ready"\]/, 'blackbox probe must target the API readiness endpoint');
  requirePattern(failures, 'docker/prometheus/prometheus.yml', prometheus, /replacement:\s*blackbox-exporter:9115/, 'blackbox probe must call the blackbox exporter service');
  requirePattern(failures, 'docker/prometheus/prometheus.yml', prometheus, /job_name:\s*blackbox-exporter/, 'prometheus must scrape the blackbox exporter itself');
  requirePattern(failures, 'compose.yaml', compose, /\.\/infra\/observability\/alert-rules\.yaml:\/etc\/prometheus\/velora-alerts\.yaml:ro/, 'compose prometheus must mount the alert rules read-only');
  requirePattern(failures, 'docker/alertmanager/alertmanager.yml', alertmanager, /^route:/m, 'alertmanager route is missing');
  const routeReceiver = /^route:\s*\n(?:[ \t]+.*\n)*?[ \t]+receiver:\s*([A-Za-z0-9_-]+)/m.exec(alertmanager)?.[1];
  if (!routeReceiver) {
    failures.push('docker/alertmanager/alertmanager.yml: route receiver is missing');
  } else if (!new RegExp(`-\\s*name:\\s*${routeReceiver}\\b`).test(alertmanager)) {
    failures.push(`docker/alertmanager/alertmanager.yml: route receiver "${routeReceiver}" is not defined`);
  }
  requirePattern(failures, 'docker/alertmanager/alertmanager.yml', alertmanager, /url:\s*http:\/\/alert-forwarder:8080\/alerts/, 'alertmanager must deliver to the alert-forwarder sidecar');
  requirePattern(failures, 'compose.yaml', compose, /^\s{2}alert-forwarder:\s*$/m, 'compose must define the alert-forwarder receiver service');
  requirePattern(failures, 'compose.yaml', compose, /ALERT_FORWARD_URL:\s*"\$\{ALERT_FORWARD_URL:-\}"/, 'alert-forwarder must read ALERT_FORWARD_URL from deployment env');
  requirePattern(failures, 'docker/blackbox/blackbox.yml', blackbox, /^\s{2}http_2xx:/m, 'blackbox http_2xx module is missing');
  requirePattern(failures, 'docker/blackbox/blackbox.yml', blackbox, /valid_status_codes:\s*\[200\]/, 'blackbox http_2xx must accept only 200');

  // 6. Alert rules point at real scrape targets (no planned/dead jobs).
  const readinessRule = /-\s*alert:\s*VeloraReadinessUnhealthy[\s\S]*?expr:\s*probe_success\{[^}]*health\/ready[^}]*\}\s*==\s*0/.exec(alertRules);
  if (!readinessRule) {
    failures.push('infra/observability/alert-rules.yaml: VeloraReadinessUnhealthy must be driven by probe_success for /health/ready');
  }
  requirePattern(failures, 'infra/observability/alert-rules.yaml', alertRules, /-\s*alert:\s*VeloraTelemetryPipelineDown[\s\S]*?expr:\s*up\{job="otel-collector"\}\s*==\s*0/, 'VeloraTelemetryPipelineDown must watch the otel-collector scrape');
  requirePattern(failures, 'infra/observability/alert-rules.yaml', alertRules, /-\s*alert:\s*VeloraProbeExporterDown[\s\S]*?expr:\s*up\{job="blackbox-exporter"\}\s*==\s*0/, 'VeloraProbeExporterDown must watch the blackbox exporter scrape');
  requirePattern(failures, 'infra/observability/alert-rules.yaml', alertRules, /-\s*alert:\s*VeloraCartRedisFallback[\s\S]*?expr:\s*max\(velora_cart_redis_fallback_active\)\s*==\s*1/, 'VeloraCartRedisFallback must alert on the cart Redis fallback gauge');
  requirePattern(failures, 'VeloraDiagnostics.cs', diagnostics, /"velora\.cart\.redis_fallback_active"/, 'cart fallback gauge must be defined on the Velora meter');
  requirePattern(failures, 'RedisCartSessionStore.cs', cartStore, /VeloraDiagnostics\.SetCartRedisFallbackActive\(/, 'Redis cart store must update the cart fallback gauge');
  requireAbsent(failures, 'infra/observability/alert-rules.yaml', alertRules, /up\{job="velora-api"\}/, 'no rule may depend on a velora-api job that Prometheus does not scrape');

  // 6b. Email outbox observability: counters/gauges -> instrumentation -> alert rules.
  for (const metric of [
    'velora.email.outbox.sent',
    'velora.email.outbox.failed',
    'velora.email.outbox.dead_lettered',
    'velora.email.outbox.not_configured',
    'velora.email.outbox.pending',
    'velora.email.outbox.oldest_pending_age',
  ]) {
    const escaped = metric.replace(/\./g, '\\.');
    requirePattern(
      failures,
      'VeloraDiagnostics.cs',
      diagnostics,
      new RegExp(`"${escaped}"`),
      `email metric ${metric} must be defined on the Velora meter`);
  }
  requirePattern(failures, 'EmailOutboxProcessor.cs', emailProcessor, /VeloraDiagnostics\.EmailOutboxSent\.Add\(/, 'email outbox processor must increment the sent counter');
  requirePattern(failures, 'EmailOutboxProcessor.cs', emailProcessor, /VeloraDiagnostics\.EmailOutboxFailed\.Add\(/, 'email outbox processor must increment the failed counter');
  requirePattern(failures, 'EmailOutboxProcessor.cs', emailProcessor, /VeloraDiagnostics\.EmailOutboxDeadLettered\.Add\(/, 'email outbox processor must increment the dead-lettered counter');
  requirePattern(failures, 'EmailOutboxProcessor.cs', emailProcessor, /VeloraDiagnostics\.EmailOutboxNotConfigured\.Add\(/, 'email outbox processor must increment the not-configured counter');
  requirePattern(failures, 'EmailOutboxHealthCheck.cs', emailHealthCheck, /VeloraDiagnostics\.SetEmailOutboxBacklog\(/, 'email outbox health check must update the backlog gauges');
  requirePattern(failures, 'infra/observability/alert-rules.yaml', alertRules, /-\s*name:\s*velora-slo-email\s*\n\s*rules:/, 'velora-slo-email alert group is missing');
  requirePattern(failures, 'infra/observability/alert-rules.yaml', alertRules, /-\s*alert:\s*VeloraEmailOutboxDeadLettered\s*\n\s*expr:[^\n]*velora_email_outbox_dead_lettered_total[^\n]*velora_email_outbox_dead_lettered\b/, 'VeloraEmailOutboxDeadLettered must alert on the dead-letter counter and backlog gauge');
  requirePattern(failures, 'infra/observability/alert-rules.yaml', alertRules, /-\s*alert:\s*VeloraEmailOutboxFailureRateHigh\s*\n\s*expr:[^\n]*velora_email_outbox_failed_total/, 'VeloraEmailOutboxFailureRateHigh must watch the failed counter');
  requirePattern(failures, 'infra/observability/alert-rules.yaml', alertRules, /-\s*alert:\s*VeloraEmailOutboxNotConfigured\s*\n\s*expr:[^\n]*velora_email_outbox_not_configured_total/, 'VeloraEmailOutboxNotConfigured must watch the not-configured counter');
  requirePattern(failures, 'infra/observability/alert-rules.yaml', alertRules, /-\s*alert:\s*VeloraEmailOutboxBacklogOld\s*\n\s*expr:[^\n]*velora_email_outbox_oldest_pending_age_seconds/, 'VeloraEmailOutboxBacklogOld must watch the oldest-pending-age gauge');

  // 6c. Grafana provisioning: compose service, read-only mounts, Prometheus datasource and SLO dashboard.
  requirePattern(failures, 'compose.yaml', compose, /^  grafana:\s*$/m, 'compose must define the grafana service');
  requirePattern(failures, 'compose.yaml', compose, /\.\/infra\/observability\/grafana\/provisioning:\/etc\/grafana\/provisioning:ro/, 'compose grafana must mount provisioning read-only');
  requirePattern(failures, 'compose.yaml', compose, /\.\/infra\/observability\/grafana\/dashboards:\/var\/lib\/grafana\/dashboards:ro/, 'compose grafana must mount dashboards read-only');
  requirePattern(failures, 'compose.yaml', compose, /GF_AUTH_ANONYMOUS_ENABLED:\s*"false"/, 'compose grafana must disable anonymous access');
  requirePattern(failures, 'compose.yaml', compose, /GF_USERS_ALLOW_SIGN_UP:\s*"false"/, 'compose grafana must disable public sign-up');
  requirePattern(failures, 'infra/observability/grafana/provisioning/datasources/prometheus.yml', grafanaDatasource, /url:\s*http:\/\/prometheus:9090/, 'grafana datasource must point at the compose Prometheus service');
  requirePattern(failures, 'infra/observability/grafana/provisioning/datasources/prometheus.yml', grafanaDatasource, /uid:\s*velora-prometheus/, 'grafana datasource uid must be velora-prometheus');
  requirePattern(failures, 'infra/observability/grafana/provisioning/dashboards/velora.yml', grafanaDashboards, /path:\s*\/var\/lib\/grafana\/dashboards/, 'grafana dashboard provider must load /var/lib/grafana/dashboards');
  requirePattern(failures, 'infra/observability/grafana/dashboards/velora-overview.json', grafanaDashboard, /"uid":\s*"velora-prometheus"/, 'grafana dashboard must reference the provisioned Prometheus datasource');
  requirePattern(failures, 'infra/observability/grafana/dashboards/velora-overview.json', grafanaDashboard, /probe_success\{instance=~\\"\.\*\/health\/ready\.\*\\"\}/, 'grafana dashboard must show the readiness probe');
  requirePattern(failures, 'infra/observability/grafana/dashboards/velora-overview.json', grafanaDashboard, /velora_outbox_dead_lettered_total/, 'grafana dashboard must show outbox dead letters');
  requirePattern(failures, 'infra/observability/grafana/dashboards/velora-overview.json', grafanaDashboard, /velora_email_outbox_oldest_pending_age_seconds/, 'grafana dashboard must show email oldest pending age');
  requireAbsent(failures, 'compose.yaml', compose, /GF_AUTH_ANONYMOUS_ENABLED:\s*"true"/, 'compose grafana must not enable anonymous access');

  // 7. Terraform: Redis cart injection (TLS, no embedded secret) + ElastiCache encryption.
  requirePattern(failures, 'infra/terraform/compute.tf', compute, /\{\s*name\s*=\s*"Cart__Provider",\s*value\s*=\s*"Redis"\s*\}/, 'task must inject Cart__Provider=Redis');
  requirePattern(failures, 'infra/terraform/compute.tf', compute, /name\s*=\s*"Cart__Redis__ConnectionString"\s*\n\s*valueFrom\s*=\s*aws_secretsmanager_secret\.redis_url\.arn/, 'task must inject the Redis connection string from Secrets Manager');
  requireAbsent(failures, 'infra/terraform/compute.tf', compute, /Cart__Redis__ConnectionString"[^\n]*\n[^\n]*(password|auth_token|user=)/i, 'Redis connection string must not embed credentials in Terraform state');
  requirePattern(failures, 'infra/terraform/compute.tf', compute, /depends_on\s*=\s*\[[\s\S]*?aws_elasticache_replication_group\.this/, 'API task definition should depend on the ElastiCache group');
  requirePattern(failures, 'infra/terraform/cache.tf', cache, /auth_token\s*=\s*var\.redis_auth_token/, 'ElastiCache must require AUTH via the sensitive variable');
  requirePattern(failures, 'infra/terraform/cache.tf', cache, /transit_encryption_enabled\s*=\s*true/, 'ElastiCache must enable in-transit encryption');
  requirePattern(failures, 'infra/terraform/cache.tf', cache, /at_rest_encryption_enabled\s*=\s*true/, 'ElastiCache must enable at-rest encryption');

  // 8. RDS PITR guardrails.
  requirePattern(failures, 'infra/terraform/database.tf', database, /backup_retention_period\s*=\s*var\.db_backup_retention_days/, 'RDS must use the configurable backup retention window');
  requirePattern(failures, 'infra/terraform/database.tf', database, /delete_automated_backups\s*=\s*var\.environment\s*==\s*"prod"\s*\?\s*false\s*:\s*true/, 'prod must retain automated backups/PITR window after stack deletion');
  requirePattern(failures, 'infra/terraform/database.tf', database, /deletion_protection\s*=\s*var\.db_deletion_protection/, 'RDS deletion protection must remain wired');
  requirePattern(failures, 'infra/terraform/variables.tf', variables, /variable "db_backup_retention_days"[\s\S]*?validation\s*\{/, 'db_backup_retention_days must be validated');
  requirePattern(failures, 'infra/terraform/variables.tf', variables, /db_backup_retention_days\s*>=\s*1\s*&&\s*var\.db_backup_retention_days\s*<=\s*35/, 'db_backup_retention_days validation must enforce the RDS 1-35 day range');
  requirePattern(failures, 'infra/terraform/outputs.tf', outputs, /output "db_backup_retention_days"/, 'db_backup_retention_days output is missing');

  // 9. pgBackRest template applies only to self-managed Postgres and carries no secrets.
  requirePattern(failures, 'infra/backup/pgbackrest.conf.example', pgbackrest, /repo1-type=s3/, 'pgBackRest template must configure the S3 repository');
  requirePattern(failures, 'infra/backup/pgbackrest.conf.example', pgbackrest, /archive-async=y/, 'pgBackRest template must enable async WAL archiving');
  requireAbsent(failures, 'infra/backup/pgbackrest.conf.example', pgbackrest, /^\s*repo1-s3-key\s*=/m, 'pgBackRest template must not contain static S3 access keys');
  requireAbsent(failures, 'infra/backup/pgbackrest.conf.example', pgbackrest, /^\s*repo1-s3-key-secret\s*=/m, 'pgBackRest template must not contain static S3 secret keys');
  requireAbsent(failures, 'infra/backup/pgbackrest.conf.example', pgbackrest, /^\s*repo1-cipher-pass\s*=/m, 'pgBackRest template must not contain repository cipher passwords');

  // 10. Hangfire outbox adapter: local compose and the cloud API task schedule the single
  // recurring dispatcher instead of the in-process timer (PostgreSQL storage in the `hangfire` schema).
  requirePattern(failures, 'compose.yaml', compose, /Outbox__RelayMode:\s*"Hangfire"/, 'api must use the Hangfire outbox relay adapter in compose');
  requireAbsent(failures, 'compose.yaml', compose, /Outbox__RelayMode:\s*"HostedService"/, 'compose must not keep the in-process timer relay active');
  requirePattern(failures, 'infra/terraform/compute.tf', compute, /\{\s*name\s*=\s*"Outbox__Enabled",\s*value\s*=\s*"true"\s*\}/, 'API task must keep the outbox enabled');
  requirePattern(failures, 'infra/terraform/compute.tf', compute, /\{\s*name\s*=\s*"Outbox__RelayMode",\s*value\s*=\s*"Hangfire"\s*\}/, 'API task must use the Hangfire outbox relay adapter');
  requireAbsent(failures, 'infra/terraform/compute.tf', compute, /"Outbox__RelayMode"[^\n]*"HostedService"/, 'API task must not keep the in-process timer relay active');

  return failures;
}
