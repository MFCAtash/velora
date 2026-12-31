#requires -Version 5.1
<#
.SYNOPSIS
    Resets a disposable PostgreSQL test database and reapplies VELORA migrations.
    NEVER run against production. Requires a database name containing "test".
.DESCRIPTION
    With -UseTemplate the script builds (or reuses) a per-instance template database with the
    current schema and seed, then clones it with CREATE DATABASE ... TEMPLATE for the target.
    Any source change under src/ invalidates the template marker so a stale schema is never
    reused. This keeps per-test resets fast without weakening isolation.
#>
[CmdletBinding()]
param(
    [string]$ConnectionString,
    [switch]$Seed,
    [switch]$Check,
    [switch]$CreateIfNotExists,
    [switch]$UseTemplate,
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

function With-Database([string]$cs, [string]$databaseName) {
    return [regex]::Replace(
        $cs,
        '(?i)((?:database|initial catalog|dbname)\s*=\s*)([^;]+)',
        [System.Text.RegularExpressions.MatchEvaluator]{
            param($match)
            $match.Groups[1].Value + $databaseName
        })
}

function Invoke-Psql([string]$databaseName, [string[]]$arguments) {
    $allArgs = @('-d', $databaseName) + $arguments
    & $psql.Source @allArgs
    if ($LASTEXITCODE -ne 0) { throw "psql failed (exit $LASTEXITCODE) on database $databaseName" }
}

function Reset-SchemaAndMigrate([string]$cs, [string]$databaseName, [bool]$seed) {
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
        Invoke-Psql $databaseName @('-v', 'ON_ERROR_STOP=1', '-f', $sqlFile)
    }
    finally { Remove-Item $sqlFile -Force -ErrorAction SilentlyContinue }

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

        Set-Item -Path "Env:$prefix" -Value $cs
        Set-Item -Path "Env:ConnectionStrings__$module" -Value $cs
        # Build in Release (no --no-build): a stale Release assembly silently omits new migrations
        # and produces a template schema that does not match the sources the signature hashed.
        & dotnet ef database update --configuration Release --project $project --startup-project $project
        if ($LASTEXITCODE -ne 0) { throw "migration $module failed (exit $LASTEXITCODE)" }
    }

    if ($seed) {
        $env:Velora__SeedOnly = 'true'
        $env:ASPNETCORE_ENVIRONMENT = 'Development'
        $env:VELORA_DB_URL = $cs
        $env:VELORA_DB = $cs
        $env:ConnectionStrings__Catalog = $cs
        $env:ConnectionStrings__Commerce = $cs
        $env:ConnectionStrings__Inventory = $cs
        $env:ConnectionStrings__Identity = $cs
        $env:ConnectionStrings__Platform = $cs
        $env:ConnectionStrings__Content = $cs
        $env:VELORA_CATALOG_CONNECTION = $cs
        $env:VELORA_COMMERCE_CONNECTION = $cs
        $env:VELORA_INVENTORY_CONNECTION = $cs
        $env:VELORA_IDENTITY_CONNECTION = $cs
        $env:VELORA_PLATFORM_CONNECTION = $cs
        $env:VELORA_CONTENT_CONNECTION = $cs
        & dotnet run --project src/Host/Velora.Api -c Release --no-launch-profile
        if ($LASTEXITCODE -ne 0) { throw "seed failed (exit $LASTEXITCODE)" }
        Remove-Item Env:\Velora__SeedOnly -ErrorAction SilentlyContinue
    }
}

function Get-SourceSignature {
    $files = Get-ChildItem -Path (Join-Path $RepoRoot 'src') -Recurse -Filter '*.cs' -File |
        Where-Object { $_.FullName -notmatch '\\(bin|obj)\\' } |
        Sort-Object FullName
    $scriptInfo = Get-Item -LiteralPath $PSCommandPath
    $lines = @("script|$($scriptInfo.Length)|$($scriptInfo.LastWriteTimeUtc.Ticks)")
    $lines += foreach ($file in $files) {
        $relative = $file.FullName.Substring($RepoRoot.Length).Replace('\', '/')
        "$relative|$($file.Length)|$($file.LastWriteTimeUtc.Ticks)"
    }
    $bytes = [Text.Encoding]::UTF8.GetBytes(($lines -join "`n"))
    $sha = [Security.Cryptography.SHA256]::Create()
    try { $hash = $sha.ComputeHash($bytes) } finally { $sha.Dispose() }
    return ([BitConverter]::ToString($hash) -replace '-', '').Substring(0, 16).ToLowerInvariant()
}

if ($UseTemplate) {
    $targetDb = $env:PGDATABASE
    $templateBase = [regex]::Replace($targetDb, '_[a-z0-9]+_[0-9a-f]{8}$', '')
    if ([string]::IsNullOrWhiteSpace($templateBase)) { $templateBase = $targetDb }
    $templateDb = $templateBase + '_tpl'
    if ($templateDb.Length -gt 63) { $templateDb = $templateDb.Substring(0, 59) + '_tpl' }
    if ($templateDb -notmatch '(?i)test') { $templateDb = 'velora_test_tpl' }
    if ($templateDb -match '(?i)prod|production|staging|live') { throw 'Refusing template database name.' }

    $signature = (Get-SourceSignature) + $(if ($Seed) { ':seed' } else { ':empty' })
    $templateLiteral = $templateDb.Replace("'", "''")

    # xUnit runs test classes in parallel; several resets can hit the same template at once.
    # Serialize template validation/build/clone across processes with a named mutex so only
    # one process drops/reseeds the template while the others wait and then reuse it.
    $mutexName = 'velora-test-template-' + ($templateDb -replace '[^A-Za-z0-9_.-]', '_')
    $mutex = New-Object System.Threading.Mutex($false, $mutexName)
    $lockTaken = $false
    try {
        $lockTaken = $mutex.WaitOne([TimeSpan]::FromMinutes(10))
        if (-not $lockTaken) { throw 'Timed out waiting for the test template lock.' }

        $exists = "$(& $psql.Source -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname = '$templateLiteral'")".Trim()
        $templateValid = $false
        if ($exists -eq '1') {
            $metaCheck = (& $psql.Source -d $templateDb -tAc "SELECT to_regclass('public.velora_test_template_meta')") 2>$null
            if ($LASTEXITCODE -eq 0 -and $metaCheck -and $metaCheck.Trim() -ne '') {
                $stored = (& $psql.Source -d $templateDb -tAc 'SELECT value FROM public.velora_test_template_meta WHERE id = 1') 2>$null
                if ($LASTEXITCODE -eq 0 -and $stored -and $stored.Trim() -eq $signature) { $templateValid = $true }
            }
        }

        if (-not $templateValid) {
            $quotedTemplate = '"' + $templateDb.Replace('"', '""') + '"'
            Invoke-Psql 'postgres' @('-v', 'ON_ERROR_STOP=1', '-c', "DROP DATABASE IF EXISTS $quotedTemplate WITH (FORCE);")
            Invoke-Psql 'postgres' @('-v', 'ON_ERROR_STOP=1', '-c', "CREATE DATABASE $quotedTemplate;")
            $templateCs = With-Database $ConnectionString $templateDb
            Reset-SchemaAndMigrate $templateCs $templateDb ([bool]$Seed)
            $signatureLiteral = $signature.Replace("'", "''")
            Invoke-Psql $templateDb @('-v', 'ON_ERROR_STOP=1', '-c',
                "CREATE TABLE public.velora_test_template_meta (id integer PRIMARY KEY, value text NOT NULL); INSERT INTO public.velora_test_template_meta (id, value) VALUES (1, '$signatureLiteral');")
        }

        $quotedTarget = '"' + $targetDb.Replace('"', '""') + '"'
        $quotedTemplate = '"' + $templateDb.Replace('"', '""') + '"'
        Invoke-Psql 'postgres' @('-v', 'ON_ERROR_STOP=1', '-c', "DROP DATABASE IF EXISTS $quotedTarget WITH (FORCE);")
        Invoke-Psql 'postgres' @('-v', 'ON_ERROR_STOP=1', '-c', "CREATE DATABASE $quotedTarget TEMPLATE $quotedTemplate;")
    }
    finally {
        if ($lockTaken) { $mutex.ReleaseMutex() }
        $mutex.Dispose()
    }

    Write-Host 'reset-test-db: OK' -ForegroundColor Green
    Write-Host "  database=$targetDb template=$templateDb signature=$signature"
    exit 0
}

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

Reset-SchemaAndMigrate $ConnectionString $env:PGDATABASE ([bool]$Seed)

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
