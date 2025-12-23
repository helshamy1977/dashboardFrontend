# 🎯 How Dynamic Token-Based Embedding Works (Beginner's Guide)

## The Big Picture

```
Your App (demo-multi-role.html)
    ↓ User clicks CEO tab
    ↓ 
[STEP 1] Generate Token → Your Backend
    ↓ Backend creates signed JWT with permissions
    ↓
[STEP 2] Get Token ← Backend returns token
    ↓ Frontend receives token
    ↓
[STEP 3] Embed Dashboard → Load iframe with token
    ↓ Dashboard Engine validates token
    ↓
    ✓ User sees dashboard with correct permissions
```

---

## The 3 API Calls (One for Each Role)

### 🎬 **Call #1: CEO Token (Full Access)**

When user clicks the **CEO tab**, your app makes this call:

```javascript
// Request
POST http://localhost:8000/api/embed/token
Headers:
  Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9... (your auth token)
  Content-Type: application/json

Body:
{
  "type": "dashboard",
  "name": "CEO Dashboard Token",
  "dashboard_id": 13,              // ← EXECUTIVE SUMMARY dashboard
  "expires_in": 3600,               // ← 1 hour
  "permissions": {
    "canView": true,
    "canEdit": true                // ← Can edit!
  }
  // NO widget_ids = ALL widgets visible
  // NO row_filters = See ALL data
}
```

**Backend Response:**
```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJkYXNoYm9hcmRfaWQiOjEzLCJwZXJtaXNzaW9ucyI6eyJjYW5WaWV3Ijp0cnVlLCJjYW5FZGl0Ijp0cnVlfSwiZXhwIjoxNzM1MDQ3NjAwfQ.signature",
  "token_id": "abc-123-def",
  "type": "dashboard",
  "dashboard_id": 13,
  "expires_at": "2025-12-23T15:00:00Z",
  "embed_url": "http://localhost:3000/embed/dashboard/13?token=eyJhbGci..."
}
```

**What's INSIDE the token (decoded JWT):**
```json
{
  "dashboard_id": 13,
  "permissions": {
    "canView": true,
    "canEdit": true
  },
  "exp": 1735047600,
  "iat": 1735044000,
  "user_context": {
    "email": "helshamy@caudex.ai",
    "tenant_id": "your-tenant-id"
  }
}
```

---

### 📊 **Call #2: Manager Token (Limited Access)**

When user clicks the **Sales Manager tab**:

```javascript
// Request
POST http://localhost:8000/api/embed/token
Headers:
  Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
  Content-Type: application/json

Body:
{
  "type": "dashboard",
  "name": "Manager Dashboard Token",
  "dashboard_id": 3,                // ← REVENUE ANALYTICS dashboard
  "widget_ids": [1, 2, 3],          // ← ONLY these 3 widgets!
  "expires_in": 3600,
  "permissions": {
    "canView": true,
    "canEdit": false                // ← Read-only!
  },
  "row_filters": {                  // ← Data filtering!
    "region": "EMEA",               // Only EMEA data
    "department": "sales"           // Only sales data
  }
}
```

**Backend Response:**
```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJkYXNoYm9hcmRfaWQiOjMsIndpZGdldF9pZHMiOlsxLDIsM10sInBlcm1pc3Npb25zIjp7ImNhblZpZXciOnRydWUsImNhbkVkaXQiOmZhbHNlfSwicm93X2ZpbHRlcnMiOnsicmVnaW9uIjoiRU1FQSIsImRlcGFydG1lbnQiOiJzYWxlcyJ9LCJleHAiOjE3MzUwNDc2MDB9.signature",
  "token_id": "xyz-456-ghi",
  "type": "dashboard",
  "dashboard_id": 3,
  "expires_at": "2025-12-23T15:00:00Z",
  "embed_url": "http://localhost:3000/embed/dashboard/3?token=eyJhbGci..."
}
```

**What's INSIDE the token:**
```json
{
  "dashboard_id": 3,
  "widget_ids": [1, 2, 3],          // ← Backend will hide other widgets
  "permissions": {
    "canView": true,
    "canEdit": false                // ← No edit buttons
  },
  "row_filters": {                  // ← Applied to ALL queries
    "region": "EMEA",
    "department": "sales"
  },
  "exp": 1735047600
}
```

---

### 📈 **Call #3: Analyst Token (Very Limited)**

When user clicks the **Data Analyst tab**:

```javascript
// Request
POST http://localhost:8000/api/embed/token
Headers:
  Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
  Content-Type: application/json

Body:
{
  "type": "dashboard",
  "name": "Analyst Dashboard Token",
  "dashboard_id": 4,                // ← FAN ENGAGEMENT HUB
  "widget_ids": [1],                // ← ONLY 1 widget!
  "expires_in": 3600,
  "permissions": {
    "canView": true,
    "canEdit": false                // ← Read-only
  },
  "row_filters": {
    "user_id": "analyst-001",       // ← Only their own data
    "access_level": "basic"         // ← Basic metrics only
  }
}
```

**Backend Response:**
```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJkYXNoYm9hcmRfaWQiOjQsIndpZGdldF9pZHMiOlsxXSwicGVybWlzc2lvbnMiOnsiY2FuVmlldyI6dHJ1ZSwiY2FuRWRpdCI6ZmFsc2V9LCJyb3dfZmlsdGVycyI6eyJ1c2VyX2lkIjoiYW5hbHlzdC0wMDEiLCJhY2Nlc3NfbGV2ZWwiOiJiYXNpYyJ9LCJleHAiOjE3MzUwNDc2MDB9.signature",
  "token_id": "mno-789-pqr",
  "type": "dashboard",
  "dashboard_id": 4,
  "expires_at": "2025-12-23T15:00:00Z",
  "embed_url": "http://localhost:3000/embed/dashboard/4?token=eyJhbGci..."
}
```

**What's INSIDE the token:**
```json
{
  "dashboard_id": 4,
  "widget_ids": [1],                // ← Only widget #1 visible
  "permissions": {
    "canView": true,
    "canEdit": false
  },
  "row_filters": {
    "user_id": "analyst-001",
    "access_level": "basic"
  },
  "exp": 1735047600
}
```

---

## 🔐 How Token Security Works

### Token Structure (JWT)

```
eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9  ← Header (algorithm)
.
eyJkYXNoYm9hcmRfaWQiOjEzLCJwZXJtaXNz... ← Payload (permissions)
.
SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_a ← Signature (proof)
```

**Why it's secure:**
1. **Signed with secret key** - Only your backend can create valid tokens
2. **Can't be modified** - Changing any part breaks the signature
3. **Expires automatically** - Token becomes invalid after 1 hour
4. **Revocable** - Backend can blacklist tokens
5. **Stateless** - No session storage needed

---

## 📝 Step-by-Step Flow (What Actually Happens)

### When User Clicks "CEO" Tab:

```javascript
// 1. Frontend calls your backend
const tokenData = await generateEmbedToken('ceo');

// 2. Backend generates JWT token with CEO permissions
// Backend does:
const payload = {
  dashboard_id: 13,
  permissions: { canView: true, canEdit: true },
  exp: Date.now() + 3600000
};
const token = jwt.sign(payload, SECRET_KEY);

// 3. Frontend receives token
console.log(tokenData.token); // "eyJhbGci..."

// 4. Frontend creates iframe with token in URL
const iframe = document.createElement('iframe');
iframe.src = `http://localhost:3000/embed/dashboard/13?token=${tokenData.token}`;

// 5. Embed page loads and validates token
// Embed page does:
const urlParams = new URLSearchParams(window.location.search);
const token = urlParams.get('token');

const validation = await fetch('/api/embed/validate', {
  method: 'POST',
  body: JSON.stringify({ token })
});

// 6. If valid, dashboard loads with permissions
if (validation.valid) {
  loadDashboard(validation.dashboard_id, validation.permissions);
}
```

---

## 🎨 Visual Comparison

```
┌────────────────────────────────────────────────────────┐
│                    CEO TOKEN                           │
├────────────────────────────────────────────────────────┤
│ Dashboard: 13 (Executive Summary)                      │
│ Widgets:   ALL (no restriction)                        │
│ Edit:      ✅ YES                                       │
│ Filters:   NONE (sees all data)                        │
│ Expires:   60 minutes                                  │
└────────────────────────────────────────────────────────┘

┌────────────────────────────────────────────────────────┐
│                  MANAGER TOKEN                         │
├────────────────────────────────────────────────────────┤
│ Dashboard: 3 (Revenue Analytics)                       │
│ Widgets:   [1, 2, 3] ONLY                             │
│ Edit:      ❌ NO                                        │
│ Filters:   region=EMEA, department=sales               │
│ Expires:   60 minutes                                  │
└────────────────────────────────────────────────────────┘

┌────────────────────────────────────────────────────────┐
│                  ANALYST TOKEN                         │
├────────────────────────────────────────────────────────┤
│ Dashboard: 4 (Fan Engagement Hub)                      │
│ Widgets:   [1] ONLY                                    │
│ Edit:      ❌ NO                                        │
│ Filters:   user_id=analyst-001, access_level=basic    │
│ Expires:   60 minutes                                  │
└────────────────────────────────────────────────────────┘
```

---

## 💡 Key Concepts for Beginners

### 1. **Token = Permission Ticket**
Think of the token like a movie ticket:
- ✅ Shows which movie (dashboard)
- ✅ Shows which seat (widgets)
- ✅ Shows when it expires
- ✅ Can't be forged or copied

### 2. **Dynamic = Generated Per User**
- Each user gets a UNIQUE token
- Token contains THEIR permissions
- Same dashboard, different permissions

### 3. **Backend Controls Everything**
- Frontend just DISPLAYS
- Backend DECIDES who sees what
- Users can't hack permissions (token is signed)

### 4. **Stateless = No Database Lookups**
- Token contains all info needed
- Fast - no DB query to check permissions
- Scalable - works with millions of users

### 5. **Row Filters = Automatic SQL WHERE**
When analyst runs a query:
```sql
-- Original query:
SELECT * FROM sales

-- Backend adds filters from token:
SELECT * FROM sales 
WHERE user_id = 'analyst-001' 
AND access_level = 'basic'
```

---

## 🚀 Real-World Example

**Scenario:** Your sports analytics platform has 1000 users

**Without tokens (bad):**
- Each user needs separate dashboard copy
- 1000 dashboards to maintain
- Change 1 widget = update 1000 dashboards

**With tokens (good):**
- 1 dashboard, 1000 tokens
- Each token has different permissions
- Change 1 widget = affects all users instantly
- Users see only THEIR data automatically

---

## 🎯 Summary

**3 API Calls = 3 Different Experiences**

1. **CEO Token** → Full dashboard, all widgets, edit mode, all data
2. **Manager Token** → Revenue dashboard, 3 widgets, read-only, EMEA sales only
3. **Analyst Token** → Engagement dashboard, 1 widget, read-only, own data only

**All using the SAME backend dashboards!**

**The magic:**
- ✨ One dashboard serves multiple users
- ✨ Permissions enforced by cryptographically signed tokens
- ✨ Can't be hacked or bypassed
- ✨ Changes in permissions take effect immediately
- ✨ Scales to millions of users

---

## 📖 What to Remember

1. **Token = Signed permission document**
2. **Generated dynamically for each user**
3. **Contains what they can see and do**
4. **Backend validates and enforces**
5. **Can't be tampered with (signed)**
6. **Expires automatically (secure)**
7. **Revocable (admin control)**

That's how modern embedded analytics works! 🎉

