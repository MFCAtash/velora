#!/usr/bin/env node
// Stripe Sandbox contract harness for the sandbox-ready VELORA payments adapter (ADR-007).
//
// The harness has two modes:
//   --simulator  Starts an in-process simulator of the subset of the Stripe API used by
//                StripeCheckoutPaymentMethod (checkout sessions create/get, refunds with
//                idempotency) and runs the full contract scenario: checkout create + idempotent
//                replay, capture, full refund + idempotent replay, signed webhook verification and
//                event normalization (completed, async_payment_*, expired, dispute/refund events).
//                No credentials or network access are required.
//   (default)    Runs against a real Stripe Sandbox account configured through environment
//                variables. It creates a test Checkout Session, verifies the idempotent replay,
//                optionally refunds a completed sandbox session (--session-id), and (with --api)
//                delivers signed webhook events to the VELORA API to prove the signature and
//                acknowledgement contract end to end.
//
// Usage:
//   node tools/payments/stripe-sandbox-harness.mjs --simulator
//   STRIPE_SECRET_KEY=sk_test_... STRIPE_WEBHOOK_SECRET=whsec_... \
//     node tools/payments/stripe-sandbox-harness.mjs --api https://staging.example.com
//   STRIPE_SECRET_KEY=sk_test_... node tools/payments/stripe-sandbox-harness.mjs \
//     --session-id cs_test_... [--api https://staging.example.com] [--skip-webhooks]
//
// Environment: STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, STRIPE_BASE_URL, VELORA_BASE_URL.
// Never commit or log real secrets; the harness only prints the HTTP status and outcome codes.
import { createHmac, timingSafeEqual, createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';

export const SIGNATURE_HEADER = 'Stripe-Signature';
export const STRIPE_API_VERSION = '2024-06-20';

const ZERO_DECIMAL_CURRENCIES = new Set([
  'bif', 'clp', 'djf', 'gnf', 'jpy', 'kmf', 'krw', 'mga', 'pyg', 'rwf', 'ugx', 'vnd', 'vuv', 'xaf', 'xof', 'xpf',
]);

export function signStripeWebhook(rawBody, timestampSeconds, secret) {
  const signedPayload = `${timestampSeconds}.${rawBody}`;
  const signature = createHmac('sha256', secret).update(signedPayload, 'utf8').digest('hex');
  return `t=${timestampSeconds},v1=${signature}`;
}

/** Mirrors HmacPaymentWebhookVerifier: t=..,v1=.. over "{timestamp}.{rawBody}", replay window. */
export function verifyStripeWebhook(rawBody, header, secret, nowSeconds, toleranceSeconds = 300) {
  if (typeof rawBody !== 'string' || rawBody.length === 0) {
    return { ok: false, error: 'payment.webhook_payload_invalid' };
  }
  if (typeof header !== 'string' || header.trim().length === 0) {
    return { ok: false, error: 'payment.webhook_signature_missing' };
  }
  let timestamp = null;
  const signatures = [];
  for (const part of header.split(',').map((value) => value.trim()).filter(Boolean)) {
    const separator = part.indexOf('=');
    if (separator <= 0 || separator === part.length - 1) {
      return { ok: false, error: 'payment.webhook_signature_malformed' };
    }
    const key = part.slice(0, separator);
    const value = part.slice(separator + 1);
    if (key === 't') {
      if (!/^\d+$/.test(value)) return { ok: false, error: 'payment.webhook_signature_malformed' };
      timestamp = Number(value);
    } else if (key === 'v1') {
      signatures.push(value);
    }
  }
  if (timestamp === null || signatures.length === 0) {
    return { ok: false, error: 'payment.webhook_signature_malformed' };
  }
  if (Math.abs(nowSeconds - timestamp) > toleranceSeconds) {
    return { ok: false, error: 'payment.webhook_signature_expired' };
  }
  const expected = createHmac('sha256', secret).update(`${timestamp}.${rawBody}`, 'utf8').digest();
  for (const signature of signatures) {
    if (!/^[0-9a-fA-F]+$/.test(signature) || signature.length !== expected.length * 2) continue;
    const provided = Buffer.from(signature, 'hex');
    if (provided.length === expected.length && timingSafeEqual(provided, expected)) {
      return { ok: true };
    }
  }
  return { ok: false, error: 'payment.webhook_signature_invalid' };
}

export function buildStripeEvent({ id, type, created, object }) {
  return JSON.stringify({
    id,
    object: 'event',
    type,
    created,
    data: { object },
  });
}

export function buildCheckoutSessionObject({
  sessionId,
  paymentStatus = 'paid',
  amountTotal = 12600000,
  currency = 'usd',
  paymentIntent = 'pi_test_harness',
  lastPaymentError,
}) {
  const object = {
    id: sessionId,
    object: 'checkout.session',
    payment_status: paymentStatus,
    amount_total: amountTotal,
    currency,
    payment_intent: paymentIntent,
  };
  if (lastPaymentError !== undefined) object.last_payment_error = lastPaymentError;
  return object;
}

/**
 * Mirrors StripeCheckoutPaymentMethod.ParseWebhookEvent so the harness can assert the normalized
 * event types without a .NET process. State-changing processing still happens in PaymentService.
 */
export function normalizeStripeEvent(rawBody) {
  const root = JSON.parse(rawBody);
  if (root === null || typeof root !== 'object' || Array.isArray(root)) return null;
  const eventId = typeof root.id === 'string' ? root.id : null;
  const providerType = typeof root.type === 'string' ? root.type : null;
  const object = root.data && typeof root.data === 'object' && !Array.isArray(root.data) ? root.data.object : null;
  if (!object || typeof object !== 'object' || Array.isArray(object)) {
    return { eventId, eventType: providerType, providerPaymentId: null, amount: null, currency: null };
  }
  const objectId = typeof object.id === 'string' ? object.id : null;
  let eventType;
  switch (providerType) {
    case 'checkout.session.completed':
    case 'checkout.session.async_payment_succeeded':
      eventType = String(object.payment_status ?? '').toLowerCase() === 'paid'
        ? 'payment.succeeded'
        : `ignored.${providerType}`;
      break;
    case 'checkout.session.async_payment_failed':
      eventType = 'payment.failed';
      break;
    case 'checkout.session.expired':
      eventType = 'payment.expired';
      break;
    default:
      eventType = `ignored.${providerType ?? 'unknown'}`;
  }
  let amount = null;
  let currency = null;
  if (Number.isInteger(object.amount_total) && object.amount_total >= 0 && typeof object.currency === 'string' && object.currency.length > 0) {
    const multiplier = ZERO_DECIMAL_CURRENCIES.has(object.currency.toLowerCase()) ? 1 : 100;
    amount = object.amount_total / multiplier;
    currency = object.currency.trim().toUpperCase();
  }
  return {
    eventId,
    eventType,
    providerPaymentId: objectId,
    amount,
    currency,
    reason: eventType === 'payment.failed' && typeof object.last_payment_error === 'string' ? object.last_payment_error : null,
  };
}

function toMinorUnits(amount, currency) {
  const multiplier = ZERO_DECIMAL_CURRENCIES.has(String(currency).toLowerCase()) ? 1 : 100;
  const scaled = amount * multiplier;
  if (!Number.isInteger(scaled) || scaled <= 0) throw new Error(`amount ${amount} cannot be represented in minor units`);
  return scaled;
}

function formEncode(fields) {
  return new URLSearchParams(fields).toString();
}

function stripeHeaders(apiKey, extra = {}) {
  return {
    Authorization: `Bearer ${apiKey}`,
    'Stripe-Version': STRIPE_API_VERSION,
    Accept: 'application/json',
    ...extra,
  };
}

async function readJsonResponse(response, label) {
  const text = await response.text();
  let json = null;
  try {
    json = text.length > 0 ? JSON.parse(text) : null;
  } catch {
    throw new Error(`${label}: response is not JSON (HTTP ${response.status})`);
  }
  if (!response.ok) {
    const message = json?.error?.message ?? json?.error?.type ?? 'request failed';
    throw new Error(`${label}: HTTP ${response.status} (${message})`);
  }
  return json;
}

// The request shapes below mirror StripeCheckoutPaymentMethod.cs exactly.
export async function createCheckoutSession({
  baseUrl,
  apiKey,
  amountMinor,
  currency,
  reference,
  intentId,
  quotationId,
  kind,
  returnBase,
  fetchImpl = fetch,
}) {
  const base = baseUrl.replace(/\/+$/, '');
  const returnUrl = returnBase.replace(/\/+$/, '');
  const fields = {
    mode: 'payment',
    success_url: `${returnUrl}/payments/${intentId}?status=success&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${returnUrl}/payments/${intentId}?status=cancelled`,
    client_reference_id: reference,
    'metadata[payment_intent_id]': intentId,
    'metadata[quotation_id]': quotationId,
    'metadata[kind]': kind,
    'line_items[0][quantity]': '1',
    'line_items[0][price_data][currency]': currency.trim().toLowerCase(),
    'line_items[0][price_data][unit_amount]': String(amountMinor),
    'line_items[0][price_data][product_data][name]': `VELORA ${kind} payment ${reference}`,
  };
  const response = await fetchImpl(`${base}/v1/checkout/sessions`, {
    method: 'POST',
    headers: stripeHeaders(apiKey, {
      'Content-Type': 'application/x-www-form-urlencoded',
      'Idempotency-Key': `intent-${String(intentId).replace(/-/g, '')}`,
    }),
    body: formEncode(fields),
  });
  const json = await readJsonResponse(response, 'checkout.create');
  if (typeof json?.id !== 'string' || !json.id.startsWith('cs_') || typeof json?.url !== 'string' || !/^https?:\/\//.test(json.url)) {
    throw new Error('checkout.create: response is missing a valid session id/url');
  }
  return json;
}

export async function fetchCheckoutSession({ baseUrl, apiKey, sessionId, fetchImpl = fetch }) {
  const base = baseUrl.replace(/\/+$/, '');
  const response = await fetchImpl(`${base}/v1/checkout/sessions/${encodeURIComponent(sessionId)}`, {
    method: 'GET',
    headers: stripeHeaders(apiKey),
  });
  return readJsonResponse(response, 'checkout.fetch');
}

export async function createFullRefundBySession({
  baseUrl,
  apiKey,
  sessionId,
  amountMinor,
  currency,
  reference,
  fetchImpl = fetch,
}) {
  const session = await fetchCheckoutSession({ baseUrl, apiKey, sessionId, fetchImpl });
  if (typeof session?.payment_intent !== 'string' || session.payment_intent.length === 0) {
    throw new Error('refund.full: checkout session has no captured payment_intent (complete it with a test card first)');
  }
  if (!Number.isInteger(amountMinor) || amountMinor <= 0) {
    throw new Error(`refund.full: amountMinor must be a positive integer (received ${amountMinor} ${currency})`);
  }
  const base = baseUrl.replace(/\/+$/, '');
  const referenceValue = String(reference || 'manual').trim().slice(0, 200);
  const hash = createHash('sha256').update(`${sessionId}|${referenceValue}`, 'utf8').digest('hex');
  const response = await fetchImpl(`${base}/v1/refunds`, {
    method: 'POST',
    headers: stripeHeaders(apiKey, {
      'Content-Type': 'application/x-www-form-urlencoded',
      'Idempotency-Key': `refund-${hash.slice(0, 40)}`,
    }),
    body: formEncode({
      payment_intent: session.payment_intent,
      amount: String(amountMinor),
      'metadata[reference]': referenceValue,
    }),
  });
  const json = await readJsonResponse(response, 'refund.full');
  if (typeof json?.id !== 'string' || json.id.length === 0 || String(json.status).toLowerCase() === 'failed') {
    throw new Error('refund.full: provider returned an invalid refund');
  }
  return { refund: json, paymentIntent: session.payment_intent };
}

export async function deliverSignedWebhook({ apiBaseUrl, provider = 'stripe', rawBody, secret, nowSeconds, validSignature = true, fetchImpl = fetch }) {
  const base = apiBaseUrl.replace(/\/+$/, '');
  const header = signStripeWebhook(rawBody, nowSeconds, secret);
  const response = await fetchImpl(`${base}/api/v1/commerce/payments/webhooks/${provider}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', [SIGNATURE_HEADER]: header },
    body: validSignature ? rawBody : JSON.stringify({ ...JSON.parse(rawBody), tampered: true }),
  });
  const text = await response.text();
  let body = null;
  try {
    body = text.length > 0 ? JSON.parse(text) : null;
  } catch {
    body = { raw: text.slice(0, 200) };
  }
  return { status: response.status, body };
}

/**
 * In-process simulator of the subset of the Stripe API used by the adapter. It validates the
 * adapter contract (Bearer auth, Stripe-Version, form-encoded fields, Idempotency-Key) and
 * exposes helpers to simulate a customer paying a Checkout Session.
 */
export async function startStripeSimulator({
  apiKey = 'sk_test_simulator',
  secret = 'whsec_simulator_0123456789abcdef',
} = {}) {
  const sessions = new Map();
  const paymentIntents = new Map();
  const checkoutIdempotency = new Map();
  const refundIdempotency = new Map();
  const calls = [];
  let nextSession = 0;
  let nextRefund = 0;
  let nextPaymentIntent = 0;
  let refundStatus = 'succeeded';

  const json = (res, status, payload) => {
    const body = JSON.stringify(payload);
    res.writeHead(status, { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) });
    res.end(body);
  };

  const server = createServer(async (req, res) => {
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > 1024 * 1024) {
        json(res, 413, { error: { type: 'invalid_request_error', message: 'payload too large' } });
        return;
      }
      chunks.push(chunk);
    }
    const body = Buffer.concat(chunks).toString('utf8');
    const url = new URL(req.url, 'http://127.0.0.1');
    calls.push({ method: req.method, path: url.pathname, body, idempotencyKey: req.headers['idempotency-key'] ?? null });

    if (req.headers.authorization !== `Bearer ${apiKey}`) {
      json(res, 401, { error: { type: 'authentication_error', message: 'invalid API key' } });
      return;
    }
    if (!req.headers['stripe-version']) {
      json(res, 400, { error: { type: 'invalid_request_error', message: 'Stripe-Version header missing' } });
      return;
    }
    const idempotencyKey = req.headers['idempotency-key'];

    if (req.method === 'POST' && url.pathname === '/v1/checkout/sessions') {
      if (!idempotencyKey) {
        json(res, 400, { error: { type: 'invalid_request_error', message: 'Idempotency-Key required' } });
        return;
      }
      if (checkoutIdempotency.has(idempotencyKey)) {
        json(res, 200, checkoutIdempotency.get(idempotencyKey));
        return;
      }
      const form = new URLSearchParams(body);
      const required = [
        'success_url', 'cancel_url', 'client_reference_id', 'metadata[payment_intent_id]',
        'metadata[quotation_id]', 'metadata[kind]', 'line_items[0][price_data][currency]',
        'line_items[0][price_data][unit_amount]', 'line_items[0][price_data][product_data][name]',
      ];
      const unitAmount = Number(form.get('line_items[0][price_data][unit_amount]'));
      if (form.get('mode') !== 'payment'
        || form.get('line_items[0][quantity]') !== '1'
        || !/^[a-z]{3}$/.test(form.get('line_items[0][price_data][currency]') ?? '')
        || !Number.isInteger(unitAmount) || unitAmount <= 0
        || required.some((field) => !form.get(field))) {
        json(res, 400, { error: { type: 'invalid_request_error', message: 'checkout session fields invalid' } });
        return;
      }
      const id = `cs_test_sim_${++nextSession}`;
      const session = {
        id,
        object: 'checkout.session',
        url: `https://checkout.stripe.simulator/pay/${id}`,
        expires_at: Math.floor(Date.now() / 1000) + 1800,
        payment_status: 'unpaid',
        payment_intent: null,
        amount_total: unitAmount,
        currency: form.get('line_items[0][price_data][currency]'),
        client_reference_id: form.get('client_reference_id'),
        metadata: {
          payment_intent_id: form.get('metadata[payment_intent_id]'),
          quotation_id: form.get('metadata[quotation_id]'),
          kind: form.get('metadata[kind]'),
        },
      };
      sessions.set(id, session);
      checkoutIdempotency.set(idempotencyKey, session);
      json(res, 200, session);
      return;
    }

    if (req.method === 'GET' && url.pathname.startsWith('/v1/checkout/sessions/')) {
      const id = decodeURIComponent(url.pathname.slice('/v1/checkout/sessions/'.length));
      const session = sessions.get(id);
      if (!session) {
        json(res, 404, { error: { type: 'invalid_request_error', message: 'No such checkout.session' } });
        return;
      }
      json(res, 200, session);
      return;
    }

    if (req.method === 'POST' && url.pathname === '/v1/refunds') {
      if (!idempotencyKey) {
        json(res, 400, { error: { type: 'invalid_request_error', message: 'Idempotency-Key required' } });
        return;
      }
      if (refundIdempotency.has(idempotencyKey)) {
        json(res, 200, refundIdempotency.get(idempotencyKey));
        return;
      }
      const form = new URLSearchParams(body);
      const paymentIntentId = form.get('payment_intent');
      const sessionId = paymentIntentId ? paymentIntents.get(paymentIntentId) : null;
      const session = sessionId ? sessions.get(sessionId) : null;
      const amount = Number(form.get('amount'));
      if (!session || !Number.isInteger(amount) || amount <= 0 || amount > session.amount_total) {
        json(res, 400, { error: { type: 'invalid_request_error', message: 'refund fields invalid' } });
        return;
      }
      const refund = {
        id: refundStatus === 'failed' ? `re_fail_sim_${++nextRefund}` : `re_test_sim_${++nextRefund}`,
        object: 'refund',
        status: refundStatus,
        amount,
        payment_intent: paymentIntentId,
        metadata: { reference: form.get('metadata[reference]') ?? null },
      };
      refundIdempotency.set(idempotencyKey, refund);
      json(res, 200, refund);
      return;
    }

    json(res, 404, { error: { type: 'invalid_request_error', message: 'unknown endpoint' } });
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  const baseUrl = `http://127.0.0.1:${address.port}`;

  return {
    baseUrl,
    apiKey,
    secret,
    calls,
    markSessionPaid(sessionId) {
      const session = sessions.get(sessionId);
      if (!session) throw new Error(`unknown simulator session: ${sessionId}`);
      const paymentIntentId = `pi_test_sim_${++nextPaymentIntent}`;
      session.payment_intent = paymentIntentId;
      session.payment_status = 'paid';
      paymentIntents.set(paymentIntentId, sessionId);
      return paymentIntentId;
    },
    setRefundStatus(status) {
      refundStatus = status;
    },
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

async function runCheck(name, fn) {
  try {
    const detail = await fn();
    return { name, ok: true, detail: detail === undefined ? 'ok' : String(detail) };
  } catch (error) {
    return { name, ok: false, error: error instanceof Error ? error.message : String(error) };
  }
}

function expect(condition, message) {
  if (!condition) throw new Error(message);
}

async function runWebhookChecks({ apiBaseUrl, secret, nowSeconds }) {
  const results = [];
  results.push(await runCheck('webhook.signed_acknowledged', async () => {
    const rawBody = buildStripeEvent({
      id: `evt_harness_${nowSeconds}`,
      type: 'checkout.session.completed',
      created: nowSeconds,
      object: buildCheckoutSessionObject({ sessionId: `cs_harness_${nowSeconds}`, paymentStatus: 'paid' }),
    });
    const { status, body } = await deliverSignedWebhook({ apiBaseUrl, rawBody, secret, nowSeconds });
    expect(status === 200, `expected HTTP 200, got ${status} (${JSON.stringify(body)})`);
    expect(body?.received === true, `expected received=true, got ${JSON.stringify(body)}`);
    return `HTTP 200 outcome=${body.outcome}`;
  }));
  results.push(await runCheck('webhook.tampered_body_rejected', async () => {
    const rawBody = buildStripeEvent({
      id: `evt_tampered_${nowSeconds}`,
      type: 'checkout.session.completed',
      created: nowSeconds,
      object: buildCheckoutSessionObject({ sessionId: `cs_tampered_${nowSeconds}` }),
    });
    const { status } = await deliverSignedWebhook({ apiBaseUrl, rawBody, secret, nowSeconds, validSignature: false });
    expect(status === 401, `expected HTTP 401 for tampered body, got ${status}`);
    return 'HTTP 401';
  }));
  results.push(await runCheck('webhook.stale_timestamp_rejected', async () => {
    const staleSeconds = nowSeconds - 3600;
    const rawBody = buildStripeEvent({
      id: `evt_stale_${staleSeconds}`,
      type: 'checkout.session.expired',
      created: staleSeconds,
      object: buildCheckoutSessionObject({ sessionId: `cs_stale_${staleSeconds}`, paymentStatus: 'unpaid', paymentIntent: null }),
    });
    const { status } = await deliverSignedWebhook({ apiBaseUrl, rawBody, secret, nowSeconds: staleSeconds });
    expect(status === 401, `expected HTTP 401 for stale timestamp, got ${status}`);
    return 'HTTP 401';
  }));
  results.push(await runCheck('webhook.dispute_acknowledged_ignored', async () => {
    const rawBody = buildStripeEvent({
      id: `evt_dispute_${nowSeconds}`,
      type: 'charge.dispute.created',
      created: nowSeconds,
      object: { id: `dp_harness_${nowSeconds}`, object: 'dispute', amount: 12600000, currency: 'usd' },
    });
    const { status, body } = await deliverSignedWebhook({ apiBaseUrl, rawBody, secret, nowSeconds });
    expect(status === 200, `expected HTTP 200, got ${status}`);
    expect(body?.outcome === 'IgnoredUnsupported', `expected IgnoredUnsupported, got ${JSON.stringify(body)}`);
    return `HTTP 200 outcome=${body.outcome}`;
  }));
  return results;
}

export async function runSimulatorContract({ apiBaseUrl = null, nowSeconds = Math.floor(Date.now() / 1000) } = {}) {
  const simulator = await startStripeSimulator();
  const results = [];
  const intentId = '01900000-0000-7000-8000-000000000001';
  const quotationId = '01900000-0000-7000-8000-000000000002';
  let sessionId = null;
  try {
    results.push(await runCheck('checkout.create', async () => {
      const session = await createCheckoutSession({
        baseUrl: simulator.baseUrl,
        apiKey: simulator.apiKey,
        amountMinor: 12600000,
        currency: 'USD',
        reference: 'VEL-HARNESS-0001',
        intentId,
        quotationId,
        kind: 'Full',
        returnBase: 'https://www.velora.example',
      });
      sessionId = session.id;
      expect(session.payment_status === 'unpaid', `expected unpaid, got ${session.payment_status}`);
      expect(session.payment_intent === null, 'expected no payment_intent before capture');
      return `${session.id} url=${new URL(session.url).host}`;
    }));
    results.push(await runCheck('checkout.idempotent_replay', async () => {
      const replay = await createCheckoutSession({
        baseUrl: simulator.baseUrl,
        apiKey: simulator.apiKey,
        amountMinor: 12600000,
        currency: 'USD',
        reference: 'VEL-HARNESS-0001',
        intentId,
        quotationId,
        kind: 'Full',
        returnBase: 'https://www.velora.example',
      });
      expect(replay.id === sessionId, `expected the same session id, got ${replay.id}`);
      return replay.id;
    }));
    results.push(await runCheck('webhook.signature_self_check', async () => {
      const rawBody = buildStripeEvent({
        id: 'evt_self_check',
        type: 'checkout.session.completed',
        created: nowSeconds,
        object: buildCheckoutSessionObject({ sessionId: sessionId ?? 'cs_test_sim_1' }),
      });
      const header = signStripeWebhook(rawBody, nowSeconds, simulator.secret);
      expect(verifyStripeWebhook(rawBody, header, simulator.secret, nowSeconds).ok, 'valid signature rejected');
      expect(!verifyStripeWebhook(`${rawBody} `, header, simulator.secret, nowSeconds).ok, 'tampered body accepted');
      expect(
        verifyStripeWebhook(rawBody, header, simulator.secret, nowSeconds + 3600).error === 'payment.webhook_signature_expired',
        'stale signature not rejected as expired',
      );
      return 'valid accepted, tampered/stale rejected';
    }));
    results.push(await runCheck('session.payment_captured', async () => {
      expect(sessionId, 'checkout.create did not produce a session');
      const paymentIntent = simulator.markSessionPaid(sessionId);
      const session = await fetchCheckoutSession({ baseUrl: simulator.baseUrl, apiKey: simulator.apiKey, sessionId });
      expect(session.payment_status === 'paid', `expected paid, got ${session.payment_status}`);
      expect(session.payment_intent === paymentIntent, 'payment_intent mismatch');
      return `${sessionId} → ${paymentIntent}`;
    }));
    results.push(await runCheck('refund.full_and_idempotent_replay', async () => {
      expect(sessionId, 'checkout.create did not produce a session');
      const reference = `HARNESS-${nowSeconds}`;
      const first = await createFullRefundBySession({
        baseUrl: simulator.baseUrl,
        apiKey: simulator.apiKey,
        sessionId,
        amountMinor: 12600000,
        currency: 'USD',
        reference,
      });
      const replay = await createFullRefundBySession({
        baseUrl: simulator.baseUrl,
        apiKey: simulator.apiKey,
        sessionId,
        amountMinor: 12600000,
        currency: 'USD',
        reference,
      });
      expect(first.refund.status !== 'failed', 'refund failed');
      expect(first.refund.id === replay.refund.id, `idempotent replay returned ${replay.refund.id} instead of ${first.refund.id}`);
      const posts = simulator.calls.filter((call) => call.method === 'POST' && call.path === '/v1/refunds');
      expect(posts.length === 2, `expected 2 POST /v1/refunds (create + replay), got ${posts.length}`);
      expect(
        Boolean(posts[0].idempotencyKey) && posts[0].idempotencyKey === posts[1].idempotencyKey,
        'idempotent replay must reuse the same Idempotency-Key',
      );
      return `${first.refund.id} status=${first.refund.status}`;
    }));
    results.push(await runCheck('refund.failed_status_surfaces', async () => {
      expect(sessionId, 'checkout.create did not produce a session');
      simulator.setRefundStatus('failed');
      let failedAsExpected = false;
      try {
        await createFullRefundBySession({
          baseUrl: simulator.baseUrl,
          apiKey: simulator.apiKey,
          sessionId,
          amountMinor: 12600000,
          currency: 'USD',
          reference: `HARNESS-FAIL-${nowSeconds}`,
        });
      } catch (error) {
        failedAsExpected = /invalid refund/.test(String(error.message));
      }
      expect(failedAsExpected, 'a failed refund status was not rejected');
      return 'failed status rejected';
    }));
    results.push(await runCheck('events.lifecycle_normalization', async () => {
      const make = (type, paymentStatus, object = {}) => buildStripeEvent({
        id: `evt_${type}`,
        type,
        created: nowSeconds,
        object: { ...buildCheckoutSessionObject({ sessionId: 'cs_test_sim_events', paymentStatus, lastPaymentError: 'card_declined' }), ...object },
      });
      const cases = [
        [make('checkout.session.completed', 'paid'), 'payment.succeeded'],
        [make('checkout.session.async_payment_succeeded', 'paid'), 'payment.succeeded'],
        [make('checkout.session.async_payment_succeeded', 'unpaid'), 'ignored.checkout.session.async_payment_succeeded'],
        [make('checkout.session.async_payment_failed', 'unpaid'), 'payment.failed'],
        [make('checkout.session.expired', 'unpaid'), 'payment.expired'],
      ];
      for (const [raw, expected] of cases) {
        const normalized = normalizeStripeEvent(raw);
        expect(normalized?.eventType === expected, `expected ${expected}, got ${normalized?.eventType}`);
      }
      const failed = normalizeStripeEvent(make('checkout.session.async_payment_failed', 'unpaid'));
      expect(failed.reason === 'card_declined', 'async_payment_failed reason was not propagated');
      return `${cases.length} lifecycle cases`;
    }));
    results.push(await runCheck('events.dispute_and_refund_ignored', async () => {
      const dispute = normalizeStripeEvent(buildStripeEvent({
        id: 'evt_dispute',
        type: 'charge.dispute.created',
        created: nowSeconds,
        object: { id: 'dp_sim_1', amount: 12600000, currency: 'usd' },
      }));
      const refund = normalizeStripeEvent(buildStripeEvent({
        id: 'evt_refund',
        type: 'charge.refunded',
        created: nowSeconds,
        object: { id: 'ch_sim_1', amount: 12600000, currency: 'usd' },
      }));
      expect(dispute?.eventType === 'ignored.charge.dispute.created', `unexpected dispute mapping: ${dispute?.eventType}`);
      expect(refund?.eventType === 'ignored.charge.refunded', `unexpected refund mapping: ${refund?.eventType}`);
      return 'manual finance path retained (ignored.*)';
    }));
    if (apiBaseUrl) {
      results.push(...await runWebhookChecks({ apiBaseUrl, secret: simulator.secret, nowSeconds }));
    }
  } finally {
    await simulator.close();
  }
  return results;
}

export async function runLiveSandboxContract({
  stripeBaseUrl,
  stripeSecretKey,
  stripeWebhookSecret,
  apiBaseUrl = null,
  sessionId = null,
  skipWebhooks = false,
  amount = 5,
  currency = 'USD',
  nowSeconds = Math.floor(Date.now() / 1000),
}) {
  const results = [];
  const intentId = `01900000-0000-7000-8000-${String(nowSeconds).padStart(12, '0').slice(-12)}`;
  const quotationId = '01900000-0000-7000-8000-000000000002';
  const amountMinor = toMinorUnits(amount, currency);
  let createdSession = null;
  results.push(await runCheck('checkout.create', async () => {
    createdSession = await createCheckoutSession({
      baseUrl: stripeBaseUrl,
      apiKey: stripeSecretKey,
      amountMinor,
      currency,
      reference: `VEL-HARNESS-${nowSeconds}`,
      intentId,
      quotationId,
      kind: 'Full',
      returnBase: 'https://www.velora.example',
    });
    expect(createdSession.payment_status === 'unpaid' || createdSession.payment_status === undefined, 'unexpected payment status');
    return `${createdSession.id} url=${new URL(createdSession.url).host}`;
  }));
  results.push(await runCheck('checkout.idempotent_replay', async () => {
    const replay = await createCheckoutSession({
      baseUrl: stripeBaseUrl,
      apiKey: stripeSecretKey,
      amountMinor,
      currency,
      reference: `VEL-HARNESS-${nowSeconds}`,
      intentId,
      quotationId,
      kind: 'Full',
      returnBase: 'https://www.velora.example',
    });
    expect(createdSession && replay.id === createdSession.id, `idempotent replay returned ${replay.id}`);
    return replay.id;
  }));
  if (sessionId) {
    results.push(await runCheck('refund.full', async () => {
      const session = await fetchCheckoutSession({ baseUrl: stripeBaseUrl, apiKey: stripeSecretKey, sessionId });
      expect(typeof session.payment_intent === 'string' && session.payment_intent.length > 0,
        'session has no captured payment_intent; complete the checkout with test card 4242 first');
      const { refund } = await createFullRefundBySession({
        baseUrl: stripeBaseUrl,
        apiKey: stripeSecretKey,
        sessionId,
        amountMinor: session.amount_total,
        currency: session.currency,
        reference: `HARNESS-${nowSeconds}`,
      });
      return `${refund.id} status=${refund.status}`;
    }));
  } else {
    results.push({ name: 'refund.full', ok: true, detail: 'skipped (pass --session-id <cs_test_...> after completing a sandbox checkout)' });
  }
  if (!skipWebhooks && apiBaseUrl) {
    if (typeof stripeWebhookSecret !== 'string' || stripeWebhookSecret.length < 16) {
      results.push({
        name: 'webhook.delivery',
        ok: false,
        error: 'STRIPE_WEBHOOK_SECRET (>=16 chars) is required for webhook delivery checks; pass --skip-webhooks to skip',
      });
    } else {
      results.push(...await runWebhookChecks({ apiBaseUrl, secret: stripeWebhookSecret, nowSeconds }));
    }
  } else {
    results.push({ name: 'webhook.delivery', ok: true, detail: 'skipped (requires --api <url> and STRIPE_WEBHOOK_SECRET, or --skip-webhooks)' });
  }
  return results;
}

function parseArguments(argv) {
  const options = {
    simulator: false,
    api: process.env.VELORA_BASE_URL ?? null,
    apiExplicit: false,
    stripeBaseUrl: process.env.STRIPE_BASE_URL ?? 'https://api.stripe.com',
    sessionId: null,
    skipWebhooks: false,
    amount: 5,
    currency: 'USD',
  };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--simulator') options.simulator = true;
    else if (arg === '--api') { options.api = argv[++index]; options.apiExplicit = true; }
    else if (arg === '--stripe-base') options.stripeBaseUrl = argv[++index];
    else if (arg === '--session-id') options.sessionId = argv[++index];
    else if (arg === '--skip-webhooks') options.skipWebhooks = true;
    else if (arg === '--amount') options.amount = Number(argv[++index]);
    else if (arg === '--currency') options.currency = argv[++index];
    else if (arg === '--help' || arg === '-h') options.help = true;
    else throw new Error(`unknown argument: ${arg}`);
  }
  return options;
}

const HELP = `Stripe Sandbox contract harness (ADR-007)

  node tools/payments/stripe-sandbox-harness.mjs --simulator
      Offline simulator scenario (no credentials; webhook delivery only when --api is given).

  STRIPE_SECRET_KEY=sk_test_... STRIPE_WEBHOOK_SECRET=whsec_... \\
    node tools/payments/stripe-sandbox-harness.mjs --api https://staging.example.com \\
    [--session-id cs_test_...] [--stripe-base https://api.stripe.com] [--skip-webhooks] \\
    [--amount 5] [--currency USD]

Environment: STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, STRIPE_BASE_URL, VELORA_BASE_URL.
The live mode creates a real test-mode Checkout Session and (with --session-id) a full refund.`;

async function main() {
  let options;
  try {
    options = parseArguments(process.argv.slice(2));
  } catch (error) {
    console.error(`stripe-harness: ${error.message}`);
    console.error(HELP);
    process.exit(2);
  }
  if (options.help) {
    console.log(HELP);
    return;
  }

  let results;
  if (options.simulator) {
    results = await runSimulatorContract({ apiBaseUrl: options.apiExplicit ? options.api : null });
  } else {
    const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
    if (!stripeSecretKey) {
      console.error('stripe-harness: STRIPE_SECRET_KEY is required in live sandbox mode (use --simulator for offline checks)');
      process.exit(2);
    }
    results = await runLiveSandboxContract({
      stripeBaseUrl: options.stripeBaseUrl,
      stripeSecretKey,
      stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET,
      apiBaseUrl: options.api,
      sessionId: options.sessionId,
      skipWebhooks: options.skipWebhooks,
      amount: options.amount,
      currency: options.currency,
    });
  }

  for (const result of results) {
    console.log(`stripe-harness: ${result.ok ? 'PASS' : 'FAIL'} ${result.name}${result.ok ? ` — ${result.detail}` : ` — ${result.error}`}`);
  }
  const failed = results.filter((result) => !result.ok).length;
  console.log(`stripe-harness: ${results.length - failed}/${results.length} checks passed`);
  if (failed > 0) process.exit(1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(`stripe-harness: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  });
}
