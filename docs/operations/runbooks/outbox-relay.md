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
| `Enabled` | `true` | Register the background relay. Disable to run it as a dedicated worker or in tests. |
| `BatchSize` | `50` | Rows claimed per pass. |
| `MaxAttempts` | `10` | Attempts before dead-lettering. |
| `BaseRetryDelay` / `MaxRetryDelay` | `00:00:05` / `00:15:00` | Exponential backoff bounds. |
| `LeaseDuration` | `00:02:00` | How long a claim is held. Must exceed the slowest handler. |
| `PollInterval` | `00:00:05` | Delay between passes. |
| `Health:DegradedAfterSeconds` | `60` | Oldest pending message before readiness degrades. |
| `Health:UnhealthyAfterSeconds` | `600` | Oldest pending message before readiness fails. |
| `Health:UnhealthyDeadLetterCount` | `1` | Dead letters that fail readiness. |

## Signals
- Metrics (`Velora` meter): `velora.outbox.processed`, `velora.outbox.failed`,
  `velora.outbox.dead_lettered`, `velora.outbox.batch.duration`.
- Trace: `outbox.process_batch` activity with `outbox.claimed/processed/failed` tags.
- Health: `/health/ready` includes the `outbox` check (`pending`, `oldestSeconds`, `deadLetters`).
- Logs: one line per non-empty pass with counts only (no payloads, no PII).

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
- One relay instance is registered per module registration; the table is shared and claiming is
  atomic, so this is safe but not yet a single dedicated worker deployment.
- Dead-letter inspection is SQL-only; an admin endpoint/UI is a later Admin-phase item.
- No retention/archival job yet; add a scheduled purge for `processed_at < now() - 30 days`
  once volume justifies it.
