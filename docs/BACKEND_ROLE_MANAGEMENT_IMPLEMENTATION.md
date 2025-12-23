# Backend Implementation: Role Management API

## Quick Implementation for Flask/Python Backend

### 1. Create Role Routes File

Create `backend/routes/role_routes.py`:

```python
from flask import Blueprint, request, jsonify
from backend.middleware.auth import require_auth
from backend.database import db

role_bp = Blueprint('roles', __name__)

@role_bp.route('/tenant/roles', methods=['GET'])
@require_auth
def get_roles():
    """Get all roles for current tenant"""
    try:
        tenant_id = request.user.tenant_id
        
        query = """
            SELECT id, name, description, permissions, is_system, created_at
            FROM roles
            WHERE tenant_id = %s
            ORDER BY is_system DESC, name ASC
        """
        
        result = db.query(query, (tenant_id,))
        
        roles = []
        for row in result:
            roles.append({
                'id': str(row['id']),
                'name': row['name'],
                'description': row['description'],
                'permissions': row['permissions'] or [],
                'is_system': row['is_system'],
                'created_at': row['created_at'].isoformat() if row['created_at'] else None
            })
        
        return jsonify({'roles': roles}), 200
        
    except Exception as e:
        print(f"Error loading roles: {str(e)}")
        return jsonify({'error': 'Failed to load roles'}), 500


@role_bp.route('/tenant/roles', methods=['POST'])
@require_auth
def create_role():
    """Create a new role"""
    try:
        tenant_id = request.user.tenant_id
        data = request.json
        
        # Validate required fields
        if not data.get('name'):
            return jsonify({'error': 'Role name is required'}), 400
        
        # Check if role already exists
        check_query = "SELECT id FROM roles WHERE tenant_id = %s AND name = %s"
        existing = db.query(check_query, (tenant_id, data['name']))
        if existing:
            return jsonify({'error': 'Role with this name already exists'}), 400
        
        # Create role
        insert_query = """
            INSERT INTO roles (tenant_id, name, description, permissions, is_system)
            VALUES (%s, %s, %s, %s, %s)
            RETURNING id, name, description, permissions, is_system, created_at
        """
        
        result = db.query(insert_query, (
            tenant_id,
            data['name'],
            data.get('description', ''),
            data.get('permissions', []),
            data.get('is_system', False)
        ))
        
        if result:
            row = result[0]
            role = {
                'id': str(row['id']),
                'name': row['name'],
                'description': row['description'],
                'permissions': row['permissions'] or [],
                'is_system': row['is_system'],
                'created_at': row['created_at'].isoformat() if row['created_at'] else None
            }
            return jsonify(role), 201
        else:
            return jsonify({'error': 'Failed to create role'}), 500
            
    except Exception as e:
        print(f"Error creating role: {str(e)}")
        return jsonify({'error': 'Failed to create role'}), 500


@role_bp.route('/tenant/roles/<role_id>', methods=['PUT'])
@require_auth
def update_role(role_id):
    """Update an existing role"""
    try:
        tenant_id = request.user.tenant_id
        data = request.json
        
        # Check if role exists and belongs to tenant
        check_query = "SELECT is_system FROM roles WHERE id = %s AND tenant_id = %s"
        existing = db.query(check_query, (role_id, tenant_id))
        
        if not existing:
            return jsonify({'error': 'Role not found'}), 404
        
        # Prevent editing system roles
        if existing[0]['is_system']:
            return jsonify({'error': 'Cannot edit system roles'}), 403
        
        # Update role
        update_query = """
            UPDATE roles
            SET name = COALESCE(%s, name),
                description = COALESCE(%s, description),
                permissions = COALESCE(%s, permissions),
                updated_at = NOW()
            WHERE id = %s AND tenant_id = %s
            RETURNING id, name, description, permissions, is_system, created_at
        """
        
        result = db.query(update_query, (
            data.get('name'),
            data.get('description'),
            data.get('permissions'),
            role_id,
            tenant_id
        ))
        
        if result:
            row = result[0]
            role = {
                'id': str(row['id']),
                'name': row['name'],
                'description': row['description'],
                'permissions': row['permissions'] or [],
                'is_system': row['is_system'],
                'created_at': row['created_at'].isoformat() if row['created_at'] else None
            }
            return jsonify(role), 200
        else:
            return jsonify({'error': 'Failed to update role'}), 500
            
    except Exception as e:
        print(f"Error updating role: {str(e)}")
        return jsonify({'error': 'Failed to update role'}), 500


@role_bp.route('/tenant/roles/<role_id>', methods=['DELETE'])
@require_auth
def delete_role(role_id):
    """Delete a role"""
    try:
        tenant_id = request.user.tenant_id
        
        # Check if role exists and belongs to tenant
        check_query = "SELECT is_system FROM roles WHERE id = %s AND tenant_id = %s"
        existing = db.query(check_query, (role_id, tenant_id))
        
        if not existing:
            return jsonify({'error': 'Role not found'}), 404
        
        # Prevent deleting system roles
        if existing[0]['is_system']:
            return jsonify({'error': 'Cannot delete system roles'}), 403
        
        # Check if role is assigned to any users
        users_query = "SELECT COUNT(*) as count FROM user_roles WHERE role_id = %s"
        users = db.query(users_query, (role_id,))
        
        if users and users[0]['count'] > 0:
            return jsonify({'error': f'Cannot delete role: {users[0]["count"]} users are assigned to this role'}), 400
        
        # Delete role
        delete_query = "DELETE FROM roles WHERE id = %s AND tenant_id = %s"
        db.execute(delete_query, (role_id, tenant_id))
        
        return jsonify({'success': True, 'message': 'Role deleted successfully'}), 200
        
    except Exception as e:
        print(f"Error deleting role: {str(e)}")
        return jsonify({'error': 'Failed to delete role'}), 500
```

### 2. Register Blueprint in Main App

In your `backend/app.py` or `backend/main.py`:

```python
from routes.role_routes import role_bp

# Register blueprint
app.register_blueprint(role_bp, url_prefix='/api/v2')
```

### 3. Create Database Table (if not exists)

```sql
CREATE TABLE IF NOT EXISTS roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    permissions TEXT[], -- Array of permission strings
    is_system BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    
    UNIQUE(tenant_id, name)
);

CREATE INDEX idx_roles_tenant ON roles(tenant_id);
```

### 4. Create Default Roles for Existing Tenants

```sql
-- Run this to create default roles for all tenants
INSERT INTO roles (tenant_id, name, description, permissions, is_system)
SELECT 
    t.id,
    'Admin',
    'Full system access',
    ARRAY['dashboard.view', 'dashboard.create', 'dashboard.edit', 'dashboard.delete', 'query.view', 'query.create', 'query.edit', 'datasource.view', 'admin.users', 'admin.roles'],
    TRUE
FROM tenants t
WHERE NOT EXISTS (
    SELECT 1 FROM roles r WHERE r.tenant_id = t.id AND r.name = 'Admin'
);

INSERT INTO roles (tenant_id, name, description, permissions, is_system)
SELECT 
    t.id,
    'Viewer',
    'Read-only access',
    ARRAY['dashboard.view', 'query.view'],
    TRUE
FROM tenants t
WHERE NOT EXISTS (
    SELECT 1 FROM roles r WHERE r.tenant_id = t.id AND r.name = 'Viewer'
);
```

## Quick Test

```bash
# Login
TOKEN=$(curl -s -X POST "http://localhost:8000/api/v2/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"email":"owner@example.com","password":"password"}' \
  | jq -r '.token')

# Test GET roles
curl "http://localhost:8000/api/v2/tenant/roles" \
  -H "Authorization: Bearer $TOKEN"

# Should return:
# {
#   "roles": [
#     {
#       "id": "uuid",
#       "name": "Admin",
#       "description": "Full system access",
#       "permissions": ["dashboard.view", "dashboard.create", ...],
#       "is_system": true
#     }
#   ]
# }
```

## Once Backend is Implemented

1. Restart your backend server
2. Refresh the frontend page
3. The roles should load successfully
4. You can create, edit, and delete roles

---

**Note:** This implementation assumes PostgreSQL. Adjust SQL syntax for other databases.

