# Runbook — Audit Log (ADR-019)

## What it is

One append-only table `infra.audit_events` holds both **security** events (`category = 'security'`)
and automatic **change** records (`category = 'change'`). It is written in the same transaction as
the change, never updated or deleted through the application, and every row is chained to the
previous one by SHA-256.

- Security events: `IAuditRecorder` → `EfAuditRecorder<TContext>` (Identity login/logout/lockout/
  role change).
- Change events: `AuditChangeInterceptor` on every module `SaveChanges` for aggregates marked
  `IAuditable` (Commerce orders/quotations/purchase-requests/listings/prices; Inventory stock/
  reservations). Only changed scalar properties are stored; sensitive properties are masked.
- Read: `GET /api/v1/audit/events` (Finance/Support/Admin + MFA), newest first.

## Schema (essential columns)

| Column | Notes |
|---|---|
| `id` | bigint identity; verification order. |
| `occurred_at` | UTC timestamp. |
| `category` | `security` or `change`. |
| `module` | owning module (`Identity`, `Catalog`, `Commerce`, `Inventory`). |
| `actor_user_id` / `actor_label` | who; label kept null for web requests (no PII). |
| `action` / `resource` / `resource_id` / `outcome` | what + result. |
| `correlation_id` / `ip_address` | request correlation (`X-Correlation-Id`) + client IP. |
| `changes` | jsonb array `{ property, before, after, masked }`; empty for security events. |
| `previous_hash` / `event_hash` | SHA-256 chain. |

## Useful queries

```sql
-- latest security events
SELECT occurred_at, module, action, outcome, actor_user_id, correlation_id
FROM infra.audit_events
WHERE category = 'security'
ORDER BY id DESC
LIMIT 50;

-- who changed a specific order
SELECT occurred_at, action, changes
FROM infra.audit_events
WHERE category = 'change' AND resource = 'Order' AND resource_id = @orderId
ORDER BY id;

-- one request, end to end
SELECT * FROM infra.audit_events WHERE correlation_id = @correlationId ORDER BY id;
```

Paging/API:
```
GET /api/v1/audit/events?category=security&from=2026-12-01T00:00:00Z&page=1&pageSize=50
```

## Verify the hash chain

The chain is valid when, for every row after the first, `previous_hash` equals the prior row's
`event_hash`, and each `event_hash` recomputes. A simple structural check (does not recompute the
hash but catches deletion/edits fast):

```sql
WITH ordered AS (
  SELECT id, previous_hash, event_hash,
         lag(event_hash) OVER (ORDER BY id) AS prior
  FROM infra.audit_events
)
SELECT id, previous_hash, prior
FROM ordered
WHERE prior IS NOT NULL AND previous_hash <> prior;
```

An empty result is the normal state. A non-empty result means a row was deleted or its fields
(including `changes`) were edited directly in the database — treat it as a security incident.

> Known limit: two concurrent writers can both read the same “latest hash” and create a fork.
> The chain is still append-only, but strict single-chain verification assumes one writer per
> moment. Serialising writers with `pg_advisory_xact_lock` is a tracked follow-up (ADR-019).

## Triage

1. **Expected event is missing**
   - Check the write path: security events are emitted at the endpoint/service; change events only
     for `IAuditable` aggregates. An unmarked aggregate is intentionally not audited.
   - Correlate with application logs via `correlation_id`.
2. **`masked = true` but you need the value**
   - Values for password/token/cipher/hash-type properties are deliberately withheld. The audit
     answers *whether* it changed, never *what* it became. Use the source system if policy allows.
   - Never add sensitive columns to `changes`.
3. **Nightly/noisy growth**
   - Change rows are per changed aggregate per `SaveChanges`. If volume is high, narrow the
     `IAuditable` set rather than dropping the audit.
   - Retention/partitioning (`pg_partman`) is a phase-7 item; do **not** delete rows manually.

## Operations rules

- No `UPDATE`/`DELETE` against `infra.audit_events` in normal operation. Migration `Down` for the
  retired `identity.audit_events` recreates an empty table only; restore from backup for data.
- The table is created by the **Catalog** migration (`AddSharedAuditEvents`); other modules map it
  with `excludeFromMigrations`. A schema change is a coordinated migration in Catalog.
- Read access requires `Velora.AuditLogRead` (Finance/Support/Admin + MFA). Do not widen it.