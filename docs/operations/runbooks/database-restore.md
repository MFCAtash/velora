# Runbook — Database Backup & Restore

## Targets (baseline, to be confirmed after cloud/region decision)
- **RPO ≤ 15 minutes** (continuous WAL archiving).
- **RTO ≤ 60 minutes** (restore latest base backup + WAL replay into a promoted instance).
- **Quarterly restore drill** on a scratch database; record evidence in this file.

## What exists today
- Logical backup tool: `tools/db/backup.mjs` (`pg_dump` custom format + SHA-256 sidecar + manifest;
  falls back to `docker compose exec -T db pg_dump` when `pg_dump` is not installed).
- Restore tool: `tools/db/restore.mjs` (checksum verify, refuses `prod` targets, requires `--yes`;
  same Docker fallback).
- Verification: `tools/db/verify.mjs` (schemas, required tables, EF migration history per schema,
  measured row counts; `--strict` also checks seeded counts).
- Migration job: `tools/db/apply-migrations.ps1` / `.sh` (see `migration-job.md`) — backup, wait,
  apply in order, verify, then write `artifacts/db-apply.json`.
- EF migrations create module schemas/tables; the base image `docker/initdb/00-verify-locale-and-extensions.sql`
  provisions extensions + schemas on a fresh volume.
- **Not implemented yet:** WAL archiving/PITR (pgBackRest or WAL-G), object storage lifecycle,
  automated scheduling, encryption-at-rest for backups. These belong to the hosting/IaC workstream.

## Logical backup
```powershell
$env:VELORA_DB_URL = 'Host=localhost;Port=5432;Database=velora;Username=velora;Password=velora_dev'
node tools/db/backup.mjs --out backups
# → backups/velora-<timestamp>.dump + .sha256 + .json (no credentials recorded)
```
Run inside the database container when `pg_dump` is not installed on the host:
```bash
docker compose exec -T db pg_dump --dbname "postgresql://velora:velora_dev@localhost/velora" \
  --format=custom --compress=9 --no-owner --no-privileges > velora.dump
```

## Restore drill (never into production)
```powershell
docker compose exec -T db createdb -U velora velora_restore_check
$env:VELORA_RESTORE_URL = 'Host=localhost;Port=5432;Database=velora_restore_check;Username=velora;Password=velora_dev'
node tools/db/restore.mjs --file backups/velora-<timestamp>.dump --yes
node tools/db/verify.mjs
```
Then run the integration suite against the restored database:
```powershell
$env:VELORA_TEST_DB = $env:VELORA_RESTORE_URL
dotnet test tests/Velora.IntegrationTests
```

## Planned PITR (design, not yet provisioned)
1. Base backup nightly: `pgbackrest --stanza=velora backup --type=full` (weekly) / `--type=incr` (daily).
2. `archive_command` streams WAL to object storage; `archive_timeout = 60s`.
3. Restore: provision a new instance, `pgbackrest restore --stanza=velora --type=time --target="<ts>"`,
   start PostgreSQL, run `verify.mjs` + integration smoke, then switch the connection string.
4. Keep the old instance read-only until the promotion is verified.
5. Enforce least privilege: the app role cannot `DROP`/`TRUNCATE`; backups use a separate role.

## Post-restore checks
- `/health/ready` is `Healthy` (DB + outbox).
- Outbox backlog age is below the SLO; no dead letters from the restored data.
- `SELECT count(*) FROM catalog.__ef_migrations_history;` matches the expected migration count.
- Smoke: list brands, open a vehicle detail page, create a draft (staging only).
