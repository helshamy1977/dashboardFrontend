#!/bin/bash
# API Testing Suite for Authentication System
# Run this script to validate all endpoints
# Usage: chmod +x test-api.sh && ./test-api.sh

API_BASE="http://localhost:8000"
echo "🧪 Testing API at: $API_BASE"
echo "=================================================="

# Colors for output
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Test counter
PASSED=0
FAILED=0

# Function to test endpoint
test_endpoint() {
    local name=$1
    local method=$2
    local endpoint=$3
    local data=$4
    local expected_status=$5
    local auth_token=$6
    
    echo ""
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    echo "📝 Test: $name"
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    
    if [ -z "$auth_token" ]; then
        response=$(curl -s -w "\n%{http_code}" -X "$method" \
            -H "Content-Type: application/json" \
            ${data:+-d "$data"} \
            "$API_BASE$endpoint")
    else
        response=$(curl -s -w "\n%{http_code}" -X "$method" \
            -H "Content-Type: application/json" \
            -H "Authorization: Bearer $auth_token" \
            ${data:+-d "$data"} \
            "$API_BASE$endpoint")
    fi
    
    http_code=$(echo "$response" | tail -n1)
    body=$(echo "$response" | sed '$d')
    
    echo "Request: $method $endpoint"
    [ ! -z "$data" ] && echo "Data: $data"
    echo "Status: $http_code (Expected: $expected_status)"
    echo "Response:"
    echo "$body" | jq '.' 2>/dev/null || echo "$body"
    
    if [ "$http_code" = "$expected_status" ]; then
        echo -e "${GREEN}✅ PASSED${NC}"
        ((PASSED++))
    else
        echo -e "${RED}❌ FAILED${NC}"
        ((FAILED++))
    fi
    
    # Return response body for variable extraction
    echo "$body"
}

echo ""
echo "🚀 Starting API Tests..."
echo ""

# ============================================
# TEST 1: Health Check (if exists)
# ============================================
test_endpoint "Health Check" "GET" "/health" "" "200" ""

# ============================================
# TEST 2: User Registration (Creates Tenant)
# ============================================
REGISTER_DATA='{
  "email": "admin@testcompany.com",
  "password": "TestPass123!",
  "name": "Test Admin",
  "tenant_name": "Test Company"
}'

REGISTER_RESPONSE=$(test_endpoint "User Registration" "POST" "/api/auth/register" "$REGISTER_DATA" "201")
ADMIN_TOKEN=$(echo "$REGISTER_RESPONSE" | jq -r '.token // empty')

if [ -z "$ADMIN_TOKEN" ]; then
    echo -e "${RED}⚠️  Failed to get token from registration. Some tests will be skipped.${NC}"
else
    echo -e "${GREEN}🔑 Admin Token obtained: ${ADMIN_TOKEN:0:20}...${NC}"
fi

# ============================================
# TEST 3: User Login
# ============================================
LOGIN_DATA='{
  "email": "admin@testcompany.com",
  "password": "TestPass123!"
}'

LOGIN_RESPONSE=$(test_endpoint "User Login" "POST" "/api/auth/login" "$LOGIN_DATA" "200")
LOGIN_TOKEN=$(echo "$LOGIN_RESPONSE" | jq -r '.token // empty')

if [ ! -z "$LOGIN_TOKEN" ]; then
    echo -e "${GREEN}🔑 Login Token obtained: ${LOGIN_TOKEN:0:20}...${NC}"
    ADMIN_TOKEN=$LOGIN_TOKEN
fi

# ============================================
# TEST 4: Get Current User (Me)
# ============================================
test_endpoint "Get Current User" "GET" "/api/v2/auth/me" "" "200" "$ADMIN_TOKEN"

# ============================================
# TEST 5: List Tenant Users
# ============================================
test_endpoint "List Tenant Users" "GET" "/api/tenant/users" "" "200" "$ADMIN_TOKEN"

# ============================================
# TEST 6: List Admin Users (If different endpoint)
# ============================================
test_endpoint "List Admin Users" "GET" "/api/admin/users" "" "200" "$ADMIN_TOKEN"

# ============================================
# TEST 7: List Roles
# ============================================
ROLES_RESPONSE=$(test_endpoint "List Tenant Roles" "GET" "/api/tenant/roles" "" "200" "$ADMIN_TOKEN")
ROLE_ID=$(echo "$ROLES_RESPONSE" | jq -r '.roles[0].id // .roles[0] // empty' 2>/dev/null)

if [ ! -z "$ROLE_ID" ]; then
    echo -e "${GREEN}📋 Role ID obtained: $ROLE_ID${NC}"
fi

# ============================================
# TEST 8: List Admin Roles (If different endpoint)
# ============================================
test_endpoint "List Admin Roles" "GET" "/api/admin/roles" "" "200" "$ADMIN_TOKEN"

# ============================================
# TEST 9: Send User Invitation
# ============================================
INVITE_DATA='{
  "email": "newuser@testcompany.com",
  "name": "New User",
  "role_ids": [],
  "message": "Welcome to our platform!"
}'

INVITE_RESPONSE=$(test_endpoint "Send User Invitation" "POST" "/api/tenant/users/invite" "$INVITE_DATA" "201" "$ADMIN_TOKEN")
INVITE_TOKEN=$(echo "$INVITE_RESPONSE" | jq -r '.token // .invitation_token // empty')

if [ ! -z "$INVITE_TOKEN" ]; then
    echo -e "${GREEN}✉️  Invitation Token: ${INVITE_TOKEN:0:20}...${NC}"
fi

# ============================================
# TEST 10: List Pending Invitations
# ============================================
INVITATIONS_RESPONSE=$(test_endpoint "List Invitations" "GET" "/api/tenant/invitations" "" "200" "$ADMIN_TOKEN")
INVITATION_ID=$(echo "$INVITATIONS_RESPONSE" | jq -r '.invitations[0].id // empty')

if [ ! -z "$INVITATION_ID" ]; then
    echo -e "${GREEN}📨 Invitation ID obtained: $INVITATION_ID${NC}"
fi

# ============================================
# TEST 11: Verify Invitation (Public - No Auth)
# ============================================
if [ ! -z "$INVITE_TOKEN" ]; then
    test_endpoint "Verify Invitation" "GET" "/api/tenant/invitations/verify?token=$INVITE_TOKEN" "" "200" ""
fi

# ============================================
# TEST 12: Resend Invitation
# ============================================
if [ ! -z "$INVITATION_ID" ]; then
    test_endpoint "Resend Invitation" "POST" "/api/tenant/invitations/$INVITATION_ID/resend" "" "200" "$ADMIN_TOKEN"
fi

# ============================================
# TEST 13: Accept Invitation
# ============================================
if [ ! -z "$INVITE_TOKEN" ]; then
    ACCEPT_DATA='{
      "token": "'$INVITE_TOKEN'",
      "password": "NewUserPass123!",
      "name": "New User"
    }'
    
    ACCEPT_RESPONSE=$(test_endpoint "Accept Invitation" "POST" "/api/tenant/invitations/accept" "$ACCEPT_DATA" "200")
    NEW_USER_TOKEN=$(echo "$ACCEPT_RESPONSE" | jq -r '.token // empty')
    
    if [ ! -z "$NEW_USER_TOKEN" ]; then
        echo -e "${GREEN}🔑 New User Token: ${NEW_USER_TOKEN:0:20}...${NC}"
    fi
fi

# ============================================
# TEST 14: Create User Directly (Admin)
# ============================================
CREATE_USER_DATA='{
  "email": "directuser@testcompany.com",
  "name": "Direct User",
  "password": "DirectPass123!",
  "role_ids": [],
  "must_change_password": true,
  "is_active": true
}'

CREATE_USER_RESPONSE=$(test_endpoint "Create User Directly" "POST" "/api/admin/users" "$CREATE_USER_DATA" "201" "$ADMIN_TOKEN")
CREATED_USER_ID=$(echo "$CREATE_USER_RESPONSE" | jq -r '.id // .user.id // empty')

if [ ! -z "$CREATED_USER_ID" ]; then
    echo -e "${GREEN}👤 Created User ID: $CREATED_USER_ID${NC}"
fi

# ============================================
# TEST 15: Update User
# ============================================
if [ ! -z "$CREATED_USER_ID" ]; then
    UPDATE_USER_DATA='{
      "name": "Updated User Name",
      "is_active": true
    }'
    
    test_endpoint "Update User" "PUT" "/api/admin/users/$CREATED_USER_ID" "$UPDATE_USER_DATA" "200" "$ADMIN_TOKEN"
fi

# ============================================
# TEST 16: Reset User Password
# ============================================
if [ ! -z "$CREATED_USER_ID" ]; then
    RESET_PASSWORD_DATA='{
      "password": "NewTempPass123!",
      "must_change_password": true
    }'
    
    test_endpoint "Reset User Password" "POST" "/api/admin/users/$CREATED_USER_ID/reset-password" "$RESET_PASSWORD_DATA" "200" "$ADMIN_TOKEN"
fi

# ============================================
# TEST 17: Get Dashboard Permissions
# ============================================
# Note: You'll need an actual dashboard_id from your database
DASHBOARD_ID="1"
test_endpoint "Get Dashboard Permissions" "GET" "/api/dashboards/$DASHBOARD_ID/permissions" "" "200" "$ADMIN_TOKEN"

# ============================================
# TEST 18: Update Dashboard Permissions (Per Role)
# ============================================
if [ ! -z "$ROLE_ID" ]; then
    DASHBOARD_PERM_DATA='{
      "roleName": "Admin",
      "canView": true,
      "canEdit": true,
      "canManage": true
    }'
    
    test_endpoint "Update Dashboard Permission" "POST" "/api/dashboards/$DASHBOARD_ID/permissions/roles" "$DASHBOARD_PERM_DATA" "200" "$ADMIN_TOKEN"
fi

# ============================================
# TEST 19: List API Tokens
# ============================================
test_endpoint "List API Tokens" "GET" "/api/admin/api-tokens" "" "200" "$ADMIN_TOKEN"

# ============================================
# TEST 20: Create API Token
# ============================================
API_TOKEN_DATA='{
  "name": "Test Token",
  "expires_in_days": 90,
  "permissions": {
    "dashboards": [],
    "scopes": ["read"]
  }
}'

API_TOKEN_RESPONSE=$(test_endpoint "Create API Token" "POST" "/api/admin/api-tokens" "$API_TOKEN_DATA" "201" "$ADMIN_TOKEN")
CREATED_API_TOKEN=$(echo "$API_TOKEN_RESPONSE" | jq -r '.token // empty')
CREATED_API_TOKEN_ID=$(echo "$API_TOKEN_RESPONSE" | jq -r '.id // .token_info.id // empty')

if [ ! -z "$CREATED_API_TOKEN" ]; then
    echo -e "${GREEN}🔑 API Token Created: ${CREATED_API_TOKEN:0:30}...${NC}"
fi

# ============================================
# TEST 21: Validate API Token
# ============================================
if [ ! -z "$CREATED_API_TOKEN" ]; then
    test_endpoint "Validate API Token" "GET" "/api/v2/auth/me" "" "200" "$CREATED_API_TOKEN"
fi

# ============================================
# TEST 22: Delete API Token
# ============================================
if [ ! -z "$CREATED_API_TOKEN_ID" ]; then
    test_endpoint "Delete API Token" "DELETE" "/api/admin/api-tokens/$CREATED_API_TOKEN_ID" "" "200" "$ADMIN_TOKEN"
fi

# ============================================
# TEST 23: Cancel Invitation
# ============================================
if [ ! -z "$INVITATION_ID" ]; then
    test_endpoint "Cancel Invitation" "DELETE" "/api/tenant/invitations/$INVITATION_ID" "" "200" "$ADMIN_TOKEN"
fi

# ============================================
# TEST 24: Deactivate User
# ============================================
if [ ! -z "$CREATED_USER_ID" ]; then
    test_endpoint "Deactivate User" "POST" "/api/tenant/users/$CREATED_USER_ID/deactivate" "" "200" "$ADMIN_TOKEN"
fi

# ============================================
# TEST 25: Delete User
# ============================================
if [ ! -z "$CREATED_USER_ID" ]; then
    test_endpoint "Delete User" "DELETE" "/api/admin/users/$CREATED_USER_ID" "" "200" "$ADMIN_TOKEN"
fi

# ============================================
# TEST 26: Invalid Login (Should Fail)
# ============================================
INVALID_LOGIN_DATA='{
  "email": "wrong@example.com",
  "password": "WrongPass123!"
}'

test_endpoint "Invalid Login (Should Fail)" "POST" "/api/auth/login" "$INVALID_LOGIN_DATA" "401"

# ============================================
# TEST 27: Unauthorized Access (No Token)
# ============================================
test_endpoint "Unauthorized Access (Should Fail)" "GET" "/api/tenant/users" "" "401"

# ============================================
# Summary
# ============================================
echo ""
echo "=================================================="
echo "🏁 TEST SUMMARY"
echo "=================================================="
echo -e "${GREEN}✅ Passed: $PASSED${NC}"
echo -e "${RED}❌ Failed: $FAILED${NC}"
echo "Total Tests: $((PASSED + FAILED))"

if [ $FAILED -eq 0 ]; then
    echo -e "${GREEN}🎉 All tests passed!${NC}"
    exit 0
else
    echo -e "${YELLOW}⚠️  Some tests failed. Check the output above.${NC}"
    exit 1
fi

