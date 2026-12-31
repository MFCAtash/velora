# Runbook — On-call, escalation & incident response

- **Severity:** page (P1/P2) / ticket (P3/P4) — per `docs/operations/slo.md`
- **Owner:** Product owner (accountable); Engineering on-call (primary); Finance on-call for
  payment/reconciliation incidents.
- **Status (honest, updated Phase 4 — 2026-12-31):** roles, process, the alert catalogue
  (19 alerts: 8 page + 11 ticket incl. alerting self-monitoring), Alertmanager routing/inhibition, the
  `Alertmanager -> alert-forwarder -> webhook` path, the synthetic drill script
  (`tools/ops/alert-drill.mjs`) and a kill-switch drill procedure are defined and statically
  guarded (`pnpm security:observability`). The real pager/phone/chat destination
  (`ALERT_FORWARD_URL`), rotation roster, contact details, external dead-man's switch and a
  real-environment firing/delivery drill are **not yet configured/tested on a real environment**
  and must be set and proven before soft-launch (`docs/operations/launch-readiness.md`).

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

### Rotation roster (template — fill before go-live; unassigned is not approval)

| Week starting (UTC) | Primary | Secondary/backup | Incident commander | Status |
|---|---|---|---|---|
| _TBD_ | _unassigned_ | _unassigned_ | _unassigned_ | **placeholder — must be filled and published to the team before soft-launch** |

Escalation contacts (also placeholders until the real destination is configured):

| Level | Trigger | Contact | Status |
|---|---|---|---|
| L1 primary | `page` alert fires | on-call rotation (pager/chat via `ALERT_FORWARD_URL`) | **not configured/tested** |
| L2 secondary | no acknowledgement at T+15m | rotation backup + on-call chat | **not configured/tested** |
| L3 incident commander | T+30m or P1 impact | Product owner / engineering lead | **not configured/tested** |
| External | hosting/PSP outage | provider support (contract/SLA) | **not configured/tested** |
| Dead-man's switch | alerting path completely silent (Alertmanager + forwarder down, or destination outage) | external heartbeat (e.g. healthchecks.io/uptime monitor) | **not configured — required before go-live** |

## Alert catalogue

Alert names and `runbook_url` annotations are pinned by
`infra/observability/alert-rules.yaml` and checked by `pnpm security:observability` (every alert
must be listed here and point at an existing runbook). Groups:
`velora-slo-availability`, `velora-slo-latency`, `velora-slo-outbox`, `velora-slo-email`.

| Alert | Severity | Signal (summary) | Runbook |
|---|---|---|---|
| `VeloraApiFastBurnRate` | page | 99.9% availability budget burning >14.4x (1h+5m) | `runbooks/on-call.md` |
| `VeloraApiSlowBurnRate` | page | budget burning >6x (6h+30m) | `runbooks/on-call.md` |
| `VeloraApiBudgetBurnTicket` | ticket | budget burning >1x (3d+6h) | `runbooks/on-call.md` |
| `VeloraReadinessUnhealthy` | page | `/health/ready` probe fails 2m (DB/outbox dead letters) | `runbooks/on-call.md` |
| `VeloraCartRedisFallback` | ticket | cart in-process Redis fallback active 1m | `runbooks/on-call.md` |
| `VeloraTelemetryPipelineDown` | page | `otel-collector` scrape failing 2m | `runbooks/on-call.md` |
| `VeloraProbeExporterDown` | ticket | `blackbox-exporter` scrape failing 2m | `runbooks/on-call.md` |
| `VeloraAlertmanagerDown` | page | `alertmanager` scrape failing 2m (delivery interrupted) | `runbooks/on-call.md` |
| `VeloraAlertForwarderDown` | page | alert-forwarder `/healthz` probe failing 2m | `runbooks/on-call.md` |
| `VeloraApiLatencyP95High` | ticket | API P95 >500ms for 10m (health routes excluded) | `runbooks/on-call.md` |
| `VeloraSearchLatencyP95High` | ticket | search/suggestions P95 >300ms for 10m | `runbooks/on-call.md` |
| `VeloraOutboxDeadLettered` | page | outbox dead-letter counter/gauge >0 | `runbooks/outbox-relay.md` |
| `VeloraOutboxFailureRateHigh` | ticket | outbox failures >0.1/s for 10m (per module) | `runbooks/outbox-relay.md` |
| `VeloraOutboxBatchDurationHigh` | ticket | relay batch p95 >5s for 10m | `runbooks/outbox-relay.md` |
| `VeloraOutboxBacklogOld` | ticket | oldest pending outbox row >60s for 5m | `runbooks/outbox-relay.md` |
| `VeloraEmailOutboxDeadLettered` | page | email dead-letter counter/gauge >0 | `docs/operations/email-delivery.md` |
| `VeloraEmailOutboxFailureRateHigh` | ticket | email delivery failures >0.1/s for 10m | `docs/operations/email-delivery.md` |
| `VeloraEmailOutboxNotConfigured` | ticket | email rows claimed with no SMTP relay | `docs/operations/email-delivery.md` |
| `VeloraEmailOutboxBacklogOld` | ticket | oldest pending email >600s for 5m | `docs/operations/email-delivery.md` |

Inhibition: `VeloraReadinessUnhealthy` suppresses downstream latency/outbox-symptom tickets, and
`VeloraTelemetryPipelineDown` suppresses metric-derived app alerts while telemetry is blind, so
the root-cause page stays actionable (`docker/alertmanager/alertmanager.yml`).

## Alert routing

1. `page` alerts (see `infra/observability/alert-rules.yaml`, groups `velora-slo-availability`,
   `velora-slo-latency`, `velora-slo-outbox`, `velora-slo-email`): deliver to the pager/phone
   channel and acknowledge within **15 minutes**; unacknowledged pages escalate at **T+15m** to
   the backup and **T+30m** to the incident commander. Alertmanager re-notifies `page` every 1h
   (no native acknowledgement here; the pager/webhook destination owns ack/escalation).
2. `ticket` alerts: deliver to the on-call chat/email queue; triage within the next business day
   and before the error budget is exhausted. Alertmanager repeats ticketed groups every 12h.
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

**Cloud path (defined in Terraform, not applied/verified):** with
`enable_cloud_observability = true`, `infra/terraform/observability.tf` defines an Amazon Managed
Service for Prometheus (AMP) workspace whose Alertmanager routes `severity="page"` (repeat 1h) and
`severity="ticket"` (repeat 12h) through an `sns_configs` receiver to the dedicated SNS topic
`<project>-<environment>-prometheus-alerts` (SigV4, `send_resolved: true`). The topic only subscribes
`alarm_email` when set; there is no cloud `alert-forwarder` or pager integration in Terraform yet,
and the AMP alertmanager path is not wired to the local `alert-forwarder`. With the same flag the
API task gets an `adot-collector` sidecar that remote-writes OTLP metrics to AMP via SigV4, and
`aws_cloudwatch_dashboard.operations` shows alarm state plus ECS/ALB/RDS/Redis widgets; the optional
`enable_cloud_grafana` path defines an Amazon Managed Grafana workspace with a PROMETHEUS data
source for importing `velora-overview.json` (IAM Identity Center required; not applied/verified). CloudWatch
alarms (RDS/Redis/ALB/ECS/p95) publish to the separate `alerts` SNS topic, and
`sns_alerts_delivery_failed`/`sns_prometheus_alerts_delivery_failed` watch
`AWS/SNS NumberOfNotificationsFailed` for both topics. Real delivery requires a confirmed SNS
subscription and a synthetic alert test after the first `terraform apply`; the probe-based AMP rules
only fire if a scraper/prober exports those series.

Before go-live the deployment owner must:
1. Configure the real `ALERT_FORWARD_URL`/token in the staging and production secret store (never
   in repo, compose defaults, tfvars or image).
2. Prove delivery end-to-end on the real environment with the synthetic drill below
   (`pnpm alerts:drill -- --url <forwarder-url> --require-forward`) and by firing a real rule
   (stop a target / add a temporary alert via `amtool alert add ...`) for both a `page` and a
   `ticket` alert, and confirm the resolved notification arrives after recovery.
3. Verify `/healthz` on the forwarder reports `{"mode":"forward"}` and the forwarder logs show the
   alert summary without leaking the URL query or token.
4. Configure an **external dead-man's switch / heartbeat** for the alerting path. `VeloraAlertmanagerDown`
   and `VeloraAlertForwarderDown` are visible in Prometheus/Grafana, but if the forwarder or its
   destination is down those pages travel through the same broken path.
Never commit phone numbers, tokens or webhook URLs.

### Synthetic alert drill (local sink or staging/production)

`tools/ops/alert-drill.mjs` sends Alertmanager-shaped `firing` and `resolved` payloads for the
`page` (`VeloraReadinessUnhealthy`) and `ticket` (`VeloraCartRedisFallback`) lanes to
`POST /alerts`, checks `GET /healthz`, and never reads/logs `ALERT_FORWARD_URL` or its token.

```bash
# Local compose: forwarder is expected to be in local-sink mode (logs only).
pnpm alerts:drill -- --url http://127.0.0.1:9094

# Staging/production proof: fail if ALERT_FORWARD_URL is not configured (local-sink).
pnpm alerts:drill -- --url https://<forwarder-host> --require-forward

# Single lane or machine-readable output for an incident/drill record.
pnpm alerts:drill -- --url http://127.0.0.1:9094 --severity page --json
```

`ok: true` with `mode: "local-sink"` only proves the sidecar HTTP/validation path locally; it does
not prove pager/chat/email delivery. Only `--require-forward` against the target environment with
`mode: "forward"` plus receipt in the real destination counts as a delivery drill.

## Kill-switch & emergency configuration drill

Inventory of switches that exist in the codebase today (all are configuration/feature-flag
toggles, not a magic button; changes are audited or recorded in the incident log):

| Control | How to change | Effect / blast radius | Drill (staging, announced) | Status |
|---|---|---|---|---|
| Outbox relay pause | Set `Outbox__Enabled=false` on the API task/service and restart/redeploy (`Outbox:Enabled` is read at startup; Hangfire job re-checks it per run) | Stops both Hangfire and HostedService dispatchers. Rows stay `pending`; readiness degrades at 60s / fails at 600s and `VeloraOutboxBacklogOld` alerts by design. Restore with `true` and confirm backlog drains | Disable with one synthetic event queued → verify no dispatch and expected alert → re-enable → verify processed and backlog 0 | Config path exists and unit-tested; **staging drill not run** |
| Email delivery pause | Set `Email__Delivery__Enabled=false` and restart/redeploy | Stops polling `EmailOutboxProcessor`; verification/reset emails stay `pending`; backlog alerts will fire after thresholds. Restore with `true` and verify `sent` | Disable, trigger a password-reset in staging, verify row remains pending → re-enable → verify `sent` | Config path exists and integration-tested with delivery disabled; **staging drill not run** |
| Content feature flags | Admin API `PUT /api/v1/platform/admin/feature-flags/{key}` with `If-Match`/ETag and staff RBAC `FeatureFlag:update` (audited); keys include `content.articles`, `content.offline-pack`, `content.reading` | Hides/disables the feature for callers (e.g. `content.articles` returns `content.feature_disabled`); reversible at runtime, audited | Disable `content.articles` in staging → verify public flag off/feature disabled → re-enable → verify audit event | API + tests exist; **staging drill not run** |
| Passkey / realtime / hybrid / AI / 3D / analytics (6C private flags) | Same admin API; private flags default off | Gates future 6C capabilities; not customer-facing yet | Covered by flag API tests; no staging drill | Code path exists; **not exercised in staging** |
| Catalog publication gate | `Catalog:Visibility:RequirePublishedForPublicReads=true` (default) | This is a **safety gate, not a kill switch**: setting it `false` widens public reads to unpublished/draft vehicles. Never use `false` as an emergency toggle | Not a drill target; verify it stays `true` in staging/production config review | Default `true`; must be verified on staging |
| Payments provider | `Payments:Provider` selects the adapter at startup (`demo-hosted` refused in Production; `stripe` / manual MVP-0); no runtime pause flag exists | Changing provider requires rollback/redeploy. **No runtime payments kill switch exists**; interim control is stopping checkout links and rolling back/redeploying to the previous provider/release | Procedure recorded; **not exercised** (no staging payments) | **Open gap** — implement and drill a payments pause flag before switching Production checkout to Stripe |
| Public listing publication kill switch | No dedicated switch exists; publication workflow/admin controls manage listings | Emergency hiding of public catalog currently requires admin unpublish/rollback or maintenance page | Recorded as **open gap** for Phase 6/8 product/ops decision | **Open gap** |

Drill record template: date, environment, release SHA, control, exact config/API call (no
secrets), expected vs observed alert/readiness state, time to reverse, follow-up owner/date.
Record in the incident log and update this table's status honestly.

## Incident flow

1. **Acknowledge** the alert and open an incident log (time, alert name, environment, release SHA).
2. **Assess impact** using the Grafana SLO overview (`http://localhost:3000` locally; cloud URL
   after provisioning), `/health/ready`, `X-Correlation-Id` logs and the relevant runbook:
   - API/readiness/burn-rate/latency: check DB, outbox, cart (Redis fallback), Hangfire, recent deploys.
   - Alerting pipeline: `VeloraAlertmanagerDown`/`VeloraAlertForwarderDown`/`VeloraTelemetryPipelineDown`:
     check containers/logs, `ALERT_FORWARD_URL` mode via `/healthz`, and the external dead-man's switch.
   - Outbox/email backlog or dead letters: `runbooks/outbox-relay.md`, `docs/operations/email-delivery.md`.
   - Deploy failure: `tools/deploy/rollback.sh` via the CD `rollback-staging` job and
     `runbooks/cloud-deploy.md`.
   - Database corruption/loss: `runbooks/database-restore.md` (never restore into production
     directly; restore to a new instance, verify, then switch deliberately).
   - Payments: `docs/operations/payments-mvp1.md` (webhook signature failures, amount mismatch,
     manual refund/dispute, reconciliation CSV).
   - Audit questions: `runbooks/audit-log.md`.
3. **Mitigate first, root-cause second.** Prefer rollback or the documented kill-switch/config
   change over speculative fixes. Record every command executed and its output.
4. **Communicate** status at T+30m and on each major change for P1; use the incident template in
   `runbooks/template.md`.
5. **Resolve** only after smoke (`tools/deploy/smoke.sh`) and readiness are green and backlog is
   draining; keep monitoring for at least 30 minutes.
6. **Postmortem** within 5 business days for P1/P2 (blameless): timeline, impact, root cause,
   detection gap, action items with owners/dates. Link it from the incident log.

## Drill & review cadence

- Weekly: KPI/SLO review per `docs/operations/slo.md` (error budget, burn, alert noise, open
  tickets, backlog trends); owner to be named before go-live.
- Monthly: synthetic alert delivery drill (`pnpm alerts:drill ...`, page + ticket + resolved),
  on-call contact sheet review, restore backup verification (logical; full PITR quarterly per
  `database-restore.md`).
- Quarterly: game day — deploy failure + rollback, Redis outage/cart fallback, outbox dead-letter
  replay, payment webhook outage/replay, restore drill with measured RTO/RPO, and kill-switch
  drill for the controls above that exist.
- After every P1/P2 or failed drill: verify runbook steps actually worked and update them in the
  same PR.
