import assert from 'node:assert/strict';
import test from 'node:test';
import { createAlertForwarderServer } from '../../ops/alert-forwarder.mjs';
import { buildDrillPayloads, runAlertDrill } from '../../ops/alert-drill.mjs';

const quietLogger = { info: () => {}, error: () => {} };

async function startForwarder(t, options) {
  const server = createAlertForwarderServer(options, quietLogger);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  return `http://127.0.0.1:${server.address().port}`;
}

test('buildDrillPayloads creates firing and resolved payloads for page and ticket lanes', () => {
  const payloads = buildDrillPayloads({ now: new Date('2026-12-31T12:00:00Z') });
  assert.equal(payloads.length, 4);
  assert.deepEqual(
    payloads.map((entry) => entry.kind),
    ['page-firing', 'page-resolved', 'ticket-firing', 'ticket-resolved']
  );
  const page = payloads[0].payload;
  assert.equal(page.receiver, 'oncall-webhook');
  assert.equal(page.status, 'firing');
  assert.equal(page.alerts[0].labels.severity, 'page');
  assert.equal(page.alerts[0].labels.alertname, 'VeloraReadinessUnhealthy');
  assert.equal(page.alerts[0].annotations.runbook_url, 'docs/operations/runbooks/on-call.md');
  const ticket = payloads[2].payload;
  assert.equal(ticket.alerts[0].labels.severity, 'ticket');
  assert.equal(ticket.alerts[0].labels.alertname, 'VeloraCartRedisFallback');
  assert.equal(payloads[1].payload.alerts[0].status, 'resolved');
  assert.equal(payloads[1].payload.status, 'resolved');

  const pageOnly = buildDrillPayloads({ severities: ['page'] });
  assert.deepEqual(pageOnly.map((entry) => entry.kind), ['page-firing', 'page-resolved']);
});

test('runAlertDrill exercises local-sink forwarder and --require-forward fails honestly', async (t) => {
  const baseUrl = await startForwarder(t, {
    forwardUrl: '',
    fetchImpl: async () => ({ ok: true, status: 200 }),
  });
  const local = await runAlertDrill({ baseUrl });
  assert.equal(local.ok, true, local.failures.join('\n'));
  assert.equal(local.mode, 'local-sink');
  assert.equal(local.health.status, 200);
  assert.equal(local.results.length, 4);
  assert.ok(local.results.every((entry) => entry.status === 200 && entry.accepted));

  const strict = await runAlertDrill({ baseUrl, requireForward: true, severities: ['page'] });
  assert.equal(strict.ok, false);
  assert.match(strict.failures.join('\n'), /--require-forward was set but forwarder mode is "local-sink"/);
  assert.equal(strict.results.length, 2);
});

test('runAlertDrill proves forward mode when the sidecar forwards to a webhook', async (t) => {
  const forwarded = [];
  const baseUrl = await startForwarder(t, {
    forwardUrl: 'https://pager.example/hook',
    forwardToken: 'secret-token',
    fetchImpl: async (url, init) => {
      forwarded.push({ url, headers: init.headers, body: JSON.parse(init.body) });
      return { ok: true, status: 202 };
    },
  });
  const result = await runAlertDrill({ baseUrl, requireForward: true, severities: ['ticket'] });
  assert.equal(result.ok, true, result.failures.join('\n'));
  assert.equal(result.mode, 'forward');
  assert.equal(result.results.length, 2);
  assert.ok(result.results.every((entry) => entry.mode === 'forwarded'));
  assert.equal(forwarded.length, 2);
  assert.equal(forwarded[0].url, 'https://pager.example/hook');
  assert.equal(forwarded[0].headers.Authorization, 'Bearer secret-token');
  assert.equal(forwarded[0].body.alerts[0].labels.severity, 'ticket');
  assert.equal(forwarded[0].body.status, 'firing');
  assert.equal(forwarded[1].body.status, 'resolved');
});
