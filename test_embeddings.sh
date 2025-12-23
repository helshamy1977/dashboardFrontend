#!/bin/bash

# Embedding API Test Suite
# Automated testing for all embedding scenarios

set -e  # Exit on error

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Test counters
PASSED=0
FAILED=0
TOTAL=0

# Helper functions
print_test() {
    echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo -e "${BLUE}TEST $1: $2${NC}"
    echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
}

pass() {
    echo -e "${GREEN}✓ PASS${NC}: $1"
    ((PASSED++))
    ((TOTAL++))
}

fail() {
    echo -e "${RED}✗ FAIL${NC}: $1"
    ((FAILED++))
    ((TOTAL++))
}

# Configuration
API_BASE="http://localhost:8000"
FRONTEND_URL="http://localhost:3000"
EMAIL="helshamy@caudex.ai"
PASSWORD="Yassin_Dina11"

echo -e "${YELLOW}========================================"
echo "EMBEDDING API TEST SUITE"
echo "========================================${NC}"
echo ""
echo "API Base: $API_BASE"
echo "Frontend: $FRONTEND_URL"
echo ""

# Step 0: Login and get token
print_test "0" "Authentication"
LOGIN_RESPONSE=$(curl -s -X POST "$API_BASE/api/auth/login" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"$EMAIL\",\"password\":\"$PASSWORD\"}")

TOKEN=$(echo $LOGIN_RESPONSE | python3 -c "import sys, json; print(json.load(sys.stdin).get('token', ''))" 2>/dev/null || echo "")

if [ -z "$TOKEN" ]; then
    fail "Failed to authenticate"
    echo "Response: $LOGIN_RESPONSE"
    exit 1
else
    pass "Authenticated successfully"
    echo "Token: ${TOKEN:0:20}..."
fi

echo ""

# Test 1: Generate User-Scoped Token
print_test "1" "Generate User-Scoped Token"
RESPONSE=$(curl -s -X POST "$API_BASE/api/embed/token" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "type": "user",
    "name": "Test User Token",
    "expires_in": 3600
  }')

USER_TOKEN=$(echo $RESPONSE | python3 -c "import sys, json; print(json.load(sys.stdin).get('token', ''))" 2>/dev/null || echo "")

if [ -n "$USER_TOKEN" ]; then
    pass "User-scoped token generated"
    echo "Token ID: $(echo $RESPONSE | python3 -c "import sys, json; print(json.load(sys.stdin).get('token_id', 'N/A'))")"
else
    fail "Failed to generate user-scoped token"
    echo "Response: $RESPONSE"
fi

echo ""

# Test 2: Generate Dashboard-Scoped Token
print_test "2" "Generate Dashboard-Scoped Token"
RESPONSE=$(curl -s -X POST "$API_BASE/api/embed/token" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "type": "dashboard",
    "name": "Test Dashboard Token",
    "dashboard_id": 1,
    "expires_in": 3600,
    "permissions": {
      "canView": true,
      "canEdit": false
    }
  }')

EMBED_TOKEN=$(echo $RESPONSE | python3 -c "import sys, json; print(json.load(sys.stdin).get('token', ''))" 2>/dev/null || echo "")
EMBED_URL=$(echo $RESPONSE | python3 -c "import sys, json; print(json.load(sys.stdin).get('embed_url', ''))" 2>/dev/null || echo "")

if [ -n "$EMBED_TOKEN" ]; then
    pass "Dashboard-scoped token generated"
    echo "Dashboard ID: $(echo $RESPONSE | python3 -c "import sys, json; print(json.load(sys.stdin).get('dashboard_id', 'N/A'))")"
    echo "Embed URL: $EMBED_URL"
else
    fail "Failed to generate dashboard-scoped token"
    echo "Response: $RESPONSE"
fi

echo ""

# Test 3: Generate Token with Widget Restrictions
print_test "3" "Generate Token with Widget Restrictions"
RESPONSE=$(curl -s -X POST "$API_BASE/api/embed/token" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "type": "dashboard",
    "name": "Widget Restricted Token",
    "dashboard_id": 1,
    "widget_ids": [1, 2, 3],
    "expires_in": 3600
  }')

WIDGET_TOKEN=$(echo $RESPONSE | python3 -c "import sys, json; print(json.load(sys.stdin).get('token', ''))" 2>/dev/null || echo "")

if [ -n "$WIDGET_TOKEN" ]; then
    pass "Widget-restricted token generated"
else
    fail "Failed to generate widget-restricted token"
fi

echo ""

# Test 4: Generate Token with Row Filters
print_test "4" "Generate Token with Row Filters"
RESPONSE=$(curl -s -X POST "$API_BASE/api/embed/token" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "type": "dashboard",
    "name": "Row Filtered Token",
    "dashboard_id": 1,
    "expires_in": 3600,
    "row_filters": {
      "region": "EMEA",
      "department": "sales"
    }
  }')

FILTER_TOKEN=$(echo $RESPONSE | python3 -c "import sys, json; print(json.load(sys.stdin).get('token', ''))" 2>/dev/null || echo "")

if [ -n "$FILTER_TOKEN" ]; then
    pass "Row-filtered token generated"
else
    fail "Failed to generate row-filtered token"
fi

echo ""

# Test 5: Validate Token
print_test "5" "Validate Embed Token"
RESPONSE=$(curl -s -X POST "$API_BASE/api/embed/validate" \
  -H "Content-Type: application/json" \
  -d "{\"token\": \"$EMBED_TOKEN\"}")

VALID=$(echo $RESPONSE | python3 -c "import sys, json; print(json.load(sys.stdin).get('valid', False))" 2>/dev/null || echo "false")

if [ "$VALID" = "True" ]; then
    pass "Token validation successful"
    echo "Type: $(echo $RESPONSE | python3 -c "import sys, json; print(json.load(sys.stdin).get('type', 'N/A'))")"
    echo "Dashboard: $(echo $RESPONSE | python3 -c "import sys, json; print(json.load(sys.stdin).get('dashboard_id', 'N/A'))")"
else
    fail "Token validation failed"
    echo "Response: $RESPONSE"
fi

echo ""

# Test 6: Validate Expired Token
print_test "6" "Validate Expired Token"
RESPONSE=$(curl -s -X POST "$API_BASE/api/embed/token" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "type": "dashboard",
    "dashboard_id": 1,
    "expires_in": 1
  }')

EXPIRED_TOKEN=$(echo $RESPONSE | python3 -c "import sys, json; print(json.load(sys.stdin).get('token', ''))" 2>/dev/null || echo "")

echo "Waiting for token expiration..."
sleep 2

RESPONSE=$(curl -s -X POST "$API_BASE/api/embed/validate" \
  -H "Content-Type: application/json" \
  -d "{\"token\": \"$EXPIRED_TOKEN\"}")

VALID=$(echo $RESPONSE | python3 -c "import sys, json; print(json.load(sys.stdin).get('valid', False))" 2>/dev/null || echo "false")

if [ "$VALID" = "False" ]; then
    pass "Expired token correctly rejected"
else
    fail "Expired token incorrectly validated"
fi

echo ""

# Test 7: Access Dashboard with Token
print_test "7" "Access Dashboard with Embed Token"
RESPONSE=$(curl -s -w "\n%{http_code}" "$API_BASE/api/dashboards/1" \
  -H "X-Embed-Token: $EMBED_TOKEN")

HTTP_CODE=$(echo "$RESPONSE" | tail -n1)
BODY=$(echo "$RESPONSE" | head -n-1)

if [ "$HTTP_CODE" = "200" ]; then
    pass "Dashboard accessed with embed token"
    DASH_NAME=$(echo $BODY | python3 -c "import sys, json; print(json.load(sys.stdin).get('name', 'N/A'))" 2>/dev/null || echo "N/A")
    echo "Dashboard: $DASH_NAME"
else
    fail "Failed to access dashboard (HTTP $HTTP_CODE)"
fi

echo ""

# Test 8: List Active Tokens
print_test "8" "List Active Embed Tokens"
RESPONSE=$(curl -s "$API_BASE/api/embed/tokens?active_only=true" \
  -H "Authorization: Bearer $TOKEN")

TOKEN_COUNT=$(echo $RESPONSE | python3 -c "import sys, json; print(len(json.load(sys.stdin).get('tokens', [])))" 2>/dev/null || echo "0")

if [ "$TOKEN_COUNT" -gt "0" ]; then
    pass "Listed $TOKEN_COUNT active tokens"
else
    fail "Failed to list tokens"
fi

echo ""

# Test 9: Revoke Token
print_test "9" "Revoke Embed Token"
TOKEN_ID=$(echo $RESPONSE | python3 -c "import sys, json; tokens = json.load(sys.stdin).get('tokens', []); print(tokens[0]['id'] if tokens else '')" 2>/dev/null || echo "")

if [ -n "$TOKEN_ID" ]; then
    RESPONSE=$(curl -s -X DELETE "$API_BASE/api/embed/tokens/$TOKEN_ID" \
      -H "Authorization: Bearer $TOKEN")
    
    SUCCESS=$(echo $RESPONSE | python3 -c "import sys, json; print(json.load(sys.stdin).get('success', False))" 2>/dev/null || echo "false")
    
    if [ "$SUCCESS" = "True" ]; then
        pass "Token revoked successfully"
    else
        fail "Failed to revoke token"
    fi
else
    fail "No token ID to revoke"
fi

echo ""

# Test 10: Invalid Token
print_test "10" "Validate Invalid Token"
RESPONSE=$(curl -s -X POST "$API_BASE/api/embed/validate" \
  -H "Content-Type: application/json" \
  -d '{"token": "fake-invalid-token-12345"}')

VALID=$(echo $RESPONSE | python3 -c "import sys, json; print(json.load(sys.stdin).get('valid', False))" 2>/dev/null || echo "false")

if [ "$VALID" = "False" ]; then
    pass "Invalid token correctly rejected"
else
    fail "Invalid token incorrectly validated"
fi

echo ""

# Summary
echo -e "${YELLOW}========================================"
echo "TEST SUMMARY"
echo "========================================${NC}"
echo ""
echo -e "Total Tests: $TOTAL"
echo -e "${GREEN}Passed: $PASSED${NC}"
echo -e "${RED}Failed: $FAILED${NC}"
echo ""

if [ $FAILED -eq 0 ]; then
    echo -e "${GREEN}✓ ALL TESTS PASSED!${NC}"
    echo ""
    echo "Your embedding system is production-ready! 🚀"
    echo ""
    echo "Next steps:"
    echo "  1. Implement frontend components"
    echo "  2. Test in browser with real dashboards"
    echo "  3. Deploy to production"
    exit 0
else
    echo -e "${RED}✗ SOME TESTS FAILED${NC}"
    echo ""
    echo "Please check:"
    echo "  1. Backend logs for errors"
    echo "  2. JWT secret configuration"
    echo "  3. Database tables exist"
    echo "  4. User has dashboard permissions"
    exit 1
fi

