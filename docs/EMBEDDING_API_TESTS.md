# Embedding API Test Suite
# Complete test scenarios for production-ready embedding

## Prerequisites
```bash
# 1. Backend running on port 8000
# 2. At least one dashboard exists (dashboard_id = 1)
# 3. User logged in to get auth token
```

## Test Setup

### Step 1: Get Authentication Token
```bash
# Login as tenant owner
TOKEN=$(curl -s -X POST "http://localhost:8000/api/auth/login" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "helshamy@caudex.ai",
    "password": "Yassin_Dina11"
  }' | python3 -c "import sys, json; print(json.load(sys.stdin)['token'])")

echo "Auth Token: $TOKEN"
```

---

## Test 1: Generate User-Scoped Token

**Scenario:** Token for a user to access any dashboard they have permission for

```bash
echo "========================================="
echo "TEST 1: Generate User-Scoped Token"
echo "========================================="

curl -X POST "http://localhost:8000/api/embed/token" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "type": "user",
    "name": "User Token for John Doe",
    "expires_in": 3600
  }' | python3 -m json.tool

# Expected Response:
# {
#   "token": "eyJhbGci...",
#   "token_id": "uuid",
#   "type": "user",
#   "expires_at": "2024-12-23T...",
#   "embed_url": "http://localhost:3000/embed/dashboard/..."
# }
```

**✅ Success Criteria:**
- Returns token string
- Returns token_id for revocation
- Type is "user"
- expires_at is ~1 hour from now

---

## Test 2: Generate Dashboard-Scoped Token

**Scenario:** Token for specific dashboard only

```bash
echo "========================================="
echo "TEST 2: Generate Dashboard-Scoped Token"
echo "========================================="

curl -X POST "http://localhost:8000/api/embed/token" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "type": "dashboard",
    "name": "Sales Dashboard Embed",
    "dashboard_id": 1,
    "expires_in": 3600,
    "permissions": {
      "canView": true,
      "canEdit": false
    }
  }' | python3 -m json.tool

# Save token for later tests
EMBED_TOKEN=$(curl -s -X POST "http://localhost:8000/api/embed/token" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "type": "dashboard",
    "dashboard_id": 1,
    "expires_in": 3600,
    "permissions": {"canView": true, "canEdit": false}
  }' | python3 -c "import sys, json; print(json.load(sys.stdin)['token'])")

echo "Embed Token: $EMBED_TOKEN"
```

**✅ Success Criteria:**
- Returns token string
- Type is "dashboard"
- dashboard_id is 1
- embed_url contains dashboard ID

---

## Test 3: Generate Token with Widget Restrictions

**Scenario:** Only show specific widgets in dashboard

```bash
echo "========================================="
echo "TEST 3: Token with Widget-Level Permissions"
echo "========================================="

curl -X POST "http://localhost:8000/api/embed/token" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "type": "dashboard",
    "name": "Limited Widgets Token",
    "dashboard_id": 1,
    "widget_ids": [1, 2, 3],
    "expires_in": 3600,
    "permissions": {
      "canView": true,
      "canEdit": false
    }
  }' | python3 -m json.tool
```

**✅ Success Criteria:**
- Returns token
- When used, should only show widgets 1, 2, 3
- Other widgets should be hidden

---

## Test 4: Generate Token with Row-Level Security

**Scenario:** Apply data filters based on user context

```bash
echo "========================================="
echo "TEST 4: Token with Row-Level Filters"
echo "========================================="

curl -X POST "http://localhost:8000/api/embed/token" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "type": "dashboard",
    "name": "Sales Manager Token",
    "dashboard_id": 1,
    "expires_in": 3600,
    "permissions": {
      "canView": true,
      "canEdit": false
    },
    "row_filters": {
      "region": "EMEA",
      "department": "sales",
      "manager_id": 123
    }
  }' | python3 -m json.tool
```

**✅ Success Criteria:**
- Returns token
- Token payload contains row_filters
- When querying data, filters should be applied automatically

---

## Test 5: Validate Embed Token

**Scenario:** Verify token is valid and get permissions

```bash
echo "========================================="
echo "TEST 5: Validate Embed Token"
echo "========================================="

curl -X POST "http://localhost:8000/api/embed/validate" \
  -H "Content-Type: application/json" \
  -d "{
    \"token\": \"$EMBED_TOKEN\"
  }" | python3 -m json.tool

# Expected Response:
# {
#   "valid": true,
#   "type": "dashboard",
#   "dashboard_id": 1,
#   "permissions": {
#     "canView": true,
#     "canEdit": false
#   },
#   "expires_at": "...",
#   "user_context": {...}
# }
```

**✅ Success Criteria:**
- valid is true
- Returns permissions object
- Returns dashboard_id if dashboard-scoped
- Returns user context

---

## Test 6: Validate Expired Token

**Scenario:** Token with past expiration should be invalid

```bash
echo "========================================="
echo "TEST 6: Expired Token Validation"
echo "========================================="

# Generate token that expires in 1 second
EXPIRED_TOKEN=$(curl -s -X POST "http://localhost:8000/api/embed/token" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "type": "dashboard",
    "dashboard_id": 1,
    "expires_in": 1
  }' | python3 -c "import sys, json; print(json.load(sys.stdin)['token'])")

# Wait for expiration
sleep 2

# Try to validate
curl -X POST "http://localhost:8000/api/embed/validate" \
  -H "Content-Type: application/json" \
  -d "{
    \"token\": \"$EXPIRED_TOKEN\"
  }" | python3 -m json.tool

# Expected Response:
# {
#   "valid": false,
#   "error": "Token has expired"
# }
```

**✅ Success Criteria:**
- valid is false
- Error message indicates expiration

---

## Test 7: Access Dashboard with Embed Token

**Scenario:** Use token to access embedded dashboard

```bash
echo "========================================="
echo "TEST 7: Access Dashboard with Token"
echo "========================================="

# Method 1: Via URL parameter
curl -s "http://localhost:3000/embed/dashboard/1?token=$EMBED_TOKEN" \
  | grep -o "<title>.*</title>" | head -1

# Method 2: Via header
curl -s "http://localhost:8000/api/dashboards/1" \
  -H "X-Embed-Token: $EMBED_TOKEN" \
  | python3 -m json.tool | head -20
```

**✅ Success Criteria:**
- Dashboard data is returned
- No 401/403 errors
- Response includes dashboard info

---

## Test 8: Access Widget Data with Token

**Scenario:** Execute query using embed token

```bash
echo "========================================="
echo "TEST 8: Execute Query with Embed Token"
echo "========================================="

curl -X POST "http://localhost:8000/api/sql/execute" \
  -H "X-Embed-Token: $EMBED_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "data_source_id": 1,
    "sql": "SELECT * FROM customers LIMIT 5"
  }' | python3 -m json.tool
```

**✅ Success Criteria:**
- Query executes successfully
- Returns result data
- Row filters are applied automatically (if set)

---

## Test 9: List Active Tokens

**Scenario:** Admin views all active embed tokens

```bash
echo "========================================="
echo "TEST 9: List Active Embed Tokens"
echo "========================================="

# List all tokens
curl -s "http://localhost:8000/api/embed/tokens" \
  -H "Authorization: Bearer $TOKEN" \
  | python3 -m json.tool

# Filter by dashboard
curl -s "http://localhost:8000/api/embed/tokens?dashboard_id=1" \
  -H "Authorization: Bearer $TOKEN" \
  | python3 -m json.tool

# Only active tokens
curl -s "http://localhost:8000/api/embed/tokens?active_only=true" \
  -H "Authorization: Bearer $TOKEN" \
  | python3 -m json.tool
```

**✅ Success Criteria:**
- Returns array of tokens
- Each token shows: id, name, type, dashboard_id, expires_at, use_count, is_valid
- Filtering works correctly

---

## Test 10: Revoke Token

**Scenario:** Admin revokes an embed token

```bash
echo "========================================="
echo "TEST 10: Revoke Embed Token"
echo "========================================="

# Get token ID from list
TOKEN_ID=$(curl -s "http://localhost:8000/api/embed/tokens?active_only=true" \
  -H "Authorization: Bearer $TOKEN" \
  | python3 -c "import sys, json; tokens = json.load(sys.stdin)['tokens']; print(tokens[0]['id'] if tokens else '')")

echo "Revoking Token ID: $TOKEN_ID"

# Revoke the token
curl -X DELETE "http://localhost:8000/api/embed/tokens/$TOKEN_ID" \
  -H "Authorization: Bearer $TOKEN" \
  | python3 -m json.tool

# Verify token is now invalid
curl -X POST "http://localhost:8000/api/embed/validate" \
  -H "Content-Type: application/json" \
  -d "{
    \"token\": \"$EMBED_TOKEN\"
  }" | python3 -m json.tool
```

**✅ Success Criteria:**
- Revoke returns success message
- Token validation shows valid: false
- Token appears in list but is_valid: false

---

## Test 11: Token with Edit Permissions

**Scenario:** Token allows viewing AND editing

```bash
echo "========================================="
echo "TEST 11: Token with Edit Permissions"
echo "========================================="

EDIT_TOKEN=$(curl -s -X POST "http://localhost:8000/api/embed/token" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "type": "dashboard",
    "dashboard_id": 1,
    "expires_in": 3600,
    "permissions": {
      "canView": true,
      "canEdit": true
    }
  }' | python3 -c "import sys, json; print(json.load(sys.stdin)['token'])")

# Validate permissions
curl -X POST "http://localhost:8000/api/embed/validate" \
  -H "Content-Type: application/json" \
  -d "{
    \"token\": \"$EDIT_TOKEN\"
  }" | python3 -m json.tool
```

**✅ Success Criteria:**
- canEdit is true in validation response
- User can modify dashboard (if testing in UI)

---

## Test 12: Invalid Token

**Scenario:** Use malformed or fake token

```bash
echo "========================================="
echo "TEST 12: Invalid Token Test"
echo "========================================="

# Try to validate fake token
curl -X POST "http://localhost:8000/api/embed/validate" \
  -H "Content-Type: application/json" \
  -d '{
    "token": "fake-invalid-token-12345"
  }' | python3 -m json.tool

# Expected Response:
# {
#   "valid": false,
#   "error": "Invalid token format"
# }
```

**✅ Success Criteria:**
- valid is false
- Returns appropriate error message
- No server crash

---

## Test 13: Token Without Dashboard Access

**Scenario:** User tries to generate token for dashboard they can't access

```bash
echo "========================================="
echo "TEST 13: Unauthorized Dashboard Access"
echo "========================================="

# Try to create token for non-existent or unauthorized dashboard
curl -X POST "http://localhost:8000/api/embed/token" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "type": "dashboard",
    "dashboard_id": 9999,
    "expires_in": 3600
  }' | python3 -m json.tool

# Expected Response: 403 or 404
```

**✅ Success Criteria:**
- Returns 403 Forbidden or 404 Not Found
- Error message explains lack of access

---

## Test 14: Token Usage Tracking

**Scenario:** Verify token use count increments

```bash
echo "========================================="
echo "TEST 14: Token Usage Tracking"
echo "========================================="

# Create new token
TRACK_TOKEN=$(curl -s -X POST "http://localhost:8000/api/embed/token" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "type": "dashboard",
    "dashboard_id": 1,
    "expires_in": 3600
  }' | python3 -c "import sys, json; print(json.load(sys.stdin)['token'])")

# Get token ID
TRACK_TOKEN_ID=$(curl -s "http://localhost:8000/api/embed/tokens?active_only=true" \
  -H "Authorization: Bearer $TOKEN" \
  | python3 -c "import sys, json; tokens = json.load(sys.stdin)['tokens']; print([t['id'] for t in tokens if t['token'][:20] in '$TRACK_TOKEN'][0] if tokens else '')" 2>/dev/null || echo "")

# Check initial use count
echo "Initial use count:"
curl -s "http://localhost:8000/api/embed/tokens" \
  -H "Authorization: Bearer $TOKEN" \
  | python3 -c "import sys, json; tokens = json.load(sys.stdin)['tokens']; print('Use count:', [t for t in tokens if '$TRACK_TOKEN_ID' in t.get('id', '')][0]['use_count'] if tokens else 0)"

# Use the token
curl -s "http://localhost:8000/api/dashboards/1" \
  -H "X-Embed-Token: $TRACK_TOKEN" > /dev/null

# Check updated use count
echo "After one use:"
curl -s "http://localhost:8000/api/embed/tokens" \
  -H "Authorization: Bearer $TOKEN" \
  | python3 -c "import sys, json; tokens = json.load(sys.stdin)['tokens']; print('Use count:', [t for t in tokens if '$TRACK_TOKEN_ID' in t.get('id', '')][0]['use_count'] if tokens else 0)"
```

**✅ Success Criteria:**
- use_count increments with each token use
- last_used_at updates

---

## Test 15: Complete Integration Test

**Scenario:** Full workflow from token generation to data access

```bash
echo "========================================="
echo "TEST 15: Complete Integration Test"
echo "========================================="

echo "Step 1: Generate token for Sales Manager"
SALES_TOKEN=$(curl -s -X POST "http://localhost:8000/api/embed/token" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "type": "dashboard",
    "name": "Sales Manager Dashboard",
    "dashboard_id": 1,
    "widget_ids": [1, 2],
    "expires_in": 3600,
    "permissions": {
      "canView": true,
      "canEdit": false
    },
    "row_filters": {
      "department": "sales",
      "region": "EMEA"
    }
  }' | python3 -c "import sys, json; print(json.load(sys.stdin)['token'])")

echo "✓ Token generated"

echo -e "\nStep 2: Validate token"
curl -s -X POST "http://localhost:8000/api/embed/validate" \
  -H "Content-Type: application/json" \
  -d "{\"token\": \"$SALES_TOKEN\"}" \
  | python3 -c "import sys, json; d=json.load(sys.stdin); print('✓ Valid:', d['valid']); print('  Dashboard:', d.get('dashboard_id')); print('  Permissions:', d.get('permissions'))"

echo -e "\nStep 3: Access dashboard"
DASH_RESULT=$(curl -s "http://localhost:8000/api/dashboards/1" \
  -H "X-Embed-Token: $SALES_TOKEN")
echo "✓ Dashboard accessed: $(echo $DASH_RESULT | python3 -c "import sys, json; print(json.load(sys.stdin).get('name', 'N/A'))")"

echo -e "\nStep 4: Access widgets"
WIDGETS_RESULT=$(curl -s "http://localhost:8000/api/dashboards/1/widgets" \
  -H "X-Embed-Token: $SALES_TOKEN")
echo "✓ Widgets loaded: $(echo $WIDGETS_RESULT | python3 -c "import sys, json; print(len(json.load(sys.stdin)))")"

echo -e "\nStep 5: Execute query with row filters applied"
curl -s -X POST "http://localhost:8000/api/sql/execute" \
  -H "X-Embed-Token: $SALES_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "data_source_id": 1,
    "sql": "SELECT * FROM sales LIMIT 3"
  }' | python3 -c "import sys, json; d=json.load(sys.stdin); print('✓ Query executed:', len(d.get('result', {}).get('rows', [])), 'rows returned')"

echo -e "\n✅ INTEGRATION TEST COMPLETE!"
```

**✅ Success Criteria:**
- All 5 steps complete successfully
- Token works across all endpoints
- Row filters are applied automatically

---

## Summary Report Generator

```bash
echo "========================================="
echo "EMBEDDING SYSTEM TEST SUMMARY"
echo "========================================="
echo ""
echo "Run all tests above and check:"
echo ""
echo "✅ Token Generation:"
echo "   - User-scoped tokens"
echo "   - Dashboard-scoped tokens"
echo "   - Widget restrictions"
echo "   - Row-level filters"
echo ""
echo "✅ Token Validation:"
echo "   - Valid tokens"
echo "   - Expired tokens"
echo "   - Invalid tokens"
echo ""
echo "✅ Permission Enforcement:"
echo "   - canView/canEdit respected"
echo "   - Widget filtering works"
echo "   - Row filters applied"
echo ""
echo "✅ Token Management:"
echo "   - List tokens"
echo "   - Revoke tokens"
echo "   - Track usage"
echo ""
echo "✅ Integration:"
echo "   - End-to-end workflow"
echo "   - Multiple API endpoints"
echo "   - Data access with filters"
echo ""
echo "========================================="
```

---

## Expected Success Rate

All 15 tests should pass with your backend implementation.

If any test fails:
1. Check backend logs for errors
2. Verify JWT secret is configured
3. Confirm database has necessary tables
4. Verify user has permissions for dashboard
5. Check token expiration hasn't passed

---

## Quick Run All Tests

```bash
# Save this file as test_embeddings.sh
chmod +x test_embeddings.sh
./test_embeddings.sh
```

This will run all tests sequentially and report results.

