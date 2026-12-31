import assert from 'node:assert/strict';
import { request as httpRequest } from 'node:http';
import test from 'node:test';
import {
  createAlertForwarderServer,
  forwardAlertWebhook,
  isAlertWebhookPayload,
  summarizeAlertWebhook,
} from '../../ops/alert-forwarder.mjs';

const PAYLOAD = {
  receiver: 'oncall-webhook',
  status: 'firing',
  alerts: [
    {
      status: 'firing',
      labels: { alertname: 'VeloraReadinessUnhealthy', severity: 'page' },
      annotations: { summary: 'Readiness probe is failing' },
    },
    {
      status: 'resolved',
      labels: { alertname: 'VeloraCartRedisFallback', severity: 'ticket' },
      annotations: { summary: 'Redis fallback cleared' },
    },
  ],
};

test('summarizeAlertWebhook extracts status, severity and alert names', () => {
  const summary = summarizeAlertWebhook(PAYLOAD);
  assert.equal(summary.alertCount, 2);
  assert.equal(summary.receiver, 'oncall-webhook');
  assert.equal(summary.lines.length, 2);
  assert.match(summary.lines[0], /FIRING \[page\] VeloraReadinessUnhealthy/);
  assert.match(summary.lines[1], /RESOLVED \[ticket\] VeloraCartRedisFallback/);
});

test('isAlertWebhookPayload rejects bodies without an alerts array', () => {
  assert.equal(isAlertWebhookPayload(PAYLOAD), true);
  assert.equal(isAlertWebhookPayload({ status: 'firing' }), false);
  assert.equal(isAlertWebhookPayload(null), false);
  assert.equal(isAlertWebhookPayload({ alerts: [{ status: 42 }] }), false);
  const summary = summarizeAlertWebhook({ alerts: [{ status: 42 }] });
  assert.match(summary.lines[0], /^UNKNOWN /);
});

test('forwardAlertWebhook posts JSON with bearer token and fails on non-2xx', async () => {
  let seen;
  const fakeFetch = async (url, init) => {
    seen = { url, init };
    return { ok: true, status: 202 };
  };
  const result = await forwardAlertWebhook(
    PAYLOAD,
    { forwardUrl: 'https://pager.example/hook', forwardToken: 'secret-token', timeoutMs: 1000 },
    fakeFetch
  );
  assert.equal(result.mode, 'forwarded');
  assert.equal(seen.url, 'https://pager.example/hook');
  assert.equal(seen.init.headers.Authorization, 'Bearer secret-token');
  assert.deepEqual(JSON.parse(seen.init.body), PAYLOAD);

  await assert.rejects(
    () =>
      forwardAlertWebhook(
        PAYLOAD,
        { forwardUrl: 'https://pager.example/hook', timeoutMs: 1000 },
        async () => ({ ok: false, status: 503 })
      ),
    /HTTP 503/
  );
});

test('HTTP handler accepts valid webhook, rejects invalid payload, and reports local-sink mode', async (t) => {
  const logs = [];
  const logger = { info: (line) => logs.push(line), error: (line) => logs.push(line) };
  const server = createAlertForwarderServer({ forwardUrl: '', fetchImpl: async () => ({ ok: true, status: 200 }) }, logger);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;

  const health = await fetch(`${base}/healthz`);
  assert.equal(health.status, 200);
  assert.equal((await health.json()).mode, 'local-sink');

  const accepted = await fetch(`${base}/alerts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(PAYLOAD),
  });
  assert.equal(accepted.status, 200);
  assert.equal(accepted.headers.get('x-velora-alert-mode'), 'local-sink');
  assert.equal((await accepted.json()).alerts, 2);
  assert.ok(logs.some((line) => line.includes('VeloraReadinessUnhealthy')));

  const rejected = await fetch(`${base}/alerts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ nope: true }),
  });
  assert.equal(rejected.status, 400);
});

test('HTTP handler decodes a multi-byte payload split across TCP chunks', async (t) => {
  const logs = [];
  const logger = { info: (line) => logs.push(line), error: (line) => logs.push(line) };
  const server = createAlertForwarderServer({ forwardUrl: '', fetchImpl: async () => ({ ok: true, status: 200 }) }, logger);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const port = server.address().port;

  const payload = {
    ...PAYLOAD,
    alerts: [{ ...PAYLOAD.alerts[0], annotations: { summary: 'هشدار فارسی — قطعی' } }],
  };
  const body = Buffer.from(JSON.stringify(payload), 'utf8');
  // Split inside the first multi-byte UTF-8 character sequence.
  const splitAt = body.indexOf(Buffer.from('ه', 'utf8')) + 1;
  assert.ok(splitAt > 0, 'fixture must contain the Persian character');

  const result = await new Promise((resolve, reject) => {
    const request = httpRequest(
      { host: '127.0.0.1', port, path: '/alerts', method: 'POST', headers: { 'Content-Type': 'application/json' } },
      (response) => {
        response.resume();
        response.on('end', () => resolve({ status: response.statusCode }));
      }
    );
    request.on('error', reject);
    request.write(body.subarray(0, splitAt));
    request.end(body.subarray(splitAt));
  });

  assert.equal(result.status, 200);
  assert.ok(logs.some((line) => line.includes('هشدار فارسی — قطعی')));
});
