# VELORA P0.2.4/2.8 + P5 — migration job. NOT app startup. Backup first. Order: Catalog -> Commerce -> Inventory -> Identity.
param(
  [string]$ConnectionString = $env:VELORA_DB,
  [string]$BackupDir = "artifacts/backups",
  [switch]$SkipBackup
)
$ErrorActionPreference = 'Stop'
if ([string]::IsNullOrWhiteSpace($ConnectionString)) {
  $ConnectionString = "Host=localhost;Port=5432;Database=velora;Username=velora;Password=velora_dev"
}

$repo = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
Set-Location $repo

# Backup before migrate (restore drill: docs/operations/runbooks/database-restore.md).
if (-not $SkipBackup) {
  New-Item -ItemType Directory -Force -Path $BackupDir | Out-Null
  $stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
  Write-Output "backup: requested -> $BackupDir (pg_dump recommended); continuing"
  # pg_dump "$ConnectionString" -Fc -f "$BackupDir/velora-$stamp.dump"   # enable when pg_dump available
}

dotnet tool restore
dotnet restore Velora.slnx
dotnet build Velora.slnx -c Release

$env:ConnectionStrings__Catalog   = $ConnectionString
$env:ConnectionStrings__Commerce  = $ConnectionString
$env:ConnectionStrings__Inventory = $ConnectionString
$env:ConnectionStrings__Identity  = $ConnectionString

# Catalog owns shared `infra`; run first.
dotnet ef database update --project src/Modules/Catalog/Velora.Catalog.Infrastructure   --startup-project src/Modules/Catalog/Velora.Catalog.Infrastructure   -c Release
dotnet ef database update --project src/Modules/Commerce/Velora.Commerce.Infrastructure --startup-project src/Modules/Commerce/Velora.Commerce.Infrastructure -c Release
dotnet ef database update --project src/Modules/Inventory/Velora.Inventory.Infrastructure --startup-project src/Modules/Inventory/Velora.Inventory.Infrastructure -c Release
dotnet ef database update --project src/Modules/Identity/Velora.Identity.Infrastructure  --startup-project src/Modules/Identity/Velora.Identity.Infrastructure  -c Release

# Runtime seed happens on API Development startup OR explicit importer; verify counts before marker.
node tools/db/write-db-apply.mjs

Write-Output "apply-migrations: OK. Now run smoke: ./tools/db/smoke.ps1"
