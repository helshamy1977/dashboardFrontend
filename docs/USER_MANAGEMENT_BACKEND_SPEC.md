# User Management Backend API Specification

This document outlines the backend API endpoints required for the full User Management and RBAC system.

## Overview

The frontend implements:
- **Admin User Management** (`/admin/users`) - Create, edit, delete users, assign roles
- **Admin Role Management** (`/admin/roles`) - Define roles with granular permissions
- **First-Login Password Change** (`/change-password`) - Force password change on first login
- **RBAC Enforcement** - Middleware checks for admin routes

## Required Backend Endpoints

### 1. Authentication Endpoints

#### `POST /api/auth/login`

Authenticates a user and returns session token.

**Request:**
```json
{
  "email": "user@example.com",
  "password": "password123"
}
```

**Response (200 OK):**
```json
{
  "user": {
    "id": 1,
    "email": "user@example.com",
    "name": "John Doe",
    "tenant_id": 1,
    "roles": [
      { "id": 1, "name": "Admin" },
      { "id": 2, "name": "Analyst" }
    ],
    "onboarding_completed": true,
    "must_change_password": false
  },
  "token": "jwt-access-token-here"
}
```

**Important Fields:**
- `must_change_password` - If `true`, frontend will redirect user to `/change-password`
- `roles` - Array of role objects with `id` and `name`
- `onboarding_completed` - If `false`, frontend redirects to `/onboarding`

---

#### `POST /api/auth/change-password`

Changes user password (used for first-login forced change).

**Request:**
```json
{
  "current_password": "temp-password",
  "new_password": "new-secure-password",
  "user_id": 1
}
```

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Password changed successfully"
}
```

**Backend Logic:**
1. Verify `current_password` matches stored hash
2. Validate `new_password` (min 8 chars, etc.)
3. Hash and store new password
4. Set `must_change_password = false` for user
5. Log password change in audit log

---

### 2. User Management Endpoints (Admin Only)

All endpoints require `Authorization: Bearer <token>` header and `admin` role.

#### `GET /api/admin/users`

Lists all users in the tenant.

**Response (200 OK):**
```json
{
  "users": [
    {
      "id": 1,
      "email": "admin@example.com",
      "name": "Admin User",
      "roles": [{ "id": 1, "name": "Admin" }],
      "is_active": true,
      "must_change_password": false,
      "last_login": "2024-01-15T10:30:00Z",
      "created_at": "2024-01-01T00:00:00Z"
    }
  ]
}
```

---

#### `POST /api/admin/users`

Creates a new user.

**Request:**
```json
{
  "email": "newuser@example.com",
  "name": "New User",
  "password": "temp-password-123",
  "role_ids": [2, 3],
  "must_change_password": true,
  "is_active": true
}
```

**Response (201 Created):**
```json
{
  "id": 5,
  "email": "newuser@example.com",
  "name": "New User",
  "roles": [
    { "id": 2, "name": "Analyst" },
    { "id": 3, "name": "Viewer" }
  ],
  "is_active": true,
  "must_change_password": true
}
```

**Backend Logic:**
1. Validate email is unique within tenant
2. Hash password using bcrypt
3. Create user record
4. Assign roles from `role_ids`
5. Send welcome email (optional)
6. Log user creation in audit log

---

#### `PUT /api/admin/users/{user_id}`

Updates an existing user.

**Request:**
```json
{
  "name": "Updated Name",
  "role_ids": [2],
  "is_active": false,
  "must_change_password": true,
  "password": "new-temp-password"  // Optional - only if resetting
}
```

**Response (200 OK):**
```json
{
  "id": 5,
  "email": "user@example.com",
  "name": "Updated Name",
  "roles": [{ "id": 2, "name": "Analyst" }],
  "is_active": false,
  "must_change_password": true
}
```

---

#### `DELETE /api/admin/users/{user_id}`

Deactivates or deletes a user.

**Response (200 OK):**
```json
{
  "success": true,
  "message": "User deleted successfully"
}
```

**Note:** Consider soft-delete (set `is_active = false`) instead of hard delete for audit purposes.

---

#### `POST /api/admin/users/{user_id}/reset-password`

Resets a user's password (admin action).

**Request:**
```json
{
  "password": "new-temp-password",
  "must_change_password": true
}
```

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Password reset successfully"
}
```

---

### 3. Role Management Endpoints (Admin Only)

#### `GET /api/admin/roles`

Lists all roles.

**Response (200 OK):**
```json
{
  "roles": [
    {
      "id": 1,
      "name": "Admin",
      "description": "Full system access",
      "is_system": true,
      "permissions": [
        "dashboard.view",
        "dashboard.create",
        "dashboard.edit",
        "dashboard.delete",
        "admin.users",
        "admin.roles"
      ],
      "user_count": 2
    }
  ]
}
```

---

#### `POST /api/admin/roles`

Creates a new role.

**Request:**
```json
{
  "name": "Data Engineer",
  "description": "Can create queries and manage data sources",
  "permissions": [
    "dashboard.view",
    "dashboard.create",
    "query.view",
    "query.create",
    "query.execute_raw",
    "datasource.view"
  ]
}
```

**Response (201 Created):**
```json
{
  "id": 4,
  "name": "Data Engineer",
  "description": "Can create queries and manage data sources",
  "permissions": [...],
  "user_count": 0
}
```

---

#### `PUT /api/admin/roles/{role_id}`

Updates an existing role.

**Request:**
```json
{
  "name": "Data Engineer",
  "description": "Updated description",
  "permissions": ["dashboard.view", "query.view"]
}
```

---

#### `DELETE /api/admin/roles/{role_id}`

Deletes a role (cannot delete system roles).

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Role deleted successfully"
}
```

---

### 4. Permission Keys

The frontend uses these permission keys for RBAC:

#### Dashboard Permissions
- `dashboard.view` - Can view dashboards
- `dashboard.create` - Can create new dashboards
- `dashboard.edit` - Can modify dashboard layout and widgets
- `dashboard.delete` - Can delete dashboards
- `dashboard.share` - Can share dashboards with others

#### Query Builder Permissions
- `query.view` - Can view saved queries
- `query.create` - Can create and execute queries
- `query.edit` - Can modify saved queries
- `query.delete` - Can delete saved queries
- `query.execute_raw` - Can write and execute raw SQL

#### Data Source Permissions
- `datasource.view` - Can see data source list and schema
- `datasource.create` - Can add new data sources
- `datasource.edit` - Can modify data source settings
- `datasource.delete` - Can remove data sources

#### Administration Permissions
- `admin.users` - Can manage users
- `admin.roles` - Can manage roles
- `admin.settings` - Can modify system settings
- `admin.audit` - Can view audit logs
- `admin.api_keys` - Can manage API keys

---

## Database Schema Suggestions

### Users Table
```sql
CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  tenant_id INTEGER REFERENCES tenants(id),
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  name VARCHAR(255),
  is_active BOOLEAN DEFAULT true,
  must_change_password BOOLEAN DEFAULT false,
  onboarding_completed BOOLEAN DEFAULT false,
  last_login TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);
```

### Roles Table
```sql
CREATE TABLE roles (
  id SERIAL PRIMARY KEY,
  tenant_id INTEGER REFERENCES tenants(id),
  name VARCHAR(100) NOT NULL,
  description TEXT,
  is_system BOOLEAN DEFAULT false,
  permissions JSONB DEFAULT '[]',
  created_at TIMESTAMP DEFAULT NOW()
);
```

### User Roles Junction Table
```sql
CREATE TABLE user_roles (
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  role_id INTEGER REFERENCES roles(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, role_id)
);
```

---

## Security Considerations

1. **Password Hashing**: Use bcrypt with cost factor of 12+
2. **Token Expiration**: JWT tokens should expire (e.g., 30 days)
3. **Rate Limiting**: Implement on login endpoint (e.g., 5 attempts per minute)
4. **Audit Logging**: Log all admin actions (user create/edit/delete, role changes)
5. **Input Validation**: Validate email format, password strength, etc.
6. **SQL Injection**: Use parameterized queries
7. **CORS**: Configure allowed origins properly

---

## Frontend Flow Summary

1. **Login** → Backend returns user with `must_change_password` flag
2. If `must_change_password = true` → Frontend redirects to `/change-password`
3. User changes password → Backend sets `must_change_password = false`
4. If `onboarding_completed = false` → Frontend redirects to `/onboarding`
5. Admin accesses `/admin/*` → Middleware checks for admin role
6. Non-admin tries `/admin/*` → Redirected to `/dashboards?error=unauthorized`

---

## Error Responses

All error responses should follow this format:

```json
{
  "error": "Error message here",
  "code": "ERROR_CODE"
}
```

Common error codes:
- `UNAUTHORIZED` (401) - Not authenticated
- `FORBIDDEN` (403) - Not authorized for this action
- `NOT_FOUND` (404) - Resource not found
- `VALIDATION_ERROR` (400) - Invalid input
- `CONFLICT` (409) - Resource already exists (e.g., duplicate email)


