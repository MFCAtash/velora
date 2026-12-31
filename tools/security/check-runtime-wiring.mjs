#!/usr/bin/env node
// Static security check for local/cloud runtime wiring: compose MinIO + Redis cart,
// processed-only media policy/nginx proxy, OTel -> Prometheus -> Alertmanager wiring,
// Redis cart task injection and RDS PITR guardrails. No Docker, Terraform CLI or
// cloud credentials are required; see tools/security/lib/runtime-wiring.mjs.
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { runtimeWiringFailures } from './lib/runtime-wiring.mjs';

const root = resolve(process.argv[2] ?? '.');
const read = (relative) => readFileSync(join(root, relative), 'utf8');
const readOptional = (relative) => (existsSync(join(root, relative)) ? read(relative) : '');

const failures = runtimeWiringFailures({
  compose: read('compose.yaml'),
  nginx: read('docker/nginx/nginx.conf'),
  otelConfig: read('docker/otel/config.yaml'),
  prometheus: read('docker/prometheus/prometheus.yml'),
  alertmanager: read('docker/alertmanager/alertmanager.yml'),
  blackbox: read('docker/blackbox/blackbox.yml'),
  minioPolicy: readOptional('docker/minio/processed-anonymous.json'),
  alertRules: read('infra/observability/alert-rules.yaml'),
  grafanaDatasource: readOptional('infra/observability/grafana/provisioning/datasources/prometheus.yml'),
  grafanaDashboards: readOptional('infra/observability/grafana/provisioning/dashboards/velora.yml'),
  grafanaDashboard: readOptional('infra/observability/grafana/dashboards/velora-overview.json'),
  diagnostics: read('src/BuildingBlocks/Velora.BuildingBlocks.Application/Diagnostics/VeloraDiagnostics.cs'),
  cartStore: read('src/Modules/Commerce/Velora.Commerce.Api/Cart/RedisCartSessionStore.cs'),
  emailProcessor: read('src/Modules/Identity/Velora.Identity.Infrastructure/EmailOutboxProcessor.cs'),
  emailHealthCheck: read('src/Modules/Identity/Velora.Identity.Infrastructure/EmailOutboxHealthCheck.cs'),
  compute: read('infra/terraform/compute.tf'),
  cache: read('infra/terraform/cache.tf'),
  database: read('infra/terraform/database.tf'),
  variables: read('infra/terraform/variables.tf'),
  outputs: read('infra/terraform/outputs.tf'),
  pgbackrest: readOptional('infra/backup/pgbackrest.conf.example'),
});

if (failures.length > 0) {
  for (const failure of failures) console.error(`security-runtime-wiring: FAIL ${failure}`);
  console.error(`security-runtime-wiring: FAIL (${failures.length} problem(s))`);
  process.exit(1);
}
console.log('security-runtime-wiring: OK (compose, media policy/nginx, observability, Grafana provisioning, Redis cart, email outbox, Hangfire outbox, PITR)');
