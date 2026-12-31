// Static guardrails for the observability package (Phase 4).
//
// Text/JSON-level checks over the committed alert rules, Prometheus/Alertmanager/blackbox
// config, Grafana provisioning/dashboard, alert-forwarder sidecar and runbook links. No
// Docker, Prometheus binary, network or credentials are required. These checks protect the
// invariants that runtime verification still depends on:
// - every alert has severity/slo/summary/description and a runbook_url that resolves to a
//   committed runbook, and every alert appears in the on-call catalogue;
// - alert expressions only use Prometheus metric names derived from VeloraDiagnostics.cs
//   instruments (and actual scrape jobs), so typos cannot silently disable alerting;
// - Alertmanager routes both severities, has no inline secrets, and inhibit rules only
//   reference existing alerts;
// - Prometheus scrapes Alertmanager and probes the alert-forwarder health endpoint, and
//   both self-monitoring alerts watch those signals;
// - Grafana provisioning is read-only, dashboard JSON is valid, every panel uses the
//   provisioned datasource, and burn-rate/outbox/search/alerting panels are present.

const VALID_SEVERITIES = new Set(['page', 'ticket']);
const PROMETHEUS_DURATION = /^(\d+(?:ms|s|m|h|d|w|y))+$/;
const RUNBOOK_PATH = /^docs\/[A-Za-z0-9._/-]+\.md$/;

function requirePattern(failures, label, text, pattern, message) {
  if (text === null || text === undefined || !pattern.test(text)) failures.push(`${label}: ${message}`);
}

function requireAbsent(failures, label, text, pattern, message) {
  if (text !== null && text !== undefined && pattern.test(text)) failures.push(`${label}: ${message}`);
}

function unquote(value) {
  const trimmed = value.trim();
  if (
    trimmed.length >= 2 &&
    ((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'")))
  ) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

/**
 * Parses the subset of Prometheus rule YAML used by infra/observability/alert-rules.yaml
 * (groups -> rules -> alert/expr/for/labels/annotations). Returns parse failures instead of
 * throwing so the static guard reports every problem at once.
 */
export function parseAlertRules(text) {
  const failures = [];
  const groups = [];
  const rules = [];
  const lines = String(text ?? '').split(/\r?\n/);
  if (/\t/.test(text ?? '')) {
    failures.push('infra/observability/alert-rules.yaml: tabs are not allowed in YAML indentation');
  }

  let currentGroup = null;
  let currentRule = null;
  let section = null;

  const flushRule = () => {
    if (!currentRule) return;
    delete currentRule._internal;
    rules.push(currentRule);
    currentRule = null;
    section = null;
  };

  let index = 0;
  while (index < lines.length) {
    const raw = lines[index];
    const line = raw.replace(/\s+$/, '');
    const trimmed = line.trim();
    if (trimmed === '' || trimmed.startsWith('#')) {
      index += 1;
      continue;
    }
    const indent = line.match(/^ */)[0].length;

    const groupMatch = indent === 2 ? /^ {2}- name:\s*(.+)$/.exec(line) : null;
    if (groupMatch) {
      flushRule();
      currentGroup = unquote(groupMatch[1]);
      if (groups.some((group) => group.name === currentGroup)) {
        failures.push(`infra/observability/alert-rules.yaml: duplicate group name "${currentGroup}"`);
      }
      groups.push({ name: currentGroup, rules: [] });
      index += 1;
      continue;
    }

    if (indent === 4 && /^ {4}rules:\s*$/.test(line)) {
      index += 1;
      continue;
    }

    const ruleMatch = indent === 6 ? /^ {6}- alert:\s*(.+)$/.exec(line) : null;
    if (ruleMatch) {
      flushRule();
      if (!currentGroup) {
        failures.push(`infra/observability/alert-rules.yaml: alert declared outside a group at line ${index + 1}`);
      }
      const alertName = unquote(ruleMatch[1]);
      currentRule = {
        group: currentGroup,
        alert: alertName,
        expr: '',
        forDuration: null,
        labels: {},
        annotations: {},
        line: index + 1,
        _internal: true,
      };
      if (currentGroup) {
        const group = groups.find((entry) => entry.name === currentGroup);
        group.rules.push(alertName);
      }
      index += 1;
      continue;
    }

    if (!currentRule) {
      index += 1;
      continue;
    }

    if (indent === 8) {
      const blockExpr = /^ {8}expr:\s*\|-?\s*$/.exec(line);
      if (blockExpr) {
        const block = [];
        index += 1;
        while (index < lines.length) {
          const next = lines[index].replace(/\s+$/, '');
          if (next.trim() === '') {
            block.push('');
            index += 1;
            continue;
          }
          const nextIndent = next.match(/^ */)[0].length;
          if (nextIndent <= 8) break;
          block.push(next.slice(Math.min(nextIndent, 10)));
          index += 1;
        }
        currentRule.expr = block.join('\n').trim();
        continue;
      }
      const scalarExpr = /^ {8}expr:\s*(.+)$/.exec(line);
      if (scalarExpr) {
        currentRule.expr = unquote(scalarExpr[1]);
        index += 1;
        continue;
      }
      const forMatch = /^ {8}for:\s*(.+)$/.exec(line);
      if (forMatch) {
        currentRule.forDuration = unquote(forMatch[1]);
        index += 1;
        continue;
      }
      if (/^ {8}labels:\s*$/.test(line)) {
        section = 'labels';
        index += 1;
        continue;
      }
      if (/^ {8}annotations:\s*$/.test(line)) {
        section = 'annotations';
        index += 1;
        continue;
      }
      failures.push(
        `infra/observability/alert-rules.yaml: unexpected rule field at line ${index + 1}: ${trimmed}`
      );
      index += 1;
      continue;
    }

    if (indent === 10 && section) {
      const entry = /^ {10}([A-Za-z0-9_]+):\s*(.*)$/.exec(line);
      if (!entry) {
        failures.push(
          `infra/observability/alert-rules.yaml: malformed ${section} entry at line ${index + 1}: ${trimmed}`
        );
      } else {
        currentRule[section][entry[1]] = unquote(entry[2]);
      }
      index += 1;
      continue;
    }

    failures.push(
      `infra/observability/alert-rules.yaml: malformed line ${index + 1}: ${trimmed}`
    );
    index += 1;
  }
  flushRule();

  return { groups, rules, failures };
}

/** Extracts the name/kind/unit of every Meter instrument declared in VeloraDiagnostics.cs. */
export function parseVeloraMetricInstruments(csharp) {
  const instruments = [];
  const pattern = /Meter\.Create(Counter|Histogram|ObservableGauge)(?:<[^>]*>)?\(\s*"([^"]+)"([\s\S]*?)\);/g;
  let match;
  while ((match = pattern.exec(String(csharp ?? ''))) !== null) {
    const unitMatch = /\bunit:\s*"([^"]*)"/.exec(match[3]);
    instruments.push({
      kind: match[1],
      name: match[2],
      unit: unitMatch ? unitMatch[1] : '',
    });
  }
  return instruments;
}

/** Maps Velora diagnostics instruments to the Prometheus names expected from the OTel exporter. */
export function prometheusMetricNames(instruments) {
  const names = new Set();
  for (const instrument of instruments) {
    let base = instrument.name.replace(/\./g, '_');
    if (instrument.kind === 'Counter') {
      base += '_total';
    } else if (instrument.unit === 's') {
      base += '_seconds';
    } else if (instrument.unit === 'ms') {
      base += '_milliseconds';
    }
    names.add(base);
    if (instrument.kind === 'Histogram') {
      names.add(`${base}_bucket`);
      names.add(`${base}_count`);
      names.add(`${base}_sum`);
    }
  }
  return names;
}

function veloraMetricTokens(text) {
  return new Set(String(text ?? '').match(/\bvelora_[a-z0-9_]+\b/g) ?? []);
}

function jobNamesFromPrometheus(prometheus) {
  return new Set(
    [...String(prometheus ?? '').matchAll(/^\s*(?:-\s*)?job_name:\s*([A-Za-z0-9_-]+)\s*$/gm)].map(
      (match) => match[1]
    )
  );
}

function alertNamesFromMatcher(value) {
  // Alertmanager matcher value: "Name" or "A|B|C" (anchored equality/regex).
  return String(value ?? '')
    .split('|')
    .map((part) => part.trim())
    .filter(Boolean);
}

function checkAlertRules(failures, files, derivedMetrics) {
  const alertRules = files.alertRules ?? '';
  const parsed = parseAlertRules(alertRules);
  for (const failure of parsed.failures) failures.push(failure);

  if (parsed.groups.length === 0) {
    failures.push('infra/observability/alert-rules.yaml: at least one rule group is required');
  }
  if (parsed.rules.length === 0) {
    failures.push('infra/observability/alert-rules.yaml: at least one alert rule is required');
  }

  requirePattern(
    failures,
    'infra/observability/alert-rules.yaml',
    alertRules,
    /groups:/,
    'groups key is missing'
  );

  const seenAlerts = new Set();
  const seenGroups = new Set();
  const referencedJobs = new Set();
  const referencedRunbooks = new Set();
  const sloLabels = new Set();

  for (const group of parsed.groups) {
    if (seenGroups.has(group.name)) {
      failures.push(`infra/observability/alert-rules.yaml: duplicate group "${group.name}"`);
    }
    seenGroups.add(group.name);
    if (group.rules.length === 0) {
      failures.push(`infra/observability/alert-rules.yaml: group "${group.name}" has no rules`);
    }
  }

  for (const rule of parsed.rules) {
    const label = `infra/observability/alert-rules.yaml/${rule.alert || `line ${rule.line}`}`;
    if (!rule.alert) {
      failures.push(`${label}: alert name is missing`);
      continue;
    }
    if (seenAlerts.has(rule.alert)) {
      failures.push(`${label}: duplicate alert name`);
    }
    seenAlerts.add(rule.alert);

    if (!rule.expr || rule.expr.trim() === '') {
      failures.push(`${label}: expr is missing`);
    }
    if (!rule.forDuration || !PROMETHEUS_DURATION.test(rule.forDuration)) {
      failures.push(`${label}: for duration is missing or invalid (got "${rule.forDuration ?? ''}")`);
    }

    const severity = rule.labels.severity;
    if (!severity || !VALID_SEVERITIES.has(severity)) {
      failures.push(`${label}: labels.severity must be one of page|ticket (got "${severity ?? ''}")`);
    }
    const slo = rule.labels.slo;
    if (!slo) {
      failures.push(`${label}: labels.slo is missing`);
    } else {
      sloLabels.add(slo);
    }

    for (const annotation of ['summary', 'description', 'runbook_url']) {
      if (!rule.annotations[annotation] || rule.annotations[annotation].trim() === '') {
        failures.push(`${label}: annotations.${annotation} is missing`);
      }
    }

    const runbookUrl = rule.annotations.runbook_url;
    if (runbookUrl) {
      const runbookPath = runbookUrl.split('#')[0];
      if (!RUNBOOK_PATH.test(runbookPath)) {
        failures.push(`${label}: runbook_url must be a repo-relative docs/*.md path (got "${runbookUrl}")`);
      } else if (!files.runbookExists(runbookPath)) {
        failures.push(`${label}: runbook_url target does not exist: ${runbookPath}`);
      } else {
        referencedRunbooks.add(runbookPath);
      }
    }

    if (rule.expr) {
      for (const metric of veloraMetricTokens(rule.expr)) {
        if (!derivedMetrics.has(metric)) {
          failures.push(
            `${label}: expr references ${metric}, which is not derived from a VeloraDiagnostics instrument`
          );
        }
      }
      for (const match of rule.expr.matchAll(/\bjob\s*=\s*"([^"]+)"/g)) {
        referencedJobs.add(match[1]);
      }
      // Guard against common broken expressions: no literal strings that should be labels,
      // and no `up{job="velora-api"}` style dead target (job existence check below covers it).
      requireAbsent(
        failures,
        label,
        rule.expr,
        /\bup\s*\{\s*\}\s*==\s*0/,
        'up{} with an empty selector is not a valid scrape health expression'
      );
    }

    if (files.onCallDoc && !files.onCallDoc.includes(rule.alert)) {
      failures.push(`${label}: alert is not listed in docs/operations/runbooks/on-call.md`);
    }
  }

  const jobs = jobNamesFromPrometheus(files.prometheus);
  for (const job of referencedJobs) {
    if (!jobs.has(job)) {
      failures.push(
        `infra/observability/alert-rules.yaml: expr references job "${job}" which is not scraped by docker/prometheus/prometheus.yml`
      );
    }
  }
  requireAbsent(
    failures,
    'infra/observability/alert-rules.yaml',
    alertRules,
    /up\{job="velora-api"\}/,
    'no rule may depend on a velora-api job that Prometheus does not scrape'
  );

  // Self-monitoring alerts must watch the scrape/probe signals added in Phase 4.
  const alertMap = new Map(parsed.rules.map((rule) => [rule.alert, rule]));
  const alertmanagerRule = alertMap.get('VeloraAlertmanagerDown');
  if (!alertmanagerRule || !/up\{job="alertmanager"\}\s*==\s*0/.test(alertmanagerRule.expr)) {
    failures.push(
      'infra/observability/alert-rules.yaml: VeloraAlertmanagerDown must watch up{job="alertmanager"} == 0'
    );
  }
  const forwarderRule = alertMap.get('VeloraAlertForwarderDown');
  if (
    !forwarderRule ||
    !/probe_success\{instance=~"\.\*alert-forwarder\.\*\/healthz\.\*"\}\s*==\s*0/.test(forwarderRule.expr)
  ) {
    failures.push(
      'infra/observability/alert-rules.yaml: VeloraAlertForwarderDown must watch the alert-forwarder /healthz blackbox probe'
    );
  }
  const outboxBacklogRule = alertMap.get('VeloraOutboxBacklogOld');
  if (
    !outboxBacklogRule ||
    !/velora_outbox_oldest_pending_age_seconds/.test(outboxBacklogRule.expr) ||
    !/velora_outbox_pending/.test(outboxBacklogRule.expr)
  ) {
    failures.push(
      'infra/observability/alert-rules.yaml: VeloraOutboxBacklogOld must watch the outbox oldest-pending-age and pending gauges'
    );
  }

  // SLO docs must describe every slo label used by the rules and both burn-rate tiers.
  for (const slo of sloLabels) {
    if (files.sloDoc && !files.sloDoc.includes(slo)) {
      failures.push(`docs/operations/slo.md: SLO label "${slo}" is not documented`);
    }
  }
  requirePattern(
    failures,
    'docs/operations/slo.md',
    files.sloDoc,
    /14\.4/,
    'fast burn-rate threshold 14.4 is not documented'
  );
  requirePattern(
    failures,
    'docs/operations/slo.md',
    files.sloDoc,
    /(weekly|هفتگی)/i,
    'weekly SLO/KPI review is not documented'
  );
  requirePattern(
    failures,
    'docs/operations/runbooks/on-call.md',
    files.onCallDoc,
    /alerts:drill/,
    'synthetic alert drill command (alerts:drill) is not documented'
  );
  requirePattern(
    failures,
    'docs/operations/runbooks/on-call.md',
    files.onCallDoc,
    /kill[- ]?switch/i,
    'kill-switch drill procedure is not documented'
  );

  return { rules: parsed.rules, referencedRunbooks };
}

function checkPrometheusAndAlertmanager(failures, files) {
  const prometheus = files.prometheus ?? '';
  const alertmanager = files.alertmanager ?? '';
  const blackbox = files.blackbox ?? '';
  const compose = files.compose ?? '';
  const jobs = jobNamesFromPrometheus(prometheus);

  for (const job of ['otel-collector', 'blackbox', 'blackbox-forwarder', 'blackbox-exporter', 'alertmanager', 'prometheus']) {
    if (!jobs.has(job)) {
      failures.push(`docker/prometheus/prometheus.yml: scrape job "${job}" is missing`);
    }
  }
  requirePattern(
    failures,
    'docker/prometheus/prometheus.yml',
    prometheus,
    /targets:\s*\["http:\/\/api:8080\/health\/ready"\]/,
    'blackbox readiness probe target is missing'
  );
  requirePattern(
    failures,
    'docker/prometheus/prometheus.yml',
    prometheus,
    /targets:\s*\["http:\/\/alert-forwarder:8080\/healthz"\]/,
    'blackbox alert-forwarder health probe target is missing'
  );
  requirePattern(
    failures,
    'docker/prometheus/prometheus.yml',
    prometheus,
    /job_name:\s*alertmanager\s*\n\s*static_configs:\s*\n\s*-\s*targets:\s*\["alertmanager:9093"\]/,
    'alertmanager scrape job must target alertmanager:9093'
  );
  requirePattern(
    failures,
    'docker/prometheus/prometheus.yml',
    prometheus,
    /rule_files:\s*\n\s*-\s*\/etc\/prometheus\/velora-alerts\.yaml/,
    'prometheus must load the committed alert rules'
  );
  requirePattern(
    failures,
    'docker/prometheus/prometheus.yml',
    prometheus,
    /targets:\s*\["alertmanager:9093"\]/,
    'prometheus must route alerts to Alertmanager'
  );
  requirePattern(
    failures,
    'compose.yaml',
    compose,
    /\.\/infra\/observability\/alert-rules\.yaml:\/etc\/prometheus\/velora-alerts\.yaml:ro/,
    'compose prometheus must mount the alert rules read-only'
  );

  // Alertmanager routing and inhibition.
  requirePattern(failures, 'docker/alertmanager/alertmanager.yml', alertmanager, /^route:/m, 'route is missing');
  ensureRouteHasSeverity(failures, alertmanager, 'page');
  ensureRouteHasSeverity(failures, alertmanager, 'ticket');
  requirePattern(
    failures,
    'docker/alertmanager/alertmanager.yml',
    alertmanager,
    /url:\s*http:\/\/alert-forwarder:8080\/alerts/,
    'receiver must deliver to the alert-forwarder sidecar'
  );
  requirePattern(
    failures,
    'docker/alertmanager/alertmanager.yml',
    alertmanager,
    /send_resolved:\s*true/,
    'receiver must send resolved notifications'
  );
  requireAbsent(
    failures,
    'docker/alertmanager/alertmanager.yml',
    alertmanager,
    /https?:\/\/(?!alert-forwarder:8080\/alerts)/,
    'no external webhook URL may be committed in alertmanager.yml (use ALERT_FORWARD_URL in the secret store)'
  );
  requireAbsent(
    failures,
    'docker/alertmanager/alertmanager.yml',
    alertmanager,
    /\bBearer\s+[A-Za-z0-9._-]+|token:\s*\S+/i,
    'no credential/token may be committed in alertmanager.yml'
  );

  const routeReceivers = new Set(
    [...alertmanager.matchAll(/^\s+receiver:\s*([A-Za-z0-9_-]+)\s*$/gm)].map((match) => match[1])
  );
  const receiverNames = new Set(
    [...alertmanager.matchAll(/^\s{2}-\s*name:\s*([A-Za-z0-9_-]+)\s*$/gm)].map((match) => match[1])
  );
  if (receiverNames.size === 0) {
    failures.push('docker/alertmanager/alertmanager.yml: no receivers are defined');
  }
  for (const receiver of routeReceivers) {
    if (!receiverNames.has(receiver)) {
      failures.push(
        `docker/alertmanager/alertmanager.yml: route references undefined receiver "${receiver}"`
      );
    }
  }

  // Inhibit rules must use valid matcher shapes and reference existing alerts.
  const parsedRules = parseAlertRules(files.alertRules ?? '').rules;
  const knownAlerts = new Set(parsedRules.map((rule) => rule.alert));
  if (!/^inhibit_rules:/m.test(alertmanager)) {
    failures.push('docker/alertmanager/alertmanager.yml: inhibit_rules block is missing');
  } else {
    const inhibitBlocks = alertmanager.split(/^inhibit_rules:\s*$/m)[1]?.split(/^receivers:\s*$/m)[0] ?? '';
    const sourceNames = new Set();
    const targetNames = new Set();
    for (const match of inhibitBlocks.matchAll(/alertname\s*=\s*"([^"]+)"/g)) {
      sourceNames.add(match[1]);
    }
    for (const match of inhibitBlocks.matchAll(/alertname\s*=~\s*"([^"]+)"/g)) {
      for (const name of alertNamesFromMatcher(match[1])) targetNames.add(name);
    }
    if (sourceNames.size === 0 || targetNames.size === 0) {
      failures.push(
        'docker/alertmanager/alertmanager.yml: inhibit_rules must include source and target alert matchers'
      );
    }
    for (const name of [...sourceNames, ...targetNames]) {
      if (!knownAlerts.has(name)) {
        failures.push(
          `docker/alertmanager/alertmanager.yml: inhibit rule references unknown alert "${name}"`
        );
      }
    }
  }

  // Forwarder sidecar: health endpoint, no inline URL/token, read-only script mount.
  requirePattern(
    failures,
    'tools/ops/alert-forwarder.mjs',
    files.alertForwarder ?? '',
    /url\.pathname === '\/healthz'/,
    'alert-forwarder must expose /healthz for the blackbox probe'
  );
  requirePattern(
    failures,
    'tools/ops/alert-forwarder.mjs',
    files.alertForwarder ?? '',
    /url\.pathname !== '\/alerts'/,
    'alert-forwarder must handle POST /alerts'
  );
  requirePattern(
    failures,
    'compose.yaml',
    compose,
    /ALERT_FORWARD_URL:\s*"\$\{ALERT_FORWARD_URL:-\}"/,
    'alert-forwarder must read ALERT_FORWARD_URL from deployment env'
  );
  requirePattern(
    failures,
    'compose.yaml',
    compose,
    /ALERT_FORWARD_TOKEN:\s*"\$\{ALERT_FORWARD_TOKEN:-\}"/,
    'alert-forwarder must read ALERT_FORWARD_TOKEN from deployment env'
  );
  requirePattern(
    failures,
    'compose.yaml',
    compose,
    /ALERT_FORWARD_AUTH_HEADER:\s*"\$\{ALERT_FORWARD_AUTH_HEADER:-Authorization\}"/,
    'alert-forwarder must read ALERT_FORWARD_AUTH_HEADER from deployment env with safe default'
  );
  requireAbsent(
    failures,
    'compose.yaml',
    compose,
    /ALERT_FORWARD_URL:\s*"https?:\/\//,
    'compose must not hardcode an external ALERT_FORWARD_URL'
  );
  requireAbsent(
    failures,
    'compose.yaml',
    compose,
    /ALERT_FORWARD_TOKEN:\s*"(?!\$\{)/,
    'compose must not hardcode ALERT_FORWARD_TOKEN'
  );
  requirePattern(
    failures,
    'compose.yaml',
    compose,
    /\.\/tools\/ops\/alert-forwarder\.mjs:\/app\/alert-forwarder\.mjs:ro/,
    'compose must mount the alert-forwarder script read-only'
  );
  requirePattern(
    failures,
    'compose.yaml',
    compose,
    /127\.0\.0\.1:9094:8080/,
    'compose alert-forwarder port must bind to localhost only'
  );
  requirePattern(failures, 'docker/blackbox/blackbox.yml', blackbox, /^\s{2}http_2xx:/m, 'blackbox http_2xx module is missing');
}

function ensureRouteHasSeverity(failures, alertmanager, severity) {
  const hasMatcher = new RegExp(`severity="${severity}"`).test(alertmanager);
  if (!hasMatcher) {
    failures.push(`docker/alertmanager/alertmanager.yml: route matcher for severity="${severity}" is missing`);
    return;
  }
  // Ensure the matcher is followed by a receiver before the next route entry.
  const fragment = alertmanager.split(`severity="${severity}"`)[1] ?? '';
  if (!/receiver:\s*[A-Za-z0-9_-]+/.test(fragment.slice(0, 200))) {
    failures.push(`docker/alertmanager/alertmanager.yml: severity="${severity}" route has no receiver`);
  }
}

function checkGrafana(failures, files) {
  const datasource = files.grafanaDatasource ?? '';
  const provider = files.grafanaDashboards ?? '';
  const compose = files.compose ?? '';
  const dashboardText = files.grafanaDashboard ?? '';

  requirePattern(
    failures,
    'infra/observability/grafana/provisioning/datasources/prometheus.yml',
    datasource,
    /uid:\s*velora-prometheus/,
    'datasource uid must be velora-prometheus'
  );
  requirePattern(
    failures,
    'infra/observability/grafana/provisioning/datasources/prometheus.yml',
    datasource,
    /url:\s*http:\/\/prometheus:9090/,
    'datasource must point at the compose Prometheus service'
  );
  requirePattern(
    failures,
    'infra/observability/grafana/provisioning/datasources/prometheus.yml',
    datasource,
    /editable:\s*false/,
    'datasource must be read-only'
  );
  requirePattern(
    failures,
    'infra/observability/grafana/provisioning/dashboards/velora.yml',
    provider,
    /allowUiUpdates:\s*false/,
    'dashboard provider must disallow UI updates'
  );
  requirePattern(
    failures,
    'infra/observability/grafana/provisioning/dashboards/velora.yml',
    provider,
    /path:\s*\/var\/lib\/grafana\/dashboards/,
    'dashboard provider must load /var/lib/grafana/dashboards'
  );
  requirePattern(
    failures,
    'compose.yaml',
    compose,
    /\.\/infra\/observability\/grafana\/provisioning:\/etc\/grafana\/provisioning:ro/,
    'compose grafana must mount provisioning read-only'
  );
  requirePattern(
    failures,
    'compose.yaml',
    compose,
    /\.\/infra\/observability\/grafana\/dashboards:\/var\/lib\/grafana\/dashboards:ro/,
    'compose grafana must mount dashboards read-only'
  );
  requirePattern(
    failures,
    'compose.yaml',
    compose,
    /GF_AUTH_ANONYMOUS_ENABLED:\s*"false"/,
    'compose grafana must disable anonymous access'
  );
  requirePattern(
    failures,
    'compose.yaml',
    compose,
    /GF_USERS_ALLOW_SIGN_UP:\s*"false"/,
    'compose grafana must disable public sign-up'
  );

  let dashboard;
  try {
    dashboard = JSON.parse(dashboardText);
  } catch (error) {
    failures.push(`infra/observability/grafana/dashboards/velora-overview.json: invalid JSON (${error.message})`);
    return;
  }

  if (dashboard.editable !== false) {
    failures.push('infra/observability/grafana/dashboards/velora-overview.json: dashboard must be read-only (editable=false)');
  }
  if (!dashboard.uid) {
    failures.push('infra/observability/grafana/dashboards/velora-overview.json: dashboard uid is missing');
  }
  if (!Array.isArray(dashboard.panels) || dashboard.panels.length === 0) {
    failures.push('infra/observability/grafana/dashboards/velora-overview.json: panels are missing');
    return;
  }

  const datasourceUid = /uid:\s*([A-Za-z0-9_-]+)/.exec(datasource)?.[1];
  const ids = new Set();
  const expressions = [];
  for (const panel of dashboard.panels) {
    if (panel.id === undefined || ids.has(panel.id)) {
      failures.push(`infra/observability/grafana/dashboards/velora-overview.json: panel id ${panel.id} is missing or duplicated`);
    }
    ids.add(panel.id);
    if (!panel.datasource || panel.datasource.uid !== datasourceUid) {
      failures.push(
        `infra/observability/grafana/dashboards/velora-overview.json: panel "${panel.title ?? panel.id}" must use datasource ${datasourceUid}`
      );
    }
    if (!Array.isArray(panel.targets) || panel.targets.length === 0) {
      failures.push(
        `infra/observability/grafana/dashboards/velora-overview.json: panel "${panel.title ?? panel.id}" has no targets`
      );
      continue;
    }
    for (const target of panel.targets) {
      if (typeof target.expr !== 'string' || target.expr.trim() === '') {
        failures.push(
          `infra/observability/grafana/dashboards/velora-overview.json: panel "${panel.title ?? panel.id}" has an empty target expr`
        );
      } else {
        expressions.push(target.expr);
      }
    }
  }

  for (const template of dashboard.templating?.list ?? []) {
    if (template.datasource && template.datasource.uid !== datasourceUid) {
      failures.push(
        `infra/observability/grafana/dashboards/velora-overview.json: template variable "${template.name}" must use datasource ${datasourceUid}`
      );
    }
  }

  const joined = expressions.join('\n');
  for (const needle of [
    ['burn-rate panel (/ 0.001)', /\/\s*0\.001/],
    ['1h burn-rate window', /\[1h\]/],
    ['6h burn-rate window', /\[6h\]/],
    ['3d burn-rate window', /\[3d\]/],
    ['outbox oldest pending age', /velora_outbox_oldest_pending_age_seconds/],
    ['alertmanager scrape health', /up\{job="alertmanager"\}/],
    ['alert-forwarder health probe', /probe_success\{instance=~"\.\*alert-forwarder\.\*\/healthz\.\*"\}/],
    ['search latency route filter', /http_route=~"\/api\/v1\/catalog\/vehicles/],
    ['outbox dead-letter counter', /velora_outbox_dead_lettered_total/],
    ['email oldest pending age', /velora_email_outbox_oldest_pending_age_seconds/],
  ]) {
    const [label, pattern] = needle;
    if (!pattern.test(joined)) {
      failures.push(
        `infra/observability/grafana/dashboards/velora-overview.json: required panel expression missing (${label})`
      );
    }
  }

  const derivedMetrics = prometheusMetricNames(parseVeloraMetricInstruments(files.diagnostics ?? ''));
  for (const metric of veloraMetricTokens(joined)) {
    if (!derivedMetrics.has(metric)) {
      failures.push(
        `infra/observability/grafana/dashboards/velora-overview.json: expr references ${metric}, which is not derived from a VeloraDiagnostics instrument`
      );
    }
  }
}

export function observabilityWiringFailures(files = {}) {
  const failures = [];
  const diagnostics = files.diagnostics ?? '';
  const instruments = parseVeloraMetricInstruments(diagnostics);
  if (instruments.length === 0) {
    failures.push('src/BuildingBlocks/Velora.BuildingBlocks.Application/Diagnostics/VeloraDiagnostics.cs: no Meter instruments found');
  }
  const derivedMetrics = prometheusMetricNames(instruments);

  // Every instrument must be present in the derived set (sanity for the parser).
  if (!derivedMetrics.has('velora_outbox_oldest_pending_age_seconds')) {
    failures.push('VeloraDiagnostics.cs: outbox oldest pending age gauge must derive velora_outbox_oldest_pending_age_seconds');
  }
  if (!derivedMetrics.has('velora_outbox_dead_lettered')) {
    failures.push('VeloraDiagnostics.cs: outbox dead-letter gauge must derive velora_outbox_dead_lettered');
  }

  if (typeof files.runbookExists !== 'function') {
    failures.push('observability guard: runbookExists resolver is required');
  }
  const effectiveFiles = {
    ...files,
    runbookExists: typeof files.runbookExists === 'function' ? files.runbookExists : () => false,
  };

  checkAlertRules(failures, effectiveFiles, derivedMetrics);
  checkPrometheusAndAlertmanager(failures, effectiveFiles);
  checkGrafana(failures, effectiveFiles);
  return failures;
}
