# API Testing Guide - Manual curl Commands
## Complete Backend Validation

Run these commands one by one to test each endpoint.

---

## Setup

```bash
# Set base URL
export API_BASE="http://localhost:8000"

# Install jq for JSON parsing (optional but recommended)
# macOS: brew install jq
# Ubuntu: sudo apt install jq
```

---

## 🧪 Test 1: User Registration (Creates Tenant)

**Creates a new tenant and admin user**

```bash
curl -X POST "$API_BASE/api/auth/register" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@testcompany.com",
    "password": "TestPass123!",
    "name": "Test Admin",
    "tenant_name": "Test Company"
  }' | jq '.'
```

**Expected Response (201):**
```json
{
  "success": true,
  "message": "Registration successful",
  "user": {
    "id": "uuid",
    "email": "admin@testcompany.com",
    "name": "Test Admin",
    "is_tenant_owner": true
  },
  "tenant": {
    "id": "uuid",
    "name": "Test Company",
    "slug": "test-company"
  },
  "token": "eyJhbGciOiJIUzI1NiIs..."
}
```

**Save the token:**
```bash
export ADMIN_TOKEN="eyJhbGciOiJIUzI1NiIs..." # Replace with actual token from response
```

---

## 🧪 Test 2: User Login

**Login with credentials**

```bash
curl -X POST "$API_BASE/api/auth/login" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@testcompany.com",
    "password": "TestPass123!"
  }' | jq '.'
```

**Expected Response (200):**
```json
{
  "success": true,
  "token": "eyJhbGci...",
  "user": {
    "id": "uuid",
    "email": "admin@testcompany.com",
    "name": "Test Admin",
    "tenant_id": "uuid",
    "is_tenant_owner": true,
    "roles": [
      {
        "id": "uuid",
        "name": "Admin",
        "permissions": ["..."]
      }
    ]
  }
}
```

---

## 🧪 Test 3: Get Current User

**Get authenticated user info**

```bash
curl -X GET "$API_BASE/api/v2/auth/me" \
  -H "Authorization: Bearer $ADMIN_TOKEN" | jq '.'
```

**Expected Response (200):**
```json
{
  "user": {
    "id": "uuid",
    "email": "admin@testcompany.com",
    "name": "Test Admin",
    "tenant_id": "uuid",
    "is_tenant_owner": true,
    "roles": [...]
  },
  "tenant": {
    "id": "uuid",
    "name": "Test Company"
  }
}
```

---

## 🧪 Test 4: List Users

**Get all users in tenant**

```bash
# Option 1: /api/tenant/users
curl -X GET "$API_BASE/api/tenant/users" \
  -H "Authorization: Bearer $ADMIN_TOKEN" | jq '.'

# Option 2: /api/admin/users (if different)
curl -X GET "$API_BASE/api/admin/users" \
  -H "Authorization: Bearer $ADMIN_TOKEN" | jq '.'
```

**Expected Response (200):**
```json
{
  "users": [
    {
      "id": "uuid",
      "email": "admin@testcompany.com",
      "name": "Test Admin",
      "is_active": true,
      "is_tenant_owner": true,
      "roles": [...],
      "last_login": "2025-12-21T10:30:00Z",
      "created_at": "2025-12-21T09:00:00Z"
    }
  ]
}
```

---

## 🧪 Test 5: List Roles

**Get all roles in tenant**

```bash
# Option 1: /api/tenant/roles
curl -X GET "$API_BASE/api/tenant/roles" \
  -H "Authorization: Bearer $ADMIN_TOKEN" | jq '.'

# Option 2: /api/admin/roles (if alias exists)
curl -X GET "$API_BASE/api/admin/roles" \
  -H "Authorization: Bearer $ADMIN_TOKEN" | jq '.'
```

**Expected Response (200):**
```json
{
  "roles": [
    {
      "id": "uuid",
      "name": "Admin",
      "description": "Full system access",
      "permissions": ["view_dashboards", "edit_dashboards", "manage_users", ...],
      "is_system": true
    },
    {
      "id": "uuid",
      "name": "Analyst",
      "description": "Can view and edit dashboards",
      "permissions": ["view_dashboards", "edit_dashboards"]
    }
  ]
}
```

**Save a role ID:**
```bash
export ROLE_ID="uuid-from-above" # Replace with actual role ID
```

---

## 🧪 Test 6: Send User Invitation

**Invite a new user via email**

```bash
curl -X POST "$API_BASE/api/tenant/users/invite" \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "newuser@testcompany.com",
    "name": "New User",
    "role_ids": ["'$ROLE_ID'"],
    "message": "Welcome to our analytics platform!"
  }' | jq '.'
```

**Expected Response (201):**
```json
{
  "success": true,
  "message": "Invitation sent successfully",
  "email_sent": true,
  "invitation": {
    "id": "uuid",
    "email": "newuser@testcompany.com",
    "status": "pending"
  },
  "token": "invitation-token-abc123..."
}
```

**Save invitation token and ID:**
```bash
export INVITE_TOKEN="invitation-token-abc123..." # From response
export INVITATION_ID="uuid" # From response
```

---

## 🧪 Test 7: List Pending Invitations

**Get all pending invitations**

```bash
curl -X GET "$API_BASE/api/tenant/invitations" \
  -H "Authorization: Bearer $ADMIN_TOKEN" | jq '.'
```

**Expected Response (200):**
```json
{
  "invitations": [
    {
      "id": "uuid",
      "email": "newuser@testcompany.com",
      "name": "New User",
      "status": "pending",
      "roles": ["Analyst"],
      "invited_by": "Test Admin",
      "created_at": "2025-12-21T10:00:00Z",
      "expires_at": "2025-12-28T10:00:00Z"
    }
  ]
}
```

---

## 🧪 Test 8: Verify Invitation (Public - No Auth)

**Verify invitation token (public endpoint)**

```bash
curl -X GET "$API_BASE/api/tenant/invitations/verify?token=$INVITE_TOKEN" | jq '.'
```

**Expected Response (200):**
```json
{
  "email": "newuser@testcompany.com",
  "name": "New User",
  "tenant_name": "Test Company",
  "inviter_name": "Test Admin",
  "roles": ["Analyst"],
  "message": "Welcome to our analytics platform!",
  "expires_at": "2025-12-28T10:00:00Z"
}
```

---

## 🧪 Test 9: Resend Invitation

**Resend invitation email with new token**

```bash
curl -X POST "$API_BASE/api/tenant/invitations/$INVITATION_ID/resend" \
  -H "Authorization: Bearer $ADMIN_TOKEN" | jq '.'
```

**Expected Response (200):**
```json
{
  "success": true,
  "message": "Invitation resent successfully",
  "email_sent": true
}
```

---

## 🧪 Test 10: Accept Invitation

**User accepts invitation and creates account**

```bash
curl -X POST "$API_BASE/api/tenant/invitations/accept" \
  -H "Content-Type: application/json" \
  -d '{
    "token": "'$INVITE_TOKEN'",
    "password": "NewUserPass123!",
    "name": "New User"
  }' | jq '.'
```

**Expected Response (200):**
```json
{
  "success": true,
  "message": "Account created successfully",
  "user": {
    "id": "uuid",
    "email": "newuser@testcompany.com",
    "name": "New User"
  },
  "token": "eyJhbGci..."
}
```

---

## 🧪 Test 11: Create User Directly (Admin)

**Create user without invitation (direct creation)**

```bash
curl -X POST "$API_BASE/api/admin/users" \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "directuser@testcompany.com",
    "name": "Direct User",
    "password": "DirectPass123!",
    "role_ids": ["'$ROLE_ID'"],
    "must_change_password": true,
    "is_active": true
  }' | jq '.'
```

**Expected Response (201):**
```json
{
  "id": "uuid",
  "email": "directuser@testcompany.com",
  "name": "Direct User",
  "roles": [...],
  "is_active": true,
  "must_change_password": true
}
```

**Save user ID:**
```bash
export USER_ID="uuid" # From response
```

---

## 🧪 Test 12: Update User

**Update user details**

```bash
curl -X PUT "$API_BASE/api/admin/users/$USER_ID" \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Updated User Name",
    "role_ids": ["'$ROLE_ID'"],
    "is_active": true
  }' | jq '.'
```

**Expected Response (200):**
```json
{
  "id": "uuid",
  "email": "directuser@testcompany.com",
  "name": "Updated User Name",
  "roles": [...],
  "is_active": true
}
```

---

## 🧪 Test 13: Reset User Password (Admin)

**Admin resets user password**

```bash
curl -X POST "$API_BASE/api/admin/users/$USER_ID/reset-password" \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "password": "NewTempPass123!",
    "must_change_password": true
  }' | jq '.'
```

**Expected Response (200):**
```json
{
  "success": true,
  "message": "Password reset successfully"
}
```

---

## 🧪 Test 14: Get Dashboard Permissions

**Get permissions for a specific dashboard**

```bash
# Replace DASHBOARD_ID with actual dashboard ID from your database
export DASHBOARD_ID="1"

curl -X GET "$API_BASE/api/dashboards/$DASHBOARD_ID/permissions" \
  -H "Authorization: Bearer $ADMIN_TOKEN" | jq '.'
```

**Expected Response (200):**
```json
{
  "dashboardId": "1",
  "dashboardName": "Sales Dashboard",
  "roles": [
    {
      "id": "uuid",
      "name": "Admin",
      "permissions": [...]
    }
  ],
  "dashboardPermissions": [
    {
      "roleId": "uuid",
      "roleName": "Admin",
      "canView": true,
      "canEdit": true,
      "canManage": true
    }
  ],
  "widgets": [...],
  "widgetPermissions": [...]
}
```

---

## 🧪 Test 15: Update Dashboard Permission (Per Role)

**Update permission for a single role**

```bash
curl -X POST "$API_BASE/api/dashboards/$DASHBOARD_ID/permissions/roles" \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "roleName": "Analyst",
    "canView": true,
    "canEdit": false,
    "canManage": false
  }' | jq '.'
```

**Expected Response (200):**
```json
{
  "success": true,
  "message": "Permission updated"
}
```

---

## 🧪 Test 16: List API Tokens

**Get all API tokens**

```bash
curl -X GET "$API_BASE/api/admin/api-tokens" \
  -H "Authorization: Bearer $ADMIN_TOKEN" | jq '.'
```

**Expected Response (200):**
```json
{
  "tokens": [
    {
      "id": "uuid",
      "name": "Production Embed",
      "permissions": {
        "dashboards": [],
        "scopes": ["read"]
      },
      "expires_at": "2026-03-21T00:00:00Z",
      "last_used_at": "2025-12-20T15:30:00Z",
      "is_active": true,
      "created_at": "2025-12-21T10:00:00Z"
    }
  ]
}
```

---

## 🧪 Test 17: Create API Token

**Generate new API token**

```bash
curl -X POST "$API_BASE/api/admin/api-tokens" \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Test Embed Token",
    "expires_in_days": 90,
    "permissions": {
      "dashboards": [],
      "scopes": ["read"]
    }
  }' | jq '.'
```

**Expected Response (201):**
```json
{
  "success": true,
  "token": "test-company_abc123def456...",
  "message": "Token created. Store it securely - it won't be shown again.",
  "token_info": {
    "id": "uuid",
    "name": "Test Embed Token",
    "created_at": "2025-12-21T11:00:00Z",
    "expires_at": "2026-03-21T11:00:00Z"
  }
}
```

**Save API token:**
```bash
export API_TOKEN="test-company_abc123def456..." # From response
export API_TOKEN_ID="uuid" # From response
```

---

## 🧪 Test 18: Validate API Token

**Test API token authentication**

```bash
curl -X GET "$API_BASE/api/v2/auth/me" \
  -H "Authorization: Bearer $API_TOKEN" | jq '.'
```

**Expected Response (200):**
```json
{
  "user": {
    "id": "uuid",
    "tenant_id": "uuid",
    "via_api_token": true
  },
  "token": {
    "name": "Test Embed Token",
    "permissions": {...}
  }
}
```

---

## 🧪 Test 19: Revoke API Token

**Delete/revoke API token**

```bash
curl -X DELETE "$API_BASE/api/admin/api-tokens/$API_TOKEN_ID" \
  -H "Authorization: Bearer $ADMIN_TOKEN" | jq '.'
```

**Expected Response (200):**
```json
{
  "success": true,
  "message": "Token revoked successfully"
}
```

---

## 🧪 Test 20: Cancel Invitation

**Cancel pending invitation**

```bash
curl -X DELETE "$API_BASE/api/tenant/invitations/$INVITATION_ID" \
  -H "Authorization: Bearer $ADMIN_TOKEN" | jq '.'
```

**Expected Response (200):**
```json
{
  "success": true,
  "message": "Invitation cancelled"
}
```

---

## 🧪 Test 21: Deactivate User

**Deactivate a user account**

```bash
curl -X POST "$API_BASE/api/tenant/users/$USER_ID/deactivate" \
  -H "Authorization: Bearer $ADMIN_TOKEN" | jq '.'
```

**Expected Response (200):**
```json
{
  "success": true,
  "message": "User deactivated"
}
```

---

## 🧪 Test 22: Delete User

**Delete user (or soft delete)**

```bash
curl -X DELETE "$API_BASE/api/admin/users/$USER_ID" \
  -H "Authorization: Bearer $ADMIN_TOKEN" | jq '.'
```

**Expected Response (200):**
```json
{
  "success": true,
  "message": "User deleted successfully"
}
```

---

## 🧪 Test 23: Invalid Login (Should Fail)

**Test with wrong credentials**

```bash
curl -X POST "$API_BASE/api/auth/login" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "wrong@example.com",
    "password": "WrongPass!"
  }' | jq '.'
```

**Expected Response (401):**
```json
{
  "error": "Invalid credentials"
}
```

---

## 🧪 Test 24: Unauthorized Access (Should Fail)

**Try to access protected endpoint without token**

```bash
curl -X GET "$API_BASE/api/tenant/users" \
  -H "Content-Type: application/json" | jq '.'
```

**Expected Response (401):**
```json
{
  "error": "Unauthorized",
  "message": "No token provided"
}
```

---

## ✅ Validation Checklist

Run through all tests and mark as complete:

- [ ] **Test 1**: User Registration - Creates tenant and admin
- [ ] **Test 2**: User Login - Returns JWT token
- [ ] **Test 3**: Get Current User - Returns user info
- [ ] **Test 4**: List Users - Shows all tenant users
- [ ] **Test 5**: List Roles - Shows all tenant roles
- [ ] **Test 6**: Send Invitation - Sends email successfully
- [ ] **Test 7**: List Invitations - Shows pending invitations
- [ ] **Test 8**: Verify Invitation - Returns invitation details
- [ ] **Test 9**: Resend Invitation - Sends new email
- [ ] **Test 10**: Accept Invitation - Creates account
- [ ] **Test 11**: Create User Directly - Admin creates user
- [ ] **Test 12**: Update User - Updates user details
- [ ] **Test 13**: Reset Password - Admin resets password
- [ ] **Test 14**: Get Dashboard Permissions - Returns permissions
- [ ] **Test 15**: Update Dashboard Permission - Updates role permission
- [ ] **Test 16**: List API Tokens - Shows all tokens
- [ ] **Test 17**: Create API Token - Generates new token
- [ ] **Test 18**: Validate API Token - Token works for auth
- [ ] **Test 19**: Revoke API Token - Deletes token
- [ ] **Test 20**: Cancel Invitation - Cancels pending invite
- [ ] **Test 21**: Deactivate User - Deactivates account
- [ ] **Test 22**: Delete User - Removes user
- [ ] **Test 23**: Invalid Login - Properly rejects
- [ ] **Test 24**: Unauthorized Access - Blocks access

---

## 🐛 Common Issues

### Issue: "Connection refused"
- **Check**: Backend is running on port 5001
- **Fix**: `cd backend && python app.py` or `flask run`

### Issue: "Unauthorized" on all requests
- **Check**: Token is set correctly
- **Fix**: Re-run login and copy the exact token

### Issue: "Email not sent"
- **Check**: SendGrid credentials in .env
- **Fix**: Verify SMTP_* variables are set

### Issue: "Dashboard not found"
- **Check**: Dashboard exists in database
- **Fix**: Create a dashboard first or use existing ID

---

## 📊 Quick Results Summary

After running all tests, you should see:

✅ **Authentication**: Registration, Login, Token validation  
✅ **User Management**: Create, Update, Delete, Deactivate  
✅ **Invitations**: Send, Verify, Accept, Resend, Cancel  
✅ **Roles**: List roles, Assign roles  
✅ **Permissions**: Get and Update dashboard permissions  
✅ **API Tokens**: Create, List, Validate, Revoke  
✅ **Error Handling**: Invalid requests properly rejected  

---

**Last Updated**: December 21, 2025  
**Backend Port**: 5001  
**Total Tests**: 24

