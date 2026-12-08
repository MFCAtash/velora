#requires -Version 5.1
<#
.SYNOPSIS
    Start / stop / status / restart the portable PostgreSQL used by VELORA.

.DESCRIPTION
    Companion to setup-native-pg.ps1. No Docker, no WSL, no Windows service.
    The cluster must already have been initialized by setup-native-pg.ps1.

.EXAMPLE
    powershell -NoProfile -ExecutionPolicy Bypass -File tools\db\pg.ps1 status
#>
[CmdletBinding()]
param(
    [ValidateSet('start', 'stop', 'restart', 'status', 'log')]
    [string]$Action = 'status',
    [string]$InstallDir = 'F:\pg',
    [string]$DataDir
)

$ErrorActionPreference = 'Stop'
if (-not $DataDir) { $DataDir = Join-Path $InstallDir 'data' }

$PgCtl = Join-Path $InstallDir 'pgsql\bin\pg_ctl.exe'
if (-not (Test-Path $PgCtl)) {
    throw "pg_ctl.exe not found at $PgCtl. Run tools\db\setup-native-pg.ps1 first."
}

if (-not (Test-Path (Join-Path $DataDir 'PG_VERSION'))) {
    throw "No PostgreSQL cluster found at $DataDir. Run tools\db\setup-native-pg.ps1 first."
}

$log = Join-Path $InstallDir 'server.log'

switch ($Action) {
    'start' {
        & $PgCtl -D $DataDir status *> $null
        if ($LASTEXITCODE -eq 0) {
            Write-Host "PostgreSQL is already running." -ForegroundColor Green
            break
        }
        & $PgCtl -D $DataDir -l $log -w start
        if ($LASTEXITCODE -ne 0) { throw "pg_ctl start failed (exit $LASTEXITCODE). See $log" }
        Write-Host "PostgreSQL started." -ForegroundColor Green
    }
    'stop' {
        & $PgCtl -D $DataDir -m fast -w stop
        if ($LASTEXITCODE -ne 0) { throw "pg_ctl stop failed (exit $LASTEXITCODE)" }
        Write-Host "PostgreSQL stopped." -ForegroundColor Green
    }
    'restart' {
        & $PgCtl -D $DataDir -m fast -w restart -l $log
        if ($LASTEXITCODE -ne 0) { throw "pg_ctl restart failed (exit $LASTEXITCODE)" }
        Write-Host "PostgreSQL restarted." -ForegroundColor Green
    }
    'status' {
        & $PgCtl -D $DataDir status
        if ($LASTEXITCODE -ne 0) { Write-Host "PostgreSQL is not running." -ForegroundColor Yellow }
    }
    'log' {
        if (Test-Path $log) { Get-Content -Path $log -Tail 80 }
        else { Write-Host "No log file at $log" -ForegroundColor Yellow }
    }
}
