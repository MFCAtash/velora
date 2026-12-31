# Payments — MVP-1 Hosted Checkout seam (ADR-007)

Status: **implemented code + tests, provider contract not signed**. MVP-0 manual bank transfer remains
the production path until a real PSP contract and sandbox proof exist. ADR-007 (2026-12-31) selects
**Stripe** as the primary PSP (conditional on contract, Legal/PCI review and real Sandbox proof).
The `stripe` adapter is implemented as **sandbox-ready** (Checkout Sessions + refunds + webhook
normalization) and covered by an offline simulator/contract harness; it has not been exercised
against live Stripe sandbox credentials in this workspace. No card data is accepted, stored or
logged anywhere in this slice.

## What is implemented

| Area | Implementation |
|---|---|
| Domain | `src/Modules/Commerce/Velora.Commerce.Domain/Payments/Payments.cs` — `PaymentIntent` (Deposit/Full/Balance, immutable amount/currency, state machine, expiry, dispute, full refund) and `PaymentWebhookReceipt` transactional inbox row |
| Application seam | `src/Modules/Commerce/Velora.Commerce.Application/Payments/Payments.cs` — DTOs, `IPaymentMethod`, `IPaymentRefundGateway`, `IPaymentWebhookVerifier`, `IPaymentWebhookEventParser`, `IPaymentService` |
| Adapter (dev only) | `DemoHostedCheckoutPaymentMethod` (`provider=demo-hosted`) — returns an opaque `demo_chk_*` id and a checkout URL on `Payments:DemoCheckoutBaseUrl`; refused when `ASPNETCORE_ENVIRONMENT=Production` |
| Candidate PSP adapter | `StripeCheckoutPaymentMethod` (`provider=stripe`) — hosted Checkout Sessions via `POST /v1/checkout/sessions`, refunds via `GET /v1/checkout/sessions/{id}` + `POST /v1/refunds` with an idempotency key derived from the payment/reference hash; no card data ever touches VELORA. Requires `Payments:StripeSecretKey`, `Payments:StripeBaseUrl` (HTTPS in Production) and `Payments:CheckoutReturnBaseUrl` (HTTPS in Production). Sandbox-ready, **not** contract- or sandbox-verified here |
| Webhook | `POST /api/v1/commerce/payments/webhooks/{provider}` — anonymous route, HMAC-SHA256 over `{timestamp}.{rawBody}` with constant-time compare and replay window (`Payments:WebhookToleranceSeconds`, default 300s), body capped at 64 KB, per-route rate limit `payment`. Header is `Stripe-Signature` for `stripe` (`t=<unix>,v1=<hex>`) and `X-Velora-Signature` otherwise. The Stripe parser normalizes `checkout.session.completed`, `checkout.session.async_payment_succeeded` (only when `payment_status=paid`), `checkout.session.async_payment_failed` and `checkout.session.expired`; all other provider event types are receipt-recorded and ignored (`IgnoredUnsupported`) |
| Events | `payment.succeeded`, `payment.failed`, `payment.expired`, `payment.disputed`, `payment.refunded`; unknown signed event types are receipt-recorded and ignored (`IgnoredUnsupported`); state conflicts are receipt-recorded (`IgnoredStateConflict`) |
| Idempotency | unique `(provider, provider_event_id)` on `payment_webhook_receipts`, written in the same transaction as the state change; redelivery returns `outcome=duplicate`; payment intent creation is guarded by a unique active-intent index (Deposit/Full/Balance conflicts rejected) |
| Full payment | signed success on `kind=Full` validates amount/currency against the immutable quotation snapshot and calls `Quotation.ConfirmFinanceByPayment` → emits `sales.finance.confirmed` → existing order saga creates/ reserves the order |
| Deposit | signed success on `kind=Deposit` (default 10% via `Payments:DepositPercent`) marks the intent Paid and emits `commerce.payment.paid`; finance is not confirmed and no order is created |
| Balance (settlement) | `kind=Balance` is allowed only after a paid Deposit; amount is `quotation total − paid deposits` (rounded to 2 decimals, conflict if nothing remains). A signed success validates that exact remaining amount and confirms finance / creates the order through the same saga as `Full`. Once a Deposit is paid, `kind=Full` is rejected (`payment.deposit_already_paid`) so a customer cannot be charged twice |
| Invoice PDF | `GET /api/v1/commerce/payments/intents/{id}/invoice.pdf` renders a payment-record PDF from the immutable quotation snapshot and intent facts (owner-scoped, staff with `Payment:read`; anti-IDOR 404). This is a payment record/invoice document, not a tax invoice or fiscal receipt; final tax/fiscal numbering remains a finance/legal deliverable |
| Mismatch safety | if a captured full/balance payment does not match the snapshot (or finance was already confirmed) the intent is still Paid for reconciliation, a `PaymentPaid` event and CRM activity are written, and no automatic finance confirmation occurs — manual finance review required |
| Refund (MVP-1 = full refund only) | `POST /api/v1/commerce/payments/intents/{id}/refund` (`Velora.Finance`, idempotency key). When the active adapter implements `IPaymentRefundGateway` (e.g. `stripe`), the provider refund is requested **before** local state is committed; if the provider call fails nothing is saved locally. On provider success the intent is marked Refunded with the provider refund reference; if the local save then fails, the derived idempotency key and the reconciliation CSV/webhook preserve the truth for retry/reconciliation. The demo adapter remains a manual record. Partial refunds are rejected |
| Dispute / chargeback | manual `POST .../dispute` records a provider dispute reference/note and CRM activity; signed `payment.disputed` webhook transitions a paid intent. **No automatic rollback**: a refund/dispute never cancels or reverses the quotation/order automatically — finance must review the order and stock manually |
| Expiry | `SalesExpiryHostedService` also expires stale Pending intents; a provider capture that lands after local expiry is still accepted as Paid for reconciliation |
| API | `src/Modules/Commerce/Velora.Commerce.Api/Payments/PaymentsEndpoints.cs` — customer create/list own intents (anti-IDOR 404), staff read list/get (`Payment:read`), invoice PDF, reconciliation CSV (`Velora.Finance`, drives/refunds capped at 5000 with a `#TRUNCATED` marker), manual refund/dispute (`Payment:confirm`, `Velora.Finance`, idempotency key), CSRF on the authenticated group; webhook mapped outside antiforgery |
| SQL | migration `AddMvp1PaymentIntents` + concurrency-token migrations + regenerated idempotent `artifacts/sql/commerce.sql`; `tools/db/lib/sql-artifacts.mjs` requires `payment_intents` and `payment_webhook_receipts` |
| Tests | `tests/Velora.UnitTests/Commerce/PaymentIntentTests.cs` (state machine, options guard, HMAC verifier), `StripeCheckoutPaymentMethodTests` (session creation, refund, event normalization, signature header), `StripeSandboxContractTests` (stateful Stripe simulator: checkout create + idempotent replay, signed webhook, capture, full refund + idempotent replay/failure mapping, `async_payment_*`/`expired` normalization, dispute/refund `ignored.*`, tampered/stale signatures) and `tests/Velora.IntegrationTests/Phase7PaymentsTests.cs` (full flow + order saga, replay, bad signature, amount mismatch, anti-IDOR/RBAC/CSRF, deposit, balance, failed retry, dispute/refund, CSV, invoice PDF). The payment integration class was executed locally and passed 5/5 against PostgreSQL 55432; real Stripe sandbox calls were not executed (use the harness below) |
| Sandbox harness | `tools/payments/stripe-sandbox-harness.mjs` — offline `--simulator` contract scenario (also covered by `tools/quality/lib/stripe-sandbox-harness.test.mjs`) and live Stripe Sandbox mode with env credentials; see below |

## Configuration

`Payments` section (`appsettings.json` has safe non-secret defaults and an empty secret;
`appsettings.Development.json` contains a dev-only demo secret):

```json
{
  "Payments": {
    "Provider": "demo-hosted",
    "WebhookSecret": "<at least 16 chars; use a secret manager outside Development>",
    "DepositPercent": 10,
    "WebhookToleranceSeconds": 300,
    "CheckoutExpiryMinutes": 30,
    "DemoCheckoutBaseUrl": "https://checkout.demo.velora.invalid",
    "StripeSecretKey": "<secret manager only; required when Provider=stripe>",
    "StripeBaseUrl": "https://api.stripe.com",
    "CheckoutReturnBaseUrl": "https://www.velora.example"
  }
}
```

- `demo-hosted` in `Production` fails host startup fast (`PaymentsStartupValidation`), as does a
  missing/short webhook secret, an out-of-range deposit percent or tolerance, a missing Stripe key
  when `Provider=stripe`, non-HTTPS `StripeBaseUrl`/`CheckoutReturnBaseUrl` in Production, or an
  unknown provider without a registered `IPaymentMethod` adapter.
- Staging and Production must inject `Payments__Provider`, `Payments__WebhookSecret`,
  `Payments__StripeSecretKey` (and any provider credentials) from the secret manager; never commit
  real secrets.

## Stripe Sandbox contract harness

ADR-007 selects **Stripe** as the primary PSP (accepted 2026-12-31, conditional on contract and
real Sandbox verification). The harness exercises the same request/response shapes as
`StripeCheckoutPaymentMethod`:

```bash
# 1) Offline simulator (no credentials; also runs in CI via pnpm run quality:test)
node tools/payments/stripe-sandbox-harness.mjs --simulator
# → checks: checkout.create, checkout.idempotent_replay, webhook.signature_self_check,
#   session.payment_captured, refund.full_and_idempotent_replay, refund.failed_status_surfaces,
#   events.lifecycle_normalization, events.dispute_and_refund_ignored

# 2) Live Stripe Sandbox (test-mode keys only; never commit or paste keys into tickets/logs)
STRIPE_SECRET_KEY=sk_test_... \
  node tools/payments/stripe-sandbox-harness.mjs \
  --stripe-base https://api.stripe.com --skip-webhooks
# → creates a real test Checkout Session and proves idempotent replay of
#   POST /v1/checkout/sessions.

# 3) Complete the printed checkout URL with test card 4242 4242 4242 4242, then test full refund:
STRIPE_SECRET_KEY=sk_test_... \
  node tools/payments/stripe-sandbox-harness.mjs --session-id cs_test_... --skip-webhooks

# 4) Signed webhook delivery against the VELORA API (API must run with Payments__Provider=stripe
#    and Payments__WebhookSecret equal to STRIPE_WEBHOOK_SECRET):
STRIPE_SECRET_KEY=sk_test_... STRIPE_WEBHOOK_SECRET=whsec_... \
  node tools/payments/stripe-sandbox-harness.mjs \
  --api https://staging.example.com --session-id cs_test_...
# → delivers signed checkout.session.completed (expects 200 + received=true), a tampered body
#   (expects 401), a stale timestamp (expects 401) and charge.dispute.created (expects 200,
#   outcome=IgnoredUnsupported).
```

- Environment variables: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_BASE_URL`
  (default `https://api.stripe.com`), `VELORA_BASE_URL` (default target for webhook checks).
- The live webhook checks record ignored receipts for synthetic session ids (outcome
  `IgnoredUnknownPayment`/`IgnoredUnsupported`) — they do not create payment intents or orders.
  Run them against staging/sandbox, not against production data.
- A real end-to-end payment (checkout completed by a customer → signed Stripe delivery →
  `payment.succeeded` → finance/order) still requires a payment intent created through the API
  and a Stripe webhook endpoint configured with the secret; that is the remaining Sandbox proof.
- Full Stripe CLI delivery drill: forward events to
  `${VELORA_BASE_URL}/api/v1/commerce/payments/webhooks/stripe` with the same
  `Payments__WebhookSecret` used as the endpoint's signing secret.

## Daily reconciliation checklist (MVP-1 manual path)

Automated statement ingestion is out of MVP-1 scope; Finance runs this daily (UTC business date):

1. Export the PSP settlement/payout report (Stripe Dashboard → Balance/Reports, or equivalent)
   for the previous UTC day, including gross amount, fees, currency, provider payment/session id,
   refunds and disputes.
2. Export `GET /api/v1/commerce/payments/reconciliation.csv` as `Velora.Finance` for the same
   period. The CSV exposes intent id, quotation reference, provider payment id, status, amount,
   currency, refund/dispute reference and timestamps (no card data). Row sets for drivers and
   refunds are capped at 5000 each with a `#TRUNCATED` marker — split the period if truncated.
3. Match each PSP capture to a CSV row by **provider payment id + amount + currency**:
   - PSP capture present and CSV `Paid`, finance confirmed, order created → OK.
   - PSP capture present but CSV shows `Paid` with a mismatch flag/RequiresReview (no automatic
     finance confirmation) → open the quotation/CRM activity, resolve manually
     (`Payment:confirm`), never re-run checkout for the same intent.
   - PSP capture present but no CSV row → search the payment intent by provider session id in
     the API/admin; record an incident note and investigate webhook receipts
     (`payment_webhook_receipts`).
   - CSV `Pending` and PSP unpaid → OK; regenerate a new intent only after the old one expires or
     is cancelled.
4. Reconcile refunds/disputes: compare PSP refund/dispute records with CSV `Refunded`/`Disputed`
   rows and `PaymentRefunded`/`PaymentDisputed` CRM activities. `charge.dispute.created` and
   `charge.refunded` provider webhooks are currently acknowledged as `ignored.*` (receipts
   recorded) — Finance must mirror the state manually via `POST .../dispute` or
   `POST .../refund` until automatic mapping is sandbox-verified. Refunds/disputes never roll back
   the quotation or order automatically: review stock and order state manually.
5. Match payout totals: PSP net payout = captures − refunds − fees ± adjustments. Any unexplained
   difference is recorded as a reconciliation exception with owner + due date.
6. File the exported CSV, PSP report and exception list in the finance archive for audit; do not
   email raw exports containing customer references outside approved storage.
7. Escalate same-day: unresolved amount mismatch above the finance threshold, repeated webhook
   signature failures (check `payment.webhook_signature_*` 401 rate), or missing PSP payouts.

## Explicitly out of MVP-1 scope (deferred / C1)

- Partial or multiple partial refunds (MVP-1 supports full refund only; refund amount is validated
  against the full intent amount).
- Automatic order/quotation/stock rollback on refund, dispute or chargeback.
- Automated daily PSP statement import/reconciliation job (manual checklist above is the MVP-1
  control).
- Automatic mapping of provider-originated `charge.dispute.*` / `charge.refunded` events to
  intent state (currently `ignored.*` + manual finance endpoints).
- Escrow / letter of credit (C1) and KYC/sanctions automation (C1).
- Official tax/fiscal invoice numbering (the PDF is a payment record from the immutable quotation
  snapshot).

## Adding / validating the real PSP adapter (after ADR-007 evaluation)

1. Implement `IPaymentMethod` in `Velora.Commerce.Infrastructure` (provider-hosted checkout only;
   never accept/store PAN, CVV or raw payment credentials). The candidate `stripe` adapter already
   implements the seam.
2. Register it in `CommerceStartupExtensions` alongside the demo adapter and select it through
   `Payments:Provider`. Keep the demo adapter blocked in Production.
3. Implement/verify `IPaymentWebhookVerifier` for the provider's exact signature scheme (raw body,
   constant-time compare, replay window) and `IPaymentWebhookEventParser` for its real payloads.
   Add provider sandbox fixtures to unit tests before wiring real secrets.
4. Update `tools/security/check-runtime-wiring.mjs` / runbooks with the provider's secret names and
   reconciliation procedure; keep the dev/CI demo secret only in test/Development config.

## Remaining external blockers / known limits

- Signed Stripe contract + Legal/PCI/KYC/sanctions review for target markets (the weighted
  evaluation and decision are recorded in ADR-007; desk scores are not a contract).
- Real Stripe Sandbox credentials, real webhook secret in Secret Manager, staging end-to-end proof
  against the sandbox (including a real hosted-checkout completion and Stripe webhook delivery),
  and a real webhook delivery drill. The offline simulator and harness are ready and tested, but
  live Sandbox execution has not run in this workspace.
- Provider-originated refund/chargeback mapping is not complete: the Stripe adapter parser handles
  `checkout.session.*` events; `charge.refunded` / `charge.dispute.created` currently normalize to
  `ignored.*` and must be mapped (by `payment_intent` lookup, since those objects carry charge or
  dispute ids rather than the checkout session id stored on the intent) and sandbox-tested before
  relying on automatic chargeback/refund state. Finance manual refund/dispute endpoints remain the
  MVP-1 path.
- Partial refunds, multiple partial refunds, automatic order/quotation rollback on refund/dispute,
  automated scheduled reconciliation against the PSP settlement report (the CSV export +
  daily manual checklist are the MVP-1 control), and Escrow/LC (C1) are not implemented.
- Cloud deployment + observability runtime verification (Prometheus/Alertmanager/Grafana firing)
  require Docker/cloud access not available in this workspace.
