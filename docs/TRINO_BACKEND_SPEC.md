# Trino Catalog Discovery - Backend Specification

## Overview

This document specifies the backend API endpoints required to support dynamic Trino catalog discovery and RBAC-based access control. The frontend implementation is complete and expects these endpoints.

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                        TRINO INTEGRATION                             │
├─────────────────────────────────────────────────────────────────────┤
│                                                                      │
│  ┌──────────────────┐         ┌──────────────────┐                 │
│  │  Dashboard Engine│         │     TRINO        │                 │
│  │    (Backend)     │◄───────►│   (Port 8080)    │                 │
│  │                  │         │                  │                 │
│  │  New Endpoints:  │         │  Catalogs:       │                 │
│  │  - /trino/catalogs│        │  - postgres      │                 │
│  │  - /trino/schemas│         │  - sports        │                 │
│  │  - /trino/tables │         │  - payroll       │                 │
│  └────────┬─────────┘         │  - hr            │                 │
│           │                   │  - etc.          │                 │
│           ▼                   └──────────────────┘                 │
│  ┌──────────────────┐                                              │
│  │    PostgreSQL    │ ◄─── Stores user permissions                 │
│  │  (dashboard_db)  │      - user_catalog_permissions              │
│  │                  │      - data_source_permissions               │
│  └──────────────────┘                                              │
│                                                                      │
└─────────────────────────────────────────────────────────────────────┘
```

---

## Required Endpoints

### 1. Discover Trino Catalogs

```
GET /api/trino/catalogs
```

**Description:** Discover all available catalogs from a Trino server.

**Query Parameters:**
| Parameter | Type | Required | Default | Description |
|-----------|------|----------|---------|-------------|
| host | string | No | localhost | Trino server hostname |
| port | integer | No | 8080 | Trino server port |
| user | string | No | admin | Trino username |

**Request Example:**
```bash
GET /api/trino/catalogs?host=localhost&port=8080
```

**Response (200 OK):**
```json
{
  "catalogs": [
    {
      "name": "postgres",
      "type": "postgresql",
      "schemas": ["public", "pg_catalog"],
      "tableCount": 35,
      "status": "connected"
    },
    {
      "name": "sports",
      "type": "postgresql",
      "schemas": ["public"],
      "tableCount": 20,
      "status": "connected"
    },
    {
      "name": "payroll",
      "type": "postgresql",
      "schemas": ["public"],
      "tableCount": 50,
      "status": "connected"
    },
    {
      "name": "hr",
      "type": "postgresql",
      "schemas": ["public"],
      "tableCount": 3,
      "status": "connected"
    }
  ],
  "server": {
    "host": "localhost",
    "port": 8080,
    "version": "478",
    "uptime": "2.18d"
  }
}
```

**Response (500 Error):**
```json
{
  "error": "Failed to connect to Trino server",
  "details": "Connection refused: localhost:8080"
}
```

**Implementation Notes:**
```python
from trino.dbapi import connect

@app.route('/api/trino/catalogs')
def get_trino_catalogs():
    host = request.args.get('host', 'localhost')
    port = request.args.get('port', 8080, type=int)
    user = request.args.get('user', 'admin')
    
    try:
        # Connect to Trino
        conn = connect(
            host=host,
            port=port,
            user=user,
            catalog='system'
        )
        cursor = conn.cursor()
        
        # Get catalogs
        cursor.execute('SHOW CATALOGS')
        catalogs = [row[0] for row in cursor.fetchall()]
        
        # Filter out system catalogs
        system_catalogs = {'system', 'jmx', 'memory', 'tpch', 'tpcds'}
        user_catalogs = [c for c in catalogs if c not in system_catalogs]
        
        result = []
        for catalog_name in user_catalogs:
            # Get schemas for each catalog
            cursor.execute(f'SHOW SCHEMAS FROM {catalog_name}')
            schemas = [row[0] for row in cursor.fetchall()]
            
            # Get table count
            table_count = 0
            if 'public' in schemas:
                cursor.execute(f'SHOW TABLES FROM {catalog_name}.public')
                table_count = len(cursor.fetchall())
            
            result.append({
                'name': catalog_name,
                'type': 'postgresql',  # Could detect from catalog properties
                'schemas': schemas,
                'tableCount': table_count,
                'status': 'connected'
            })
        
        cursor.close()
        conn.close()
        
        return jsonify({'catalogs': result})
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500
```

---

### 2. Get Schemas for a Catalog

```
GET /api/trino/catalogs/{catalog}/schemas
```

**Description:** Get all schemas in a specific Trino catalog.

**Response (200 OK):**
```json
{
  "catalog": "sports",
  "schemas": [
    {
      "name": "public",
      "tableCount": 20
    },
    {
      "name": "staging",
      "tableCount": 5
    }
  ]
}
```

---

### 3. Get Tables for a Schema

```
GET /api/trino/catalogs/{catalog}/schemas/{schema}/tables
```

**Description:** Get all tables in a specific catalog.schema.

**Response (200 OK):**
```json
{
  "catalog": "sports",
  "schema": "public",
  "tables": [
    {
      "name": "fact_match",
      "type": "TABLE",
      "columns": ["match_id", "competition_id", "home_team_id", "away_team_id"]
    },
    {
      "name": "dim_team",
      "type": "TABLE",
      "columns": ["team_id", "team_code", "team_name", "popularity_index"]
    }
  ]
}
```

---

### 4. User Catalog Permissions

```
GET /api/users/{user_id}/catalog-permissions
```

**Description:** Get which catalogs a user can access.

**Response (200 OK):**
```json
{
  "user_id": 1,
  "permissions": [
    {
      "catalog": "postgres",
      "canQuery": true,
      "canViewSchema": true,
      "rowFilters": null
    },
    {
      "catalog": "sports",
      "canQuery": true,
      "canViewSchema": true,
      "rowFilters": {"region": "EMEA"}
    },
    {
      "catalog": "payroll",
      "canQuery": false,
      "canViewSchema": false,
      "rowFilters": null
    }
  ]
}
```

---

### 5. Set Catalog Permissions

```
POST /api/users/{user_id}/catalog-permissions
```

**Request Body:**
```json
{
  "catalog": "sports",
  "canQuery": true,
  "canViewSchema": true,
  "rowFilters": {"region": "EMEA"}
}
```

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Permissions updated"
}
```

---

### 6. Filtered Catalogs (RBAC-aware)

```
GET /api/trino/catalogs/accessible
```

**Description:** Get only the catalogs the current user can access (applies RBAC).

**Headers:**
```
Authorization: Bearer <token>
```

**Response (200 OK):**
```json
{
  "catalogs": [
    {
      "name": "postgres",
      "displayName": "Dashboard Engine",
      "type": "postgresql",
      "schemas": ["public"],
      "tableCount": 35,
      "permissions": {
        "canQuery": true,
        "canViewSchema": true
      }
    },
    {
      "name": "sports",
      "displayName": "Sports Analytics",
      "type": "postgresql",
      "schemas": ["public"],
      "tableCount": 20,
      "permissions": {
        "canQuery": true,
        "canViewSchema": true,
        "rowFilters": {"region": "EMEA"}
      }
    }
  ]
}
```

---

## Database Schema Changes

### New Table: `user_catalog_permissions`

```sql
CREATE TABLE user_catalog_permissions (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    catalog_name VARCHAR(100) NOT NULL,
    can_query BOOLEAN DEFAULT true,
    can_view_schema BOOLEAN DEFAULT true,
    row_filters JSONB,  -- Optional RLS: {"region": "EMEA"}
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    
    UNIQUE(user_id, catalog_name)
);

CREATE INDEX idx_user_catalog_perms_user ON user_catalog_permissions(user_id);
CREATE INDEX idx_user_catalog_perms_catalog ON user_catalog_permissions(catalog_name);
```

### New Table: `catalog_metadata`

```sql
CREATE TABLE catalog_metadata (
    id SERIAL PRIMARY KEY,
    catalog_name VARCHAR(100) UNIQUE NOT NULL,
    display_name VARCHAR(255),
    description TEXT,
    catalog_type VARCHAR(50) DEFAULT 'postgresql',
    trino_host VARCHAR(255) DEFAULT 'localhost',
    trino_port INTEGER DEFAULT 8080,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Pre-populate with existing catalogs
INSERT INTO catalog_metadata (catalog_name, display_name, description) VALUES
('postgres', 'Dashboard Engine', 'Main application database'),
('sports', 'Sports Analytics', 'Saudi Premier League data'),
('payroll', 'Payroll System', 'Employee payroll data'),
('hr', 'HR System', 'Human resources data');
```

---

## Trino Python Client

### Installation

```bash
pip install trino
```

### Usage Example

```python
from trino.dbapi import connect

def get_trino_connection(host='localhost', port=8080, user='admin', catalog='system'):
    return connect(
        host=host,
        port=port,
        user=user,
        catalog=catalog,
        schema='information_schema'
    )

def discover_catalogs(host='localhost', port=8080):
    conn = get_trino_connection(host, port)
    cursor = conn.cursor()
    
    cursor.execute('SHOW CATALOGS')
    catalogs = cursor.fetchall()
    
    cursor.close()
    conn.close()
    
    return [c[0] for c in catalogs]

def get_tables(host, port, catalog, schema='public'):
    conn = get_trino_connection(host, port, catalog=catalog)
    cursor = conn.cursor()
    
    cursor.execute(f'SHOW TABLES FROM {schema}')
    tables = cursor.fetchall()
    
    cursor.close()
    conn.close()
    
    return [t[0] for t in tables]
```

---

## Integration with Existing Data Sources

### When User Imports a Catalog

When a user imports a Trino catalog as a data source, the frontend calls:

```
POST /api/projects/1/data-sources
{
  "name": "Trino - Sports Analytics",
  "engine": "trino",
  "config_json": {
    "host": "localhost",
    "port": 8080,
    "catalog": "sports",
    "schema": "public",
    "user": "admin"
  }
}
```

This already works with your existing data source creation endpoint.

### Cross-Database Queries

When users query across catalogs, the SQL should use fully qualified names:

```sql
-- Query across multiple databases
SELECT 
  'Dashboard Users' as source, COUNT(*) as count
FROM postgres.public.users
UNION ALL
SELECT 
  'Sports Teams' as source, COUNT(*) as count
FROM sports.public.dim_team
```

Your existing `/api/sql/execute` endpoint should handle this if using Trino.

---

## Frontend Integration Points

The frontend calls these endpoints from:

| Frontend File | Endpoint | Purpose |
|--------------|----------|---------|
| `app/data-sources/page.js` | `GET /api/trino/catalogs` | Discover available catalogs |
| `app/data-sources/page.js` | `POST /api/projects/1/data-sources` | Import catalog as data source |
| `app/admin/data-sources/[id]/permissions/page.js` | `GET /api/users/{id}/catalog-permissions` | Get user's catalog permissions |
| `app/admin/data-sources/[id]/permissions/page.js` | `POST /api/users/{id}/catalog-permissions` | Set user's catalog permissions |

---

## Implementation Priority

### Phase 1 (MVP - Enable Discovery)
1. `GET /api/trino/catalogs` - Basic catalog discovery
2. Modify `/api/data-sources/{id}/tables` to work with Trino catalogs

### Phase 2 (RBAC)
3. Create `user_catalog_permissions` table
4. `GET /api/users/{id}/catalog-permissions`
5. `POST /api/users/{id}/catalog-permissions`
6. `GET /api/trino/catalogs/accessible` - RBAC-filtered discovery

### Phase 3 (Advanced)
7. `catalog_metadata` table for display names
8. Row-level security filter injection
9. Audit logging for Trino queries

---

## Testing

### Test Catalog Discovery

```bash
# Test endpoint
curl -s "http://localhost:8000/api/trino/catalogs?host=localhost&port=8080" | jq

# Expected output
{
  "catalogs": [
    {"name": "postgres", "schemas": ["public"], "tableCount": 35},
    {"name": "sports", "schemas": ["public"], "tableCount": 20},
    {"name": "payroll", "schemas": ["public"], "tableCount": 50}
  ]
}
```

### Test with Trino CLI

```bash
# Verify Trino is working
docker exec trino-dev trino --execute "SHOW CATALOGS"

# Verify tables
docker exec trino-dev trino --execute "SHOW TABLES FROM sports.public"
```

---

## Environment Variables

Add these to your backend configuration:

```env
# Trino Configuration
TRINO_HOST=localhost
TRINO_PORT=8080
TRINO_DEFAULT_USER=admin

# System catalogs to hide from users
TRINO_SYSTEM_CATALOGS=system,jmx,memory,tpch,tpcds
```

---

## Error Handling

| Error | HTTP Status | Response |
|-------|-------------|----------|
| Trino not reachable | 503 | `{"error": "Trino server unavailable", "details": "..."}` |
| Invalid catalog | 404 | `{"error": "Catalog not found", "catalog": "xyz"}` |
| Permission denied | 403 | `{"error": "Access denied to catalog", "catalog": "payroll"}` |
| Invalid query | 400 | `{"error": "Query error", "details": "..."}` |

---

## Admin Feature: Create Trino Catalog

### Overview

Allow admins to add new databases to Trino directly from the frontend UI, without manually editing catalog files or SSH access.

### Endpoint: Create Trino Catalog

```
POST /api/trino/catalogs
```

**Description:** Create a new Trino catalog by generating the `.properties` file and optionally restarting Trino.

**Request Body:**
```json
{
  "catalog_name": "finance",
  "connector_type": "postgresql",
  "connection_config": {
    "host": "192.168.1.100",
    "port": 5432,
    "database": "finance_db",
    "user": "readonly_user",
    "password": "secret123"
  }
}
```

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| catalog_name | string | Yes | Lowercase, alphanumeric + underscores. Will be used in queries like `SELECT * FROM finance.public.transactions` |
| connector_type | string | Yes | One of: `postgresql`, `mysql`, `sqlserver`, `oracle`, `mongodb`, `clickhouse`, `mariadb`, `redshift` |
| connection_config.host | string | Yes | Database server hostname or IP |
| connection_config.port | integer | Yes | Database server port |
| connection_config.database | string | Yes | Database name to connect to |
| connection_config.user | string | Yes | Database username |
| connection_config.password | string | No | Database password (empty for local connections) |

**Response (201 Created):**
```json
{
  "success": true,
  "catalog_name": "finance",
  "message": "Catalog created successfully",
  "restart_required": true,
  "restart_status": "Trino restart initiated"
}
```

**Response (400 Bad Request):**
```json
{
  "error": "Invalid catalog name",
  "details": "Catalog name must be lowercase alphanumeric with underscores only"
}
```

**Response (409 Conflict):**
```json
{
  "error": "Catalog already exists",
  "catalog_name": "finance"
}
```

**Response (500 Error):**
```json
{
  "error": "Failed to create catalog",
  "details": "Could not write to Trino catalog directory"
}
```

### Implementation Approaches

#### Approach 1: Docker Volume Mount (Recommended)

```python
import os
import subprocess

TRINO_CATALOG_DIR = "/path/to/trino/catalog"  # Mounted volume
TRINO_CONTAINER_NAME = "trino-dev"

CONNECTOR_TEMPLATES = {
    "postgresql": """connector.name=postgresql
connection-url=jdbc:postgresql://{host}:{port}/{database}
connection-user={user}
connection-password={password}
""",
    "mysql": """connector.name=mysql
connection-url=jdbc:mysql://{host}:{port}/{database}
connection-user={user}
connection-password={password}
""",
    "sqlserver": """connector.name=sqlserver
connection-url=jdbc:sqlserver://{host}:{port};database={database}
connection-user={user}
connection-password={password}
""",
    "mongodb": """connector.name=mongodb
mongodb.connection-uri=mongodb://{user}:{password}@{host}:{port}/{database}
""",
}

@app.route('/api/trino/catalogs', methods=['POST'])
def create_trino_catalog():
    data = request.get_json()
    
    catalog_name = data.get('catalog_name', '').lower()
    connector_type = data.get('connector_type', 'postgresql')
    config = data.get('connection_config', {})
    
    # Validate catalog name
    if not catalog_name or not catalog_name.replace('_', '').isalnum():
        return jsonify({
            'error': 'Invalid catalog name',
            'details': 'Must be lowercase alphanumeric with underscores'
        }), 400
    
    # Check if catalog already exists
    catalog_file = os.path.join(TRINO_CATALOG_DIR, f"{catalog_name}.properties")
    if os.path.exists(catalog_file):
        return jsonify({
            'error': 'Catalog already exists',
            'catalog_name': catalog_name
        }), 409
    
    # Get template
    template = CONNECTOR_TEMPLATES.get(connector_type)
    if not template:
        return jsonify({
            'error': 'Unsupported connector type',
            'connector_type': connector_type
        }), 400
    
    # Generate catalog file content
    content = template.format(
        host=config.get('host', 'localhost'),
        port=config.get('port', 5432),
        database=config.get('database', ''),
        user=config.get('user', ''),
        password=config.get('password', '')
    )
    
    try:
        # Write catalog file
        with open(catalog_file, 'w') as f:
            f.write(content)
        
        # Restart Trino container
        restart_cmd = ['docker', 'restart', TRINO_CONTAINER_NAME]
        result = subprocess.run(restart_cmd, capture_output=True, timeout=30)
        
        return jsonify({
            'success': True,
            'catalog_name': catalog_name,
            'message': 'Catalog created successfully',
            'restart_required': True,
            'restart_status': 'Trino restart initiated'
        }), 201
        
    except Exception as e:
        return jsonify({
            'error': 'Failed to create catalog',
            'details': str(e)
        }), 500
```

#### Approach 2: Docker Exec (Alternative)

```python
import subprocess

@app.route('/api/trino/catalogs', methods=['POST'])
def create_trino_catalog():
    # ... validation code ...
    
    # Write file via docker exec
    docker_cmd = f'''docker exec trino-dev bash -c "cat > /etc/trino/catalog/{catalog_name}.properties << 'EOF'
{content}
EOF"'''
    
    result = subprocess.run(docker_cmd, shell=True, capture_output=True)
    
    if result.returncode != 0:
        return jsonify({'error': result.stderr.decode()}), 500
    
    # Restart Trino
    subprocess.run(['docker', 'restart', 'trino-dev'], capture_output=True)
    
    return jsonify({'success': True, 'restart_required': True}), 201
```

#### Approach 3: Trino Dynamic Catalog (Trino 406+)

For Trino versions 406 and above with dynamic catalog management enabled:

```python
from trino.dbapi import connect

@app.route('/api/trino/catalogs', methods=['POST'])
def create_trino_catalog():
    # ... validation code ...
    
    conn = connect(host='localhost', port=8080, user='admin', catalog='system')
    cursor = conn.cursor()
    
    # Create catalog dynamically (requires dynamic catalog store)
    cursor.execute(f"""
        CREATE CATALOG {catalog_name} USING postgresql
        WITH (
            "connection-url" = 'jdbc:postgresql://{host}:{port}/{database}',
            "connection-user" = '{user}',
            "connection-password" = '{password}'
        )
    """)
    
    cursor.close()
    conn.close()
    
    return jsonify({'success': True, 'restart_required': False}), 201
```

### Clear Catalog Cache

```
POST /api/trino/catalogs/cache/clear
```

**Description:** Clear the backend's catalog discovery cache. Called automatically by the frontend when:
- User clicks "Refresh" in the Discover Catalogs modal
- After successfully creating a new catalog

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Cache cleared"
}
```

**Implementation:**
```python
# Simple in-memory cache
_catalog_cache = {
    'data': None,
    'timestamp': None,
    'ttl': 300  # 5 minutes
}

@app.route('/api/trino/catalogs/cache/clear', methods=['POST'])
def clear_catalog_cache():
    _catalog_cache['data'] = None
    _catalog_cache['timestamp'] = None
    return jsonify({'success': True, 'message': 'Cache cleared'})
```

---

### Delete Trino Catalog

```
DELETE /api/trino/catalogs/{catalog_name}
```

**Description:** Remove a Trino catalog.

**Response (200 OK):**
```json
{
  "success": true,
  "catalog_name": "finance",
  "message": "Catalog deleted. Trino restart initiated."
}
```

**Implementation:**
```python
@app.route('/api/trino/catalogs/<catalog_name>', methods=['DELETE'])
def delete_trino_catalog(catalog_name):
    catalog_file = os.path.join(TRINO_CATALOG_DIR, f"{catalog_name}.properties")
    
    if not os.path.exists(catalog_file):
        return jsonify({'error': 'Catalog not found'}), 404
    
    # Prevent deleting system catalogs
    if catalog_name in ['system', 'jmx', 'memory']:
        return jsonify({'error': 'Cannot delete system catalog'}), 403
    
    os.remove(catalog_file)
    subprocess.run(['docker', 'restart', TRINO_CONTAINER_NAME], capture_output=True)
    
    return jsonify({
        'success': True,
        'catalog_name': catalog_name,
        'message': 'Catalog deleted. Trino restart initiated.'
    })
```

### Test Connection Before Creating

```
POST /api/trino/catalogs/test-connection
```

**Description:** Test database connection before creating catalog.

**Request Body:**
```json
{
  "connector_type": "postgresql",
  "connection_config": {
    "host": "192.168.1.100",
    "port": 5432,
    "database": "finance_db",
    "user": "readonly_user",
    "password": "secret123"
  }
}
```

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Connection successful",
  "server_version": "PostgreSQL 15.2"
}
```

**Implementation:**
```python
import psycopg2
import pymysql

@app.route('/api/trino/catalogs/test-connection', methods=['POST'])
def test_catalog_connection():
    data = request.get_json()
    connector_type = data.get('connector_type')
    config = data.get('connection_config', {})
    
    try:
        if connector_type == 'postgresql':
            conn = psycopg2.connect(
                host=config['host'],
                port=config['port'],
                dbname=config['database'],
                user=config['user'],
                password=config.get('password', '')
            )
            cursor = conn.cursor()
            cursor.execute('SELECT version()')
            version = cursor.fetchone()[0]
            conn.close()
            return jsonify({
                'success': True,
                'message': 'Connection successful',
                'server_version': version
            })
            
        elif connector_type == 'mysql':
            conn = pymysql.connect(
                host=config['host'],
                port=config['port'],
                database=config['database'],
                user=config['user'],
                password=config.get('password', '')
            )
            cursor = conn.cursor()
            cursor.execute('SELECT VERSION()')
            version = cursor.fetchone()[0]
            conn.close()
            return jsonify({
                'success': True,
                'message': 'Connection successful',
                'server_version': version
            })
            
        else:
            return jsonify({'error': f'Test not implemented for {connector_type}'}), 400
            
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 400
```

### Security Considerations

1. **Admin Only:** These endpoints should require admin role
2. **Audit Logging:** Log all catalog create/delete operations
3. **Password Handling:** Passwords should be encrypted at rest
4. **Validation:** Sanitize catalog names to prevent injection
5. **Rate Limiting:** Limit catalog creation to prevent abuse

---

## Questions for Backend Team

1. **Trino Authentication:** Should we support Trino authentication (LDAP, Kerberos) in addition to basic user?

2. **Connection Pooling:** Should we maintain a connection pool to Trino, or connect per-request?

3. **Caching:** Should catalog/schema discovery be cached? For how long?

4. **Audit Logging:** Should we log all Trino queries for auditing?

5. **Rate Limiting:** Should catalog discovery have rate limits?

6. **Dynamic Catalogs:** Is your Trino version 406+ with dynamic catalog support enabled?

7. **Docker Access:** Does the backend have access to restart the Trino container?

---

*Document Version: 1.1*
*Last Updated: December 2024*
*Frontend Implementation: Complete*
*Admin Catalog Management: Frontend Complete, Backend Required*

