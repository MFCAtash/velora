# Payments — MVP-1 Hosted Checkout seam (ADR-007)

Status: **implemented code + tests, provider contract not signed**. MVP-0 manual bank transfer remains
the production path until a real PSP contract and sandbox proof exist. The `stripe` adapter is
implemented as a **sandbox-ready candidate** (Checkout Sessions + refunds + webhook normalization);
it has not been exercised against live Stripe sandbox credentials in this workspace. No card data
is accepted, stored or logged anywhere in this slice.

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
| Tests | `tests/Velora.UnitTests/Commerce/PaymentIntentTests.cs` (state machine, options guard, HMAC verifier), `PaymentIntentTests`/`StripeCheckoutPaymentMethodTests` (session creation, refund, event normalization, signature header) and `tests/Velora.IntegrationTests/Phase7PaymentsTests.cs` (full flow + order saga, replay, bad signature, amount mismatch, anti-IDOR/RBAC/CSRF, deposit, balance, failed retry, dispute/refund, CSV, invoice PDF). The payment integration class was executed locally and passed 5/5 against PostgreSQL 55432; real Stripe sandbox calls were not executed |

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

- Provider choice + weighted evaluation matrix + signed contract + Legal/PCI/KYC review.
- Real PSP Sandbox credentials, real webhook secret in Secret Manager, staging end-to-end proof
  against the sandbox, and a real webhook delivery drill.
- Provider-originated refund/chargeback mapping is not complete: the Stripe candidate parser handles
  `checkout.session.*` events only; `charge.refunded` / `charge.dispute.created` currently normalize
  to `ignored.*` and must be mapped and sandbox-tested before relying on automatic chargeback/refund
  state. Finance manual refund/dispute endpoints remain the MVP-1 path.
- Partial refunds, multiple partial refunds, automatic order/quotation rollback on refund/dispute,
  scheduled reconciliation against the PSP settlement report (the CSV export is operator-facing),
  and Escrow/LC (C1) are not implemented.
- Cloud deployment + observability runtime verification (Prometheus/Alertmanager/Grafana firing)
  require Docker/cloud access not available in this workspace.
