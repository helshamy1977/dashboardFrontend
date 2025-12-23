# Dashboard Embedding - Backend Specification

## Overview

This document specifies the backend API endpoints required to support dashboard embedding in external applications. The frontend implementation is complete and expects these endpoints to be available.

---

## Authentication Methods

The embedding feature supports **two authentication methods**:

### 1. Session-Based Authentication
- Uses existing session cookies from NextAuth.js
- User must be logged into the Dashboard Engine
- Inherits user's RBAC permissions
- Best for: Internal embedding where users are already authenticated

### 2. Token-Based Authentication
- JWT tokens passed via URL parameter `?token=xyz` or header `X-Embed-Token`
- Tokens can be **user-scoped** or **dashboard-scoped**
- Best for: External applications embedding dashboards

---

## Required Endpoints

### 1. Generate Embed Token

```
POST /api/embed/token
```

**Description:** Generate a JWT token for embedding dashboards/widgets.

**Request Headers:**
```
Authorization: Bearer <session_token>
Content-Type: application/json
```

**Request Body:**
```json
{
  "type": "user" | "dashboard",
  "dashboard_id": 1,           // Required for dashboard-scoped tokens
  "widget_ids": [1, 2, 3],     // Optional: restrict to specific widgets
  "expires_in": 3600,          // Seconds until expiration (default: 3600)
  "permissions": {             // Optional: override permissions
    "canView": true,
    "canEdit": false
  },
  "row_filters": {             // Optional: row-level security filters
    "region": "EMEA",
    "department_id": 123
  }
}
```

**Response (200 OK):**
```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "expires_at": "2024-12-08T12:00:00Z",
  "type": "dashboard",
  "dashboard_id": 1,
  "embed_url": "https://your-domain.com/embed/dashboard/1?token=eyJ..."
}
```

**Response (401 Unauthorized):**
```json
{
  "error": "Unauthorized",
  "message": "You must be logged in to generate embed tokens"
}
```

**Response (403 Forbidden):**
```json
{
  "error": "Forbidden",
  "message": "You don't have permission to embed this dashboard"
}
```

---

### 2. Validate Embed Token

```
POST /api/embed/validate
```

**Description:** Validate an embed token and return associated permissions.

**Request Body:**
```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

**Response (200 OK - Valid Token):**
```json
{
  "valid": true,
  "type": "dashboard",
  "user_id": 123,
  "dashboard_id": 1,
  "widget_ids": null,          // null = all widgets, [1,2,3] = specific widgets
  "permissions": {
    "canView": true,
    "canEdit": false
  },
  "row_filters": {
    "region": "EMEA"
  },
  "expires_at": "2024-12-08T12:00:00Z"
}
```

**Response (200 OK - Invalid Token):**
```json
{
  "valid": false,
  "error": "Token expired"
}
```

---

### 3. Get Dashboard for Embed

Modify existing endpoint to accept embed tokens:

```
GET /api/dashboards/:id
```

**Request Headers:**
```
X-Embed-Token: <jwt_token>   // Optional: for token-based auth
Cookie: <session_cookie>      // Optional: for session-based auth
```

**Behavior:**
- If `X-Embed-Token` header is present, validate token and apply token's permissions
- If session cookie is present, use session user's permissions
- Apply any `row_filters` from the token to data queries
- Return 401 if neither auth method is valid
- Return 403 if user/token doesn't have `canView` permission

---

### 4. Get Widgets for Embed

Modify existing endpoint to accept embed tokens:

```
GET /api/dashboards/:id/widgets
```

**Request Headers:**
```
X-Embed-Token: <jwt_token>   // Optional
```

**Behavior:**
- Same auth logic as dashboard endpoint
- If token has `widget_ids` specified, filter to only return those widgets
- Apply RBAC: only return widgets user/token can view

---

### 5. Execute Visual Query (for Embed)

Modify existing endpoint to accept embed tokens:

```
POST /api/visual-query/preview
```

**Request Headers:**
```
X-Embed-Token: <jwt_token>   // Optional
Content-Type: application/json
```

**Request Body:**
```json
{
  "data_source_id": 1,
  "visual": {
    "table": "sales",
    "columns": ["region", "revenue"],
    "filters": [...],
    "aggregations": [...],
    "group_by": ["region"],
    "limit": 100
  }
}
```

**Behavior:**
- Validate token/session permissions for the data source
- Apply `row_filters` from token to the query (merge with visual.filters)
- Apply column-level permissions (hide columns user can't see)
- Return 403 if user/token can't query this data source

---

### 6. Execute SQL Query (for Embed)

Modify existing endpoint to accept embed tokens:

```
POST /api/sql/execute
```

**Request Headers:**
```
X-Embed-Token: <jwt_token>   // Optional
Content-Type: application/json
```

**Behavior:**
- Same auth logic as visual query
- Apply row-level security by wrapping query or using database views
- Return 403 if token doesn't have query permission

---

### 7. List Embed Tokens (Admin)

```
GET /api/embed/tokens
```

**Description:** List all embed tokens created by the current user or (if admin) all tokens.

**Query Parameters:**
- `dashboard_id`: Filter by dashboard
- `active_only`: Only return non-expired tokens
- `page`, `limit`: Pagination

**Response (200 OK):**
```json
{
  "tokens": [
    {
      "id": "tok_abc123",
      "name": "Q4 Report Embed",
      "type": "dashboard",
      "dashboard_id": 1,
      "dashboard_name": "Executive Overview",
      "created_at": "2024-12-01T10:00:00Z",
      "expires_at": "2024-12-08T10:00:00Z",
      "last_used_at": "2024-12-07T15:30:00Z",
      "use_count": 42,
      "created_by": {
        "id": 1,
        "email": "admin@example.com"
      }
    }
  ],
  "total": 15,
  "page": 1,
  "limit": 20
}
```

---

### 8. Revoke Embed Token

```
DELETE /api/embed/tokens/:token_id
```

**Description:** Revoke/delete an embed token.

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Token revoked successfully"
}
```

---

## JWT Token Structure

### Payload for User-Scoped Token
```json
{
  "type": "user",
  "sub": 123,                    // User ID
  "iat": 1701936000,             // Issued at
  "exp": 1701939600,             // Expires at
  "iss": "dashboard-engine",     // Issuer
  "aud": "embed"                 // Audience
}
```

### Payload for Dashboard-Scoped Token
```json
{
  "type": "dashboard",
  "sub": 123,                    // User ID (who created token)
  "dashboard_id": 1,
  "widget_ids": [1, 2, 3],       // null for all widgets
  "permissions": {
    "canView": true,
    "canEdit": false
  },
  "row_filters": {
    "region": "EMEA"
  },
  "iat": 1701936000,
  "exp": 1701939600,
  "iss": "dashboard-engine",
  "aud": "embed"
}
```

---

## Database Schema Changes

### New Table: `embed_tokens`

```sql
CREATE TABLE embed_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash VARCHAR(64) NOT NULL UNIQUE,  -- SHA-256 hash of JWT
  name VARCHAR(255),
  type VARCHAR(20) NOT NULL,               -- 'user' or 'dashboard'
  user_id INTEGER NOT NULL REFERENCES users(id),
  dashboard_id INTEGER REFERENCES dashboards(id),
  widget_ids INTEGER[],                    -- NULL = all widgets
  permissions JSONB DEFAULT '{"canView": true, "canEdit": false}',
  row_filters JSONB,
  created_at TIMESTAMP DEFAULT NOW(),
  expires_at TIMESTAMP NOT NULL,
  last_used_at TIMESTAMP,
  use_count INTEGER DEFAULT 0,
  revoked_at TIMESTAMP,                    -- NULL = active, set when revoked
  
  CONSTRAINT valid_type CHECK (type IN ('user', 'dashboard'))
);

CREATE INDEX idx_embed_tokens_user ON embed_tokens(user_id);
CREATE INDEX idx_embed_tokens_dashboard ON embed_tokens(dashboard_id);
CREATE INDEX idx_embed_tokens_hash ON embed_tokens(token_hash);
```

---

## Security Considerations

### 1. Token Storage
- Only store the **hash** of the JWT, not the full token
- Use SHA-256 for hashing
- The full token is returned only once at creation time

### 2. Token Validation
- Always check `exp` claim for expiration
- Verify signature using secret key
- Check if token is revoked in database
- Validate `aud` claim equals "embed"

### 3. Row-Level Security
When `row_filters` are present in token:
```sql
-- Example: Original query
SELECT * FROM sales WHERE region = 'NA'

-- With row_filters applied
SELECT * FROM sales WHERE region = 'NA' AND (region = 'EMEA')
-- Result: Empty (conflicts), which is correct behavior
```

### 4. CORS Configuration
Allow embedding from external domains:
```python
CORS(app, 
     origins=["*"],  # Or specific allowed domains
     supports_credentials=True,
     allow_headers=["X-Embed-Token", "Content-Type", "Authorization"],
     expose_headers=["X-Embed-Token"]
)
```

### 5. X-Frame-Options
Remove or configure `X-Frame-Options` to allow embedding:
```python
# In response headers
response.headers['X-Frame-Options'] = 'ALLOWALL'
# Or for specific origins:
response.headers['Content-Security-Policy'] = "frame-ancestors 'self' https://external-app.com"
```

---

## Implementation Priority

1. **Phase 1 (Required for MVP):**
   - `POST /api/embed/validate` - Token validation
   - Modify existing endpoints to accept `X-Embed-Token` header
   - Basic RBAC enforcement on embed requests

2. **Phase 2 (Full Feature):**
   - `POST /api/embed/token` - Token generation
   - `GET /api/embed/tokens` - Token listing
   - `DELETE /api/embed/tokens/:id` - Token revocation
   - Row-level security enforcement

3. **Phase 3 (Advanced):**
   - Usage analytics (track embed views)
   - Rate limiting per token
   - Domain restrictions per token

---

## Testing the Integration

### 1. Session-Based (No Token)
```bash
# User logs into Dashboard Engine in browser
# Then opens embed URL in same browser
curl http://localhost:3000/embed/dashboard/1 \
  -H "Cookie: next-auth.session-token=..."
```

### 2. Token-Based
```bash
# Generate token
curl -X POST http://localhost:8000/api/embed/token \
  -H "Authorization: Bearer <session>" \
  -H "Content-Type: application/json" \
  -d '{"type": "dashboard", "dashboard_id": 1, "expires_in": 86400}'

# Use token in embed
curl http://localhost:3000/embed/dashboard/1?token=eyJ...
```

---

## Frontend Integration Points

The frontend calls these endpoints from:

| Frontend File | Endpoint | Purpose |
|--------------|----------|---------|
| `app/embed/dashboard/[id]/page.js` | `POST /api/embed/validate` | Validate token on load |
| `app/embed/dashboard/[id]/page.js` | `GET /api/dashboards/:id` | Load dashboard data |
| `app/embed/dashboard/[id]/page.js` | `GET /api/dashboards/:id/widgets` | Load widgets |
| `app/embed/dashboard/[id]/page.js` | `POST /api/visual-query/preview` | Execute widget queries |
| `app/embed/widget/[id]/page.js` | `GET /api/widgets/:id` | Load single widget |
| `app/admin/api-keys/page.js` | `POST /api/embed/token` | Create embed tokens |
| `app/admin/api-keys/page.js` | `GET /api/embed/tokens` | List tokens |

---

## Questions for Backend Team

1. **Secret Key:** What secret key should be used for JWT signing? Should we use the same key as NextAuth or a separate one?

2. **Token Storage:** Should we store full tokens or just hashes? (Recommendation: hashes for security)

3. **Refresh Tokens:** Should embed tokens be refreshable, or require generating new tokens?

4. **Rate Limiting:** Should we implement rate limiting per token? What limits?

5. **Audit Logging:** Should embed token usage be logged to the audit log?

---

*Document Version: 1.0*
*Last Updated: December 2024*
*Frontend Implementation: Complete*


