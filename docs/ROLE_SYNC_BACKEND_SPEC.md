# Role Synchronization Backend Specification

## Overview

This document specifies the backend changes required to synchronize roles between the **Role Management system** and the **Dashboard/Widget Permissions system**.

Currently, two separate role systems exist that are not synchronized, causing confusion in the UI.

---

## Current Problem

### Two Disconnected Role Systems

| System | Endpoint | Roles | Storage |
|--------|----------|-------|---------|
| **Role Management** | `GET /api/admin/roles` | Admin, Analyst, Viewer | `roles` table (new system) |
| **Dashboard Permissions** | `GET /api/dashboards/:id/permissions` | DashboardAdmin, CFO, FinanceManager, Accountant | `legacy_roles` table (hardcoded in migration) |

### Issue

The `legacy_roles` table was seeded with hardcoded demo data in `migrations/003_legacy_permissions.sql`:

```sql
INSERT INTO legacy_roles (name, origin) VALUES 
    ('DashboardAdmin', 'local'),
    ('CFO', 'external'),
    ('FinanceManager', 'external'),
    ('Accountant', 'external')
```

These roles are **not** the same as the roles defined in Role Management (Admin, Analyst, Viewer), causing:
1. Dashboard Permissions page shows different roles than Role Management
2. Users cannot assign dashboard permissions to roles they've created
3. Confusing UX with two separate role systems

---

## Desired Behavior

### Single Source of Truth

All roles should come from **one system** - the Role Management system (`/api/admin/roles`).

The Dashboard Permissions endpoint should:
1. Return roles from the Role Management system (not legacy_roles)
2. Store dashboard-specific permissions linked to Role Management roles
3. Support both local roles (created in the app) and external roles (imported from SSO/AD)

---

## Required API Changes

### 1. `GET /api/admin/roles` - Role Management (Primary Source)

**Current Behavior:** Returns roles from `roles` table or demo data fallback.

**Required Changes:** Ensure this endpoint is the authoritative source for all roles.

**Response Format:**
```json
{
  "roles": [
    {
      "id": 1,
      "name": "Admin",
      "description": "Full system access",
      "is_system": true,
      "origin": "local",
      "permissions": ["dashboard.view", "dashboard.create", "dashboard.edit", "dashboard.delete", "dashboard.share"],
      "user_count": 1
    },
    {
      "id": 2,
      "name": "Analyst",
      "description": "Can create and edit dashboards",
      "is_system": false,
      "origin": "local",
      "permissions": ["dashboard.view", "dashboard.create", "dashboard.edit", "dashboard.share"],
      "user_count": 3
    },
    {
      "id": 3,
      "name": "Viewer",
      "description": "Read-only access",
      "is_system": false,
      "origin": "local",
      "permissions": ["dashboard.view"],
      "user_count": 10
    }
  ]
}
```

**Required Fields:**
| Field | Type | Description |
|-------|------|-------------|
| `id` | integer | Unique role ID |
| `name` | string | Role name (unique) |
| `description` | string | Human-readable description |
| `is_system` | boolean | True if this is a system role that cannot be deleted |
| `origin` | string | `"local"` for app-created, `"external"` for SSO/AD imported |
| `permissions` | string[] | Array of global permission keys |
| `user_count` | integer | Number of users with this role |

---

### 2. `GET /api/dashboards/:id/permissions` - Dashboard Permissions

**Current Behavior:** Returns roles from `legacy_roles` table.

**Required Changes:** Return roles from Role Management system instead.

**Updated Response Format:**
```json
{
  "dashboardId": 1,
  "dashboardName": "Financial Overview",
  "roles": [
    {
      "id": 1,
      "name": "Admin",
      "origin": "local",
      "permissions": ["dashboard.view", "dashboard.create", "dashboard.edit", "dashboard.delete", "dashboard.share"]
    },
    {
      "id": 2,
      "name": "Analyst",
      "origin": "local",
      "permissions": ["dashboard.view", "dashboard.create", "dashboard.edit", "dashboard.share"]
    },
    {
      "id": 3,
      "name": "Viewer",
      "origin": "local",
      "permissions": ["dashboard.view"]
    }
  ],
  "dashboardPermissions": [
    {
      "roleId": 1,
      "roleName": "Admin",
      "canView": true,
      "canEdit": true,
      "canManage": true
    },
    {
      "roleId": 2,
      "roleName": "Analyst",
      "canView": true,
      "canEdit": true,
      "canManage": false
    }
  ],
  "widgets": [
    { "id": 8, "title": "Revenue Chart" },
    { "id": 9, "title": "Expense Breakdown" }
  ],
  "widgetPermissions": [
    {
      "widgetId": 8,
      "roleId": 1,
      "roleName": "Admin",
      "canView": true,
      "canEdit": true
    }
  ]
}
```

**Key Change:** The `roles` array must come from the same source as `/api/admin/roles`, including the `permissions` array for each role.

---

### 3. `POST /api/dashboards/:id/permissions/roles` - Update Dashboard Permission

**No Change Required** - Works with role names, just ensure role names match Role Management.

**Request:**
```json
{
  "roleName": "Analyst",
  "canView": true,
  "canEdit": true,
  "canManage": false
}
```

---

### 4. `POST /api/roles/import` - Import External Roles (Optional)

For syncing roles from external identity providers (Azure AD, Okta, etc.).

**Request:**
```json
{
  "source": "azure_ad",
  "roles": [
    { "name": "Finance Team", "externalId": "group-uuid-123" },
    { "name": "Executives", "externalId": "group-uuid-456" }
  ]
}
```

**Response:**
```json
{
  "imported": 2,
  "roles": [
    { "id": 4, "name": "Finance Team", "origin": "external", "externalId": "group-uuid-123" },
    { "id": 5, "name": "Executives", "origin": "external", "externalId": "group-uuid-456" }
  ]
}
```

---

## Database Schema Changes

### Option A: Migrate to Single Roles Table (Recommended)

**1. Update `roles` table to support all use cases:**

```sql
ALTER TABLE roles ADD COLUMN IF NOT EXISTS origin VARCHAR(20) DEFAULT 'local';
ALTER TABLE roles ADD COLUMN IF NOT EXISTS external_id VARCHAR(255);
ALTER TABLE roles ADD COLUMN IF NOT EXISTS is_system BOOLEAN DEFAULT FALSE;
```

**2. Migrate legacy_roles data to roles table:**

```sql
-- Insert any legacy roles that don't exist in roles table
INSERT INTO roles (name, origin, tenant_id, created_at)
SELECT lr.name, lr.origin, 1, NOW()
FROM legacy_roles lr
WHERE NOT EXISTS (
    SELECT 1 FROM roles r WHERE r.name = lr.name AND r.tenant_id = 1
);
```

**3. Update dashboard_permissions to reference roles table:**

```sql
-- Add role_id column if using IDs
ALTER TABLE dashboard_permissions ADD COLUMN IF NOT EXISTS role_id INTEGER REFERENCES roles(id);

-- Migrate existing data
UPDATE dashboard_permissions dp
SET role_id = r.id
FROM roles r
WHERE dp.role_name = r.name;
```

**4. Deprecate legacy_roles table:**

```sql
-- After migration is verified
-- DROP TABLE legacy_roles;
```

### Option B: Keep Legacy Table but Sync (Temporary)

If a full migration isn't feasible immediately, sync the legacy_roles with roles table:

```sql
-- Trigger to sync roles to legacy_roles
CREATE OR REPLACE FUNCTION sync_roles_to_legacy()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        INSERT INTO legacy_roles (name, origin)
        VALUES (NEW.name, COALESCE(NEW.origin, 'local'))
        ON CONFLICT (name) DO NOTHING;
    ELSIF TG_OP = 'DELETE' THEN
        DELETE FROM legacy_roles WHERE name = OLD.name;
    ELSIF TG_OP = 'UPDATE' THEN
        UPDATE legacy_roles SET name = NEW.name WHERE name = OLD.name;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER roles_sync_trigger
AFTER INSERT OR UPDATE OR DELETE ON roles
FOR EACH ROW EXECUTE FUNCTION sync_roles_to_legacy();
```

---

## Implementation Steps

### Phase 1: Backend API Update (Required)

1. **Update `GET /api/dashboards/:id/permissions`:**
   - Query roles from `roles` table instead of `legacy_roles`
   - Include `permissions` array for each role
   - Keep dashboard-specific permissions (canView, canEdit, canManage) from existing table

2. **Ensure `GET /api/admin/roles` returns complete role data:**
   - Include `origin` field
   - Include `permissions` array
   - Include `user_count`

### Phase 2: Database Migration

1. Add `origin` and `external_id` columns to `roles` table
2. Migrate any unique roles from `legacy_roles` to `roles`
3. Update foreign key references
4. Deprecate `legacy_roles` table

### Phase 3: Role Import Feature (Optional)

1. Implement `/api/roles/import` endpoint
2. Add SSO group sync functionality
3. Support Azure AD, Okta, LDAP providers

---

## Frontend Expectations

The frontend Dashboard Permissions page (`/admin/dashboards/:id/permissions`) expects:

1. **Roles with permissions data** - Each role should include its global `permissions` array so the UI can:
   - Show "Global Permissions" column (view, edit, create badges)
   - Enable/disable checkboxes based on global permissions
   - Example: A role without `dashboard.view` global permission cannot have `canView: true` on a specific dashboard

2. **Consistent role names** - Role names in `dashboardPermissions` and `widgetPermissions` must match role names in the `roles` array

3. **Role origin** - The `origin` field helps the UI show "External" badges for SSO-imported roles

---

## Testing Checklist

- [ ] `GET /api/admin/roles` returns roles with all required fields
- [ ] `GET /api/dashboards/:id/permissions` returns roles from Role Management (not legacy)
- [ ] Creating a new role in Role Management makes it available in Dashboard Permissions
- [ ] Deleting a role removes it from Dashboard Permissions
- [ ] External roles (imported from SSO) appear correctly in both systems
- [ ] Dashboard permissions (canView, canEdit, canManage) are preserved after migration
- [ ] Widget permissions are preserved after migration

---

## Summary

| Current State | Target State |
|--------------|--------------|
| Two role tables (`roles` + `legacy_roles`) | Single `roles` table |
| Hardcoded demo roles (CFO, Accountant) | User-defined roles (Admin, Analyst, Viewer) |
| Dashboard Permissions shows different roles | Same roles everywhere |
| No role sync between systems | Single source of truth |

**Priority:** High - This is causing confusion in the admin UI where users see different roles in different places.

**Estimated Effort:** 
- Phase 1 (API Update): 2-4 hours
- Phase 2 (Database Migration): 2-4 hours
- Phase 3 (Role Import): 4-8 hours (optional)


