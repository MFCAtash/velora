#!/usr/bin/env bash
# VELORA migration job. NOT application startup.
#
# Order: Catalog -> Commerce -> Inventory -> Identity -> Platform -> Content. Backs up, waits
# for PostgreSQL, verifies the schema, then writes artifacts/db-apply.json only if every module
# is present.
#
#   ./tools/db/apply-migrations.sh --seed
#   ./tools/db/apply-migrations.sh --dry-run
#   VELORA_DB_URL="Host=...;Database=...;Username=...;Password=..." ./tools/db/apply-migrations.sh
set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-artifacts/backups}"
WAIT_SECONDS="${WAIT_SECONDS:-90}"
SEED=0
DRY_RUN=0
SKIP_BACKUP=0
SKIP_BUILD=0

while [[ $# -gt 0 ]]; do
  case "$1" in
    --seed) SEED=1; shift ;;
    --dry-run) DRY_RUN=1; shift ;;
    --skip-backup) SKIP_BACKUP=1; shift ;;
    --skip-build) SKIP_BUILD=1; shift ;;
    --wait) WAIT_SECONDS="$2"; shift 2 ;;
    --out) BACKUP_DIR="$2"; shift 2 ;;
    *) echo "unknown argument: $1" >&2; exit 2 ;;
  esac
done

repo="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$repo"

step() { printf '\033[36m==> %s\033[0m\n' "$1"; }
checked() {
  if ! "$@"; then
    echo "FAILED: $*" >&2
    exit 1
  fi
}

CONNECTION="${VELORA_DB_URL:-${VELORA_DB:-Host=localhost;Port=5432;Database=velora;Username=velora;Password=velora_dev}}"

if ! grep -qiE '(host|server)[[:space:]]*=' <<<"$CONNECTION" || ! grep -qiE 'database[[:space:]]*=' <<<"$CONNECTION"; then
  echo "ConnectionString must contain Host/Server and Database." >&2
  exit 2
fi

environment="${ASPNETCORE_ENVIRONMENT:-${VELORA_ENV:-}}"
if [[ "$environment" =~ ^(Production|Staging)$ ]] && grep -q 'velora_dev' <<<"$CONNECTION"; then
  echo "Refusing the development database password in $environment. Inject the real secret." >&2
  exit 2
fi

echo "target: $(sed -E 's/(password|pwd)[[:space:]]*=[^;]*/\1=***/Ig' <<<"$CONNECTION")"

export VELORA_DB_URL="$CONNECTION"
export VELORA_DB="$CONNECTION"
export ConnectionStrings__Catalog="$CONNECTION"
export ConnectionStrings__Commerce="$CONNECTION"
export ConnectionStrings__Inventory="$CONNECTION"
export ConnectionStrings__Identity="$CONNECTION"
export ConnectionStrings__Platform="$CONNECTION"
export ConnectionStrings__Content="$CONNECTION"
# Highest-precedence design-time variables: the explicit target must win over the caller's shell.
export VELORA_CATALOG_CONNECTION="$CONNECTION"
export VELORA_COMMERCE_CONNECTION="$CONNECTION"
export VELORA_INVENTORY_CONNECTION="$CONNECTION"
export VELORA_IDENTITY_CONNECTION="$CONNECTION"
export VELORA_PLATFORM_CONNECTION="$CONNECTION"
export VELORA_CONTENT_CONNECTION="$CONNECTION"

step "check SQL artifacts (offline)"
checked node tools/db/check-sql.mjs
step "check Zero-Downtime migration safety (offline)"
checked node tools/db/check-migration-safety.mjs

if [[ "$DRY_RUN" -eq 1 ]]; then
  step "dry run — the following steps would run"
  echo "  1. wait for PostgreSQL (up to ${WAIT_SECONDS}s)"
  [[ "$SKIP_BACKUP" -eq 0 ]] && echo "  2. backup -> $BACKUP_DIR"
  [[ "$SKIP_BUILD" -eq 0 ]] && echo "  3. dotnet restore/build -c Release"
  echo "  4. dotnet ef database update (Catalog, Commerce, Inventory, Identity, Platform, Content)"
  echo "  5. node tools/db/check-migrations.mjs"
  if [[ "$SEED" -eq 1 ]]; then
    echo "  6. seed (Velora:SeedOnly) + verify --strict"
    echo "  7. write artifacts/db-apply.json (--seed)"
  else
    echo "  6. write artifacts/db-apply.json (structural verification only)"
  fi
  echo "dry run: nothing was changed."
  exit 0
fi

step "wait for PostgreSQL (up to ${WAIT_SECONDS}s)"
checked node tools/db/wait.mjs --seconds "$WAIT_SECONDS"

if [[ "$SKIP_BACKUP" -eq 0 ]]; then
  step "backup -> $BACKUP_DIR"
  mkdir -p "$BACKUP_DIR"
  checked node tools/db/backup.mjs --out "$BACKUP_DIR"
else
  echo "WARNING: backup skipped (--skip-backup)." >&2
fi

if [[ "$SKIP_BUILD" -eq 0 ]]; then
  step "dotnet restore/build (Release)"
  checked dotnet tool restore
  checked dotnet restore Velora.slnx
  checked dotnet build Velora.slnx -c Release --no-restore
else
  checked dotnet tool restore
fi

migrate() {
  local name="$1"
  local project="src/Modules/$name/Velora.$name.Infrastructure"
  step "migrate $name"
  checked dotnet ef database update --no-build --configuration Release --project "$project" --startup-project "$project"
}

migrate Catalog
migrate Commerce
migrate Inventory
migrate Identity
migrate Platform
migrate Content

step "verify schemas/tables/migration history"
checked node tools/db/check-migrations.mjs --json --out artifacts/db-verify.json

if [[ "$SEED" -eq 1 ]]; then
  step "seed reference data (Velora:SeedOnly)"
  previous_environment="${ASPNETCORE_ENVIRONMENT:-}"
  export ASPNETCORE_ENVIRONMENT=Development
  export Velora__SeedOnly=true
  set +e
  dotnet run --project src/Host/Velora.Api -c Release --no-build --no-launch-profile
  seed_status=$?
  set -e
  unset Velora__SeedOnly
  if [[ -n "$previous_environment" ]]; then
    export ASPNETCORE_ENVIRONMENT="$previous_environment"
  else
    unset ASPNETCORE_ENVIRONMENT
  fi
  [[ $seed_status -eq 0 ]] || { echo "seed failed with $seed_status" >&2; exit "$seed_status"; }

  step "verify seeded counts (strict)"
  checked node tools/db/verify.mjs --strict --out artifacts/db-verify.json
fi

step "write artifacts/db-apply.json (only if verification passed)"
if [[ "$SEED" -eq 1 ]]; then
  checked node tools/db/write-db-apply.mjs --from artifacts/db-verify.json --seed
else
  checked node tools/db/write-db-apply.mjs --from artifacts/db-verify.json
fi

step "apply-migrations: OK"
echo "Next: run the API and ./tools/db/smoke.ps1, then keep artifacts/db-apply.json with the release."
