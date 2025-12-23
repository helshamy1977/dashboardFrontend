# BACKEND BUG FIX REQUIRED - Missing `is_tenant_owner` Field

## Issue
The login API (`/api/auth/login`) does not return the `is_tenant_owner` field in the user object.

## Current Response (WRONG)
```json
{
  "token": "...",
  "user": {
    "id": "851bb936-...",
    "email": "helshamy@caudex.ai",
    "tenant_id": "1f3fbc9d-...",
    "roles": [{"name": "admin"}],
    "must_change_password": false,
    "onboarding_completed": false
  }
}
```

## Required Response (CORRECT)
```json
{
  "token": "...",
  "user": {
    "id": "851bb936-...",
    "email": "helshamy@caudex.ai",
    "tenant_id": "1f3fbc9d-...",
    "is_tenant_owner": true,  ← ADD THIS FIELD
    "roles": [{"name": "admin"}],
    "must_change_password": false,
    "onboarding_completed": false
  }
}
```

## How to Fix (Backend)

### 1. Update Login API Response

In your backend `login` endpoint, check if the user created the tenant:

```python
@app.route('/api/auth/login', methods=['POST'])
def login():
    # ... existing login logic ...
    
    # Get user and tenant
    user = User.query.filter_by(email=email).first()
    tenant = Tenant.query.get(user.tenant_id)
    
    # Check if user is tenant owner
    is_tenant_owner = (tenant.owner_id == user.id) if tenant else False
    
    # Return user data with is_tenant_owner flag
    return jsonify({
        'token': token,
        'user': {
            'id': user.id,
            'email': user.email,
            'name': user.name,
            'tenant_id': user.tenant_id,
            'is_tenant_owner': is_tenant_owner,  # Add this
            'roles': [{'id': r.id, 'name': r.name} for r in user.roles],
            'must_change_password': user.must_change_password,
            'onboarding_completed': user.onboarding_completed,
            'is_active': user.is_active,
            'last_login': user.last_login,
            'created_at': user.created_at
        }
    })
```

### 2. Update Registration API Response

Same for registration (`/api/auth/register`):

```python
@app.route('/api/auth/register', methods=['POST'])
def register():
    # ... create tenant and user ...
    
    # Set user as tenant owner
    new_tenant.owner_id = new_user.id
    
    # Return with is_tenant_owner = True
    return jsonify({
        'token': token,
        'user': {
            'id': new_user.id,
            'email': new_user.email,
            'name': new_user.name,
            'tenant_id': new_tenant.id,
            'is_tenant_owner': True,  # Always true for registration
            'roles': [{'name': 'admin'}],
            'must_change_password': False,
            'onboarding_completed': False
        },
        'tenant': {
            'id': new_tenant.id,
            'name': new_tenant.name,
            'slug': new_tenant.slug
        }
    })
```

### 3. Update `/api/auth/me` Endpoint

```python
@app.route('/api/auth/me', methods=['GET'])
def get_current_user():
    # ... get user from token ...
    
    tenant = Tenant.query.get(user.tenant_id)
    is_tenant_owner = (tenant.owner_id == user.id) if tenant else False
    
    return jsonify({
        'user': {
            'id': user.id,
            'email': user.email,
            'name': user.name,
            'tenant_id': user.tenant_id,
            'is_tenant_owner': is_tenant_owner,  # Add this
            'roles': [{'id': r.id, 'name': r.name} for r in user.roles],
            'must_change_password': user.must_change_password,
            'onboarding_completed': user.onboarding_completed
        }
    })
```

## Database Schema Check

Make sure your `tenants` table has an `owner_id` column:

```sql
ALTER TABLE tenants ADD COLUMN owner_id UUID REFERENCES users(id);

-- Set existing tenant owners based on who created them first
UPDATE tenants t
SET owner_id = (
    SELECT u.id 
    FROM users u 
    WHERE u.tenant_id = t.id 
    ORDER BY u.created_at ASC 
    LIMIT 1
);
```

## Testing

After backend fix, test:

```bash
# Test login returns is_tenant_owner
curl -X POST "http://localhost:8000/api/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"email":"helshamy@caudex.ai","password":"Yassin_Dina11"}' | jq '.user.is_tenant_owner'

# Should return: true
```

## Why This Matters

Without `is_tenant_owner`, the frontend cannot distinguish between:
- **Tenant Owner** (creator, has all permissions)
- **Admin User** (assigned admin role, but not the owner)

Both have "admin" role, but only the owner should be able to:
- Delete the tenant
- Transfer ownership
- Access billing settings
- Remove other admins

---

**Status:** ❌ Backend needs to implement this
**Priority:** High
**Estimated fix time:** 30 minutes

