# Roles API Endpoint Fix (Dec 22, 2025)

## Issue
Frontend was calling `/api/admin/roles` but backend uses `/api/v2/tenant/roles` for tenant-specific role management.

## Error
```
Failed to load roles from /api/admin/roles
Console Error: 404 Not Found
```

## Root Cause
API endpoint mismatch between frontend and backend. The backend authentication system uses `/api/v2/*` prefix for v2 endpoints.

## Backend API Structure
Based on the authentication system:
- Auth endpoints: `/api/v2/auth/*`
- Tenant endpoints: `/api/v2/tenant/*`
- User management: `/api/v2/tenant/users`
- **Role management: `/api/v2/tenant/roles`** ← Correct endpoint

## Files Updated

### 1. `/app/admin/roles/page.js`
**Line 91:** Load roles
```javascript
// OLD (WRONG)
const res = await authFetch(`${API_BASE}/api/admin/roles`);

// NEW (CORRECT)
const res = await authFetch(`${API_BASE}/api/v2/tenant/roles`);
```

**Line 190:** Update role
```javascript
// OLD (WRONG)
res = await authFetch(`${API_BASE}/api/admin/roles/${editingRole.id}`, {

// NEW (CORRECT)
res = await authFetch(`${API_BASE}/api/v2/tenant/roles/${editingRole.id}`, {
```

**Line 196:** Create role
```javascript
// OLD (WRONG)
res = await authFetch(`${API_BASE}/api/admin/roles`, {

// NEW (CORRECT)
res = await authFetch(`${API_BASE}/api/v2/tenant/roles`, {
```

**Line 222:** Delete role
```javascript
// OLD (WRONG)
const res = await authFetch(`${API_BASE}/api/admin/roles/${deletingRole.id}`, {

// NEW (CORRECT)
const res = await authFetch(`${API_BASE}/api/v2/tenant/roles/${deletingRole.id}`, {
```

### 2. `/app/admin/dashboards/[dashboardId]/permissions/page.js`
**Line 66:** Load roles for permission management
```javascript
// OLD (WRONG)
const rolesRes = await fetch(`${API_BASE}/api/admin/roles`, {

// NEW (CORRECT)
const rolesRes = await fetch(`${API_BASE}/api/v2/tenant/roles`, {
```

## Backend Endpoints Required

The backend must implement these role management endpoints:

### List Roles (GET)
```http
GET /api/v2/tenant/roles
Authorization: Bearer {token}

Response:
{
  "roles": [
    {
      "id": "uuid",
      "name": "role-name",
      "description": "Role description",
      "permissions": ["permission1", "permission2"],
      "is_system": false,
      "created_at": "2025-12-22T..."
    }
  ]
}
```

### Create Role (POST)
```http
POST /api/v2/tenant/roles
Authorization: Bearer {token}
Content-Type: application/json

Request:
{
  "name": "role-name",
  "description": "Role description",
  "permissions": ["permission1", "permission2"],
  "is_system": false
}

Response:
{
  "id": "uuid",
  "name": "role-name",
  ...
}
```

### Update Role (PUT)
```http
PUT /api/v2/tenant/roles/{role_id}
Authorization: Bearer {token}
Content-Type: application/json

Request:
{
  "name": "role-name",
  "description": "Updated description",
  "permissions": ["permission1", "permission2", "permission3"]
}

Response:
{
  "id": "uuid",
  "name": "role-name",
  ...
}
```

### Delete Role (DELETE)
```http
DELETE /api/v2/tenant/roles/{role_id}
Authorization: Bearer {token}

Response:
{
  "success": true
}
```

## Database Schema

The roles table should be tenant-specific:

```sql
CREATE TABLE roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name VARCHAR(100) NOT NULL,
  description TEXT,
  permissions TEXT[], -- Array of permission strings
  is_system BOOLEAN DEFAULT FALSE, -- System roles can't be deleted
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  
  UNIQUE(tenant_id, name) -- Role names must be unique per tenant
);

CREATE INDEX idx_roles_tenant ON roles(tenant_id);
```

## Permission System

Permissions follow this naming pattern:
- `dashboard.view` - View dashboards
- `dashboard.create` - Create dashboards
- `dashboard.edit` - Edit dashboards
- `dashboard.delete` - Delete dashboards
- `query.view` - View queries
- `query.create` - Create queries
- `query.execute_raw` - Execute raw SQL
- `datasource.view` - View data sources
- `admin.users` - Manage users
- `admin.roles` - Manage roles
- `admin.settings` - System settings

## Testing

```bash
# 1. Login as tenant owner
TOKEN=$(curl -s -X POST "http://localhost:8000/api/v2/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"email":"owner@example.com","password":"password"}' \
  | jq -r '.token')

# 2. List roles
curl "http://localhost:8000/api/v2/tenant/roles" \
  -H "Authorization: Bearer $TOKEN"

# 3. Create role
curl -X POST "http://localhost:8000/api/v2/tenant/roles" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "analyst",
    "description": "Data analyst role",
    "permissions": ["dashboard.view", "query.view", "query.create"]
  }'

# 4. Update role
curl -X PUT "http://localhost:8000/api/v2/tenant/roles/{role_id}" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "description": "Updated description",
    "permissions": ["dashboard.view", "dashboard.edit", "query.view"]
  }'

# 5. Delete role
curl -X DELETE "http://localhost:8000/api/v2/tenant/roles/{role_id}" \
  -H "Authorization: Bearer $TOKEN"
```

## Status
✅ Frontend updated to use correct endpoints
⏳ Backend needs to implement `/api/v2/tenant/roles` CRUD operations

## Next Steps
1. Implement backend role management endpoints at `/api/v2/tenant/roles`
2. Test role creation, editing, and deletion
3. Verify tenant isolation (roles are scoped to tenant)
4. Test permission-based access control

---

**All frontend files updated and ready for backend implementation!**

