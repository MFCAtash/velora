#!/usr/bin/env node
// Synthetic alert drill (Phase 4).
//
// Sends Alertmanager-shaped webhook payloads (page + ticket, firing + resolved) to the
// alert-forwarder /alerts endpoint and checks /healthz. On a local compose stack the
// forwarder is in explicit local-sink mode; the same command against a staging/production
// forwarder with ALERT_FORWARD_URL configured proves the real delivery path
// (`--require-forward` fails if the forwarder is still in local-sink mode).
//
// This script never reads or prints ALERT_FORWARD_URL/ALERT_FORWARD_TOKEN; it only talks to
// the forwarder HTTP endpoint and reports its mode.
import { pathToFileURL } from 'node:url';

const DEFAULT_BASE_URL = 'http://127.0.0.1:9094';
const DEFAULT_TIMEOUT_MS = 5000;

function isoNow(now) {
  return (now instanceof Date ? now : new Date()).toISOString();
}

function buildAlert({ kind, severity, now }) {
  const isPage = severity === 'page';
  const alertname = isPage ? 'VeloraReadinessUnhealthy' : 'VeloraCartRedisFallback';
  const slo = 'availability';
  const annotations = isPage
    ? {
        summary: 'VELORA synthetic drill — readiness probe failing',
        description: 'Synthetic page alert from tools/ops/alert-drill.mjs. Not a real incident.',
        runbook_url: 'docs/operations/runbooks/on-call.md',
      }
    : {
        summary: 'VELORA synthetic drill — cart Redis fallback active',
        description: 'Synthetic ticket alert from tools/ops/alert-drill.mjs. Not a real incident.',
        runbook_url: 'docs/operations/runbooks/on-call.md',
      };
  const labels = {
    alertname,
    severity,
    slo,
    instance: isPage ? 'http://api:8080/health/ready' : 'velora-api',
    drill: 'true',
  };
  return {
    status: kind.endsWith('resolved') ? 'resolved' : 'firing',
    labels,
    annotations,
    startsAt: isoNow(now),
    endsAt: kind.endsWith('resolved') ? isoNow(now) : '0001-01-01T00:00:00Z',
    generatorURL: 'http://prometheus:9090/graph',
    fingerprint: `velora-drill-${severity}-${kind}`,
  };
}

/** Builds firing + resolved Alertmanager webhook payloads for the requested severities. */
export function buildDrillPayloads(options = {}) {
  const severities = options.severities?.length ? options.severities : ['page', 'ticket'];
  const now = options.now ?? new Date();
  const payloads = [];
  for (const severity of severities) {
    for (const lifecycle of ['firing', 'resolved']) {
      const kind = `${severity}-${lifecycle}`;
      const alert = buildAlert({ kind, severity, now });
      payloads.push({
        kind,
        payload: {
          version: '4',
          groupKey: `{}:{alertname="${alert.labels.alertname}"}`,
          truncatedAlerts: 0,
          receiver: 'oncall-webhook',
          status: lifecycle,
          alerts: [alert],
          groupLabels: {
            alertname: alert.labels.alertname,
            severity,
            slo: alert.labels.slo,
          },
          commonLabels: { ...alert.labels },
          commonAnnotations: {
            summary: alert.annotations.summary,
            description: alert.annotations.description,
            runbook_url: alert.annotations.runbook_url,
          },
          externalURL: 'http://localhost:9093',
        },
      });
    }
  }
  return payloads;
}

function normalizeBaseUrl(raw) {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) throw new Error('base URL is required (for example http://127.0.0.1:9094)');
  const url = new URL(trimmed);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error('base URL must be http(s)');
  }
  return trimmed.replace(/\/+$/, '');
}

/**
 * Runs the synthetic drill against a forwarder base URL. Never throws for HTTP failures;
 * callers get a structured result with `ok` and `failures`.
 */
export async function runAlertDrill(options = {}, fetchImpl = fetch) {
  const baseUrl = normalizeBaseUrl(options.baseUrl ?? DEFAULT_BASE_URL);
  const severities = options.severities?.length ? options.severities : ['page', 'ticket'];
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const requireForward = Boolean(options.requireForward);
  const now = options.now ?? new Date();
  const failures = [];
  const results = [];
  let mode = null;
  let health = null;

  const withTimeout = async (fn) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fn(controller.signal);
    } finally {
      clearTimeout(timer);
    }
  };

  try {
    const response = await withTimeout((signal) =>
      fetchImpl(`${baseUrl}/healthz`, { method: 'GET', signal })
    );
    health = { status: response.status };
    if (!response.ok) {
      failures.push(`forwarder /healthz returned HTTP ${response.status}`);
    } else {
      const body = await response.json();
      mode = body?.mode ?? null;
      if (mode !== 'forward' && mode !== 'local-sink') {
        failures.push(`forwarder /healthz reported unknown mode "${mode ?? ''}"`);
      }
    }
  } catch (error) {
    failures.push(`forwarder /healthz request failed: ${error instanceof Error ? error.message : String(error)}`);
  }

  if (requireForward && mode !== 'forward') {
    failures.push(
      `--require-forward was set but forwarder mode is "${mode ?? 'unknown'}" (ALERT_FORWARD_URL is not configured)`
    );
  }

  for (const entry of buildDrillPayloads({ severities, now })) {
    try {
      const response = await withTimeout((signal) =>
        fetchImpl(`${baseUrl}/alerts`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(entry.payload),
          signal,
        })
      );
      const headerMode = response.headers?.get?.('x-velora-alert-mode') ?? null;
      let body = null;
      try {
        body = await response.json();
      } catch {
        body = null;
      }
      const accepted = response.status === 200 && body?.accepted === true;
      results.push({
        kind: entry.kind,
        status: response.status,
        accepted,
        mode: headerMode ?? body?.mode ?? null,
      });
      if (!accepted) {
        failures.push(`${entry.kind}: forwarder did not accept the synthetic alert (HTTP ${response.status})`);
      }
    } catch (error) {
      results.push({ kind: entry.kind, status: null, accepted: false, mode: null });
      failures.push(
        `${entry.kind}: request failed: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  return {
    ok: failures.length === 0,
    baseUrl,
    mode,
    requireForward,
    health,
    results,
    failures,
  };
}

function parseArgs(argv) {
  const options = {
    baseUrl: DEFAULT_BASE_URL,
    severities: ['page', 'ticket'],
    requireForward: false,
    json: false,
    help: false,
  };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--url') {
      options.baseUrl = argv[++index] ?? '';
    } else if (arg === '--severity') {
      const value = argv[++index] ?? '';
      if (value === 'all') options.severities = ['page', 'ticket'];
      else if (value === 'page' || value === 'ticket') options.severities = [value];
      else throw new Error('--severity must be page, ticket or all');
    } else if (arg === '--require-forward') {
      options.requireForward = true;
    } else if (arg === '--json') {
      options.json = true;
    } else if (arg === '--help' || arg === '-h') {
      options.help = true;
    } else {
      throw new Error(`unknown argument: ${arg}`);
    }
  }
  return options;
}

async function main() {
  let options;
  try {
    options = parseArgs(process.argv.slice(2));
  } catch (error) {
    console.error(`alert-drill: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(2);
  }
  if (options.help) {
    console.log(
      [
        'Usage: node tools/ops/alert-drill.mjs [--url http://127.0.0.1:9094] [--severity page|ticket|all] [--require-forward] [--json]',
        'Sends synthetic Alertmanager webhooks (firing + resolved) to the alert-forwarder.',
        'Local compose without ALERT_FORWARD_URL uses local-sink mode; use --require-forward on staging/production to prove real forwarding.',
      ].join('\n')
    );
    return;
  }
  const result = await runAlertDrill(options);
  if (options.json) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    console.log(`alert-drill: target=${result.baseUrl} mode=${result.mode ?? 'unknown'} requireForward=${result.requireForward}`);
    for (const entry of result.results) {
      console.log(`alert-drill: ${entry.kind} -> HTTP ${entry.status} accepted=${entry.accepted} mode=${entry.mode ?? 'unknown'}`);
    }
    for (const failure of result.failures) console.error(`alert-drill: FAIL ${failure}`);
    console.log(result.ok ? 'alert-drill: OK' : 'alert-drill: FAILED');
  }
  if (!result.ok) process.exit(1);
}

const isEntryPoint =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isEntryPoint) main();
