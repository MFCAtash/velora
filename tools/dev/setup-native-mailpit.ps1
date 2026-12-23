#requires -Version 5.1
<#
.SYNOPSIS
    Installs portable Mailpit for VELORA local email verification on Windows.
    No Docker. No WSL. No administrator rights.

.DESCRIPTION
    Downloads the pinned official Mailpit Windows x64 release, verifies the
    archive against the pinned SHA-256 digest for that version, and extracts
    mailpit.exe into -InstallDir. Mailpit listens on localhost only when started
    through tools\dev\mailpit.ps1 (SMTP 127.0.0.1:1025, web/API 127.0.0.1:8025).

.PARAMETER InstallDir
    Where mailpit.exe and its local database/log live. Default: F:\mailpit

.PARAMETER Version
    Mailpit release tag without the leading v. Default: 1.35.1

.PARAMETER Sha256
    Expected SHA-256 of mailpit-windows-amd64.zip. Default matches v1.35.1.

.PARAMETER Force
    Re-download the archive even if it already exists in %TEMP%.

.EXAMPLE
    powershell -NoProfile -ExecutionPolicy Bypass -File tools\dev\setup-native-mailpit.ps1
#>
[CmdletBinding()]
param(
    [string]$InstallDir = 'F:\mailpit',
    [string]$Version = '1.35.1',
    [string]$Sha256 = '9d2c3cff5066130b4ec441a6d4e8bc53bc291ad9eaaab640ae120f912d708d27',
    [switch]$Force
)

$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

function Write-Step([string]$Message) {
    Write-Host "==> $Message" -ForegroundColor Cyan
}

$assetName = 'mailpit-windows-amd64.zip'
$url = "https://github.com/axllent/mailpit/releases/download/v$Version/$assetName"
$zipPath = Join-Path $env:TEMP "mailpit-windows-amd64-v$Version.zip"

if ($Force -and (Test-Path $zipPath)) {
    Remove-Item -Path $zipPath -Force
}

if (-not (Test-Path $zipPath)) {
    Write-Step "Downloading Mailpit $Version (Windows x64)"
    Write-Host "    $url"
    $curl = Get-Command curl.exe -ErrorAction SilentlyContinue
    if ($curl) {
        & curl.exe -sSL -f --retry 3 --retry-delay 2 -o $zipPath $url
        if ($LASTEXITCODE -ne 0) { throw "curl.exe download failed (exit $LASTEXITCODE): $url" }
    }
    else {
        Invoke-WebRequest -Uri $url -OutFile $zipPath -UseBasicParsing -TimeoutSec 120
    }
}

$actual = (Get-FileHash -Path $zipPath -Algorithm SHA256).Hash.ToLowerInvariant()
$expected = $Sha256.Trim().ToLowerInvariant()
if ($actual -ne $expected) {
    Remove-Item -Path $zipPath -Force -ErrorAction SilentlyContinue
    throw "SHA-256 mismatch for $assetName. Expected $expected, got $actual. Archive removed."
}

Write-Step "Extracting Mailpit to $InstallDir"
New-Item -ItemType Directory -Path $InstallDir -Force | Out-Null
Expand-Archive -Path $zipPath -DestinationPath $InstallDir -Force

$exe = Join-Path $InstallDir 'mailpit.exe'
if (-not (Test-Path $exe)) {
    throw "mailpit.exe was not found after extraction: $exe"
}

Write-Host ''
Write-Host 'Mailpit ready:' -ForegroundColor Green
Write-Host "  binary = $exe"
Write-Host "  smtp   = 127.0.0.1:1025 (when started with tools\dev\mailpit.ps1)"
Write-Host "  web/API= http://127.0.0.1:8025"
Write-Host ''
Write-Host 'Next: pnpm mailpit:start'
