# Backend Environment Configuration for Development

## Issue
Invitation emails contain wrong URL, causing 404 errors when users try to accept invitations.

## Root Cause
Backend doesn't know the frontend URL, so it either:
1. Uses a production URL (deployed app)
2. Uses wrong localhost port
3. Generates relative URLs without domain

## Solution

### Add Environment Variable to Backend

In your backend `.env` file, add:

```bash
# Development
APP_URL=http://localhost:3000
FRONTEND_URL=http://localhost:3000

# Production (when deploying)
# APP_URL=https://yourdomain.com
# FRONTEND_URL=https://yourdomain.com
```

### Update Backend Email Service

Your backend email service should use this variable when generating invitation links:

```python
# In your backend email service (emailService.py or similar)
import os

FRONTEND_URL = os.getenv('FRONTEND_URL', 'http://localhost:3000')

def send_invitation_email(email, name, token):
    # Generate full URL
    invitation_url = f"{FRONTEND_URL}/auth/accept-invite?token={token}"
    
    # Send email with invitation_url
    # ...
```

### Verify Backend is Using Correct URL

Check your backend logs or email template to see what URL is being sent.

---

## Quick Fix (For Now)

If you can't modify backend immediately, you can work around this in the frontend by handling the token parameter properly.

### Option 1: Update Backend .env (Recommended)

```bash
# In your backend directory
echo "FRONTEND_URL=http://localhost:3000" >> .env
echo "APP_URL=http://localhost:3000" >> .env

# Restart backend
# python app.py
```

### Option 2: Check Accept-Invite Page Exists

Let me verify the frontend accept-invite page is working...

