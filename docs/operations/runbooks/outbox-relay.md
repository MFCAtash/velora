# Runbook — Outbox Relay (ADR-017)

## چیست / What it is
Transactional outbox shared table `infra.outbox_messages`. Business writes and their integration
events commit in one database transaction; a background relay dispatches the events to handlers.

- Publisher: modules stage a **typed** `IntegrationEvent` contract in the same unit of work
  (`AddOutbox<TEvent>(...)` / `<Module>DbContext.OutboxMessages`); the row carries the event's
  `EventId`, `EventName` and JSON payload (web/camelCase defaults) plus `CorrelationId`/`CausationId`.
- Contracts: event records live in `Velora.Commerce.Contracts.Events` / `Velora.Inventory.Contracts.Events`;
  their `MessageType` constant is the stable wire name. Consumers inherit `TypedOutboxHandler<TEvent>`
  (`Velora.BuildingBlocks.Application`) and never compare magic strings (ADR-006 rule 5).
- Relay: `EfOutboxRelaySource<TContext>` claims rows with `FOR UPDATE SKIP LOCKED` + a lease.
  `OutboxRelayRunner` drains batches (a fresh DI scope per batch) and is shared by both relay modes.
- Scheduler: `Outbox:RelayMode` selects the in-process timer (`HostedService`, default) or the
  Hangfire recurring dispatcher (`Hangfire`, see below). Exactly one mode is registered;
  `Outbox:Enabled=false` disables both.
- Processor: `OutboxProcessor` dispatches, marks processed, retries with exponential backoff,
  dead-letters after `Outbox:MaxAttempts`.
- Consumer side: `IInboxStore` + `InboxConsumer` deduplicate by `(consumer, message_id)`.

## State machine
`pending → claimed (locked_until) → processed`  
`pending → claimed → failed (next_attempt_at) → … → dead_lettered_at`

A crashed worker leaves a lease behind; the row becomes claimable again when `locked_until` passes,
so delivery is **at-least-once**. Consumers must be idempotent (use `InboxConsumer`).

## Configuration (`Outbox` section)
| Key | Default | Meaning |
|---|---|---|
| `Enabled` | `true` | Register the background relay. Disable to run it as a dedicated worker or in tests (disables both relay modes). |
| `RelayMode` | `HostedService` | `HostedService` (in-process timer) or `Hangfire` (single recurring Hangfire dispatcher). Any other value fails startup. |
| `BatchSize` | `50` | Rows claimed per pass. |
| `MaxAttempts` | `10` | Attempts before dead-lettering. |
| `BaseRetryDelay` / `MaxRetryDelay` | `00:00:05` / `00:15:00` | Exponential backoff bounds. |
| `LeaseDuration` | `00:02:00` | How long a claim is held. Must exceed the slowest handler. |
| `PollInterval` | `00:00:05` | Delay between passes. |
| `Health:DegradedAfterSeconds` | `60` | Oldest pending message before readiness degrades. |
| `Health:UnhealthyAfterSeconds` | `600` | Oldest pending message before readiness fails. |
| `Health:UnhealthyDeadLetterCount` | `1` | Dead letters that fail readiness. |

## Hangfire adapter (`Outbox:RelayMode=Hangfire`)

Hangfire only **schedules the dispatcher**; outbox rows are never converted into one Hangfire
job per message. A single recurring job runs `OutboxRelayRunner`, which claims rows through the
same `EfOutboxRelaySource` (`FOR UPDATE SKIP LOCKED` + lease). Compose and the Terraform API task
set `Outbox__RelayMode=Hangfire`; `HostedService` remains the default for Development/tests and
for deployments that do not set the key.

| Key (`Outbox:Hangfire`) | Default | Meaning |
|---|---|---|
| `Cron` | `* * * * *` | Five-field cron expression (UTC; Hangfire has no seconds granularity). |
| `QueueName` | `outbox` | Dedicated queue polled only by the isolated outbox Hangfire server (`^[a-z0-9_-]+$`). |
| `SchemaName` | `hangfire` | PostgreSQL schema owned by Hangfire; tables are created on first start if missing (`^[A-Za-z_][A-Za-z0-9_]*$`). |
| `WorkerCount` | `1` | Workers for the outbox server (clamped to 1–20); one worker serialises dispatcher occurrences. |
| `MaxBatchesPerPass` | `100` | Maximum batches a single occurrence drains (clamped to 1–1000); prevents a huge backlog from occupying the worker indefinitely. |

- **Storage:** `Hangfire.PostgreSql` on the same database as `ConnectionStrings:Catalog` (or the
  Catalog connection string factory), schema `hangfire`. The storage callback reads the
  connection string lazily; schema preparation runs on first storage use. When the application
  role cannot create schemas, an operator can prepare the schema first and make the app role its
  owner (the app role can then create Hangfire's tables without `CREATE` on the database):
  ```bash
  psql "$VELORA_DB_URL" -v ON_ERROR_STOP=1 -v app_role=<app_role> \
    -f tools/db/prepare-hangfire-schema.sql
  ```
  Pass `-v schema_name=<name>` if `Outbox:Hangfire:SchemaName` is not the default `hangfire`.
  The script only creates/assigns the schema; Hangfire still creates and migrates its own tables
  at runtime.
- **Server:** `AddHangfireServer` with `Queues = [QueueName]` and `SchedulePollingInterval = 5s`.
  No Hangfire dashboard is mapped.
- **Recurring job:** id `outbox-dispatcher`, registered/updated on host start (idempotent across
  restarts and replicas) as `OutboxHangfireJob.ExecuteAsync` on `QueueName`. No per-message job
  is ever enqueued.
- **Failure handling:** the job method has `[AutomaticRetry(Attempts = 3)]` and re-checks
  `Outbox:Enabled` at execution. Row-level retries, leases and dead-lettering remain controlled
  by `Outbox:MaxAttempts` / `Outbox:Health` exactly as in timer mode.
- **Health:** `AspNetCore.HealthChecks.Hangfire` adds a `hangfire` check tagged `ready`/`hangfire`
  requiring at least one available Hangfire server (`MinimumAvailableServers = 1`). `/health/ready`
  therefore fails if the Hangfire server is not running; the `outbox` check still reports lag and
  dead letters.
- **Validation:** an unknown `RelayMode`, an unsafe queue/schema identifier, or a missing Catalog
  connection string (when Hangfire storage is resolved) fails fast instead of silently falling
  back to the timer.
- **Local verification:** unit tests (`OutboxHangfireTests`) and the PostgreSQL integration test
  `HangfireOutboxRelayTests` prove schema creation, the single recurring job row, draining of real
  outbox rows with no per-message jobs, and healthy readiness once a server heartbeat exists.
  A Development API host was also run locally with `Outbox__RelayMode=Hangfire` against native
  PostgreSQL: the schema and recurring row (`Queue=outbox`) were created, its execution finished
  `Succeeded`, and `/health/ready` reported healthy `hangfire`/`outbox` checks (overall `Degraded`
  only because of pre-existing email dead letters in that dev database). Docker compose runtime
  with the Hangfire adapter has **not** been executed in this environment.

## Signals
- Metrics (`Velora` meter): `velora.outbox.processed`, `velora.outbox.failed`,
  `velora.outbox.dead_lettered`, `velora.outbox.batch.duration`.
- Trace: `outbox.process_batch` activity with `outbox.claimed/processed/failed` tags.
- Health: `/health/ready` includes the `outbox` check (`pending`, `oldestSeconds`, `deadLetters`)
  and, in Hangfire mode, the `hangfire` check (available servers ≥ 1).
- Logs: one line per non-empty pass with counts only (no payloads, no PII). In Hangfire mode the
  dispatcher also logs the claimed total at the end of a non-empty occurrence and the recurring
  job registration on start.

## Triage
1. **Backlog grows / readiness degraded**
   - Check the relay is running (one `outbox relay: claimed=…` line every poll).
   - Check `SELECT count(*) FROM infra.outbox_messages WHERE processed_at IS NULL AND dead_lettered_at IS NULL;`
   - If a handler is slow, the lease may expire and cause duplicate dispatch — lower `BatchSize`
     or raise `LeaseDuration`; verify consumers use the inbox.
2. **Dead letters**
   ```sql
   SELECT id, module, type, attempts, last_error, occurred_at
   FROM infra.outbox_messages
   WHERE dead_lettered_at IS NOT NULL
   ORDER BY dead_lettered_at DESC
   LIMIT 50;
   ```
   Fix the root cause, then re-drive deliberately (audit who/why):
   ```sql
   UPDATE infra.outbox_messages
   SET dead_lettered_at = NULL, next_attempt_at = NULL, attempts = 0, last_error = NULL
   WHERE id = ANY(@ids);
   ```
3. **Duplicate side effects** — consumer is not deduplicating. Route it through `InboxConsumer`
   or add an idempotency key on the write.
4. **Hangfire mode — dispatcher not firing / readiness fails on `hangfire`**
   - Confirm `Outbox:RelayMode=Hangfire` and that `hangfire.server` has a live heartbeat:
     `SELECT count(*) FROM hangfire.server;` (`MinimumAvailableServers = 1`).
   - Confirm the recurring registration exists:
     `SELECT field, value FROM hangfire.hash WHERE key = 'recurring-job:outbox-dispatcher';`
     (cron, queue and timezone are stored here; the row is re-created on startup).
   - Check recent executions and failures:
     `SELECT jobid, state_name, created_at FROM hangfire.job ORDER BY created_at DESC LIMIT 20;`
     and inspect the `outbox-dispatcher` job in `hangfire.job`/`hangfire.state`; the dispatcher
     retries up to 3 times per occurrence via `[AutomaticRetry(Attempts = 3)]`.
   - If the queue is not being polled, verify `Outbox:Hangfire:QueueName` matches the server queue
     and that only the outbox Hangfire server consumes it (no other Hangfire server in the process
     polls other queues).
   - `hangfire` schema tables are created by `Hangfire.PostgreSql` on first start; if the DB user
     lacks `CREATE` on the database, prepare the schema with
     `tools/db/prepare-hangfire-schema.sql` (see the Hangfire adapter section) before starting
     the API.

## Events without an in-process consumer (by design)
`sales.purchase_request.created`, `sales.quotation.sent`, `sales.quotation.accepted` and
`sales.quotation.rejected` are published for future external consumers (email, CRM webhook).
No handler is registered on purpose: their in-module effects are already written in the same
transaction that publishes the event (`SalesService` appends the `CrmActivity` trail), so a
handler would only duplicate work.

`OutboxDispatcher` logs `No outbox handler for type …; marking processed.` at Information level
and acknowledges the row, so these events are neither retried nor dead-lettered. When a real
consumer appears, register a `TypedOutboxHandler<TEvent>` and run its side effects through
`InboxConsumer` (delivery is at-least-once).

## Known limits (honest)
- `AddDurableMessaging` is registered once per host (by the Catalog module), so one relay or one
  Hangfire server runs per API process. Claiming is atomic across replicas, so scaling out is safe;
  a dedicated worker deployment (API with `Outbox:Enabled=false` plus a worker host) is not set up yet.
- In Hangfire mode the scheduler and the outbox live in the same PostgreSQL database and the same
  process as the API; there is no separate worker service, dashboard, or explicit job retention
  policy, and the `hangfire` schema is not part of the EF migrations (created at runtime by
  Hangfire.PostgreSql, or prepared first with `tools/db/prepare-hangfire-schema.sql` for a
  least-privilege role).
- Docker compose runtime with the Hangfire adapter and cloud ECS apply have not been executed in
  this environment; only local unit and PostgreSQL integration tests verify the adapter.
- Dead-letter inspection is SQL-only; an admin endpoint/UI is a later Admin-phase item.
- No retention/archival job yet; add a scheduled purge for `processed_at < now() - 30 days`
  once volume justifies it (Hangfire's own job history also has no purge configured).
