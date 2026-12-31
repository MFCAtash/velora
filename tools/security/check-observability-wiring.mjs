#!/usr/bin/env node
// Static guard for the observability package (Phase 4): alert rule shape, runbook_url
// resolution, alert-to-metric/scrape-job wiring, Alertmanager routing/inhibition,
// self-monitoring probes, Grafana provisioning/dashboard JSON and drill/runbook docs.
// No Docker, Prometheus binary, network or credentials are required; see
// tools/security/lib/observability-wiring.mjs.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { observabilityWiringFailures } from './lib/observability-wiring.mjs';

const root = resolve(process.argv[2] ?? '.');
const read = (relativePath) => readFileSync(join(root, relativePath), 'utf8');
const readOptional = (relativePath) => (existsSync(join(root, relativePath)) ? read(relativePath) : '');

const runbookExists = (relativePath) => {
  const absolute = resolve(root, relativePath);
  const rel = relative(root, absolute);
  if (rel.startsWith('..') || rel.includes(`..${sep}`)) return false;
  if (!existsSync(absolute)) return false;
  try {
    const stat = statSync(absolute);
    return stat.isFile() && stat.size > 200;
  } catch {
    return false;
  }
};

const failures = observabilityWiringFailures({
  compose: read('compose.yaml'),
  prometheus: read('docker/prometheus/prometheus.yml'),
  alertmanager: read('docker/alertmanager/alertmanager.yml'),
  blackbox: read('docker/blackbox/blackbox.yml'),
  alertRules: read('infra/observability/alert-rules.yaml'),
  grafanaDatasource: readOptional('infra/observability/grafana/provisioning/datasources/prometheus.yml'),
  grafanaDashboards: readOptional('infra/observability/grafana/provisioning/dashboards/velora.yml'),
  grafanaDashboard: readOptional('infra/observability/grafana/dashboards/velora-overview.json'),
  diagnostics: read('src/BuildingBlocks/Velora.BuildingBlocks.Application/Diagnostics/VeloraDiagnostics.cs'),
  alertForwarder: read('tools/ops/alert-forwarder.mjs'),
  sloDoc: read('docs/operations/slo.md'),
  onCallDoc: read('docs/operations/runbooks/on-call.md'),
  runbookExists,
});

if (failures.length > 0) {
  for (const failure of failures) console.error(`security-observability: FAIL ${failure}`);
  console.error(`security-observability: FAIL (${failures.length} problem(s))`);
  process.exit(1);
}
console.log(
  'security-observability: OK (alert rules, runbook links, metric/job wiring, Alertmanager routing/inhibition, self-monitoring, Grafana dashboard, drill/runbook docs)'
);
