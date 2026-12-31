#!/usr/bin/env bash
# Staging/production rollback hook used by .github/workflows/cd.yml when deploy or smoke fails.
# Calls the provider rollback hook with vars.STAGING_LAST_GOOD_SHA / PRODUCTION_LAST_GOOD_SHA.
# If no hook is configured the job fails loudly instead of pretending rollback happened.
set -euo pipefail

HOOK="${ROLLBACK_HOOK:?ROLLBACK_HOOK is required}"
TOKEN="${DEPLOY_TOKEN:-}"
TARGET_SHA="${LAST_GOOD_SHA:?LAST_GOOD_SHA variable is required}"
CURRENT_SHA="${GITHUB_SHA:-unknown}"

# Both values are interpolated into a JSON body sent to the hook; only allow a git SHA (or the
# explicit "unknown" marker) so a malformed repository variable cannot inject JSON or a URL.
if ! [[ "$TARGET_SHA" =~ ^[0-9a-fA-F]{7,40}$ ]]; then
  echo "rollback: LAST_GOOD_SHA is not a valid git SHA" >&2
  exit 1
fi
if [ "$CURRENT_SHA" != "unknown" ] && ! [[ "$CURRENT_SHA" =~ ^[0-9a-fA-F]{7,40}$ ]]; then
  echo "rollback: GITHUB_SHA is not a valid git SHA" >&2
  exit 1
fi

if [ "$TARGET_SHA" = "$CURRENT_SHA" ]; then
  echo "rollback: refusing to target the failed current SHA ($CURRENT_SHA)" >&2
  exit 1
fi

echo "rollback: requesting $TARGET_SHA (failed: $CURRENT_SHA)"
curl -fsS --retry 3 --max-time 60 -X POST "$HOOK" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"action\":\"rollback\",\"sha\":\"$TARGET_SHA\",\"failedSha\":\"$CURRENT_SHA\"}"
echo "rollback: hook accepted"
