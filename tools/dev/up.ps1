#requires -Version 5.1
<#
.SYNOPSIS
    One-command local development environment for VELORA (no Docker).

.DESCRIPTION
    Starts the portable PostgreSQL cluster, waits until it accepts connections, exports the
    shared connection variables for the current shell, and then runs the API — which applies
    migrations and seeds reference data automatically in Development.

    A single variable (VELORA_DB_URL) points every module at the same database, so there is
    nothing else to configure. An explicit ConnectionStrings__<Module> environment variable
    still wins over it.

.PARAMETER ConnectionString
    ADO.NET connection string. Defaults to VELORA_DB_URL / VELORA_DB from the environment,
    otherwise the supported no-Docker default 127.0.0.1:55432.

.PARAMETER InstallDir
    Portable PostgreSQL root (contains pgsql/ and data/). Default: F:\pg

.PARAMETER SkipStart
    Do not start the cluster (assume it is already running).

.PARAMETER WithMailpit
    Also start the portable Mailpit SMTP sink (requires tools\dev\setup-native-mailpit.ps1).
    The API's Development SMTP defaults already target localhost:1025.

.PARAMETER MailpitDir
    Portable Mailpit install directory. Default: F:\mailpit

.PARAMETER NoRun
    Prepare and export the environment, but do not run the API.

.PARAMETER Urls
    URL(s) the API binds. Default: http://127.0.0.1:5080

.EXAMPLE
    powershell -NoProfile -ExecutionPolicy Bypass -File tools\dev\up.ps1

.EXAMPLE
    powershell -NoProfile -ExecutionPolicy Bypass -File tools\dev\up.ps1 -NoRun
#>
[CmdletBinding()]
param(
    [string]$ConnectionString,
    [string]$InstallDir = 'F:\pg',
    [switch]$SkipStart,
    [switch]$WithMailpit,
    [string]$MailpitDir = 'F:\mailpit',
    [switch]$NoRun,
    [string]$Urls = 'http://127.0.0.1:5080'
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

$repo = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
Set-Location $repo

function Write-Step([string]$Message) {
    Write-Host "==> $Message" -ForegroundColor Cyan
}

function Mask([string]$Value) {
    return [regex]::Replace($Value, '(?i)(password|pwd)\s*=\s*[^;]*', '$1=***')
}

# --- 1. Resolve the shared connection string -----------------------------------------------
if ([string]::IsNullOrWhiteSpace($ConnectionString)) {
    if ($env:VELORA_DB_URL) { $ConnectionString = $env:VELORA_DB_URL }
    elseif ($env:VELORA_DB) { $ConnectionString = $env:VELORA_DB }
    else { $ConnectionString = 'Host=127.0.0.1;Port=55432;Database=velora;Username=velora;Password=velora_dev' }
}

if ($ConnectionString -notmatch '(?i)(host|server)\s*=' -or $ConnectionString -notmatch '(?i)database\s*=') {
    throw 'ConnectionString must contain Host/Server and Database.'
}

# --- 2. Start the portable cluster if needed ------------------------------------------------
if (-not $SkipStart) {
    $cluster = Join-Path $InstallDir 'data\PG_VERSION'
    if (Test-Path $cluster) {
        Write-Step "ensuring PostgreSQL is running ($InstallDir)"
        & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $repo 'tools\db\pg.ps1') -Action start -InstallDir $InstallDir
    }
    else {
        Write-Warning "No portable cluster at $InstallDir. Run tools\db\setup-native-pg.ps1 first, or pass -SkipStart."
    }
}

# --- 3. Export the shared variables for this shell and its children -------------------------
$env:VELORA_DB_URL = $ConnectionString
$env:VELORA_DB = $ConnectionString
$testConnectionString = $ConnectionString -replace '(?i)database\s*=\s*[^;]*', 'Database=velora_test'
if (-not $env:VELORA_TEST_DB) { $env:VELORA_TEST_DB = $testConnectionString }

$binDir = Join-Path $InstallDir 'pgsql\bin'
if (Test-Path $binDir) { $env:PATH = "$binDir;$env:PATH" }

# Keep the Data Protection key ring outside bin/ so encrypted outbox rows survive rebuilds.
if (-not $env:DataProtection__KeysPath) {
    $keyRing = Join-Path $repo 'artifacts\dev\dp-keys'
    New-Item -ItemType Directory -Path $keyRing -Force | Out-Null
    $env:DataProtection__KeysPath = $keyRing
}

# --- 4. Optionally start the local Mailpit SMTP sink ----------------------------------------
if ($WithMailpit) {
    Write-Step "ensuring Mailpit is running ($MailpitDir)"
    & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $repo 'tools\dev\mailpit.ps1') -Action start -InstallDir $MailpitDir
    if ($LASTEXITCODE -ne 0) { throw 'Mailpit did not start.' }
}

# --- 5. Wait until the database accepts connections -----------------------------------------
Write-Step 'waiting for PostgreSQL'
& node 'tools/db/wait.mjs' '--seconds' '60'
if ($LASTEXITCODE -ne 0) { throw 'PostgreSQL did not become reachable within 60s.' }

Write-Host ''
Write-Host 'Local environment ready:' -ForegroundColor Green
Write-Host "  VELORA_DB_URL  = $(Mask $ConnectionString)"
Write-Host "  VELORA_TEST_DB = $(Mask $testConnectionString)"
Write-Host "  DP keys path   = $env:DataProtection__KeysPath"
if ($WithMailpit) { Write-Host '  Mailpit UI/API = http://127.0.0.1:8025' }
Write-Host ''

if ($NoRun) {
    Write-Host 'Next:'
    Write-Host "  dotnet run --project src/Host/Velora.Api --urls $Urls"
    return
}

# --- 6. Run the API (Development applies migrations + seed, with startup retry) --------------
Write-Step "starting the API on $Urls"
& dotnet run --project src/Host/Velora.Api --urls $Urls
