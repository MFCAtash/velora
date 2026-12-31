import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import test from 'node:test';
import {
  buildStripeEvent,
  createCheckoutSession,
  normalizeStripeEvent,
  runSimulatorContract,
  signStripeWebhook,
  startStripeSimulator,
  verifyStripeWebhook,
} from '../../payments/stripe-sandbox-harness.mjs';

const SECRET = 'whsec_test_0123456789abcdef';
const NOW = 1767225600;
const BODY = '{"id":"evt_1","type":"checkout.session.completed"}';

test('signs Stripe-Signature as t=...,v1=HMAC-SHA256({timestamp}.{rawBody})', () => {
  assert.equal(
    signStripeWebhook(BODY, NOW, SECRET),
    't=1767225600,v1=5b33aab84a01c96553e85854527ae6a650eb56e76079998ef77277d9c3f27ad2',
  );
  const header = signStripeWebhook(BODY, NOW, SECRET);
  assert.deepEqual(verifyStripeWebhook(BODY, header, SECRET, NOW), { ok: true });
  assert.equal(verifyStripeWebhook(`${BODY} `, header, SECRET, NOW).error, 'payment.webhook_signature_invalid');
  assert.equal(verifyStripeWebhook(BODY, header, SECRET, NOW + 301).error, 'payment.webhook_signature_expired');
  assert.equal(verifyStripeWebhook(BODY, 't=abc,v1=deadbeef', SECRET, NOW).error, 'payment.webhook_signature_malformed');
  assert.equal(verifyStripeWebhook(BODY, 'v1=deadbeef', SECRET, NOW).error, 'payment.webhook_signature_malformed');
  assert.equal(verifyStripeWebhook(BODY, `t=${NOW},v1=zz`, SECRET, NOW).error, 'payment.webhook_signature_invalid');
});

test('normalizes checkout lifecycle events and keeps dispute/refund events on the manual finance path', () => {
  const make = (type, object) => buildStripeEvent({ id: `evt_${type}`, type, created: NOW, object });
  const session = (paymentStatus, extra = {}) => ({
    id: 'cs_test_1',
    payment_status: paymentStatus,
    amount_total: 12600000,
    currency: 'usd',
    ...extra,
  });

  assert.equal(normalizeStripeEvent(make('checkout.session.completed', session('paid'))).eventType, 'payment.succeeded');
  assert.equal(normalizeStripeEvent(make('checkout.session.async_payment_succeeded', session('paid'))).eventType, 'payment.succeeded');
  assert.equal(
    normalizeStripeEvent(make('checkout.session.async_payment_succeeded', session('unpaid'))).eventType,
    'ignored.checkout.session.async_payment_succeeded',
  );
  const failed = normalizeStripeEvent(
    make('checkout.session.async_payment_failed', session('unpaid', { last_payment_error: 'card_declined' })),
  );
  assert.equal(failed.eventType, 'payment.failed');
  assert.equal(failed.reason, 'card_declined');
  assert.equal(normalizeStripeEvent(make('checkout.session.expired', session('unpaid'))).eventType, 'payment.expired');
  assert.equal(normalizeStripeEvent(make('charge.dispute.created', { id: 'dp_1', amount: 1, currency: 'usd' })).eventType, 'ignored.charge.dispute.created');
  assert.equal(normalizeStripeEvent(make('charge.refunded', { id: 'ch_1', amount: 1, currency: 'usd' })).eventType, 'ignored.charge.refunded');

  const completed = normalizeStripeEvent(make('checkout.session.completed', session('paid')));
  assert.equal(completed.eventId, 'evt_checkout.session.completed');
  assert.equal(completed.providerPaymentId, 'cs_test_1');
  assert.equal(completed.amount, 126000);
  assert.equal(completed.currency, 'USD');
  assert.equal(normalizeStripeEvent('[]'), null);
});

test('simulator contract: checkout, idempotency, capture, full refund, events', async () => {
  const results = await runSimulatorContract();
  const failed = results.filter((result) => !result.ok);
  assert.deepEqual(failed, []);
  for (const expected of [
    'checkout.create',
    'checkout.idempotent_replay',
    'webhook.signature_self_check',
    'session.payment_captured',
    'refund.full_and_idempotent_replay',
    'refund.failed_status_surfaces',
    'events.lifecycle_normalization',
    'events.dispute_and_refund_ignored',
  ]) {
    assert.ok(results.some((result) => result.name === expected), `missing check ${expected}`);
  }
});

test('simulator enforces API key, Stripe-Version and Idempotency-Key contracts', async () => {
  const simulator = await startStripeSimulator();
  try {
    const unauthorized = await fetch(`${simulator.baseUrl}/v1/checkout/sessions`, { method: 'POST' });
    assert.equal(unauthorized.status, 401);

    const noVersion = await fetch(`${simulator.baseUrl}/v1/checkout/sessions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${simulator.apiKey}` },
    });
    assert.equal(noVersion.status, 400);

    const missingIdempotency = await fetch(`${simulator.baseUrl}/v1/checkout/sessions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${simulator.apiKey}`,
        'Stripe-Version': '2024-06-20',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: 'mode=payment',
    });
    assert.equal(missingIdempotency.status, 400);

    await assert.rejects(
      createCheckoutSession({
        baseUrl: simulator.baseUrl,
        apiKey: 'sk_test_wrong_key',
        amountMinor: 500,
        currency: 'USD',
        reference: 'VEL-1',
        intentId: '01900000-0000-7000-8000-000000000001',
        quotationId: '01900000-0000-7000-8000-000000000002',
        kind: 'Full',
        returnBase: 'https://www.velora.example',
      }),
      /HTTP 401/,
    );

    const invalidFields = await fetch(`${simulator.baseUrl}/v1/checkout/sessions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${simulator.apiKey}`,
        'Stripe-Version': '2024-06-20',
        'Idempotency-Key': 'bad-fields',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: 'mode=payment&line_items[0][price_data][unit_amount]=-1',
    });
    assert.equal(invalidFields.status, 400);
  } finally {
    await simulator.close();
  }
});

test('webhook delivery checks verify signatures and acknowledgements against a local receiver', async () => {
  const received = [];
  const receiver = createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const rawBody = Buffer.concat(chunks).toString('utf8');
    const signature = req.headers['stripe-signature'] ?? '';
    const verified = verifyStripeWebhook(rawBody, signature, 'whsec_simulator_0123456789abcdef', Math.floor(Date.now() / 1000));
    if (!verified.ok) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ code: verified.error }));
      return;
    }
    const event = JSON.parse(rawBody);
    received.push(event.type);
    const outcome = event.type === 'charge.dispute.created' ? 'IgnoredUnsupported' : 'IgnoredUnknownPayment';
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ received: true, eventId: event.id, outcome }));
  });
  await new Promise((resolve) => receiver.listen(0, '127.0.0.1', resolve));
  try {
    const apiBaseUrl = `http://127.0.0.1:${receiver.address().port}`;
    const results = await runSimulatorContract({ apiBaseUrl });
    const failed = results.filter((result) => !result.ok);
    assert.deepEqual(failed, []);
    assert.ok(results.some((result) => result.name === 'webhook.signed_acknowledged' && result.ok));
    assert.ok(results.some((result) => result.name === 'webhook.tampered_body_rejected' && result.ok));
    assert.ok(results.some((result) => result.name === 'webhook.stale_timestamp_rejected' && result.ok));
    assert.ok(results.some((result) => result.name === 'webhook.dispute_acknowledged_ignored' && result.ok));
    assert.ok(received.includes('checkout.session.completed'));
    assert.ok(received.includes('charge.dispute.created'));
  } finally {
    await new Promise((resolve) => receiver.close(resolve));
  }
});
