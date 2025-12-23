# Backend Error: "The string did not match the expected pattern"

## Issue
When accepting invitation, backend returns error: "The string did not match the expected pattern"

## Frontend Request
```javascript
POST /api/tenant/invitations/accept
Content-Type: application/json

{
  "token": "JIQiGmQkVW6hkLmx3a66vzlKWmf8iajpXzLvhi01IC0",
  "password": "••••••••••••",  // User's chosen password
  "name": "Hussein"              // User's name
}
```

## Possible Causes

### 1. Email Validation (Most Likely)
Backend might be trying to validate email format, but the request doesn't include email (it's in the invitation record).

**Fix:** Backend should get email from invitation, not from request body.

```python
# WRONG:
email = request.json.get('email')  # Not in request!
if not re.match(r'^[a-z0-9]+@[a-z]+\.[a-z]{2,3}$', email):
    raise ValueError("Email pattern mismatch")

# CORRECT:
invitation = UserInvitation.query.filter_by(token=token).first()
email = invitation.email  # Get from invitation
```

### 2. Password Validation Pattern Too Strict
Backend might have overly strict regex for password.

**Common issue:**
```python
# Too strict - rejects valid passwords:
if not re.match(r'^[a-zA-Z0-9]+$', password):  # No special chars allowed!
    raise ValueError("Pattern mismatch")

# Better:
if len(password) < 8:
    raise ValueError("Password too short")
# Allow any characters
```

### 3. Name Validation
Backend might reject names with spaces or special characters.

**Issue:**
```python
# Too strict:
if not re.match(r'^[a-z]+$', name):  # Only lowercase, no spaces!
    raise ValueError("Pattern mismatch")

# Better:
if not re.match(r'^[a-zA-Z\s\'-]+$', name):  # Allow spaces, hyphens, apostrophes
    pass
```

## Quick Backend Debug

Add logging to see which field is failing:

```python
@app.route('/api/tenant/invitations/accept', methods=['POST'])
def accept_invitation():
    data = request.json
    token = data.get('token')
    password = data.get('password')
    name = data.get('name')
    
    # DEBUG: Log what we received
    print(f"DEBUG Accept Invitation:")
    print(f"  Token: {token}")
    print(f"  Password length: {len(password)}")
    print(f"  Name: {name}")
    
    # Find invitation
    invitation = UserInvitation.query.filter_by(token=token).first()
    if not invitation:
        return jsonify({"error": "Invalid invitation"}), 404
    
    email = invitation.email
    print(f"  Email from invitation: {email}")
    
    # Validate password (be lenient!)
    if len(password) < 8:
        return jsonify({"error": "Password must be at least 8 characters"}), 400
    
    # Validate name (allow most characters)
    if not name or len(name.strip()) == 0:
        return jsonify({"error": "Name is required"}), 400
    
    # Create user
    try:
        new_user = User(
            email=email,
            name=name,
            password_hash=bcrypt.generate_password_hash(password).decode('utf-8'),
            tenant_id=invitation.tenant_id,
            is_active=True,
            is_tenant_owner=False
        )
        db.session.add(new_user)
        
        # Assign roles
        for role_id in invitation.role_ids:
            role = Role.query.get(role_id)
            if role:
                new_user.roles.append(role)
        
        # Mark invitation as accepted
        invitation.is_accepted = True
        
        db.session.commit()
        
        # Generate token
        token = generate_jwt_token(new_user)
        
        return jsonify({
            "success": True,
            "token": token,
            "user": {
                "id": new_user.id,
                "email": new_user.email,
                "name": new_user.name,
                "is_tenant_owner": False
            }
        }), 200
        
    except Exception as e:
        db.session.rollback()
        print(f"ERROR: {str(e)}")  # DEBUG
        return jsonify({"error": str(e)}), 500
```

## Most Likely Fix

**The error is probably in email validation.** Check your backend code for:

```python
# Search for patterns like:
re.match(...)
re.search(...)
validate_email(...)
email_regex = ...
```

And make sure the email is coming from the **invitation record**, not the request body:

```python
# CORRECT:
invitation = UserInvitation.query.filter_by(token=token).first()
email = invitation.email  # From database, not from request
```

## Test Backend Directly

```bash
# Get an invitation token first
TOKEN="your-invitation-token-here"

# Test accept
curl -X POST "http://localhost:8000/api/tenant/invitations/accept" \
  -H "Content-Type: application/json" \
  -d '{
    "token": "'"$TOKEN"'",
    "password": "TestPass123!",
    "name": "Test User"
  }' -v

# Check backend terminal for DEBUG logs
```

## Frontend is Correct ✅

The frontend is sending:
- ✅ token (string)
- ✅ password (string, validated on frontend)
- ✅ name (string)

This is the correct format. The issue is backend validation.

---

**Action Required:** Check backend `/api/tenant/invitations/accept` endpoint for regex validation errors.

