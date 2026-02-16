#!/usr/bin/env bash
# Quick smoke test for the openclaw-strapi-cms plugin against a live Strapi instance.
# Usage: STRAPI_URL=https://strapi.op-hub.com STRAPI_API_TOKEN=xxx ./test.sh

set -euo pipefail

URL="${STRAPI_URL:?Set STRAPI_URL}"
TOKEN="${STRAPI_API_TOKEN:?Set STRAPI_API_TOKEN}"
AUTH="Authorization: Bearer $TOKEN"
CT="Content-Type: application/json"
PASS=0
FAIL=0
SLUG="opal-test-$(date +%s)"

ok()   { PASS=$((PASS+1)); echo "  PASS: $1"; }
fail() { FAIL=$((FAIL+1)); echo "  FAIL: $1"; }

echo "=== openclaw-strapi-cms smoke tests ==="
echo "Target: $URL"
echo ""

# ── 1. Create social post with agent_metadata ────────────────────────
echo "[1] cms_create (social-post)"
RESULT=$(curl -sf -X POST "$URL/api/social-posts" -H "$AUTH" -H "$CT" -d "{
  \"data\": {
    \"brand\": \"CRE-11TRUST\",
    \"platform\": \"instagram\",
    \"headline\": \"OPAL Smoke Test\",
    \"body\": \"Automated test post\",
    \"agent_metadata\": {
      \"agent\": \"opal\",
      \"request_id\": \"smoke-$SLUG\",
      \"created_by_agent\": true,
      \"brief\": {
        \"client\": \"Test\",
        \"goal\": \"Smoke test\",
        \"outline\": [\"Hook\", \"Body\", \"CTA\"]
      }
    }
  }
}" 2>&1) || { fail "POST /api/social-posts failed"; exit 1; }

DOC_ID=$(echo "$RESULT" | python3 -c "import sys,json; print(json.load(sys.stdin)['data']['documentId'])")
AGENT=$(echo "$RESULT" | python3 -c "import sys,json; print(json.load(sys.stdin)['data']['agent_metadata']['agent'])")

[ "$AGENT" = "opal" ] && ok "agent_metadata.agent = opal" || fail "agent_metadata.agent != opal (got $AGENT)"
[ -n "$DOC_ID" ] && ok "documentId returned: $DOC_ID" || fail "no documentId"

# ── 2. Get the item ──────────────────────────────────────────────────
echo "[2] cms_get"
GET_RESULT=$(curl -sf "$URL/api/social-posts/$DOC_ID" -H "$AUTH" 2>&1)
GET_GOAL=$(echo "$GET_RESULT" | python3 -c "import sys,json; print(json.load(sys.stdin)['data']['agent_metadata']['brief']['goal'])")
[ "$GET_GOAL" = "Smoke test" ] && ok "brief.goal preserved" || fail "brief.goal mismatch"

# ── 3. Update with brief merge ───────────────────────────────────────
echo "[3] cms_update (brief merge)"
curl -sf -X PUT "$URL/api/social-posts/$DOC_ID" -H "$AUTH" -H "$CT" -d "{
  \"data\": {
    \"headline\": \"OPAL Smoke Test (Updated)\",
    \"agent_metadata\": {
      \"agent\": \"opal\",
      \"request_id\": \"smoke-$SLUG\",
      \"created_by_agent\": true,
      \"brief\": {
        \"client\": \"Test\",
        \"goal\": \"Smoke test\",
        \"outline\": [\"Hook\", \"Body\", \"CTA\"],
        \"tone\": \"Professional\",
        \"research_summary\": \"Added via update\"
      }
    }
  }
}" > /dev/null 2>&1

UPD_RESULT=$(curl -sf "$URL/api/social-posts/$DOC_ID" -H "$AUTH" 2>&1)
UPD_TONE=$(echo "$UPD_RESULT" | python3 -c "import sys,json; print(json.load(sys.stdin)['data']['agent_metadata']['brief']['tone'])")
UPD_HEADLINE=$(echo "$UPD_RESULT" | python3 -c "import sys,json; print(json.load(sys.stdin)['data']['headline'])")
[ "$UPD_TONE" = "Professional" ] && ok "brief.tone added" || fail "brief.tone missing"
[ "$UPD_HEADLINE" = "OPAL Smoke Test (Updated)" ] && ok "headline updated" || fail "headline not updated"

# ── 4. List with filter ──────────────────────────────────────────────
echo "[4] cms_list (filtered)"
LIST_TOTAL=$(curl -sf "$URL/api/social-posts?filters%5Bbrand%5D%5B%24eq%5D=CRE-11TRUST&pagination%5BpageSize%5D=1" -H "$AUTH" 2>&1 | python3 -c "import sys,json; print(json.load(sys.stdin)['meta']['pagination']['total'])")
[ "$LIST_TOTAL" -gt 0 ] && ok "list returned $LIST_TOTAL items" || fail "list returned 0 items"

# ── 5. Status check ──────────────────────────────────────────────────
echo "[5] cms_status"
STATUS=$(echo "$UPD_RESULT" | python3 -c "import sys,json; d=json.load(sys.stdin)['data']; print(d.get('delivery_status','none'))")
[ "$STATUS" = "pending" ] && ok "delivery_status = pending" || fail "delivery_status != pending (got $STATUS)"

# ── 6. Delete ────────────────────────────────────────────────────────
echo "[6] cms_delete"
HTTP_CODE=$(curl -s -o /dev/null -w "%{http_code}" -X DELETE "$URL/api/social-posts/$DOC_ID" -H "$AUTH")
[ "$HTTP_CODE" = "204" ] && ok "deleted (HTTP 204)" || fail "delete returned HTTP $HTTP_CODE"

# Verify gone
HTTP_CODE=$(curl -s -o /dev/null -w "%{http_code}" "$URL/api/social-posts/$DOC_ID" -H "$AUTH")
[ "$HTTP_CODE" = "404" ] && ok "confirmed deleted (404)" || fail "item still exists after delete (HTTP $HTTP_CODE)"

# ── Summary ──────────────────────────────────────────────────────────
echo ""
echo "=== Results: $PASS passed, $FAIL failed ==="
[ "$FAIL" -eq 0 ] && echo "All tests passed!" || echo "Some tests failed."
exit "$FAIL"
