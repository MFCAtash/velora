import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  observabilityWiringFailures,
  parseAlertRules,
  parseVeloraMetricInstruments,
  prometheusMetricNames,
} from './observability-wiring.mjs';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const read = (relative) => readFileSync(join(repoRoot, relative), 'utf8');
const runbookExists = (relative) => {
  try {
    return statSync(join(repoRoot, relative)).size > 200;
  } catch {
    return false;
  }
};

function actualFiles() {
  return {
    compose: read('compose.yaml'),
    prometheus: read('docker/prometheus/prometheus.yml'),
    alertmanager: read('docker/alertmanager/alertmanager.yml'),
    blackbox: read('docker/blackbox/blackbox.yml'),
    alertRules: read('infra/observability/alert-rules.yaml'),
    grafanaDatasource: read('infra/observability/grafana/provisioning/datasources/prometheus.yml'),
    grafanaDashboards: read('infra/observability/grafana/provisioning/dashboards/velora.yml'),
    grafanaDashboard: read('infra/observability/grafana/dashboards/velora-overview.json'),
    diagnostics: read('src/BuildingBlocks/Velora.BuildingBlocks.Application/Diagnostics/VeloraDiagnostics.cs'),
    alertForwarder: read('tools/ops/alert-forwarder.mjs'),
    sloDoc: read('docs/operations/slo.md'),
    onCallDoc: read('docs/operations/runbooks/on-call.md'),
    runbookExists,
  };
}

test('observability wiring passes static checks', () => {
  assert.deepEqual(observabilityWiringFailures(actualFiles()), []);
});

test('alert rule parser extracts groups and rules and derives Prometheus metric names', () => {
  const files = actualFiles();
  const parsed = parseAlertRules(files.alertRules);
  assert.deepEqual(parsed.failures, []);
  assert.equal(parsed.groups.length, 4);
  assert.equal(parsed.rules.length, 19);
  const alert = parsed.rules.find((rule) => rule.alert === 'VeloraOutboxBacklogOld');
  assert.ok(alert);
  assert.equal(alert.labels.severity, 'ticket');
  assert.equal(alert.labels.slo, 'outbox');
  assert.equal(alert.annotations.runbook_url, 'docs/operations/runbooks/outbox-relay.md');
  assert.match(alert.expr, /velora_outbox_oldest_pending_age_seconds/);

  const instruments = parseVeloraMetricInstruments(files.diagnostics);
  assert.equal(instruments.length, 15);
  const metrics = prometheusMetricNames(instruments);
  for (const metric of [
    'velora_cart_redis_fallback_active',
    'velora_outbox_processed_total',
    'velora_outbox_dead_lettered_total',
    'velora_outbox_dead_lettered',
    'velora_outbox_batch_duration_milliseconds_bucket',
    'velora_outbox_oldest_pending_age_seconds',
    'velora_email_outbox_oldest_pending_age_seconds',
    'velora_email_outbox_not_configured_total',
  ]) {
    assert.ok(metrics.has(metric), `expected derived metric ${metric}`);
  }
});

test('rejects missing runbook links, invalid severity, unknown metric and undocumented alerts', () => {
  const files = actualFiles();
  files.alertRules = files.alertRules
    .replaceAll('runbook_url: "docs/operations/runbooks/outbox-relay.md"', 'runbook_url: "docs/operations/runbooks/missing.md"')
    .replace('severity: page\n          slo: availability', 'severity: critical\n          slo: availability')
    .replace(
      'expr: max(velora_outbox_oldest_pending_age_seconds) > 60 and max(velora_outbox_pending) > 0',
      'expr: max(velora_outbox_oldest_pending_seconds) > 60 and max(velora_outbox_pending) > 0'
    );
  files.onCallDoc = files.onCallDoc
    .replaceAll('VeloraOutboxBacklogOld', 'VeloraOutboxBacklog')
    .replaceAll('alerts:drill', 'alert-drill')
    .replaceAll('kill-switch', 'feature-toggle')
    .replaceAll('Kill-switch', 'Feature-toggle')
    .replaceAll('kill switch', 'feature toggle')
    .replaceAll('Kill switch', 'Feature toggle');
  files.sloDoc = files.sloDoc.replaceAll('14.4', '10').replaceAll('هفتگی', 'ماهیانه').replaceAll('weekly', 'monthly');
  const failures = observabilityWiringFailures(files).join('\n');
  assert.match(failures, /annotations\.runbook_url is missing|runbook_url target does not exist|runbook_url must be/);
  assert.match(failures, /labels\.severity must be one of page\|ticket/);
  assert.match(failures, /velora_outbox_oldest_pending_seconds/);
  assert.match(failures, /VeloraOutboxBacklogOld: alert is not listed in docs\/operations\/runbooks\/on-call\.md/);
  assert.match(failures, /synthetic alert drill command \(alerts:drill\) is not documented/);
  assert.match(failures, /kill-switch drill procedure is not documented/);
  assert.match(failures, /fast burn-rate threshold 14\.4 is not documented/);
  assert.match(failures, /weekly SLO\/KPI review is not documented/);
});

test('rejects missing self-monitoring scrape jobs and missing runbook files', () => {
  const files = actualFiles();
  files.prometheus = files.prometheus
    .replace(/  - job_name: alertmanager\n[\s\S]*?\n\n/, '')
    .replace(/  - job_name: blackbox-forwarder\n[\s\S]*?\n\n/, '');
  const failures = observabilityWiringFailures(files).join('\n');
  assert.match(failures, /scrape job "alertmanager" is missing/);
  assert.match(failures, /scrape job "blackbox-forwarder" is missing/);
  assert.match(failures, /alert-forwarder health probe target is missing/);
  assert.match(failures, /expr references job "alertmanager" which is not scraped/);

  const missingRunbook = actualFiles();
  missingRunbook.runbookExists = (relative) => relative !== 'docs/operations/email-delivery.md';
  const runbookFailures = observabilityWiringFailures(missingRunbook).join('\n');
  assert.match(runbookFailures, /runbook_url target does not exist: docs\/operations\/email-delivery\.md/);
});

test('rejects unsafe Alertmanager routing, unknown inhibition targets and committed secrets', () => {
  const files = actualFiles();
  files.alertmanager = files.alertmanager
    .replace('severity="ticket"', 'severity="other"')
    .replace('alertname = "VeloraReadinessUnhealthy"', 'alertname = "VeloraUnknown"')
    .replace('url: http://alert-forwarder:8080/alerts', 'url: https://hooks.example.com/secret');
  files.compose = files.compose
    .replace('ALERT_FORWARD_URL: "${ALERT_FORWARD_URL:-}"', 'ALERT_FORWARD_URL: "https://hooks.example.com/secret"')
    .replace('ALERT_FORWARD_TOKEN: "${ALERT_FORWARD_TOKEN:-}"', 'ALERT_FORWARD_TOKEN: "hardcoded-token"');
  const failures = observabilityWiringFailures(files).join('\n');
  assert.match(failures, /route matcher for severity="ticket" is missing/);
  assert.match(failures, /inhibit rule references unknown alert "VeloraUnknown"/);
  assert.match(failures, /no external webhook URL may be committed/);
  assert.match(failures, /receiver must deliver to the alert-forwarder sidecar/);
  assert.match(failures, /compose must not hardcode an external ALERT_FORWARD_URL/);
  assert.match(failures, /compose must not hardcode ALERT_FORWARD_TOKEN/);

  const noInhibit = actualFiles();
  noInhibit.alertmanager = noInhibit.alertmanager.replace(/^inhibit_rules:/m, 'inhibit_unused:');
  assert.match(
    observabilityWiringFailures(noInhibit).join('\n'),
    /inhibit_rules block is missing/
  );
});

test('rejects malformed or writable Grafana dashboard/provisioning', () => {
  const brokenJson = actualFiles();
  brokenJson.grafanaDashboard = brokenJson.grafanaDashboard.replace(/}\s*$/, '');
  assert.match(
    observabilityWiringFailures(brokenJson).join('\n'),
    /velora-overview\.json: invalid JSON/
  );

  const mutated = actualFiles();
  mutated.grafanaDashboard = mutated.grafanaDashboard
    .replace('"editable": false', '"editable": true')
    .replaceAll('"uid": "velora-prometheus"', '"uid": "wrong-prometheus"')
    .replaceAll('/ 0.001', '/ 0.002');
  mutated.grafanaDatasource = mutated.grafanaDatasource.replace('editable: false', 'editable: true');
  mutated.grafanaDashboards = mutated.grafanaDashboards.replace('allowUiUpdates: false', 'allowUiUpdates: true');
  const failures = observabilityWiringFailures(mutated).join('\n');
  assert.match(failures, /dashboard must be read-only/);
  assert.match(failures, /must use datasource velora-prometheus/);
  assert.match(failures, /required panel expression missing \(burn-rate panel/);
  assert.match(failures, /datasource must be read-only/);
  assert.match(failures, /dashboard provider must disallow UI updates/);
});
