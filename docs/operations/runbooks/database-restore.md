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
- **RDS automated backups / PITR (Terraform, not applied):** `infra/terraform/database.tf` sets
  `backup_retention_period = var.db_backup_retention_days` (validated 1–35 days, default 14;
  staged/prod should use ≥14), `storage_encrypted = true`, and
  `delete_automated_backups = false` only in `prod` so the PITR window survives stack deletion.
  `db_backup_retention_days` is an output. These are `fmt`/`validate`/static verified only; no
  AWS `plan/apply` or real restore drill has run.
- **RDS PITR restore planner/runner:** `tools/db/restore-pitr.mjs` builds (and with `--execute`,
  invokes) `aws rds restore-db-instance-to-point-in-time` into a **new** scratch identifier.
  It is dry-run by default, requires `--target` and either `--at <ISO-8601 with timezone>` or
  `--latest`, rejects future/out-of-retention timestamps, refuses prod-looking targets and
  duplicate/conflicting inputs, and never accepts or prints credentials. It has not been run
  against AWS (no account/credentials); only its command builder/guards are unit-tested.
- **Self-managed pgBackRest wrapper (template; not provisioned/executed):**
  `tools/db/pgbackrest.mjs` wraps `info`/`backup`/`restore` commands and prints them by default
  (`--execute` invokes the binary; restore also requires `--yes`).
  `infra/backup/pgbackrest.conf.example` is a credential-free S3 repository template
  (`repo1-type=s3`, `archive-async=y`, retention, `archive_timeout=60`). It applies only to
  self-managed PostgreSQL, not RDS.
- **Still not provisioned/verified:** a real PITR/WAL archive in AWS or a self-managed host,
  object-storage lifecycle/immutability for backup repositories, automated backup scheduling,
  cross-region/offsite copies, and a real timed restore drill against a promoted instance.
  These belong to the hosting/IaC workstream and require cloud access/approval.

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

## RDS point-in-time restore (AWS-managed PostgreSQL; not yet executed)
Prerequisites: an applied stack with automated backups enabled (retention ≥14 days recommended),
`aws` CLI credentials scoped to RDS describe/restore actions, and the VPC subnet/SG identifiers
for the isolated scratch instance. Never restore over the live instance.

```powershell
# 1) Inspect the planned restore (dry-run; no AWS call)
$env:VELORA_RDS_SOURCE = 'velora-staging-postgres'
node tools/db/restore-pitr.mjs --target velora-pitr-drill-20261223 `
  --at 2026-12-23T10:15:00Z --subnet-group <private-data-subnet-group> `
  --security-group <scratch-sg-id>

# 2) Execute the restore into a NEW scratch instance (requires configured AWS credentials)
node tools/db/restore-pitr.mjs --target velora-pitr-drill-20261223 `
  --at 2026-12-23T10:15:00Z --subnet-group <private-data-subnet-group> `
  --security-group <scratch-sg-id> --execute

# 3) Wait for status=available and note the scratch endpoint, then verify with a scratch URL
$env:VELORA_RESTORE_URL = 'Host=<scratch-endpoint>;Port=5432;Database=velora;Username=velora;Password=<from-secret>;SSL Mode=Require;Trust Server Certificate=false'
node tools/db/verify.mjs
```

Use `--latest` instead of `--at` to restore to the latest restorable time. The tool rejects
identifiers containing `prod`, validates the target time is timezone-aware, not in the future,
and within `--retention-days` (default 14), and prints the AWS command without secrets. After
verification, run the integration/smoke checks against the scratch instance and switch traffic
deliberately by updating the connection-string secret; keep the original instance intact until
promotion is confirmed. Record the drill timestamp, restore target, verification output, and
measured RTO here.

## Self-managed pgBackRest (template; not provisioned or executed)
1. Copy `infra/backup/pgbackrest.conf.example` outside the repo (e.g. `/etc/velora/pgbackrest.conf`),
   replace the bucket/region/`pg1-*` values, and supply S3 credentials through the IAM instance
   role / AWS SDK credential chain — never in the file or repo.
2. On the PostgreSQL host set `archive_mode = on`, `wal_level = replica`, `archive_timeout = 60`,
   and `archive_command = 'pgbackrest --config /etc/velora/pgbackrest.conf --stanza=velora archive-push %p'`.
3. Initialize and schedule: `stanza-create`, `check`, weekly full backup, daily incremental backup.
   For example `node tools/db/pgbackrest.mjs --action backup --type full` prints the command;
   add `--execute` to invoke `pgbackrest`.
4. Restore into a new PGDATA/host:
   `node tools/db/pgbackrest.mjs --action restore --target-time 2026-12-23T10:15:00Z --execute --yes`
   (restore is destructive to the target PGDATA and requires both flags). Start PostgreSQL on
   the restored data, run `verify.mjs` + integration smoke, then promote/switch the connection
   string deliberately.
5. Keep the old instance read-only until promotion is verified. Enforce least privilege: the app
   role cannot `DROP`/`TRUNCATE`; backups use a separate role and a dedicated bucket/prefix.

## Post-restore checks
- `/health/ready` is `Healthy` (DB + outbox; cart is `Healthy` when Redis is reachable and
  `Degraded` while the in-process fallback is active — do not promote during fallback).
- Outbox backlog age is below the SLO; no dead letters from the restored data.
- `SELECT count(*) FROM catalog.__ef_migrations_history;` matches the expected migration count.
- Smoke: list brands, open a vehicle detail page, create a draft (staging only).
