#requires -Version 5.1
<#
.SYNOPSIS
    Start / stop / status / log the portable Mailpit used for VELORA local email checks.

.DESCRIPTION
    Companion to setup-native-mailpit.ps1. No Docker, no WSL, no administrator rights.
    The SMTP and HTTP listeners bind to localhost only. Captured messages are stored in
    <InstallDir>\mailpit.db and the web UI/API is served at http://127.0.0.1:8025.

.EXAMPLE
    powershell -NoProfile -ExecutionPolicy Bypass -File tools\dev\mailpit.ps1 start
#>
[CmdletBinding()]
param(
    [ValidateSet('start', 'stop', 'status', 'log')]
    [string]$Action = 'status',
    [string]$InstallDir = 'F:\mailpit',
    [string]$SmtpBind = '127.0.0.1:1025',
    [string]$HttpBind = '127.0.0.1:8025'
)

$ErrorActionPreference = 'Stop'

$exe = Join-Path $InstallDir 'mailpit.exe'
$pidFile = Join-Path $InstallDir 'mailpit.pid'
$logFile = Join-Path $InstallDir 'mailpit.log'
$dbFile = Join-Path $InstallDir 'mailpit.db'

function Get-MailpitProcess {
    if (-not (Test-Path $pidFile)) { return $null }
    $raw = (Get-Content -Path $pidFile -ErrorAction SilentlyContinue | Select-Object -First 1)
    if (-not $raw) { return $null }
    $processId = 0
    if (-not [int]::TryParse($raw.Trim(), [ref]$processId)) { return $null }
    $process = Get-Process -Id $processId -ErrorAction SilentlyContinue
    if ($null -eq $process) { return $null }
    if ($process.ProcessName -ne 'mailpit') { return $null }
    return $process
}

function Test-MailpitReady {
    try {
        $response = Invoke-WebRequest -UseBasicParsing -Uri "http://$HttpBind/readyz" -TimeoutSec 2
        return ($response.StatusCode -eq 200)
    }
    catch {
        return $false
    }
}

switch ($Action) {
    'start' {
        if (-not (Test-Path $exe)) {
            throw "mailpit.exe not found at $exe. Run tools\dev\setup-native-mailpit.ps1 first."
        }

        $existing = Get-MailpitProcess
        if ($null -ne $existing) {
            Write-Host "Mailpit is already running (PID $($existing.Id))." -ForegroundColor Green
            break
        }

        $argumentLine = "--smtp `"$SmtpBind`" --listen `"$HttpBind`" --database `"$dbFile`" --log-file `"$logFile`" --disable-version-check"
        $process = Start-Process -FilePath $exe -ArgumentList $argumentLine -WindowStyle Hidden -PassThru
        Set-Content -Path $pidFile -Value $process.Id -Encoding ascii

        $ready = $false
        for ($attempt = 0; $attempt -lt 40; $attempt++) {
            if ($process.HasExited) { break }
            if (Test-MailpitReady) { $ready = $true; break }
            Start-Sleep -Milliseconds 250
        }

        if (-not $ready) {
            if (-not $process.HasExited) { Stop-Process -Id $process.Id -Force -ErrorAction SilentlyContinue }
            Remove-Item -Path $pidFile -Force -ErrorAction SilentlyContinue
            $tail = if (Test-Path $logFile) { (Get-Content -Path $logFile -Tail 20) -join [Environment]::NewLine } else { '(no log file)' }
            throw "Mailpit did not become ready on $HttpBind. Log:`n$tail"
        }

        Write-Host "Mailpit started (PID $($process.Id))." -ForegroundColor Green
        Write-Host "  SMTP    = $SmtpBind"
        Write-Host "  Web/API = http://$HttpBind"
    }
    'stop' {
        $process = Get-MailpitProcess
        if ($null -eq $process) {
            Remove-Item -Path $pidFile -Force -ErrorAction SilentlyContinue
            Write-Host 'Mailpit is not running.' -ForegroundColor Yellow
            break
        }

        Stop-Process -Id $process.Id -Force
        $process.WaitForExit(5000) | Out-Null
        Remove-Item -Path $pidFile -Force -ErrorAction SilentlyContinue
        Write-Host 'Mailpit stopped.' -ForegroundColor Green
    }
    'status' {
        $process = Get-MailpitProcess
        if ($null -eq $process) {
            Write-Host 'Mailpit is not running.' -ForegroundColor Yellow
            break
        }
        if (Test-MailpitReady) {
            Write-Host "Mailpit is running (PID $($process.Id)) at http://$HttpBind." -ForegroundColor Green
        }
        else {
            Write-Host "Mailpit process $($process.Id) exists but $HttpBind is not ready." -ForegroundColor Yellow
        }
    }
    'log' {
        if (Test-Path $logFile) { Get-Content -Path $logFile -Tail 80 }
        else { Write-Host "No log file at $logFile" -ForegroundColor Yellow }
    }
}
