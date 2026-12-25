# Local PostgreSQL 17 on Windows (no Docker, no WSL)

VELORA requires a real PostgreSQL 17 instance. Docker and WSL are **not**
required. This runbook describes the supported local path:

- portable PostgreSQL 17 binaries (EnterpriseDB build) extracted into `F:\pg`
- a private cluster in `F:\pg\data` bound to `127.0.0.1`
- **no Windows service, no administrator rights, no PATH changes**
- the same PostgreSQL features used in CI and production
  (`xmin`, `jsonb`, `citext`, `pg_trgm`, `unaccent`, `pgcrypto`,
  `SECURITY DEFINER`, schema-qualified migrations)

> This is a **development-only** instance. The default password
> (`velora_dev`) must never be reused for staging or production.

---

## 1. Install the portable server

```powershell
Set-Location 'F:\ALL CODE 2026\CAR SHOPPING\velora'
powershell -NoProfile -ExecutionPolicy Bypass -File tools\db\setup-native-pg.ps1
```

What the script does:

1. downloads `postgresql-17.12-3-windows-x64-binaries.zip` from
   `get.enterprisedb.com` into `%TEMP%`
2. verifies the published SHA-256 checksum
3. extracts the `pgsql` folder into `F:\pg`
4. runs `initdb` into `F:\pg\data` with user `velora`, password `velora_dev`,
   `scram-sha-256` authentication, `UTF8` encoding
5. binds the server to `127.0.0.1:5432`
6. creates the `velora` and `velora_test` databases
7. enables `pg_trgm`, `unaccent`, `citext`, `pgcrypto`, `pg_stat_statements`
8. writes the server log to `F:\pg\server.log`

Overrides:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File tools\db\setup-native-pg.ps1 `
  -InstallDir 'D:\velora-pg' `
  -Port 55432 `
  -SuperUser velora `
  -SuperPassword velora_dev
```

Do **not** pass a production password. Parameters are local defaults only.

---

## 2. Manage the server

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File tools\db\pg.ps1 start
powershell -NoProfile -ExecutionPolicy Bypass -File tools\db\pg.ps1 status
powershell -NoProfile -ExecutionPolicy Bypass -File tools\db\pg.ps1 stop
powershell -NoProfile -ExecutionPolicy Bypass -File tools\db\pg.ps1 log
```

The server does not auto-start on boot. Start it before running migrations,
the API, integration tests, or the smoke check.

---

## 3. Point VELORA at it

```powershell
# If another service owns 5432, the portable cluster listens on 55432 (see Troubleshooting).
$env:VELORA_DB_URL   = 'Host=127.0.0.1;Port=55432;Database=velora;Username=velora;Password=velora_dev'
$env:VELORA_TEST_DB  = 'Host=127.0.0.1;Port=55432;Database=velora_test;Username=velora;Password=velora_dev'
$env:PATH            = 'F:\pg\pgsql\bin;' + $env:PATH
$env:ASPNETCORE_ENVIRONMENT = 'Development'
```

`tools/db/*.mjs` and the API read `VELORA_DB_URL`. Integration tests read
`VELORA_TEST_DB` and skip themselves when it is missing.

### One command

`tools/dev/up.ps1` does sections 2–3 for you (start the cluster, wait for it,
export `VELORA_DB_URL`/`VELORA_DB`/`VELORA_TEST_DB`, prepend `pgsql\bin` to
`PATH`, set `DataProtection__KeysPath=artifacts\dev\dp-keys`) and then runs
the API. The API applies migrations and seeds reference data automatically in
Development, retrying briefly while the cluster is still starting (`57P03`)
instead of crashing.

```powershell
pnpm dev:up                      # start DB + export variables + run API on 127.0.0.1:5080
pnpm dev:up -- -NoRun            # prepare the environment only
pnpm dev:up -- -WithMailpit      # also start the native Mailpit SMTP sink (see section 3b)
pnpm dev:up -- -ConnectionString 'Host=127.0.0.1;Port=55432;Database=velora;Username=velora;Password=velora_dev'
```

### Native Mailpit (email outbox verification, no Docker)

Mailpit is optional for the API to boot, but required to verify real SMTP
delivery from `identity.email_outbox`. The portable scripts download a pinned
release (`v1.35.1`), verify its pinned SHA-256 digest, and bind only to localhost:

```powershell
pnpm mailpit:setup               # download/extract to F:\mailpit (once)
pnpm mailpit:start               # SMTP 127.0.0.1:1025, web/API http://127.0.0.1:8025
pnpm mailpit:status
pnpm mailpit:stop
```

`appsettings.Development.json` already targets `localhost:1025` without
STARTTLS, and `Email:Delivery:Enabled` defaults to `true`. After registering a
user, check `http://127.0.0.1:8025/api/v1/messages` (or the web UI) and confirm
the outbox row has `sent_at` set and an empty `last_error`. The shared Data
Protection key directory `artifacts\dev\dp-keys` is git-ignored; keep it across
rebuilds so pending rows remain decryptable. See
[`../email-delivery.md`](../email-delivery.md) for the key-ring/application-name
migration caveats.

> Docker/Redis/MinIO are not required for this native path. Development
> defaults still use the in-process cart (`Cart:Provider=Memory`), local media
> (`Media:Provider=Local`) and the in-process outbox timer
> (`Outbox:RelayMode=HostedService`); the email outbox is the PostgreSQL-backed
> worker. Code adapters now exist for Redis carts (`Cart:Provider=Redis`, with
> degraded in-process fallback and `Cart:Health` readiness status),
> S3-compatible media (`Media:Provider=S3`) and the Hangfire outbox dispatcher
> (`Outbox:RelayMode=Hangfire`, PostgreSQL storage in the `hangfire` schema).
> The compose stack wires them to `cache`, `minio` and Hangfire, but that path is
> not exercised by the native runbook and its runtime is not verified on this
> host (no Docker/WSL). The Hangfire adapter itself is verified against the
> native PostgreSQL in `HangfireOutboxRelayTests` when `VELORA_TEST_DB` is set.

---

## 4. Apply migrations, seed, verify

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File tools\db\apply-migrations.ps1 -DryRun
node tools\db\backup.mjs
powershell -NoProfile -ExecutionPolicy Bypass -File tools\db\apply-migrations.ps1 -Seed
node tools\db\check-sql.mjs
node tools\db\check-migrations.mjs
```

Start the API in a second terminal:

```powershell
dotnet run --project src\Host\Velora.Api --urls http://localhost:5080
```

Then, back in the project terminal:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File tools\db\smoke.ps1 -RequireSeed
node tools\db\verify.mjs --strict
node tools\db\write-db-apply.mjs   # only after verify --strict passes
```

`artifacts/db-apply.json` is git-ignored evidence. It must never be written
by hand.

---

## 5. Integration tests

```powershell
$env:VELORA_TEST_DB = 'Host=127.0.0.1;Port=55432;Database=velora_test;Username=velora;Password=velora_dev'
dotnet test tests\Velora.IntegrationTests
```

Without `VELORA_TEST_DB` the suite reports skipped tests, not failures.

The suite is capped at two parallel test threads (`xunit.runner.json`,
`maxParallelThreads: 2`). A single local/portable PostgreSQL cannot absorb the
default unbounded parallelism: dozens of concurrent migration databases make
`reset-test-db` time out. Two threads keeps the suite green without slowing it
noticeably on CI.

`tools/db/reset-test-db.ps1` drops the `catalog`, `commerce`, `inventory`,
`identity`, `infra` and `hangfire` schemas before each `[DatabaseReset]` test
class. The `hangfire` schema is owned by `Hangfire.PostgreSql` (created on first
start of the Hangfire outbox adapter, not by EF migrations); dropping it keeps
the Hangfire integration test (`HangfireOutboxRelayTests`) reproducible.

To run the API locally with the Hangfire outbox adapter instead of the default
in-process timer, set `Outbox__RelayMode=Hangfire` (compose and the Terraform API
task already set it). On first startup Hangfire creates its tables in the
`hangfire` schema of the Catalog database; verify with
`select count(*) from hangfire.server` and
`select * from hangfire.hash where key = 'recurring-job:outbox-dispatcher'`.
If the application role must not create schemas, an operator can pre-create
`hangfire` and make the app role its owner with
`psql "$VELORA_DB_URL" -v ON_ERROR_STOP=1 -v app_role=<app_role> -f tools/db/prepare-hangfire-schema.sql`
(the script is idempotent; see `docs/operations/runbooks/outbox-relay.md`).
Without `Outbox__RelayMode` the legacy `HostedService` timer stays active.

---

## 6. Restore drill

```powershell
node tools\db\backup.mjs
node tools\db\restore.mjs
node tools\db\verify.mjs --strict
```

See `docs/operations/runbooks/database-restore.md` for the full procedure.

---

## 7. Reset the cluster (development only)

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File tools\db\pg.ps1 stop
Remove-Item 'F:\pg\data' -Recurse -Force
powershell -NoProfile -ExecutionPolicy Bypass -File tools\db\setup-native-pg.ps1
```

This destroys all local data. Never run it against a shared environment.

---

## 8. Troubleshooting

| Symptom | Check |
| --- | --- |
| `pg_ctl: no database directory specified` | `F:\pg\data\PG_VERSION` missing; rerun the setup script |
| port 5432 already in use | `Get-NetTCPConnection -LocalPort 5432`; rerun with `-Port 55432` |
| `could not bind IPv4 address "127.0.0.1": Permission denied` on start | Another server (e.g. the Windows `postgresql-*` service) already owns `0.0.0.0:5432`, and the portable cluster cannot be rebound without Administrator rights. Switch the **existing** cluster instead of reinstalling: set `port = 55432` (and keep `listen_addresses = '127.0.0.1'`) at the end of `F:\pg\data\postgresql.conf`, then `tools\db\pg.ps1 start`. Verify with `psql -h 127.0.0.1 -p 55432 -U velora -d velora_test -c 'select 1'`, and point `VELORA_TEST_DB` at port `55432`. Log: `F:\pg\server.log`. |
| `datcollate` is `C` | The cluster was initialized with the C locale. `C.UTF-8` does not exist on Windows (initdb rejects it for both libc and ICU providers — proven by experiment). The portable setup now initializes with ICU en-US (`--locale-provider=icu --icu-locale=en-US --lc-collate=en-US --lc-ctype=en-US`, UTF8). To rebuild an existing C-locale cluster: back up (`node tools/db/backup.mjs`), stop (`tools/db/pg.ps1 stop`), rename `F:\pg\data` aside, re-run `setup-native-pg.ps1 -Port 55432`, restore the dump into `velora`, then `apply-migrations.ps1` + `verify.mjs --strict`. Linux/CI keep `C.UTF-8` (Debian postgres image). |
| `psql: command not found` | prepend `F:\pg\pgsql\bin` to `PATH` (section 3) |
| checksum warning | archive download was interrupted; rerun with `-Force` |
| connection refused | `tools\db\pg.ps1 status` then `start` |
| authentication failed | `pg_hba.conf` uses `scram-sha-256`; use the configured password |
| extension missing | rerun the setup script without `-SkipExtensions` |
| `Email outbox ... failed` / `email.payload_unreadable` | Mailpit is not running (`pnpm mailpit:status`), or the pending row was encrypted with a key ring not present in `artifacts\dev\dp-keys`; copy the old `bin\<Configuration>\net10.0\dp-keys\key-*.xml` files or reset local dev data. Check `pnpm mailpit:log`. |
| Mailpit `readyz` connection refused right after `start` | the script waits up to 10s; check `pnpm mailpit:log` and that ports 1025/8025 are free |
| `DataProtection:KeysPath` startup error in production | set an absolute path on shared persistent storage (and the same `DataProtection:ApplicationName` on every instance); the local `artifacts\dev\dp-keys` path is Development-only |
| `/health/ready` fails on `hangfire` in Hangfire mode | the isolated Hangfire server heartbeat is missing (`select count(*) from hangfire.server` must be ≥ 1; `MinimumAvailableServers = 1`); check `Outbox__RelayMode=Hangfire` and startup logs for the `outbox-dispatcher` recurring job registration |
| `Outbox:RelayMode` startup error | only `HostedService` (default) and `Hangfire` are valid; invalid values or unsafe `Outbox:Hangfire:QueueName`/`SchemaName` fail fast by design |

---

## 9. Why this matches production

| Feature | Used by VELORA |
| --- | --- |
| `xmin` system column | optimistic concurrency in Commerce / Inventory |
| `jsonb` | RBAC roles, audit payloads |
| `citext` | case-insensitive slugs and emails |
| `pg_trgm`, `unaccent` | catalog search |
| `pgcrypto` | VIN / sensitive field encryption |
| `SECURITY DEFINER` functions | idempotent migration helpers |
| schema-qualified `__ef_migrations_history` | ordered migrations |

No Docker-specific behaviour is required by the application. The compose file
remains an alternative for CI and developers who prefer containers.
