# VELORA smoke (P0.2.4 + P5). Requires running API + applied DB.
param([string]$Base = "http://localhost:5080")
$ErrorActionPreference = 'Stop'

curl -fsS "$Base/health/live"  | Out-Null
curl -fsS "$Base/health/ready" | Out-Null

$brands = (curl -fsS "$Base/api/v1/catalog/brands?page=1&pageSize=50").Content | ConvertFrom-Json
if (-not ($brands.totalCount -ge 3)) { throw "brands < 3" }

$vehicles = (curl -fsS "$Base/api/v1/catalog/vehicles?page=1&pageSize=30").Content | ConvertFrom-Json
Write-Output "vehicles total=$($vehicles.totalCount)"

$listings = (curl -fsS "$Base/api/v1/commerce/listings?page=1&pageSize=60").Content | ConvertFrom-Json
Write-Output "listings total=$($listings.totalCount)"

$marker = Get-Content artifacts/db-apply.json -Raw | ConvertFrom-Json
if (-not $marker.applied) { throw "artifacts/db-apply.json applied != true" }

Write-Output "smoke: OK"
