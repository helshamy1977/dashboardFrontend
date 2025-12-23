# 🧪 Updated API Testing Commands - Port 8000

All curl commands updated for backend running on **port 8000**.

---

## Quick Test (Registration)

```bash
curl -X POST "http://localhost:8000/api/auth/register" -H "Content-Type: application/json" -d '{"email":"admin@testcompany.com","password":"TestPass123!","name":"Test Admin","tenant_name":"Test Company"}'
```

**Save the token from response:**
```bash
export TOKEN="your-token-here"
```

---

## All Test Commands (Copy-Paste Ready)

### 1. User Registration
```bash
curl -X POST "http://localhost:8000/api/auth/register" -H "Content-Type: application/json" -d '{"email":"admin@testcompany.com","password":"TestPass123!","name":"Test Admin","tenant_name":"Test Company"}'
```

### 2. User Login
```bash
curl -X POST "http://localhost:8000/api/auth/login" -H "Content-Type: application/json" -d '{"email":"admin@testcompany.com","password":"TestPass123!"}'
```

### 3. Get Current User
```bash
curl -X GET "http://localhost:8000/api/v2/auth/me" -H "Authorization: Bearer $TOKEN"
```

### 4. List Tenant Users
```bash
curl -X GET "http://localhost:8000/api/tenant/users" -H "Authorization: Bearer $TOKEN"
```

### 5. List Admin Users
```bash
curl -X GET "http://localhost:8000/api/admin/users" -H "Authorization: Bearer $TOKEN"
```

### 6. List Tenant Roles
```bash
curl -X GET "http://localhost:8000/api/tenant/roles" -H "Authorization: Bearer $TOKEN"
```

### 7. List Admin Roles
```bash
curl -X GET "http://localhost:8000/api/admin/roles" -H "Authorization: Bearer $TOKEN"
```

### 8. Send User Invitation
```bash
curl -X POST "http://localhost:8000/api/tenant/users/invite" -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" -d '{"email":"newuser@testcompany.com","name":"New User","role_ids":[],"message":"Welcome!"}'
```

### 9. List Pending Invitations
```bash
curl -X GET "http://localhost:8000/api/tenant/invitations" -H "Authorization: Bearer $TOKEN"
```

### 10. Verify Invitation (Public)
```bash
curl -X GET "http://localhost:8000/api/tenant/invitations/verify?token=$INVITE_TOKEN"
```

### 11. Resend Invitation
```bash
curl -X POST "http://localhost:8000/api/tenant/invitations/$INVITATION_ID/resend" -H "Authorization: Bearer $TOKEN"
```

### 12. Accept Invitation
```bash
curl -X POST "http://localhost:8000/api/tenant/invitations/accept" -H "Content-Type: application/json" -d '{"token":"'"$INVITE_TOKEN"'","password":"NewUserPass123!","name":"New User"}'
```

### 13. Create User Directly
```bash
curl -X POST "http://localhost:8000/api/admin/users" -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" -d '{"email":"directuser@testcompany.com","name":"Direct User","password":"DirectPass123!","role_ids":[],"must_change_password":true,"is_active":true}'
```

### 14. Update User
```bash
curl -X PUT "http://localhost:8000/api/admin/users/$USER_ID" -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" -d '{"name":"Updated Name","is_active":true}'
```

### 15. Reset Password
```bash
curl -X POST "http://localhost:8000/api/admin/users/$USER_ID/reset-password" -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" -d '{"password":"NewTempPass123!","must_change_password":true}'
```

### 16. Get Dashboard Permissions
```bash
export DASHBOARD_ID="1"
curl -X GET "http://localhost:8000/api/dashboards/$DASHBOARD_ID/permissions" -H "Authorization: Bearer $TOKEN"
```

### 17. Update Dashboard Permission
```bash
curl -X POST "http://localhost:8000/api/dashboards/$DASHBOARD_ID/permissions/roles" -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" -d '{"roleName":"Admin","canView":true,"canEdit":true,"canManage":true}'
```

### 18. List API Tokens
```bash
curl -X GET "http://localhost:8000/api/admin/api-tokens" -H "Authorization: Bearer $TOKEN"
```

### 19. Create API Token
```bash
curl -X POST "http://localhost:8000/api/admin/api-tokens" -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" -d '{"name":"Test Token","expires_in_days":90,"permissions":{"dashboards":[],"scopes":["read"]}}'
```

### 20. Validate API Token
```bash
curl -X GET "http://localhost:8000/api/v2/auth/me" -H "Authorization: Bearer $API_TOKEN"
```

### 21. Revoke API Token
```bash
curl -X DELETE "http://localhost:8000/api/admin/api-tokens/$API_TOKEN_ID" -H "Authorization: Bearer $TOKEN"
```

### 22. Cancel Invitation
```bash
curl -X DELETE "http://localhost:8000/api/tenant/invitations/$INVITATION_ID" -H "Authorization: Bearer $TOKEN"
```

### 23. Deactivate User
```bash
curl -X POST "http://localhost:8000/api/tenant/users/$USER_ID/deactivate" -H "Authorization: Bearer $TOKEN"
```

### 24. Delete User
```bash
curl -X DELETE "http://localhost:8000/api/admin/users/$USER_ID" -H "Authorization: Bearer $TOKEN"
```

### 25. Invalid Login (Should Fail)
```bash
curl -X POST "http://localhost:8000/api/auth/login" -H "Content-Type: application/json" -d '{"email":"wrong@example.com","password":"Wrong!"}'
```

### 26. Unauthorized Access (Should Fail)
```bash
curl -X GET "http://localhost:8000/api/tenant/users"
```

---

**Updated:** December 21, 2025  
**Backend Port:** 8000  
**Frontend Port:** 3000

