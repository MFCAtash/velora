<#
.SYNOPSIS
  VELORA migration job. NOT application startup.

.DESCRIPTION
  Applies EF migrations in the mandatory order Catalog -> Commerce -> Inventory -> Identity ->
  Platform -> Content, verifies the result against PostgreSQL, and only then writes
  artifacts/db-apply.json.

  Safety properties:
    * refuses a development password when ASPNETCORE_ENVIRONMENT is Production/Staging;
    * backs up first (unless -SkipBackup) and fails if the backup cannot be taken;
    * waits for PostgreSQL instead of racing compose startup;
    * stops at the first failing module and does not write the apply marker;
    * writes the marker only after check-migrations proves every schema/table/migration exists;
    * -DryRun prints the plan without touching the database.

.EXAMPLE
  ./tools/db/apply-migrations.ps1 -Seed
#>
[CmdletBinding()]
param(
    [string]$ConnectionString,
    [string]$BackupDir = 'artifacts/backups',
    [switch]$SkipBackup,
    [switch]$SkipBuild,
    [switch]$Seed,
    [switch]$DryRun,
    [int]$WaitSeconds = 90
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

$repo = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
Set-Location $repo

function Write-Step([string]$Message) {
    Write-Host "==> $Message" -ForegroundColor Cyan
}

function Invoke-Checked([string]$File, [string[]]$Arguments) {
    & $File @Arguments
    if ($LASTEXITCODE -ne 0) {
        throw "$File $($Arguments -join ' ') failed with exit code $LASTEXITCODE"
    }
}

# --- Resolve and validate the target -------------------------------------------------------
if ([string]::IsNullOrWhiteSpace($ConnectionString)) {
    if ($env:VELORA_DB_URL) { $ConnectionString = $env:VELORA_DB_URL }
    elseif ($env:VELORA_DB) { $ConnectionString = $env:VELORA_DB }
    else { $ConnectionString = 'Host=localhost;Port=5432;Database=velora;Username=velora;Password=velora_dev' }
}

if ($ConnectionString -notmatch '(?i)(host|server)\s*=' -or $ConnectionString -notmatch '(?i)database\s*=') {
    throw 'ConnectionString must contain Host/Server and Database.'
}

$environment = if ($env:ASPNETCORE_ENVIRONMENT) { $env:ASPNETCORE_ENVIRONMENT } else { $env:VELORA_ENV }
if ($environment -match '^(Production|Staging)$' -and $ConnectionString -match 'velora_dev') {
    throw "Refusing the development database password in $environment. Inject the real secret."
}

$masked = [regex]::Replace($ConnectionString, '(?i)(password|pwd)\s*=\s*[^;]*', '$1=***')
Write-Host "target: $masked"

$env:VELORA_DB_URL = $ConnectionString
$env:VELORA_DB = $ConnectionString
$env:ConnectionStrings__Catalog = $ConnectionString
$env:ConnectionStrings__Commerce = $ConnectionString
$env:ConnectionStrings__Inventory = $ConnectionString
$env:ConnectionStrings__Identity = $ConnectionString
$env:ConnectionStrings__Platform = $ConnectionString
$env:ConnectionStrings__Content = $ConnectionString
# Highest-precedence design-time variables: an explicit -ConnectionString must always win over
# anything already present in the operator's shell.
$env:VELORA_CATALOG_CONNECTION = $ConnectionString
$env:VELORA_COMMERCE_CONNECTION = $ConnectionString
$env:VELORA_INVENTORY_CONNECTION = $ConnectionString
$env:VELORA_IDENTITY_CONNECTION = $ConnectionString
$env:VELORA_PLATFORM_CONNECTION = $ConnectionString
$env:VELORA_CONTENT_CONNECTION = $ConnectionString

# --- Offline gate: SQL artifacts must match the EF migrations -------------------------------
Write-Step 'check SQL artifacts (offline)'
Invoke-Checked node @('tools/db/check-sql.mjs')
Invoke-Checked node @('tools/db/check-migration-safety.mjs')

$modules = @(
    @{ Name = 'Catalog'; Project = 'src/Modules/Catalog/Velora.Catalog.Infrastructure' },
    @{ Name = 'Commerce'; Project = 'src/Modules/Commerce/Velora.Commerce.Infrastructure' },
    @{ Name = 'Inventory'; Project = 'src/Modules/Inventory/Velora.Inventory.Infrastructure' },
    @{ Name = 'Identity'; Project = 'src/Modules/Identity/Velora.Identity.Infrastructure' },
    @{ Name = 'Platform'; Project = 'src/Modules/Platform/Velora.Platform.Infrastructure' },
    @{ Name = 'Content'; Project = 'src/Modules/Content/Velora.Content.Infrastructure' }
)

if ($DryRun) {
    Write-Step 'dry run - the following steps would run'
    Write-Host "  1. wait for PostgreSQL (up to ${WaitSeconds}s)"
    if (-not $SkipBackup) { Write-Host "  2. backup -> $BackupDir" }
    if (-not $SkipBuild) { Write-Host '  3. dotnet restore/build -c Release' }
    foreach ($module in $modules) { Write-Host "  4. dotnet ef database update ($($module.Name))" }
    Write-Host '  5. node tools/db/check-migrations.mjs'
    if ($Seed) {
        Write-Host '  6. seed reference data (Velora:SeedOnly) + verify --strict'
        Write-Host '  7. write artifacts/db-apply.json (--seed)'
    } else {
        Write-Host '  6. write artifacts/db-apply.json (structural verification only)'
    }
    Write-Host 'dry run: nothing was changed.'
    return
}

# --- Wait for the database ------------------------------------------------------------------
Write-Step "wait for PostgreSQL (up to ${WaitSeconds}s)"
Invoke-Checked node @('tools/db/wait.mjs', '--seconds', "$WaitSeconds")

# --- Backup ---------------------------------------------------------------------------------
if (-not $SkipBackup) {
    Write-Step "backup -> $BackupDir"
    New-Item -ItemType Directory -Force -Path $BackupDir | Out-Null
    Invoke-Checked node @('tools/db/backup.mjs', '--out', $BackupDir)
} else {
    Write-Warning 'Backup skipped (-SkipBackup). A restore drill cannot rely on this run.'
}

# --- Build ----------------------------------------------------------------------------------
if (-not $SkipBuild) {
    Write-Step 'dotnet restore/build (Release)'
    Invoke-Checked dotnet @('tool', 'restore')
    Invoke-Checked dotnet @('restore', 'Velora.slnx')
    Invoke-Checked dotnet @('build', 'Velora.slnx', '-c', 'Release', '--no-restore')
} else {
    Invoke-Checked dotnet @('tool', 'restore')
}

# --- Migrate, in the mandatory order --------------------------------------------------------
foreach ($module in $modules) {
    Write-Step "migrate $($module.Name)"
    Invoke-Checked dotnet @(
        'ef', 'database', 'update',
        '--no-build', '--configuration', 'Release',
        '--project', $module.Project,
        '--startup-project', $module.Project
    )
}

# --- Verify the schema before anything claims success ---------------------------------------
Write-Step 'verify schemas/tables/migration history'
Invoke-Checked node @('tools/db/check-migrations.mjs', '--json', '--out', 'artifacts/db-verify.json')

# --- Optional seed (reference data only; schema is not mutated) -----------------------------
if ($Seed) {
    Write-Step 'seed reference data (Velora:SeedOnly)'
    $previousEnvironment = $env:ASPNETCORE_ENVIRONMENT
    $env:ASPNETCORE_ENVIRONMENT = 'Development'
    $env:Velora__SeedOnly = 'true'
    try {
        Invoke-Checked dotnet @('run', '--project', 'src/Host/Velora.Api', '-c', 'Release', '--no-build', '--no-launch-profile')
    } finally {
        Remove-Item Env:Velora__SeedOnly -ErrorAction SilentlyContinue
        if ([string]::IsNullOrEmpty($previousEnvironment)) {
            Remove-Item Env:ASPNETCORE_ENVIRONMENT -ErrorAction SilentlyContinue
        } else {
            $env:ASPNETCORE_ENVIRONMENT = $previousEnvironment
        }
    }

    Write-Step 'verify seeded counts (strict)'
    Invoke-Checked node @('tools/db/verify.mjs', '--strict', '--out', 'artifacts/db-verify.json')
}

# --- Marker ---------------------------------------------------------------------------------
Write-Step 'write artifacts/db-apply.json (only if verification passed)'
$markerArguments = @('tools/db/write-db-apply.mjs', '--from', 'artifacts/db-verify.json')
if ($Seed) { $markerArguments += '--seed' }
Invoke-Checked node $markerArguments

Write-Step 'apply-migrations: OK'
Write-Host 'Next: run the API and ./tools/db/smoke.ps1, then keep artifacts/db-apply.json with the release.'
