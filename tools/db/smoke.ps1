# VELORA smoke (P0). Requires a running API with an applied + seeded database.
#   ./tools/db/smoke.ps1
#   ./tools/db/smoke.ps1 -Base http://localhost:5080 -RequireSeed
param(
    [string]$Base = 'http://localhost:5080',
    [int]$TimeoutSec = 30,
    [int]$ReadyTimeoutSec = 90,
    [switch]$RequireSeed
)

$ErrorActionPreference = 'Stop'

function Get-Json([string]$Path) {
    Invoke-RestMethod -Uri "$Base$Path" -Method Get -TimeoutSec $TimeoutSec -UseBasicParsing
}

function Get-Page([string]$Path) {
    Invoke-WebRequest -Uri "$Base$Path" -Method Get -TimeoutSec $TimeoutSec -UseBasicParsing
}

function Has-Header($Response, [string]$Name) {
    return $null -ne $Response.Headers[$Name]
}

Write-Host "==> waiting for $Base/health/ready"
$deadline = (Get-Date).AddSeconds($ReadyTimeoutSec)
$ready = $false
while (-not $ready -and (Get-Date) -lt $deadline) {
    try {
        Get-Page '/health/ready' | Out-Null
        $ready = $true
    } catch {
        Start-Sleep -Seconds 2
    }
}
if (-not $ready) { throw "health/ready did not become ready within ${ReadyTimeoutSec}s" }

Write-Host '==> liveness + readiness'
Get-Page '/health/live' | Out-Null
Get-Page '/health/ready' | Out-Null

Write-Host '==> security headers'
$root = Get-Page '/'
foreach ($header in 'X-Content-Type-Options', 'Referrer-Policy', 'X-Frame-Options') {
    if (-not (Has-Header $root $header)) {
        throw "missing security header: $header"
    }
}

Write-Host '==> antiforgery endpoint'
$csrf = Get-Page '/api/v1/auth/antiforgery'
if ($csrf.StatusCode -ne 200) { throw "antiforgery returned $($csrf.StatusCode)" }

Write-Host '==> catalog read path'
$brands = Get-Json '/api/v1/catalog/brands?page=1&pageSize=50'
if (-not ($brands.totalCount -ge 3)) { throw "brands totalCount=$($brands.totalCount) (< 3)" }

$vehicles = Get-Json '/api/v1/catalog/vehicles?page=1&pageSize=30'
Write-Host "    vehicles total=$($vehicles.totalCount)"
if ($RequireSeed -and $vehicles.totalCount -ne 29) { throw "vehicles totalCount=$($vehicles.totalCount) (expected 29)" }

if ($vehicles.items -and $vehicles.items.Count -gt 0) {
    $slug = $vehicles.items[0].slug
    if ($slug) {
        $detail = Get-Json "/api/v1/catalog/vehicles/by-slug/$slug"
        if (-not $detail.id) { throw 'vehicle detail by slug returned no id' }
    }
}

Write-Host '==> commerce listings'
$listings = Get-Json '/api/v1/commerce/listings?page=1&pageSize=60'
Write-Host "    public/active listings total=$($listings.totalCount); seeded listings may remain Draft"
if ($RequireSeed) {
    # Public /listings intentionally returns only Active listings; seeded verification checks
    # that the database really contains the seeded Drafts/Actives without forcing activation.
    $verifyPath = 'artifacts/db-verify.json'
    if (-not (Test-Path $verifyPath)) { throw "$verifyPath is missing; run verify --strict first." }
    $verified = Get-Content $verifyPath -Raw | ConvertFrom-Json
    $listingsCountProperty = $verified.counts.PSObject.Properties['commerce.listings']
    $listingsCount = if ($null -eq $listingsCountProperty) { $null } else { $listingsCountProperty.Value }
    if ($listingsCount -ne 29) { throw "commerce.listings verified count=$listingsCount (expected 29)" }
}

Write-Host '==> database apply marker'
if (-not (Test-Path 'artifacts/db-apply.json')) { throw 'artifacts/db-apply.json is missing' }
$marker = Get-Content 'artifacts/db-apply.json' -Raw | ConvertFrom-Json
if (-not $marker.applied) { throw 'artifacts/db-apply.json applied != true' }
if (-not $marker.modules) { throw 'artifacts/db-apply.json has no per-module verification' }
$verified = @($marker.modules.PSObject.Properties).Count
if ($verified -ne 4) { throw "artifacts/db-apply.json verifies $verified modules (expected 4)" }

Write-Host 'smoke: OK'
