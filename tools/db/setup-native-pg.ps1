#requires -Version 5.1
<#
.SYNOPSIS
    Installs a portable PostgreSQL 17 for VELORA on Windows.
    No Docker. No WSL. No administrator rights. No Windows service.

.DESCRIPTION
    Downloads full official-compatible PostgreSQL 17 Windows x64 binaries
    (PostgreSQL 17.12, MSVC build, incl. psql / pg_dump / contrib extensions)
    from the verified `theseus-rs/postgresql-binaries` releases, verifies the
    published SHA-256 checksum, extracts them into <InstallDir>\pgsql,
    initializes a local cluster in -DataDir, starts it on 127.0.0.1, creates
    the development databases and enables required PostgreSQL extensions.

    All state lives inside -InstallDir / -DataDir, so removal is simply
    deleting those directories after `pg.ps1 stop`.

.PARAMETER InstallDir
    Where the PostgreSQL binaries and the server log live. Default: F:\pg

.PARAMETER DataDir
    Where the cluster data lives. Default: <InstallDir>\data

.PARAMETER Port
    TCP port bound to 127.0.0.1. Default: 5432

.PARAMETER SuperUser
    Initial superuser name. Default: velora (matches docker-compose defaults)

.PARAMETER SuperPassword
    Initial superuser password. Default: velora_dev (local development only)

.PARAMETER PostgresVersion
    PostgreSQL binaries version tag. Default: 17.12.0

.EXAMPLE
    powershell -NoProfile -ExecutionPolicy Bypass -File tools\db\setup-native-pg.ps1
#>
[CmdletBinding()]
param(
    [string]$InstallDir = 'F:\pg',
    [string]$DataDir,
    [int]$Port = 5432,
    [string]$SuperUser = 'velora',
    [string]$SuperPassword = 'velora_dev',
    [string]$PostgresVersion = '17.12.0',
    [switch]$Force,
    [switch]$SkipExtensions
)

$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

if (-not $DataDir) { $DataDir = Join-Path $InstallDir 'data' }

$BinDir   = Join-Path $InstallDir 'pgsql\bin'
$PgCtl    = Join-Path $BinDir 'pg_ctl.exe'
$InitDb   = Join-Path $BinDir 'initdb.exe'
$Psql     = Join-Path $BinDir 'psql.exe'
$Createdb = Join-Path $BinDir 'createdb.exe'

function Write-Step([string]$Message) {
    Write-Host "==> $Message" -ForegroundColor Cyan
}

# ------------------------------------------------------- download helpers
function Invoke-DownloadFile([string]$Url, [string]$OutFile) {
    $curl = Get-Command curl.exe -ErrorAction SilentlyContinue
    if ($curl) {
        & curl.exe -sSL -f --retry 8 --retry-all-errors --retry-delay 3 -o $OutFile $Url
        if ($LASTEXITCODE -ne 0) { throw "curl.exe download failed (exit $LASTEXITCODE): $Url" }
        return
    }

    $attempt = 0
    while ($true) {
        $client = New-Object System.Net.WebClient
        try { $client.DownloadFile($Url, $OutFile); return }
        catch {
            $attempt++
            if ($attempt -ge 5) { throw }
            $delay = [int][math]::Pow(2, $attempt)
            Write-Warning "Download attempt $attempt failed; retrying in ${delay}s. $($_.Exception.Message)"
            Start-Sleep -Seconds $delay
        }
        finally { $client.Dispose() }
    }
}

function Get-ActualSha256([string]$Path) {
    return (Get-FileHash -Path $Path -Algorithm SHA256).Hash.ToLowerInvariant()
}

function Install-PostgresBinaries {
    $assetBase = "https://github.com/theseus-rs/postgresql-binaries/releases/download/$PostgresVersion/postgresql-$PostgresVersion-x86_64-pc-windows-msvc"
    $zipUrl = "$assetBase.zip"
    $shaUrl = "$assetBase.zip.sha256"
    $zipPath = Join-Path $env:TEMP "postgresql-$PostgresVersion-x86_64-pc-windows-msvc.zip"

    Write-Step "Downloading PostgreSQL $PostgresVersion Windows x64 binaries"
    Write-Host "    $zipUrl"

    $verify = $true
    $expected = $null
    try {
        $shaResponse = Invoke-WebRequest -Uri $shaUrl -UseBasicParsing -TimeoutSec 30
        $shaText = if ($shaResponse.Content -is [byte[]]) {
            [Text.Encoding]::UTF8.GetString($shaResponse.Content)
        } else { [string]$shaResponse.Content }
        $expected = ($shaText -split '\s+')[0].Trim().ToLowerInvariant()
    }
    catch {
        Write-Warning "Checksum file not available; skipping SHA-256 verification."
        $verify = $false
    }

    if ($Force -and (Test-Path $zipPath)) { Remove-Item $zipPath -Force }

    if (-not (Test-Path $zipPath)) {
        Invoke-DownloadFile $zipUrl $zipPath
    }

    if ($verify -and $expected) {
        $actual = Get-ActualSha256 $zipPath
        if ($actual -ne $expected) {
            Write-Warning "Checksum mismatch; removing cached archive and retrying once."
            Remove-Item $zipPath -Force -ErrorAction SilentlyContinue
            Invoke-DownloadFile $zipUrl $zipPath
            $actual = Get-ActualSha256 $zipPath
            if ($actual -ne $expected) { throw "SHA256 mismatch. expected=$expected actual=$actual" }
        }
        Write-Host "SHA256 OK: $actual" -ForegroundColor Green
    }

    $extractDir = Join-Path $env:TEMP "velora-pg-extract"
    if (Test-Path $extractDir) { Remove-Item $extractDir -Recurse -Force -ErrorAction SilentlyContinue }
    New-Item -ItemType Directory -Force -Path $extractDir | Out-Null

    if (-not (Get-Command tar.exe -ErrorAction SilentlyContinue)) { throw "tar.exe not found." }
    & tar.exe -xf $zipPath -C $extractDir
    if ($LASTEXITCODE -ne 0) { throw "tar extraction failed with exit code $LASTEXITCODE" }

    # The archive contains one inner folder, e.g. postgresql-17.12.0-x86_64-pc-windows-msvc\
    $inner = Get-ChildItem -Path $extractDir -Directory | Select-Object -First 1
    $sourceRoot = if ($inner -and (Test-Path (Join-Path $inner.FullName 'bin\pg_ctl.exe'))) {
        $inner.FullName
    }
    elseif (Test-Path (Join-Path $extractDir 'bin\pg_ctl.exe')) {
        $extractDir
    }
    else { $null }

    if (-not $sourceRoot) { throw "bin\pg_ctl.exe not found in archive; layout changed." }

    $target = Join-Path $InstallDir 'pgsql'
    New-Item -ItemType Directory -Force -Path $target | Out-Null
    Copy-Item -Path (Join-Path $sourceRoot '*') -Destination $target -Recurse -Force
}

# ---------------------------------------------------------------- download
if ($Force -or -not (Test-Path $PgCtl)) {
    Install-PostgresBinaries
}
else {
    Write-Host "Using existing binaries: $InstallDir\pgsql" -ForegroundColor DarkGray
}

if (-not (Test-Path $PgCtl))   { throw "pg_ctl.exe not found at $PgCtl after installation" }
if (-not (Test-Path $Psql))    { throw "psql.exe not found at $Psql after installation" }
if (-not (Test-Path $Createdb)) { throw "createdb.exe not found at $Createdb after installation" }

# ---------------------------------------------------------------- initdb
$versionFile = Join-Path $DataDir 'PG_VERSION'
if ($Force -or -not (Test-Path $versionFile)) {
    Write-Step "Initializing cluster at $DataDir (user: $SuperUser, auth: scram-sha-256)"
    New-Item -ItemType Directory -Force -Path $DataDir | Out-Null

    $pwFile = Join-Path $env:TEMP "velora-pg-pw-$([guid]::NewGuid().ToString('N')).txt"
    try {
        [IO.File]::WriteAllText($pwFile, $SuperPassword, (New-Object System.Text.UTF8Encoding($false)))
        # Non-C locale is required for correct pg_trgm/unaccent behaviour (G1 item 6).
        # C.UTF-8 does not exist on Windows (libc rejects it and ICU rejects the name),
        # so the portable cluster uses ICU en-US collation/ctype with UTF8 encoding.
        & $InitDb -D $DataDir -U $SuperUser "--pwfile=$pwFile" -A scram-sha-256 -E UTF8 --locale-provider=icu --icu-locale=en-US --lc-collate=en-US --lc-ctype=en-US
        if ($LASTEXITCODE -ne 0) { throw "initdb failed with exit code $LASTEXITCODE" }
    }
    finally {
        Remove-Item -Path $pwFile -Force -ErrorAction SilentlyContinue
    }

    Add-Content -Path (Join-Path $DataDir 'postgresql.conf') -Value @"

# ---------------------------------------------------------------
# VELORA local development overrides (managed by setup-native-pg.ps1)
# ---------------------------------------------------------------
port = $Port
listen_addresses = '127.0.0.1'
"@
}

# ------------------------------------------------------------------ start
$running = $false
& $PgCtl -D $DataDir status *> $null
if ($LASTEXITCODE -eq 0) { $running = $true }

if (-not $running) {
    Write-Step "Starting PostgreSQL on 127.0.0.1:$Port"
    $log = Join-Path $InstallDir 'server.log'
    & $PgCtl -D $DataDir -l $log -w start
    if ($LASTEXITCODE -ne 0) {
        throw "pg_ctl start failed (exit $LASTEXITCODE). See $log"
    }
}
else {
    Write-Host "PostgreSQL is already running" -ForegroundColor Green
}

# ------------------------------------------------------------- databases
$env:PGPASSWORD = $SuperPassword
try {
    foreach ($db in @('velora', 'velora_test')) {
        $exists = & $Psql -h 127.0.0.1 -p $Port -U $SuperUser -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname = '$db'"
        if ($exists -ne '1') {
            Write-Step "Creating database $db"
            & $Createdb -h 127.0.0.1 -p $Port -U $SuperUser $db
            if ($LASTEXITCODE -ne 0) { throw "createdb $db failed with exit code $LASTEXITCODE" }
        }
    }

    if (-not $SkipExtensions) {
        Write-Step "Enabling extensions (pg_trgm, unaccent, citext, pgcrypto, pg_stat_statements)"
        & $Psql -h 127.0.0.1 -p $Port -U $SuperUser -d velora -v ON_ERROR_STOP=1 -c "CREATE EXTENSION IF NOT EXISTS pg_trgm; CREATE EXTENSION IF NOT EXISTS unaccent; CREATE EXTENSION IF NOT EXISTS citext; CREATE EXTENSION IF NOT EXISTS pgcrypto; CREATE EXTENSION IF NOT EXISTS pg_stat_statements;"
        if ($LASTEXITCODE -ne 0) { throw "extension creation failed with exit code $LASTEXITCODE" }
    }
}
finally {
    Remove-Item Env:\PGPASSWORD -ErrorAction SilentlyContinue
}

# ---------------------------------------------------------------- summary
$dbUrl     = "Host=127.0.0.1;Port=$Port;Database=velora;Username=$SuperUser;Password=$SuperPassword"
$testDbUrl = "Host=127.0.0.1;Port=$Port;Database=velora_test;Username=$SuperUser;Password=$SuperPassword"

Write-Host ""
Write-Host "PostgreSQL 17 is ready." -ForegroundColor Green
Write-Host "  Install : $InstallDir"
Write-Host "  Data    : $DataDir"
Write-Host "  Port    : $Port"
Write-Host "  User    : $SuperUser"
Write-Host "  Log     : $(Join-Path $InstallDir 'server.log')"
Write-Host ""
Write-Host "Set these in your shell (PowerShell):" -ForegroundColor Yellow
Write-Host "  `$env:VELORA_DB_URL = '$dbUrl'"
Write-Host "  `$env:VELORA_TEST_DB = '$testDbUrl'"
Write-Host "  `$env:PATH = '$BinDir;' + `$env:PATH"
Write-Host ""
Write-Host "Manage the server with:" -ForegroundColor Yellow
Write-Host "  powershell -NoProfile -ExecutionPolicy Bypass -File tools\db\pg.ps1 status"
Write-Host "  powershell -NoProfile -ExecutionPolicy Bypass -File tools\db\pg.ps1 stop"
Write-Host "  powershell -NoProfile -ExecutionPolicy Bypass -File tools\db\pg.ps1 start"
