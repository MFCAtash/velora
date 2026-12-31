# Runbook — On-call, escalation & incident response

- **Severity:** page (P1/P2) / ticket (P3/P4) — per `docs/operations/slo.md`
- **Owner:** Product owner (accountable); Engineering on-call (primary); Finance on-call for
  payment/reconciliation incidents.
- **Status (honest):** roles, process and the `Alertmanager -> alert-forwarder -> webhook` path are
  defined here; the real pager/phone/chat destination (`ALERT_FORWARD_URL`), rotation roster and
  contact details are **not yet configured/tested on a real environment** and must be set and
  proven with a synthetic alert before soft-launch (`docs/operations/launch-readiness.md`).

## Roles (must be filled before soft-launch)

| Role | Responsibility | Backup |
|---|---|---|
| Primary on-call engineer | First responder for `page` alerts; triage, mitigate, communicate | Secondary engineer |
| Incident commander (P1) | Coordinates response, owns timeline and go/no-go for rollback | Product owner |
| Finance on-call | Payment/reconciliation/dispute incidents; `Velora.Finance` actions | Finance lead |
| Communications owner | Customer/stakeholder updates; no PII or internal details in public notes | Product owner |

Rotation: weekly, hand-off includes open tickets, recent deploys, active alerts and known risks.
A one-person team must record a documented best-effort window and an external escalation contact
(hosting provider support / PSP support) as the backup path.

## Alert routing

1. `page` alerts (see `infra/observability/alert-rules.yaml`, group `velora-slo` and email
   `velora-slo-email`): deliver to the pager/phone channel and acknowledge within **15 minutes**.
2. `ticket` alerts: deliver to the on-call chat/email queue; triage within the next business day
   and before the error budget is exhausted.
3. Unacknowledged `page` after 15 minutes escalates to the backup and then the incident commander.
4. Payment webhook/order-saga anomalies (even without an alert yet): treat as page during
   business-critical windows; reconcile with `GET /api/v1/commerce/payments/reconciliation.csv`
   and `docs/operations/payments-mvp1.md`.

Alertmanager (`docker/alertmanager/alertmanager.yml`) routes every alert (with `send_resolved:
true`) to the `oncall-webhook` receiver, which posts to the `alert-forwarder` sidecar
(`tools/ops/alert-forwarder.mjs`, compose service `alert-forwarder`, local port
`127.0.0.1:9094`). The sidecar forwards the payload to the real pager/chat/email webhook from
`ALERT_FORWARD_URL` (+ optional `ALERT_FORWARD_TOKEN` / `ALERT_FORWARD_AUTH_HEADER`) injected by the
deployment secret manager. With no `ALERT_FORWARD_URL` it runs in an explicit `local-sink` mode
(logs only) — that is **not** a production on-call destination.

Before go-live the deployment owner must:
1. Configure the real `ALERT_FORWARD_URL`/token in the staging and production secret store (never
   in repo, compose defaults, tfvars or image).
2. Prove delivery end-to-end on the real environment with a synthetic alert (`amtool alert add ...`
   or stop a target) for both a `page` and a `ticket` alert, and confirm the resolved notification
   arrives after recovery.
3. Verify `/healthz` on the forwarder reports `{"mode":"forward"}` and the forwarder logs show the
   alert summary without leaking the URL query or token.
Never commit phone numbers, tokens or webhook URLs.

## Incident flow

1. **Acknowledge** the alert and open an incident log (time, alert name, environment, release SHA).
2. **Assess impact** using the Grafana SLO overview (`http://localhost:3000` locally; cloud URL
   after provisioning), `/health/ready`, `X-Correlation-Id` logs and the relevant runbook:
   - API/readiness: check DB, outbox, cart (Redis fallback), Hangfire.
   - Outbox/email backlog or dead letters: `runbooks/outbox-relay.md`, `docs/operations/email-delivery.md`.
   - Deploy failure: `tools/deploy/rollback.sh` via the CD `rollback-staging` job and
     `runbooks/cloud-deploy.md`.
   - Database corruption/loss: `runbooks/database-restore.md` (never restore into production
     directly; restore to a new instance, verify, then switch deliberately).
   - Payments: `docs/operations/payments-mvp1.md` (webhook signature failures, amount mismatch,
     manual refund/dispute, reconciliation CSV).
   - Audit questions: `runbooks/audit-log.md`.
3. **Mitigate first, root-cause second.** Prefer rollback/kill switch over speculative fixes.
   Record every command executed and its output.
4. **Communicate** status at T+30m and on each major change for P1; use the incident template in
   `runbooks/template.md`.
5. **Resolve** only after smoke (`tools/deploy/smoke.sh`) and readiness are green and backlog is
   draining; keep monitoring for at least 30 minutes.
6. **Postmortem** within 5 business days for P1/P2 (blameless): timeline, impact, root cause,
   detection gap, action items with owners/dates. Link it from the incident log.

## Drill & review cadence

- Monthly: synthetic alert delivery test (page + ticket), on-call contact sheet review, restore
  backup verification (logical; full PITR quarterly per `database-restore.md`).
- Quarterly: game day — deploy failure + rollback, Redis outage/cart fallback, outbox dead-letter
  replay, payment webhook outage/replay, restore drill with measured RTO/RPO.
- After every P1/P2: verify runbook steps actually worked and update them in the same PR.
