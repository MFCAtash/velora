# Transactional email delivery (Identity)

Status: **implemented; unit tests, API-level integration tests, local SMTP delivery through
portable Mailpit, and email-outbox metrics/alerts pass (2026-12-23 / updated 2026-12-25).** The Docker daemon was still unavailable on the development
machine, so Mailpit v1.35.1 was run as a native Windows binary (SMTP `127.0.0.1:1025`, web/API
`http://127.0.0.1:8025`; see `tools/dev/setup-native-mailpit.ps1` and `tools/dev/mailpit.ps1`).
`TransactionalEmailApiTests` covers queued registration verification, queued reset + uniform
resend, and removal of the unsafe route. The local runtime check confirmed:
- registration queued a row and the hosted outbox processor delivered it to Mailpit (`sent`,
  `attempts=0`, no `last_error`); the captured message contained the
  `/verify-email?token=…` link (redacted here) in both text and HTML parts;
- a second row queued by one API process with delivery disabled (`pending`) was decrypted and
  delivered by a **new API process** pointed at the same shared key directory (`sent`,
  Mailpit total 2), proving the key ring survives process restarts.

No real external relay was contacted; production relay/SPF/DKIM/DMARC and multi-instance cloud
storage remain unverified. Do not read this document as proof that a production relay works.

## What the slice does

| Flow | Endpoint | Behaviour |
|---|---|---|
| Registration | `POST /api/v1/auth/register` | Creates the account, issues a single-use verification token, and enqueues a bilingual verification email. The response reports `verificationEmailQueued` (queued is **not** delivered). |
| Resend verification | `POST /api/v1/auth/email/resend` | Uniform: always `{ "status": "ok" }`; only queues when the account exists and is still unverified. |
| Verify | `POST /api/v1/auth/email/verify` | Consumes the single-use token. The link in the email targets the SPA `/verify-email?token=…`. |
| Forgot password | `POST /api/v1/auth/forgot-password` | Uniform: always `{ "status": "ok" }`; queues a reset email only when the account exists. |
| Reset | `POST /api/v1/auth/reset-password` | Consumes the single-use token and revokes sessions. |

The previous unauthenticated `POST /api/v1/auth/email/verify-token?userId=…` route was removed.
Development-only token routes remain behind `Identity:ExposeDevTokens` and are never mapped outside
Development.

## Architecture

- `IEmailOutbox` (`EfEmailOutbox`) persists a row in `identity.email_outbox` before the API returns.
  The rendered body is protected at rest with ASP.NET Core Data Protection; the raw token is never
  stored in plaintext and is never logged.
- `EmailOutboxProcessor` claims due rows with `FOR UPDATE SKIP LOCKED` plus a time lease, sends them
  through `IEmailSender`, and:
  - clears the protected body and marks `sent_at` on success;
  - applies exponential backoff on failure (attempt counter + `next_attempt_at`);
  - dead-letters after `Email:Delivery:MaxAttempts` and clears the body so tokens do not linger.
- `SmtpEmailSender` uses `System.Net.Mail` (no extra package). An empty `Email:Smtp:Host` returns
  `NotConfigured`: the row stays pending, no attempt is consumed, and nothing is reported as sent.
- `EmailOutboxHostedService` polls only when `Email:Delivery:Enabled=true` **and** an SMTP host is
  configured. Integration tests set `Email:Delivery:Enabled=false` and claim manually.
- Readiness check `identity-email` is Degraded when any row is dead-lettered or the oldest pending
  row is older than `Email:Health:PendingWarningAfter`.

## Configuration

| Key | Purpose | Local default |
|---|---|---|
| `Email:FromAddress` / `FromDisplayName` | Envelope sender | `no-reply@velora.local` / `VELORA` |
| `Email:PublicBaseUrl` | SPA origin used to build links | `http://localhost:5173` |
| `Email:Smtp:Host` | Relay host; empty = not configured | `localhost` in Development, `mailpit` in compose |
| `Email:Smtp:Port` | Relay port | `1025` |
| `Email:Smtp:UseStartTls` | STARTTLS | `false` for Mailpit |
| `Email:Smtp:UserName` / `Password` | Relay credentials | empty locally |
| `Email:Delivery:Enabled` | Background processor on/off | `true` |
| `Email:Delivery:MaxAttempts` | Attempts before dead-letter | `8` |
| `Email:Delivery:BaseRetryDelay` / `MaxRetryDelay` | Backoff bounds | `10s` / `10m` |
| `Email:Delivery:PollInterval` | Worker tick | `10s` |
| `Email:Delivery:LeaseDuration` | Claim lease | `2m` |
| `DataProtection:KeysPath` | Persistent directory for the Data Protection key ring shared by every API instance; empty = `<AppContext.BaseDirectory>/dp-keys` (dev only) | empty (`dev:up` sets `artifacts/dev/dp-keys`); `/var/velora/dp-keys` in compose; Terraform mounts the EFS access point there and injects the same path (`data_protection_keys_path`) |
| `DataProtection:ApplicationName` | Purpose discriminator for protected outbox/MFA payloads; must be identical on every instance that shares the database/key ring. Empty preserves the framework default (content root path) so existing local payloads stay readable | empty in native Development; `Velora` in compose; Terraform injects `data_protection_application_name` (default `Velora`) |

Production startup (`StartupConfigurationGuard`) fails fast when the SMTP host, sender address,
public HTTPS base URL, or port is missing/invalid, when the sender is a `.local`/localhost address,
when only one of username/password is set, when credentials are configured without STARTTLS, or
when `DataProtection:KeysPath` is missing/not absolute, or `DataProtection:ApplicationName` is
missing. **Key-ring/application-name migration:** changing `ApplicationName` or losing the key ring
makes previously protected payloads unreadable (pending outbox rows fail with
`email.payload_unreadable` and eventually dead-letter; enrolled MFA factors cannot be verified and
must be re-enrolled). Set `ApplicationName` explicitly in a fresh environment and never change it
after data exists.

## Metrics and alerts (added 2026-12-25)

- **Counters** on meter `Velora`: `velora.email.outbox.sent`,
  `velora.email.outbox.failed`, `velora.email.outbox.dead_lettered`, and
  `velora.email.outbox.not_configured` (unit `{message}`). `EmailOutboxProcessor` increments
  them at the matching delivery outcomes; an SMTP-not-configured claim leaves the row pending
  and increments only `not_configured`.
- **Observable gauges**: `velora.email.outbox.pending` (rows with `sent_at` and
  `dead_lettered_at` null), `velora.email.outbox.dead_lettered` (rows with `dead_lettered_at`
  set), and `velora.email.outbox.oldest_pending_age` (unit `s`, 0 when empty). They are updated
  from one consistent snapshot by `EmailOutboxHealthCheck` via
  `VeloraDiagnostics.SetEmailOutboxBacklog`; the same snapshot drives the `identity-email`
  readiness result.
- **Prometheus names** expected from the OTel collector exporter: `_total` suffix on counters,
  `_seconds` suffix on the age gauge (see the alert file header). Because the counter and the
  row-count gauge intentionally share the base name `velora.email.outbox.dead_lettered`, the
  first real scrape must confirm the exported names (`..._total` vs plain) and that the
  collector does not reject the same-family name; this is static/wired only until then.
- **Alerts**: group `velora-slo-email` in `infra/observability/alert-rules.yaml`:
  `VeloraEmailOutboxDeadLettered` (page; new dead letter in 5m or any current dead-lettered
  row), `VeloraEmailOutboxFailureRateHigh` (ticket; >0.1 failures/s for 10m, with a comment
  noting retries/backoff), `VeloraEmailOutboxNotConfigured` (ticket; any claimed row without a
  relay in 5m), and `VeloraEmailOutboxBacklogOld` (ticket; oldest pending >600s with pending
  rows >0 for 5m). The readiness check degrades at `Email:Health:PendingWarningAfter` (default
  300s); the ticket alert at 600s mirrors the outbox readiness gate.
- **Verified locally**: unit `EmailOutboxMetricsTests` (2 tests: instrument names/units and
  gauge snapshot), integration
  `TransactionalEmailApiTests.Processor_and_health_check_expose_email_outbox_metrics` (real
  PostgreSQL, `RecordingEmailSender`, processor counters and readiness-updated gauges), and
  `tools/security/check-runtime-wiring.mjs` plus the negative mutation test in
  `runtime-wiring.test.mjs`. The 2026-12-25 fresh-database local E2E run delivered 8 outbox
  rows to native Mailpit through the outbox path (`sent=8`, `pending=0`, `dead=0`; Mailpit
  total 10). Real Prometheus scrape/firing of these alerts remains unverified because
  Docker/WSL is unavailable on this host.

## Local development

### Native Windows (no Docker; verified 2026-12-23)

1. `pnpm mailpit:setup` downloads the pinned Mailpit v1.35.1 Windows x64 archive into
   `%TEMP%`, verifies it against the pinned SHA-256 digest (the release publishes no
   `checksums.txt`; the digest was computed from the downloaded asset once and pinned in the
   script), and extracts `mailpit.exe` to `F:\mailpit`.
2. `pnpm mailpit:start` (or `pnpm dev:up -- -WithMailpit`) starts Mailpit on
   `127.0.0.1:1025` (SMTP) and `http://127.0.0.1:8025` (web/API). Use `pnpm mailpit:status` /
   `pnpm mailpit:log` / `pnpm mailpit:stop` to manage it.
3. `pnpm dev:up` exports `DataProtection__KeysPath=artifacts\dev\dp-keys` (git-ignored) before
   starting the API, so outbox rows queued before a rebuild stay decryptable. Existing local data
   created with the old per-bin key directory can be migrated by copying
   `src\Host\Velora.Api\bin\<Configuration>\net10.0\dp-keys\key-*.xml` into
   `artifacts\dev\dp-keys` before starting the API (do not set `DataProtection:ApplicationName`
   locally on such a database, or old MFA/outbox payloads will no longer decrypt).
4. `dotnet run --project src/Host/Velora.Api` with `ASPNETCORE_ENVIRONMENT=Development`.
   `appsettings.Development.json` points the relay at `localhost:1025` for a host-run API;
   `compose.yaml` overrides `Email__Smtp__Host=mailpit` for the container network.
5. Verify delivery: register a user through the API/UI, then inspect
   `http://127.0.0.1:8025/api/v1/messages` (or the web UI) and `identity.email_outbox`
   (`sent_at` set, `last_error` empty). In this environment, the first check delivered in under
   one poll interval with `attempts=0`, and a restart check moved a row from `pending` to `sent`.
6. Registration still works with the dev token route for browser end-to-end tests even when the
   relay is down; the email row remains pending (honest, not dropped).

## Production checklist (not yet verified here)

- Relay settings come from Terraform variables; the SMTP password is **not** a Terraform variable.
  Terraform creates two Secrets Manager containers (`.../api/db-url` and `.../api/smtp-password`)
  and only references the password container from the task when `smtp_username` is non-empty.
  Populate the containers out-of-band (`aws secretsmanager put-secret-value`); never put the
  password in tfvars, git, or a plain `environment` entry. A password secret that is referenced
  but never populated stops the API task from starting, so populate it before enabling auth.
  See `infra/terraform/secrets.tf`, `docs/operations/runbooks/cloud-deploy.md` and
  `docs/security/secrets-management.md`.
- SPF, DKIM and DMARC configured for the sending domain; bounce/complaint handling agreed.
- `Email:PublicBaseUrl` is the public HTTPS origin; links must not point at localhost.
- Data Protection key ring: the code reads `DataProtection:KeysPath` (absolute, shared) and
  `DataProtection:ApplicationName`; `compose.yaml` mounts a named volume at `/var/velora/dp-keys`
  and sets the application name. Terraform (`infra/terraform/data_protection.tf`) provisions an
  encrypted EFS file system with a customer-managed KMS key, an access point pinned to UID/GID
  1654 with root `/dp-keys` (0700), NFS-only-from-ECS security group, TLS-only file system policy,
  automatic EFS backups and the API task volume mount (TLS + IAM authorization); it injects
  `DataProtection__KeysPath` and `DataProtection__ApplicationName` from the non-secret
  `data_protection_keys_path`/`data_protection_application_name` variables. **Still unverified on
  AWS:** apply has not run, so the real Fargate EFS mount (IAM auth/TLS), key file creation by
  UID 1654, decryption by a second API task and restore from an EFS/AWS Backup recovery point
  remain to be tested; keep staging at one API task until that verification passes. Never change
  `data_protection_application_name` or delete/disable the EFS/KMS key after encrypted rows exist.
  The production guard fails fast only when the two environment values are missing/invalid; the
  local compose volume is not cloud storage.
- Monitor the `identity-email` readiness check and the dead-letter index
  `ix_email_outbox_dead_lettered`; a dead-letter means a token-bearing message was dropped after the
  retry budget.
- Local SMTP delivery through portable Mailpit is verified (see status above). A real external
  relay, SPF/DKIM/DMARC, bounce/complaint handling, and manual rendering in Gmail/Outlook/Apple Mail
  remain unverified until a real relay/mailbox is available.
