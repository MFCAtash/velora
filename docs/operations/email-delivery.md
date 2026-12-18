# Transactional email delivery (Identity)

Status: **implemented; unit tests and the API-level integration tests pass. SMTP delivery itself is
not runtime-verified in this environment.** The local Mailpit container is defined in `compose.yaml`,
but the Docker daemon was unavailable on the development machine, and no real relay was contacted.
`TransactionalEmailApiTests` passed **3/3** against the local portable PostgreSQL
(`127.0.0.1:55432`, `velora_test`), covering queued registration verification, queued reset +
uniform resend, and removal of the unsafe route. Do not read this document as proof that a
production relay works.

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

Production startup (`StartupConfigurationGuard`) fails fast when the SMTP host, sender address,
public HTTPS base URL, or port is missing/invalid, when the sender is a `.local`/localhost address,
when only one of username/password is set, or when credentials are configured without STARTTLS.

## Local development

1. `docker compose up -d mailpit` (SMTP `localhost:1025`, UI <http://localhost:8025>).
2. `dotnet run --project src/Host/Velora.Api` with `ASPNETCORE_ENVIRONMENT=Development`.
   `appsettings.Development.json` points the relay at `localhost:1025` for a host-run API;
   `compose.yaml` overrides `Email__Smtp__Host=mailpit` for the container network.
3. Registration still works with the dev token route for browser end-to-end tests even when the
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
- Data Protection key ring: the current implementation persists keys under the application
  directory. Multi-instance ECS deployments **must** mount a shared key ring (or run a single API
  instance) before enabling email delivery, otherwise an instance cannot decrypt rows queued by
  another instance. This is an open production gap, not a solved item.
- Monitor the `identity-email` readiness check and the dead-letter index
  `ix_email_outbox_dead_lettered`; a dead-letter means a token-bearing message was dropped after the
  retry budget.
- Real SMTP delivery, Mailpit end-to-end, and bounce handling remain unverified until a relay is
  available.
