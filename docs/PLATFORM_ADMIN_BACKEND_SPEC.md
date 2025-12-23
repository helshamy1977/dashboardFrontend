# Platform Admin Backend Requirements

## Overview
This document specifies the backend API requirements for the Platform Admin console to function correctly.

---

## 🔴 Critical Issues

### 1. Dashboard Count Not Working

**Problem:** The `/api/platform/stats` endpoint returns `"dashboards": 0` even though dashboards exist.

**Current Response:**
```json
{
  "resources": {
    "dashboards": 0,  // ❌ Should show actual count
    "data_sources": 0,
    "projects": 2
  },
  "tenants": { "active": 4, "total": 4 },
  "users": { "active": 7, "total": 7 }
}
```

**Root Cause Found:**
Dashboards ARE accessible via `/api/projects/{id}/dashboards` but the stats query isn't counting them.

**Proof - dashboards exist:**
```
GET /api/projects/1/dashboards
[
  { "id": 1, "name": "Main Dashboard", "project_id": 1, "widgets_count": 2 },
  { "id": 2, "name": "test", "project_id": 1, "widgets_count": 0 }
]
```

**Required Fix:**
The stats query needs to count dashboards from the project-scoped table:

```sql
-- Current (wrong): SELECT COUNT(*) FROM dashboards
-- Fixed: Count from project_dashboards or the correct table

SELECT COUNT(*) FROM project_dashboards;  -- or whatever table stores these

-- Or join across projects:
SELECT COUNT(*) FROM dashboards d
JOIN projects p ON d.project_id = p.id;
```

The stats endpoint should query the same table that `/api/projects/{id}/dashboards` uses.

---

### 2. Password Reset Endpoint Missing

**Problem:** `POST /api/platform/users/{id}/reset-password` returns 404.

**Required Endpoint:**
```
POST /api/platform/users/{user_id}/reset-password
Authorization: Bearer <platform_admin_token>
Content-Type: application/json

{
  "new_password": "NewPassword123!"
}
```

**Response (Success):**
```json
{
  "message": "Password reset successfully",
  "user_id": "uuid",
  "email": "user@example.com"
}
```

**Response (Error):**
```json
{
  "error": "User not found",
  "code": "USER_NOT_FOUND"
}
```

**Backend Implementation Required:**
```python
@platform_bp.route('/api/platform/users/<user_id>/reset-password', methods=['POST'])
@require_platform_admin
def reset_user_password(user_id):
    data = request.get_json()
    new_password = data.get('new_password')
    
    if not new_password or len(new_password) < 8:
        return jsonify({"error": "Password must be at least 8 characters"}), 400
    
    user = TenantUser.query.get(user_id)
    if not user:
        return jsonify({"error": "User not found", "code": "USER_NOT_FOUND"}), 404
    
    # Hash the new password
    user.password_hash = generate_password_hash(new_password)
    user.must_change_password = True  # Optional: force password change on next login
    user.updated_at = datetime.utcnow()
    
    db.session.commit()
    
    return jsonify({
        "message": "Password reset successfully",
        "user_id": str(user.id),
        "email": user.email
    })
```

---

## 📋 Additional Recommended Endpoints

### Tenant Management

```
PUT /api/platform/tenants/{tenant_id}/suspend
PUT /api/platform/tenants/{tenant_id}/reactivate
DELETE /api/platform/tenants/{tenant_id}  # With cascade delete option
```

### User Management

```
POST /api/platform/users/{user_id}/force-logout  # Invalidate all sessions
PUT /api/platform/users/{user_id}/lock  # Lock account after failed attempts
PUT /api/platform/users/{user_id}/unlock
```

### Audit Log

```
GET /api/platform/audit-log?page=1&limit=50&action=password_reset&user_id=xxx
```

---

## Frontend Integration

The frontend in `app/platform/users/page.js` already has the Reset Password UI:
- Modal with password input
- Generate random password button
- Validation (min 8 characters)
- Success notification

Once the backend endpoint is implemented, the feature will work automatically.

---

## Testing Checklist

- [ ] Fix dashboard count in `/api/platform/stats`
- [ ] Implement `POST /api/platform/users/{id}/reset-password`
- [ ] Test password reset with actual user
- [ ] Verify hashed password is saved correctly
- [ ] Optional: Add audit log entry for password reset
- [ ] Optional: Send email notification to user about password change

