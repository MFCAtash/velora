#!/usr/bin/env bash
# Staging/production smoke gate used by .github/workflows/cd.yml after deploy and after rollback.
# Fails fast (with retries for rollout propagation) on liveness, readiness, public catalog,
# and the baseline security headers. Requires SMOKE_BASE (preferred) or STAGING_BASE.
set -euo pipefail

BASE="${SMOKE_BASE:-${STAGING_BASE:-}}"
if [ -z "$BASE" ]; then
  echo "smoke: SMOKE_BASE (or STAGING_BASE) is required" >&2
  exit 1
fi
BASE="${BASE%/}"
ATTEMPTS="${SMOKE_ATTEMPTS:-12}"
SLEEP_SECONDS="${SMOKE_SLEEP_SECONDS:-5}"

wait_for() {
  local name="$1" url="$2"
  local attempt
  for attempt in $(seq 1 "$ATTEMPTS"); do
    if curl -fsS --max-time 10 "$url" >/dev/null 2>&1; then
      echo "smoke: $name OK ($url)"
      return 0
    fi
    echo "smoke: $name not ready yet ($attempt/$ATTEMPTS): $url"
    sleep "$SLEEP_SECONDS"
  done
  echo "smoke: $name FAILED after $ATTEMPTS attempts: $url" >&2
  return 1
}

wait_for "health/live" "$BASE/health/live"
wait_for "health/ready" "$BASE/health/ready"

CATALOG_URL="$BASE/api/v1/catalog/vehicles?page=1&pageSize=1"
wait_for "catalog" "$CATALOG_URL"
curl -fsS --max-time 10 "$CATALOG_URL" | grep -q '"items"'

# Security headers (CSP + nosniff + frame denial) must be present on API responses too.
HEADERS="$(curl -fsS -D - -o /dev/null --max-time 10 "$BASE/health/live")"
echo "$HEADERS" | grep -qi '^x-content-type-options: nosniff'
echo "$HEADERS" | grep -qi '^x-frame-options: DENY'
echo "$HEADERS" | grep -qi '^content-security-policy:'
if echo "$HEADERS" | grep -qi '^server: kestrel'; then
  echo "smoke: Server header must not expose Kestrel" >&2
  exit 1
fi

echo "smoke: OK"
