#!/usr/bin/env node
// Alertmanager webhook receiver + forwarder (P5/G4).
//
// Alertmanager cannot read secrets or expand environment variables in alertmanager.yml, so
// its `oncall-webhook` receiver posts every grouped alert to this small sidecar. The sidecar
// forwards the payload to the real pager/chat/email webhook configured out-of-band via
// ALERT_FORWARD_URL (and optional ALERT_FORWARD_TOKEN). It never logs the token or URL query.
//
// When ALERT_FORWARD_URL is empty the sidecar runs in local-sink mode: it validates and logs
// the alert summary and returns 200 so local compose can be exercised without a pager. That
// mode is NOT a production on-call destination; the on-call runbook requires a real URL.
import { createServer as createHttpServer } from 'node:http';
import { pathToFileURL } from 'node:url';

const MAX_BODY_BYTES = 1024 * 1024;

/** Builds a compact, secret-free summary for logs and fallback messages. */
export function summarizeAlertWebhook(payload) {
  const alerts = Array.isArray(payload?.alerts) ? payload.alerts : [];
  const lines = alerts.map((alert) => {
    const labels = alert?.labels ?? {};
    const rawStatus = alert?.status ?? payload?.status ?? 'unknown';
    const status = typeof rawStatus === 'string' ? rawStatus : 'unknown';
    const name = labels.alertname ?? 'unknown';
    const severity = labels.severity ?? 'unlabelled';
    const summary = alert?.annotations?.summary ?? '';
    return `${status.toUpperCase()} [${severity}] ${name}${summary ? ` — ${summary}` : ''}`;
  });
  return {
    receiver: typeof payload?.receiver === 'string' ? payload.receiver : 'unknown',
    status: typeof payload?.status === 'string' ? payload.status : 'unknown',
    alertCount: alerts.length,
    lines,
  };
}

/** True when the payload is a minimal Alertmanager webhook body. */
export function isAlertWebhookPayload(payload) {
  return Boolean(
    payload &&
      typeof payload === 'object' &&
      Array.isArray(payload.alerts) &&
      (payload.status === undefined || typeof payload.status === 'string') &&
      payload.alerts.every(
        (alert) =>
          alert &&
          typeof alert === 'object' &&
          (alert.status === undefined || typeof alert.status === 'string')
      )
  );
}

function safeUrlForLogs(rawUrl) {
  try {
    const url = new URL(rawUrl);
    return `${url.origin}${url.pathname}`;
  } catch {
    return '<invalid ALERT_FORWARD_URL>';
  }
}

/**
 * Forwards one Alertmanager webhook payload. Throws on non-2xx so the HTTP handler can
 * return 502 and let Alertmanager retry with its own backoff.
 */
export async function forwardAlertWebhook(payload, options, fetchImpl = fetch) {
  const url = options.forwardUrl;
  if (!url) return { mode: 'local-sink' };

  const headers = { 'Content-Type': 'application/json' };
  if (options.forwardToken) {
    headers[options.forwardAuthHeader || 'Authorization'] = `Bearer ${options.forwardToken}`;
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? 5000);
  try {
    const response = await fetchImpl(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new Error(`upstream webhook returned HTTP ${response.status}`);
    }
    return { mode: 'forwarded', status: response.status };
  } finally {
    clearTimeout(timeout);
  }
}

export function createAlertForwarderServer(options = {}, logger = console) {
  const settings = {
    forwardUrl: (options.forwardUrl ?? '').trim(),
    forwardToken: (options.forwardToken ?? '').trim(),
    forwardAuthHeader: (options.forwardAuthHeader ?? 'Authorization').trim(),
    timeoutMs: options.timeoutMs ?? 5000,
    fetchImpl: options.fetchImpl ?? fetch,
  };

  return createHttpServer(async (request, response) => {
    const url = new URL(request.url ?? '/', 'http://localhost');
    if (request.method === 'GET' && url.pathname === '/healthz') {
      response.writeHead(200, { 'Content-Type': 'application/json' });
      response.end(
        JSON.stringify({ status: 'ok', mode: settings.forwardUrl ? 'forward' : 'local-sink' })
      );
      return;
    }
    if (request.method !== 'POST' || url.pathname !== '/alerts') {
      response.writeHead(404, { 'Content-Type': 'application/json' });
      response.end(JSON.stringify({ error: 'not_found' }));
      return;
    }

    try {
      const chunks = [];
      let totalBytes = 0;
      for await (const chunk of request) {
        const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
        totalBytes += buffer.length;
        if (totalBytes > MAX_BODY_BYTES) {
          response.writeHead(413, { 'Content-Type': 'application/json' });
          response.end(JSON.stringify({ error: 'payload_too_large' }));
          return;
        }
        chunks.push(buffer);
      }
      // Decode once after all chunks arrive so a multi-byte UTF-8 character split across
      // TCP chunks is not corrupted into replacement characters.
      const raw = Buffer.concat(chunks, totalBytes).toString('utf8');
      const payload = JSON.parse(raw);
      if (!isAlertWebhookPayload(payload)) {
        response.writeHead(400, { 'Content-Type': 'application/json' });
        response.end(JSON.stringify({ error: 'invalid_alertmanager_payload' }));
        return;
      }
      const summary = summarizeAlertWebhook(payload);
      logger.info?.(
        `alert-forwarder: ${summary.alertCount} alert(s) status=${summary.status} receiver=${summary.receiver}`
      );
      for (const line of summary.lines) logger.info?.(`alert-forwarder:   ${line}`);

      const result = await forwardAlertWebhook(payload, settings, settings.fetchImpl);
      response.writeHead(200, {
        'Content-Type': 'application/json',
        'X-Velora-Alert-Mode': result.mode,
      });
      response.end(JSON.stringify({ accepted: true, mode: result.mode, alerts: summary.alertCount }));
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      logger.error?.(`alert-forwarder: delivery failed: ${message}`);
      response.writeHead(502, { 'Content-Type': 'application/json' });
      response.end(JSON.stringify({ accepted: false, error: 'forward_failed' }));
    }
  });
}

function main() {
  const options = {
    forwardUrl: process.env.ALERT_FORWARD_URL ?? '',
    forwardToken: process.env.ALERT_FORWARD_TOKEN ?? '',
    forwardAuthHeader: process.env.ALERT_FORWARD_AUTH_HEADER ?? 'Authorization',
    timeoutMs: Number(process.env.ALERT_FORWARD_TIMEOUT_MS ?? '5000'),
  };
  const port = Number(process.env.PORT ?? '8080');
  const server = createAlertForwarderServer(options);
  server.listen(port, '0.0.0.0', () => {
    const destination = options.forwardUrl
      ? safeUrlForLogs(options.forwardUrl)
      : 'local-sink (no ALERT_FORWARD_URL configured; not a production on-call destination)';
    console.log(`alert-forwarder: listening on :${port} -> ${destination}`);
  });
}

const isEntryPoint =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isEntryPoint) main();
