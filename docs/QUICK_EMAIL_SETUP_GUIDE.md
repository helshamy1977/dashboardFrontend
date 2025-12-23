# Quick Email Setup Guide - 5 Minutes

## Step 1: Install Nodemailer (Backend)

```bash
cd /path/to/your/backend
npm install nodemailer
```

## Step 2: Copy Email Service File

Copy `docs/QUICK_EMAIL_SETUP.js` to `services/emailService.js` in your backend.

## Step 3: Setup Test Email (Mailtrap - Easiest)

1. Go to https://mailtrap.io and create free account
2. Click on "Email Testing" → "Inboxes" → "My Inbox"
3. Copy the SMTP credentials shown

## Step 4: Update Backend .env

```env
# Add these to your backend .env file
SMTP_HOST=sandbox.smtp.mailtrap.io
SMTP_PORT=2525
SMTP_USER=your_mailtrap_username
SMTP_PASS=your_mailtrap_password
SMTP_FROM_EMAIL=noreply@yourdomain.com
SMTP_FROM_NAME=Dashboard Engine
FRONTEND_URL=http://localhost:3000
```

## Step 5: Update Your User Invitation API

In your backend route that handles `POST /api/tenant/users/invite`:

```javascript
// At the top of the file
const emailService = require('../services/emailService');

// In your route handler, AFTER creating the invitation
router.post('/api/tenant/users/invite', async (req, res) => {
  // ... your existing code to create invitation ...
  
  // Add this AFTER creating the invitation:
  try {
    const emailResult = await emailService.sendInvitation({
      email: invitation.email,
      name: invitation.name,
      inviterName: req.user.name,
      tenantName: req.tenant.name,
      inviteToken: invitation.token,
      roles: roleNames, // Array of role names
      message: invitation.message,
    });
    
    if (emailResult.success) {
      console.log('✅ Invitation email sent to:', invitation.email);
    } else {
      console.error('❌ Failed to send email:', emailResult.error);
    }
  } catch (emailError) {
    console.error('❌ Email error:', emailError);
    // Don't fail the request if email fails - log it
  }
  
  // ... rest of your response ...
});
```

## Step 6: Test It!

### Test #1: Direct Email Test

Create `test-email.js` in your backend root:

```javascript
require('dotenv').config();
const emailService = require('./services/emailService');

async function test() {
  console.log('Testing email service...');
  console.log('SMTP Host:', process.env.SMTP_HOST);
  console.log('SMTP User:', process.env.SMTP_USER);
  
  const result = await emailService.sendEmail({
    to: 'test@example.com',
    subject: 'Test Email',
    html: '<h1>It works!</h1>',
    text: 'It works!',
  });
  
  console.log('Result:', result);
}

test();
```

Run:
```bash
node test-email.js
```

Expected output:
```
Testing email service...
SMTP Host: sandbox.smtp.mailtrap.io
SMTP User: your_username
✅ Email sent: <some-message-id>
Result: { success: true, messageId: '<some-message-id>' }
```

### Test #2: Full Invitation Flow

1. Start your backend: `npm run dev`
2. Open frontend: `http://localhost:3000`
3. Login as admin
4. Go to `/admin/users`
5. Click "Send Invitation"
6. Fill in: test@example.com, "Test User"
7. Click "Send Invitation"

### Test #3: Check Mailtrap

1. Go to https://mailtrap.io
2. Click on your inbox
3. You should see the invitation email!
4. Click on it to see the beautiful HTML email

## Troubleshooting

### Error: "Invalid login"

**Problem:** Wrong SMTP credentials

**Solution:** 
1. Double-check your Mailtrap credentials
2. Make sure there are no extra spaces in .env
3. Restart your backend after changing .env

### Error: "ECONNREFUSED"

**Problem:** Cannot connect to SMTP server

**Solution:**
1. Check your internet connection
2. Make sure SMTP_HOST and SMTP_PORT are correct
3. Check if firewall is blocking port 2525

### Error: "Missing credentials"

**Problem:** Environment variables not loaded

**Solution:**
1. Make sure you have `require('dotenv').config()` at the top of your main server file
2. Check that .env file is in the root of your backend
3. Restart your backend

### Email not showing in Mailtrap

**Problem:** Email sent but not visible

**Solution:**
1. Check backend console for "✅ Email sent" message
2. Refresh Mailtrap inbox page
3. Check "Spam" folder in Mailtrap
4. Try sending another test email

## Production Setup (After Testing Works)

Once everything works with Mailtrap, switch to a real email service:

### Option A: SendGrid (Recommended)

```env
SMTP_HOST=smtp.sendgrid.net
SMTP_PORT=587
SMTP_USER=apikey
SMTP_PASS=your_sendgrid_api_key
SMTP_FROM_EMAIL=noreply@yourdomain.com
```

### Option B: AWS SES

```env
SMTP_HOST=email-smtp.us-east-1.amazonaws.com
SMTP_PORT=587
SMTP_USER=your_ses_smtp_username
SMTP_PASS=your_ses_smtp_password
SMTP_FROM_EMAIL=noreply@yourdomain.com
```

### Option C: Gmail (Small scale only)

```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-specific-password
SMTP_FROM_EMAIL=your-email@gmail.com
```

## What Emails Are Sent?

With the current implementation, emails are sent when:

1. ✅ **Admin sends invitation** → User receives invitation email
2. ✅ **User accepts invitation** → User receives welcome email (if you add it)
3. ✅ **Admin resets password** → User receives password reset email (if you add it)
4. ✅ **User requests password reset** → User receives reset link (if you add it)

## Next Steps

For complete email templates (password reset, welcome email, etc.), see:
- `docs/PRODUCTION_AUTH_BACKEND_IMPLEMENTATION.md` (lines 26-264)

This has all the email templates you need!

## Support

If you're still having issues:

1. Check backend console logs
2. Verify all environment variables are set
3. Test with the simple test-email.js script first
4. Make sure your backend is running
5. Check Mailtrap inbox is the correct one

**Need help?** Share the error message from your backend console!

