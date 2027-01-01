# Runbook — Migration job (apply + verify + marker)

## Why this exists

Migrations must never run from application startup in a deployed environment. The API and the
migration job are separate deploy steps:

1. the job applies the reviewed schema;
2. the job proves the schema is really there;
3. only then does it write `artifacts/db-apply.json`, which Commerce reads before it allows a
   listing to leave `Draft`.

Order is mandatory: **Catalog → Commerce → Inventory → Identity → Platform → Content**. Catalog
owns the shared `infra` schema (outbox/inbox), so it must run first. The same order is encoded in
`StartupPlan` (`src/Host/Velora.Api/Infrastructure/StartupPlan.cs`) and guarded by
`StartupPlanTests` (8 unit tests): `Velora__MigrateOnly=true` applies every module in that order,
while legacy `Velora__SeedOnly=true` only seeds Catalog/Commerce/Platform/Content without mutating
schema.

## Preconditions

- PostgreSQL 17 reachable from the machine running the job.
- Extensions provisioned (compose initdb or the platform's database template):
  `pg_trgm`, `unaccent`, `citext`, `pgcrypto`.
- `psql` on `PATH`, a portable PostgreSQL install (`.tools/pgsql/bin`, `F:\pg\pgsql\bin` on
  Windows, or `VELORA_PG_BIN`), **or** Docker with the `db` service in `docker-compose.yml`.
  The tooling auto-detects these locations and falls back to `docker compose exec -T db psql`.
- A real connection string in `VELORA_DB_URL` (never commit it).

## Commands

```powershell
# Windows PowerShell
$env:VELORA_DB_URL = 'Host=localhost;Port=5432;Database=velora;Username=velora;Password=velora_dev'
./tools/db/apply-migrations.ps1 -DryRun     # print the plan, touch nothing
./tools/db/apply-migrations.ps1 -Seed       # backup -> migrate -> verify -> seed -> verify -> marker
```

```bash
# Linux / CI
export VELORA_DB_URL='Host=localhost;Port=5432;Database=velora;Username=velora;Password=velora_dev'
./tools/db/apply-migrations.sh --dry-run
./tools/db/apply-migrations.sh --seed
```

| Flag | Meaning |
| --- | --- |
| `--seed` / `-Seed` | Run `Velora:SeedOnly` (reference data only, no schema change) and verify strict counts. |
| `--dry-run` / `-DryRun` | Print the plan after the offline SQL/EF check; no database access. |
| `--skip-backup` / `-SkipBackup` | Skip the backup. Prints a warning; never use for a real release. |
| `--skip-build` / `-SkipBuild` | Reuse an existing Release build. |
| `--wait N` / `-WaitSeconds N` | Seconds to wait for PostgreSQL (default 90). |

## What the job does, in order

1. Resolves the connection string and refuses the development password when
   `ASPNETCORE_ENVIRONMENT` is `Production`/`Staging`.
2. Runs `node tools/db/check-sql.mjs`: the committed `artifacts/sql/*.sql` must contain exactly
   the committed EF migrations, create the history table **inside the module schema**
   (`<schema>.__ef_migrations_history`), and create every required table.
2b. Runs `node tools/db/check-migration-safety.mjs` (Zero-Downtime gate): the `Up` body of every
   non-baselined migration must be additive (no `DropTable`/`DropColumn`/`Rename*`/`AlterColumn`/
   `DropIndex`, no `AddColumn(nullable: false)` without a default, no destructive raw SQL). Legacy
   migrations are grandfathered in `tools/db/migration-safety-baseline.json`; an intentional
   exception needs a reviewed `// migration-safety: allow <reason>` annotation. Contract steps
   (drop/rename/alter) belong in a later deploy after the previous app version is gone.
3. Waits for PostgreSQL (`node tools/db/wait.mjs`).
4. Backs up (`node tools/db/backup.mjs`): custom-format dump + SHA-256 sidecar + manifest.
5. Builds Release and runs `dotnet ef database update` for each module with the design-time
   factory that reads the same environment variables.
6. Runs `node tools/db/check-migrations.mjs`: all four schemas exist, every required table is
   readable, and each module has at least one applied migration. Writes `artifacts/db-verify.json`.
7. With `--seed`: starts the API with `Velora:SeedOnly=true` (seeds the reference data of
   Catalog + Commerce + Platform + Content, exits without binding a port), then runs
   `verify.mjs --strict` (29 vehicles, 105 vehicle media, 29 listings, 105 listing images — the
   counts committed in `data/seed` and `data/listings`).
8. Writes `artifacts/db-apply.json` **only if** step 6 (and step 7 when seeding) passed.

## The marker

`artifacts/db-apply.json` is read by `DatabaseApplyPolicy`. If it is missing or `applied` is not
`true`, publishing a listing returns `409`. The marker now records real evidence:

```json
{
  "applied": true,
  "appliedAt": "2026-01-01T00:00:00.000Z",
  "database": "velora",
  "gitSha": "…",
  "seed": true,
  "order": ["catalog", "commerce", "inventory", "identity"],
  "modules": {
    "catalog": { "schema": "catalog", "migrations": 16, "migrationIds": ["…"], "tables": { "vehicles": 29 } }
  },
  "counts": { "catalog.vehicles": 29, "commerce.listings": 29 }
}
```

`node tools/db/write-db-apply.mjs` refuses to write it when a module, schema, table or migration
is missing, and exits non-zero. A partial apply can therefore never unlock publishing.

## Failure handling

- The job stops at the first failing step and does **not** write the marker.
- Read the failing step's output; `artifacts/db-verify.json` is only produced after verification.
- Fix forward with a new reviewed migration. Do not hand-edit a schema that EF already recorded.
- If the schema is corrupted, restore the backup taken in step 4 into a scratch database, run
  `verify.mjs`, and only then decide whether to promote it (see `database-restore.md`).
- Never delete `artifacts/db-apply.json` to "unblock" a deploy. Investigate why verification failed.

## Rollback

1. Application rollback is a redeploy of the previous image; it does not undo a migration.
2. Schema rollback for an additive migration: `dotnet ef database update <PreviousMigration>` on a
   scratch copy first, then on the target during a maintenance window.
3. Contract migrations (dropped columns/tables) are not rolled back in place; restore the backup.
4. Keep the marker from the previous successful release so a rollback image still sees a valid
   apply record.

## Restore drill (quarterly)

```powershell
node tools/db/backup.mjs --out artifacts/backups
# create an empty scratch database, then:
$env:VELORA_RESTORE_URL = 'Host=localhost;Port=5432;Database=velora_restore_check;Username=velora;Password=velora_dev'
node tools/db/restore.mjs --file artifacts/backups/velora-<timestamp>.dump --yes
$env:VELORA_DB_URL = $env:VELORA_RESTORE_URL
node tools/db/verify.mjs --strict
```

`backup.mjs` / `restore.mjs` use `pg_dump`/`pg_restore` when installed and otherwise run them
inside the `db` container. The restore tool verifies the SHA-256 sidecar and refuses targets that
look like production.

## CI

- `.github/workflows/ci.yml` → job `migrations`: real PostgreSQL 17 service, offline tooling
  tests, `apply-migrations.sh --seed`, `verify.mjs --strict`, then a backup → restore into
  `velora_restore_check` → `verify.mjs --strict` drill. Uploads the marker as an artifact.
- `.github/workflows/cd.yml` → job `migrate` (legacy hook path): runs the same script against
  staging with `ASPNETCORE_ENVIRONMENT=Staging`, uploads `db-apply-staging`, and the deploy job runs
  only after this job succeeds. `migrate-production` runs the same job for production behind the
  `production` environment approval.

## P5 cloud path — ECS one-off migration task (static/unit-tested only)

For the real AWS deployment (`vars.DEPLOY_TARGET=ecs` in `cd.yml`), RDS is private
(`publicly_accessible = false`), so the GitHub-hosted runner cannot reach PostgreSQL directly:

- `infra/terraform/migrate.tf` defines a one-off task definition `<project>-<env>-migrate` (a task
  definition, **not** an ECS service and **not** app startup) using the same API image digest,
  private-subnet network configuration, secrets/env and EFS Data Protection key-ring mount as the
  API task. Its container runs `dotnet Velora.Api.dll` with `Velora__MigrateOnly=true`, which
  migrates all six modules in order Catalog → Commerce → Inventory → Identity → Platform → Content
  plus idempotent reference seeders, then exits without binding a port. Log group:
  `/ecs/<cluster>/migrate`; Terraform creates the definition only.
- `tools/deploy/ecs-migrate.mjs` copies the API service's `awsvpcConfiguration`, runs
  `aws ecs run-task` on that revision, waits up to 900s for the task to stop and fails unless the
  `migrate` container exited with code 0. It writes a JSON result artifact (e.g.
  `artifacts/ecs-migrate-staging.json` / `ecs-migrate-production.json`); `cd.yml` uploads
  `ecs-migrate-production` and (when present) staging results. No AWS SDK is used — only explicit
  `aws` CLI argument arrays.
- Wire-up in `cd.yml`: when `DEPLOY_TARGET=ecs`, the legacy `migrate` job steps are skipped;
  staging migration runs inside `deploy-staging` with the new API digest immediately before
  `ecs-deploy.mjs`; production migration runs in `migrate-production` (manual `production`
  environment approval) before `deploy-production`. If migration fails, deploy does not start;
  schema rollback is not automatic (forward-fix or restore per `database-restore.md`).
- **Evidence:** `tools/deploy/ecs-migrate.mjs` / `ecs-deploy.mjs` are covered by unit tests with
  an injected AWS CLI runner in `tools/quality/lib/deploy-ecs.test.mjs`; YAML/static checks pass.
  **Not verified:** `terraform apply`, real ECS task scheduling, RDS connectivity from the private
  subnets, IAM `iam:PassRole`/ECS permissions, EFS mount in the migrate task, CloudWatch logs, and
  exit-code/rollback behavior on AWS. The legacy `apply-migrations.sh`/`ps1` + `Velora:SeedOnly`
  path and its marker remain unchanged for local/CI/legacy hook deployments.

## Local environment limits (honest)

This repository was developed on a machine where Docker/WSL was unavailable. The offline checks
(`db:test`, `db:check-sql`, `apply-migrations --dry-run`) and the `StartupPlanTests` (8/8) were
executed there; the PostgreSQL runtime steps above, the ECS migrate task, and all real
Terraform/AWS/ECS execution were **not** executed locally and must be run by whoever has Docker or
a reachable database/AWS account. GitHub Actions is the first place the CI migration path runs
end-to-end.
