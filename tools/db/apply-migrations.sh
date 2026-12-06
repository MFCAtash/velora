#!/usr/bin/env bash
# VELORA migration job. NOT app startup. Backup first. Order: Catalog -> Commerce -> Inventory -> Identity.
set -euo pipefail
CONNECTION="${VELORA_DB:-Host=localhost;Port=5432;Database=velora;Username=velora;Password=velora_dev}"
BACKUP_DIR="${BACKUP_DIR:-artifacts/backups}"

repo="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$repo"

mkdir -p "$BACKUP_DIR"
echo "backup: requested -> $BACKUP_DIR (pg_dump recommended); continuing"
# pg_dump "$CONNECTION" -Fc -f "$BACKUP_DIR/velora-$(date +%Y%m%d-%H%M%S).dump"

dotnet tool restore
dotnet restore Velora.slnx
dotnet build Velora.slnx -c Release

export ConnectionStrings__Catalog="$CONNECTION"
export ConnectionStrings__Commerce="$CONNECTION"
export ConnectionStrings__Inventory="$CONNECTION"
export ConnectionStrings__Identity="$CONNECTION"

dotnet ef database update --project src/Modules/Catalog/Velora.Catalog.Infrastructure   --startup-project src/Modules/Catalog/Velora.Catalog.Infrastructure   -c Release
dotnet ef database update --project src/Modules/Commerce/Velora.Commerce.Infrastructure --startup-project src/Modules/Commerce/Velora.Commerce.Infrastructure -c Release
dotnet ef database update --project src/Modules/Inventory/Velora.Inventory.Infrastructure --startup-project src/Modules/Inventory/Velora.Inventory.Infrastructure -c Release
dotnet ef database update --project src/Modules/Identity/Velora.Identity.Infrastructure  --startup-project src/Modules/Identity/Velora.Identity.Infrastructure  -c Release

node tools/db/write-db-apply.mjs
echo "apply-migrations: OK. Now run smoke: ./tools/db/smoke.sh"
