#requires -Version 5.1
<#
.SYNOPSIS
    Resets a disposable PostgreSQL test database and reapplies VELORA migrations.
    NEVER run against production. Requires a database name containing "test".
#>
[CmdletBinding()]
param(
    [string]$ConnectionString,
    [switch]$Seed,
    [switch]$Check,
    [switch]$CreateIfNotExists,
    [string]$RepoRoot
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

if ([string]::IsNullOrWhiteSpace($ConnectionString)) {
    if ($env:VELORA_TEST_DB) { $ConnectionString = $env:VELORA_TEST_DB }
    elseif ($env:VELORA_TEST_CONNECTION) { $ConnectionString = $env:VELORA_TEST_CONNECTION }
    else { throw 'Set VELORA_TEST_DB or pass -ConnectionString for a disposable *_test database.' }
}

if ($ConnectionString -match '(?i)prod|production|staging|live') { throw 'Refusing reset: target looks like production/staging.' }
if ($ConnectionString -notmatch '(?i)(^|;)\s*(database|initial catalog|dbname)\s*=\s*[^;]*test[^;]*') {
    throw 'Refusing reset: database name must contain test.'
}

if (-not $RepoRoot) {
    $RepoRoot = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
}
Set-Location $RepoRoot

# ---------------- PG connection for psql ----------------
$parts = @{}
foreach ($part in $ConnectionString.Split(';')) {
    if ([string]::IsNullOrWhiteSpace($part)) { continue }
    $index = $part.IndexOf('=')
    if ($index -le 0) { continue }
    $key = $part.Substring(0, $index).Trim().ToLowerInvariant()
    $value = $part.Substring($index + 1).Trim()
    $parts[$key] = $value
}

function Pick([string[]]$Aliases, [string]$Fallback = $null) {
    foreach ($alias in $Aliases) { if ($parts.ContainsKey($alias) -and $parts[$alias]) { return $parts[$alias] } }
    return $Fallback
}

$env:PGHOST = Pick @('host','server','data source','datasource') '127.0.0.1'
$env:PGPORT = Pick @('port') '5432'
$env:PGDATABASE = Pick @('database','initial catalog','dbname') 'velora_test'
$env:PGUSER = Pick @('username','user id','userid','user','uid') 'velora'
$env:PGPASSWORD = Pick @('password','pwd') ''
if ($env:PGDATABASE -notmatch '(?i)test') { throw 'Refusing reset: resolved database name does not contain test.' }

$psql = Get-Command psql -ErrorAction SilentlyContinue
if (-not $psql) {
    $candidate = Join-Path $RepoRoot '.tools\pgsql\bin\psql.exe'
    if (Test-Path $candidate) { $psql = Get-Command $candidate } 
}
if (-not $psql) {
    $candidate = 'F:\pg\pgsql\bin\psql.exe'
    if (Test-Path $candidate) { $psql = Get-Command $candidate }
}
if (-not $psql) { throw 'psql not found in PATH or F:\pg\pgsql\bin.' }

$psqlBin = Split-Path -Parent $psql.Source
if (-not [string]::IsNullOrWhiteSpace($psqlBin)) { $env:PATH = "$psqlBin$([IO.Path]::PathSeparator)$env:PATH" }
$env:VELORA_DB_RUNNER = 'psql'

# ---------------- per-test-class database ----------------
if ($CreateIfNotExists) {
    $dbName = $env:PGDATABASE
    if ($dbName -notmatch '(?i)test') { throw 'Refusing CREATE DATABASE for a non-test database.' }
    $dbNameLiteral = $dbName.Replace("'", "''")
    $exists = & $psql.Source -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname = '$dbNameLiteral'"
    if ($LASTEXITCODE -ne 0) { throw "psql CREATE DATABASE check failed (exit $LASTEXITCODE)" }
    if ($exists -ne '1') {
        $quotedName = '"' + $dbName.Replace('"', '""') + '"'
        & $psql.Source -d postgres -v ON_ERROR_STOP=1 -c "CREATE DATABASE $quotedName;"
        if ($LASTEXITCODE -ne 0) { throw "CREATE DATABASE $dbName failed (exit $LASTEXITCODE)" }
    }
}

# ---------------- reset + extensions ----------------
$sql = @'
DROP SCHEMA IF EXISTS catalog CASCADE;
DROP SCHEMA IF EXISTS commerce CASCADE;
DROP SCHEMA IF EXISTS inventory CASCADE;
DROP SCHEMA IF EXISTS identity CASCADE;
DROP SCHEMA IF EXISTS platform CASCADE;
DROP SCHEMA IF EXISTS content CASCADE;
DROP SCHEMA IF EXISTS infra CASCADE;
DROP SCHEMA IF EXISTS hangfire CASCADE;
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS unaccent;
CREATE EXTENSION IF NOT EXISTS citext;
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS pg_stat_statements;
'@

$tempDir = if ($env:TEMP) { $env:TEMP } elseif ($env:TMPDIR) { $env:TMPDIR } else { '/tmp' }
$sqlFile = Join-Path $tempDir "velora-test-reset-$([guid]::NewGuid().ToString('N')).sql"
try {
    [IO.File]::WriteAllText($sqlFile, $sql, (New-Object Text.UTF8Encoding($false)))
    & $psql.Source -v ON_ERROR_STOP=1 -f $sqlFile
    if ($LASTEXITCODE -ne 0) { throw "psql reset failed (exit $LASTEXITCODE)" }
}
finally { Remove-Item $sqlFile -Force -ErrorAction SilentlyContinue }

# ---------------- ordered migration ----------------
foreach ($module in @('Catalog', 'Commerce', 'Inventory', 'Identity', 'Platform', 'Content')) {
    $project = "src/Modules/$module/Velora.$module.Infrastructure"
    $prefix = switch ($module) {
        'Catalog' { 'VELORA_CATALOG_CONNECTION' }
        'Commerce' { 'VELORA_COMMERCE_CONNECTION' }
        'Inventory' { 'VELORA_INVENTORY_CONNECTION' }
        'Identity' { 'VELORA_IDENTITY_CONNECTION' }
        'Platform' { 'VELORA_PLATFORM_CONNECTION' }
        'Content' { 'VELORA_CONTENT_CONNECTION' }
    }

    Set-Item -Path "Env:$prefix" -Value $ConnectionString
    Set-Item -Path "Env:ConnectionStrings__$module" -Value $ConnectionString
    & dotnet ef database update --no-build --configuration Release --project $project --startup-project $project
    if ($LASTEXITCODE -ne 0) { throw "migration $module failed (exit $LASTEXITCODE)" }
}

if ($Seed) {
    $env:Velora__SeedOnly = 'true'
    $env:ASPNETCORE_ENVIRONMENT = 'Development'
    $env:VELORA_DB_URL = $ConnectionString
    $env:VELORA_DB = $ConnectionString
    $env:ConnectionStrings__Catalog = $ConnectionString
    $env:ConnectionStrings__Commerce = $ConnectionString
    $env:ConnectionStrings__Inventory = $ConnectionString
    $env:ConnectionStrings__Identity = $ConnectionString
    $env:ConnectionStrings__Platform = $ConnectionString
    $env:ConnectionStrings__Content = $ConnectionString
    $env:VELORA_CATALOG_CONNECTION = $ConnectionString
    $env:VELORA_COMMERCE_CONNECTION = $ConnectionString
    $env:VELORA_INVENTORY_CONNECTION = $ConnectionString
    $env:VELORA_IDENTITY_CONNECTION = $ConnectionString
    $env:VELORA_PLATFORM_CONNECTION = $ConnectionString
    $env:VELORA_CONTENT_CONNECTION = $ConnectionString
    & dotnet run --project src/Host/Velora.Api -c Release --no-build --no-launch-profile
    if ($LASTEXITCODE -ne 0) { throw "seed failed (exit $LASTEXITCODE)" }
    Remove-Item Env:\Velora__SeedOnly -ErrorAction SilentlyContinue
}

if ($Check) {
    $env:VELORA_DB_URL = $ConnectionString
    $env:VELORA_DB = $ConnectionString
    & node tools/db/check-sql.mjs
    if ($LASTEXITCODE -ne 0) { throw 'check-sql failed' }
    & node tools/db/check-migrations.mjs
    if ($LASTEXITCODE -ne 0) { throw 'check-migrations failed' }
}

Write-Host 'reset-test-db: OK' -ForegroundColor Green
Write-Host "  database=$($env:PGDATABASE)" 
Write-Host '  order=Catalog,Commerce,Inventory,Identity,Platform,Content'
if ($Seed) { Write-Host '  seed=true' }

exit 0
