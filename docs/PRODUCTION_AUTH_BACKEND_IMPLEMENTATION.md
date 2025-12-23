# Production-Ready Multi-Tenant Authentication System
## Backend Implementation Guide

This document provides comprehensive backend implementation instructions for a production-ready multi-tenant authentication system with email notifications, user invitations, and API token management.

---

## Table of Contents

1. [Email Service Setup (Nodemailer)](#1-email-service-setup-nodemailer)
2. [User Invitation System](#2-user-invitation-system)
3. [Role Synchronization](#3-role-synchronization)
4. [API Token Management](#4-api-token-management)
5. [Database Schema](#5-database-schema)
6. [Security Best Practices](#6-security-best-practices)
7. [Environment Configuration](#7-environment-configuration)

---

## 1. Email Service Setup (Nodemailer)

### Installation

```bash
npm install nodemailer
npm install --save-dev @types/nodemailer  # If using TypeScript
```

### Email Service Module

Create `services/emailService.js`:

```javascript
const nodemailer = require('nodemailer');

class EmailService {
  constructor() {
    this.transporter = nodemailer.createTransporter({
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT || '587'),
      secure: process.env.SMTP_SECURE === 'true', // true for 465, false for other ports
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
  }

  async sendEmail({ to, subject, html, text }) {
    try {
      const info = await this.transporter.sendMail({
        from: `"${process.env.SMTP_FROM_NAME}" <${process.env.SMTP_FROM_EMAIL}>`,
        to,
        subject,
        text,
        html,
      });
      
      console.log('Email sent:', info.messageId);
      return { success: true, messageId: info.messageId };
    } catch (error) {
      console.error('Email sending failed:', error);
      return { success: false, error: error.message };
    }
  }

  async sendInvitation({ email, name, inviterName, tenantName, inviteToken, roles, message }) {
    const acceptUrl = `${process.env.FRONTEND_URL}/accept-invite?token=${inviteToken}`;
    
    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 40px 30px; text-align: center; border-radius: 8px 8px 0 0; }
          .content { background: #ffffff; padding: 40px 30px; border: 1px solid #e5e7eb; border-top: none; }
          .button { display: inline-block; padding: 14px 32px; background: #3b82f6; color: white !important; text-decoration: none; border-radius: 6px; font-weight: 600; margin: 20px 0; }
          .info-box { background: #f3f4f6; padding: 16px; border-radius: 6px; margin: 20px 0; }
          .roles { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 8px; }
          .role-badge { background: #e0e7ff; color: #4f46e5; padding: 4px 12px; border-radius: 12px; font-size: 12px; font-weight: 500; }
          .footer { text-align: center; color: #6b7280; font-size: 12px; padding: 20px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1 style="margin: 0; font-size: 28px;">You're Invited!</h1>
            <p style="margin: 10px 0 0 0; opacity: 0.9;">Join ${tenantName} on Dashboard Engine</p>
          </div>
          <div class="content">
            <p>Hi ${name || 'there'},</p>
            <p><strong>${inviterName}</strong> has invited you to join <strong>${tenantName}</strong> to collaborate on dashboards and analytics.</p>
            
            ${message ? `<div class="info-box"><em>"${message}"</em></div>` : ''}
            
            ${roles && roles.length > 0 ? `
              <div class="info-box">
                <strong>Your Assigned Roles:</strong>
                <div class="roles">
                  ${roles.map(role => `<span class="role-badge">${role}</span>`).join('')}
                </div>
              </div>
            ` : ''}
            
            <p>Click the button below to accept the invitation and create your account:</p>
            <div style="text-align: center;">
              <a href="${acceptUrl}" class="button">Accept Invitation</a>
            </div>
            <p style="color: #6b7280; font-size: 14px;">Or copy and paste this link in your browser:<br>
            <code style="background: #f3f4f6; padding: 4px 8px; border-radius: 4px; font-size: 12px; word-break: break-all;">${acceptUrl}</code></p>
            
            <p style="color: #6b7280; font-size: 14px; margin-top: 30px;">This invitation will expire in 7 days.</p>
          </div>
          <div class="footer">
            <p>If you didn't expect this invitation, you can safely ignore this email.</p>
            <p>&copy; ${new Date().getFullYear()} ${tenantName}. All rights reserved.</p>
          </div>
        </div>
      </body>
      </html>
    `;
    
    const text = `
      You're Invited!
      
      ${inviterName} has invited you to join ${tenantName} to collaborate on dashboards and analytics.
      
      ${message ? `Message: "${message}"\n\n` : ''}
      ${roles && roles.length > 0 ? `Your Assigned Roles: ${roles.join(', ')}\n\n` : ''}
      
      Accept this invitation by visiting:
      ${acceptUrl}
      
      This invitation will expire in 7 days.
      
      If you didn't expect this invitation, you can safely ignore this email.
    `;
    
    return this.sendEmail({
      to: email,
      subject: `You're invited to join ${tenantName}`,
      html,
      text,
    });
  }

  async sendPasswordReset({ email, name, resetToken }) {
    const resetUrl = `${process.env.FRONTEND_URL}/reset-password?token=${resetToken}`;
    
    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 40px 30px; text-align: center; border-radius: 8px 8px 0 0; }
          .content { background: #ffffff; padding: 40px 30px; border: 1px solid #e5e7eb; border-top: none; }
          .button { display: inline-block; padding: 14px 32px; background: #3b82f6; color: white !important; text-decoration: none; border-radius: 6px; font-weight: 600; margin: 20px 0; }
          .warning { background: #fef3c7; border-left: 4px solid #f59e0b; padding: 16px; border-radius: 6px; margin: 20px 0; }
          .footer { text-align: center; color: #6b7280; font-size: 12px; padding: 20px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1 style="margin: 0; font-size: 28px;">Password Reset Request</h1>
          </div>
          <div class="content">
            <p>Hi ${name},</p>
            <p>We received a request to reset your password. Click the button below to create a new password:</p>
            <div style="text-align: center;">
              <a href="${resetUrl}" class="button">Reset Password</a>
            </div>
            <p style="color: #6b7280; font-size: 14px;">Or copy and paste this link in your browser:<br>
            <code style="background: #f3f4f6; padding: 4px 8px; border-radius: 4px; font-size: 12px; word-break: break-all;">${resetUrl}</code></p>
            
            <div class="warning">
              <strong>⚠️ Security Notice:</strong><br>
              This link will expire in 1 hour for security reasons. If you didn't request a password reset, please ignore this email and your password will remain unchanged.
            </div>
          </div>
          <div class="footer">
            <p>If you're having trouble, contact your administrator.</p>
          </div>
        </div>
      </body>
      </html>
    `;
    
    const text = `
      Password Reset Request
      
      Hi ${name},
      
      We received a request to reset your password. Visit this link to create a new password:
      ${resetUrl}
      
      This link will expire in 1 hour for security reasons.
      
      If you didn't request a password reset, please ignore this email.
    `;
    
    return this.sendEmail({
      to: email,
      subject: 'Password Reset Request',
      html,
      text,
    });
  }

  async sendWelcomeEmail({ email, name, tenantName, loginUrl }) {
    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 40px 30px; text-align: center; border-radius: 8px 8px 0 0; }
          .content { background: #ffffff; padding: 40px 30px; border: 1px solid #e5e7eb; border-top: none; }
          .button { display: inline-block; padding: 14px 32px; background: #3b82f6; color: white !important; text-decoration: none; border-radius: 6px; font-weight: 600; margin: 20px 0; }
          .feature-box { border: 1px solid #e5e7eb; padding: 16px; border-radius: 6px; margin: 12px 0; }
          .footer { text-align: center; color: #6b7280; font-size: 12px; padding: 20px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1 style="margin: 0; font-size: 28px;">Welcome to Dashboard Engine!</h1>
            <p style="margin: 10px 0 0 0; opacity: 0.9;">Your account has been created</p>
          </div>
          <div class="content">
            <p>Hi ${name},</p>
            <p>Welcome to <strong>${tenantName}</strong>! Your account has been created and you're ready to start building powerful dashboards and analytics.</p>
            
            <div class="feature-box">
              <h3 style="margin-top: 0;">🚀 Getting Started</h3>
              <ul style="padding-left: 20px; margin: 8px 0;">
                <li>Connect your data sources</li>
                <li>Build your first dashboard</li>
                <li>Create visualizations with our AI assistant</li>
                <li>Share insights with your team</li>
              </ul>
            </div>
            
            <p>Click the button below to sign in:</p>
            <div style="text-align: center;">
              <a href="${loginUrl}" class="button">Sign In Now</a>
            </div>
            
            <p style="color: #6b7280; font-size: 14px; margin-top: 30px;">Need help? Check out our documentation or contact support.</p>
          </div>
          <div class="footer">
            <p>&copy; ${new Date().getFullYear()} ${tenantName}. All rights reserved.</p>
          </div>
        </div>
      </body>
      </html>
    `;
    
    return this.sendEmail({
      to: email,
      subject: `Welcome to ${tenantName}!`,
      html,
      text: `Welcome to ${tenantName}!\n\nYour account has been created. Sign in at: ${loginUrl}`,
    });
  }
}

module.exports = new EmailService();
```

---

## 2. User Invitation System

### Database Schema for Invitations

```sql
-- Invitations table
CREATE TABLE user_invitations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    email VARCHAR(255) NOT NULL,
    name VARCHAR(255),
    token VARCHAR(255) UNIQUE NOT NULL,
    role_ids JSONB DEFAULT '[]',
    message TEXT,
    invited_by UUID REFERENCES users(id),
    status VARCHAR(20) DEFAULT 'pending', -- pending, accepted, expired, cancelled
    created_at TIMESTAMP DEFAULT NOW(),
    expires_at TIMESTAMP DEFAULT NOW() + INTERVAL '7 days',
    accepted_at TIMESTAMP,
    UNIQUE(tenant_id, email, status) -- Prevent duplicate pending invitations
);

-- Index for faster lookups
CREATE INDEX idx_invitations_token ON user_invitations(token);
CREATE INDEX idx_invitations_email ON user_invitations(email);
CREATE INDEX idx_invitations_status ON user_invitations(status);
CREATE INDEX idx_invitations_expires ON user_invitations(expires_at);
```

### API Endpoints

#### 1. Send Invitation

```javascript
// POST /api/tenant/users/invite
router.post('/tenant/users/invite', requireAuth, requireTenantOwner, async (req, res) => {
  const { email, name, role_ids, message } = req.body;
  const { tenant_id, id: inviter_id, name: inviter_name } = req.user;
  
  try {
    // Validate input
    if (!email || !isValidEmail(email)) {
      return res.status(400).json({ error: 'Valid email is required' });
    }
    
    // Check if user already exists
    const existingUser = await db.query(
      'SELECT id FROM users WHERE tenant_id = $1 AND email = $2',
      [tenant_id, email]
    );
    
    if (existingUser.rows.length > 0) {
      return res.status(409).json({ error: 'User with this email already exists' });
    }
    
    // Check for pending invitation
    const existingInvite = await db.query(
      `SELECT id FROM user_invitations 
       WHERE tenant_id = $1 AND email = $2 AND status = 'pending' AND expires_at > NOW()`,
      [tenant_id, email]
    );
    
    if (existingInvite.rows.length > 0) {
      return res.status(409).json({ error: 'A pending invitation already exists for this email' });
    }
    
    // Generate secure token
    const token = crypto.randomBytes(32).toString('hex');
    
    // Create invitation
    const result = await db.query(
      `INSERT INTO user_invitations (tenant_id, email, name, token, role_ids, message, invited_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, token`,
      [tenant_id, email, name, token, JSON.stringify(role_ids || []), message, inviter_id]
    );
    
    // Get tenant name
    const tenantResult = await db.query('SELECT name FROM tenants WHERE id = $1', [tenant_id]);
    const tenantName = tenantResult.rows[0].name;
    
    // Get role names
    let roleNames = [];
    if (role_ids && role_ids.length > 0) {
      const rolesResult = await db.query(
        'SELECT name FROM roles WHERE id = ANY($1)',
        [role_ids]
      );
      roleNames = rolesResult.rows.map(r => r.name);
    }
    
    // Send invitation email
    await emailService.sendInvitation({
      email,
      name,
      inviterName: inviter_name,
      tenantName,
      inviteToken: token,
      roles: roleNames,
      message,
    });
    
    // Log audit event
    await auditLog.create({
      user_id: inviter_id,
      tenant_id,
      action: 'user.invitation.sent',
      details: { email, roles: roleNames },
    });
    
    res.status(201).json({
      success: true,
      message: 'Invitation sent successfully',
      invitation: {
        id: result.rows[0].id,
        email,
        status: 'pending',
      },
    });
  } catch (error) {
    console.error('Invitation error:', error);
    res.status(500).json({ error: 'Failed to send invitation' });
  }
});
```

#### 2. Verify Invitation

```javascript
// GET /api/tenant/invitations/verify?token=xxx
router.get('/tenant/invitations/verify', async (req, res) => {
  const { token } = req.query;
  
  try {
    if (!token) {
      return res.status(400).json({ error: 'Token is required' });
    }
    
    const result = await db.query(
      `SELECT i.*, t.name as tenant_name, u.name as inviter_name, u.email as inviter_email
       FROM user_invitations i
       JOIN tenants t ON i.tenant_id = t.id
       LEFT JOIN users u ON i.invited_by = u.id
       WHERE i.token = $1 AND i.status = 'pending' AND i.expires_at > NOW()`,
      [token]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Invalid or expired invitation' });
    }
    
    const invite = result.rows[0];
    
    // Get role names
    let roleNames = [];
    if (invite.role_ids && invite.role_ids.length > 0) {
      const rolesResult = await db.query(
        'SELECT name FROM roles WHERE id = ANY($1)',
        [invite.role_ids]
      );
      roleNames = rolesResult.rows.map(r => r.name);
    }
    
    res.json({
      email: invite.email,
      name: invite.name,
      tenant_name: invite.tenant_name,
      inviter_name: invite.inviter_name,
      inviter_email: invite.inviter_email,
      roles: roleNames,
      message: invite.message,
    });
  } catch (error) {
    console.error('Verification error:', error);
    res.status(500).json({ error: 'Failed to verify invitation' });
  }
});
```

#### 3. Accept Invitation

```javascript
// POST /api/tenant/invitations/accept
router.post('/tenant/invitations/accept', async (req, res) => {
  const { token, password, name } = req.body;
  
  try {
    if (!token || !password || !name) {
      return res.status(400).json({ error: 'Token, password, and name are required' });
    }
    
    // Validate password strength
    if (password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters' });
    }
    
    // Get invitation
    const inviteResult = await db.query(
      `SELECT * FROM user_invitations 
       WHERE token = $1 AND status = 'pending' AND expires_at > NOW()`,
      [token]
    );
    
    if (inviteResult.rows.length === 0) {
      return res.status(404).json({ error: 'Invalid or expired invitation' });
    }
    
    const invite = inviteResult.rows[0];
    
    // Hash password
    const password_hash = await bcrypt.hash(password, 12);
    
    // Create user
    const userResult = await db.query(
      `INSERT INTO users (tenant_id, email, name, password_hash, is_active, must_change_password)
       VALUES ($1, $2, $3, $4, true, false)
       RETURNING id, email, name`,
      [invite.tenant_id, invite.email, name, password_hash]
    );
    
    const user = userResult.rows[0];
    
    // Assign roles
    if (invite.role_ids && invite.role_ids.length > 0) {
      const roleValues = invite.role_ids.map(role_id => 
        `(${user.id}, ${role_id}, NOW())`
      ).join(',');
      
      await db.query(
        `INSERT INTO user_roles (user_id, role_id, assigned_at) VALUES ${roleValues}`
      );
    }
    
    // Mark invitation as accepted
    await db.query(
      `UPDATE user_invitations SET status = 'accepted', accepted_at = NOW() WHERE id = $1`,
      [invite.id]
    );
    
    // Get tenant name
    const tenantResult = await db.query('SELECT name FROM tenants WHERE id = $1', [invite.tenant_id]);
    
    // Send welcome email
    await emailService.sendWelcomeEmail({
      email: user.email,
      name: user.name,
      tenantName: tenantResult.rows[0].name,
      loginUrl: `${process.env.FRONTEND_URL}/login`,
    });
    
    // Log audit event
    await auditLog.create({
      user_id: user.id,
      tenant_id: invite.tenant_id,
      action: 'user.invitation.accepted',
      details: { email: user.email },
    });
    
    res.json({
      success: true,
      message: 'Account created successfully',
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
      },
    });
  } catch (error) {
    console.error('Accept invitation error:', error);
    res.status(500).json({ error: 'Failed to accept invitation' });
  }
});
```

#### 4. Resend Invitation

```javascript
// POST /api/tenant/invitations/:id/resend
router.post('/tenant/invitations/:id/resend', requireAuth, requireTenantOwner, async (req, res) => {
  const { id } = req.params;
  const { tenant_id, name: inviter_name } = req.user;
  
  try {
    // Get invitation
    const result = await db.query(
      `SELECT i.*, t.name as tenant_name
       FROM user_invitations i
       JOIN tenants t ON i.tenant_id = t.id
       WHERE i.id = $1 AND i.tenant_id = $2 AND i.status = 'pending'`,
      [id, tenant_id]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Invitation not found' });
    }
    
    const invite = result.rows[0];
    
    // Generate new token and extend expiration
    const newToken = crypto.randomBytes(32).toString('hex');
    await db.query(
      `UPDATE user_invitations 
       SET token = $1, expires_at = NOW() + INTERVAL '7 days'
       WHERE id = $2`,
      [newToken, id]
    );
    
    // Get role names
    let roleNames = [];
    if (invite.role_ids && invite.role_ids.length > 0) {
      const rolesResult = await db.query(
        'SELECT name FROM roles WHERE id = ANY($1)',
        [invite.role_ids]
      );
      roleNames = rolesResult.rows.map(r => r.name);
    }
    
    // Resend email
    await emailService.sendInvitation({
      email: invite.email,
      name: invite.name,
      inviterName: inviter_name,
      tenantName: invite.tenant_name,
      inviteToken: newToken,
      roles: roleNames,
      message: invite.message,
    });
    
    res.json({ success: true, message: 'Invitation resent successfully' });
  } catch (error) {
    console.error('Resend invitation error:', error);
    res.status(500).json({ error: 'Failed to resend invitation' });
  }
});
```

#### 5. List Invitations

```javascript
// GET /api/tenant/invitations
router.get('/tenant/invitations', requireAuth, async (req, res) => {
  const { tenant_id } = req.user;
  
  try {
    const result = await db.query(
      `SELECT i.id, i.email, i.name, i.status, i.created_at, i.expires_at, i.role_ids,
              u.name as invited_by_name
       FROM user_invitations i
       LEFT JOIN users u ON i.invited_by = u.id
       WHERE i.tenant_id = $1 AND i.status = 'pending' AND i.expires_at > NOW()
       ORDER BY i.created_at DESC`,
      [tenant_id]
    );
    
    // Get role names for each invitation
    const invitations = await Promise.all(result.rows.map(async (invite) => {
      let roles = [];
      if (invite.role_ids && invite.role_ids.length > 0) {
        const rolesResult = await db.query(
          'SELECT id, name FROM roles WHERE id = ANY($1)',
          [invite.role_ids]
        );
        roles = rolesResult.rows;
      }
      
      return {
        ...invite,
        roles,
      };
    }));
    
    res.json({ invitations });
  } catch (error) {
    console.error('List invitations error:', error);
    res.status(500).json({ error: 'Failed to load invitations' });
  }
});
```

#### 6. Cancel Invitation

```javascript
// DELETE /api/tenant/invitations/:id
router.delete('/tenant/invitations/:id', requireAuth, requireTenantOwner, async (req, res) => {
  const { id } = req.params;
  const { tenant_id } = req.user;
  
  try {
    const result = await db.query(
      `UPDATE user_invitations 
       SET status = 'cancelled' 
       WHERE id = $1 AND tenant_id = $2 AND status = 'pending'
       RETURNING id`,
      [id, tenant_id]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Invitation not found' });
    }
    
    res.json({ success: true, message: 'Invitation cancelled' });
  } catch (error) {
    console.error('Cancel invitation error:', error);
    res.status(500).json({ error: 'Failed to cancel invitation' });
  }
});
```

---

## 3. Role Synchronization

### Unified Role System

The system should have a single source of truth for roles. Dashboard and widget permissions should reference the same `roles` table.

```sql
-- Update dashboard_permissions to use role_id instead of role_name
ALTER TABLE dashboard_permissions ADD COLUMN role_id UUID REFERENCES roles(id) ON DELETE CASCADE;

-- Migrate existing data (if you have role_name column)
UPDATE dashboard_permissions dp
SET role_id = r.id
FROM roles r
WHERE dp.role_name = r.name AND dp.tenant_id = r.tenant_id;

-- Remove old role_name column (after verifying migration)
ALTER TABLE dashboard_permissions DROP COLUMN IF EXISTS role_name;

-- Same for widget_permissions
ALTER TABLE widget_permissions ADD COLUMN role_id UUID REFERENCES roles(id) ON DELETE CASCADE;
UPDATE widget_permissions wp
SET role_id = r.id
FROM roles r
WHERE wp.role_name = r.name;
ALTER TABLE widget_permissions DROP COLUMN IF EXISTS role_name;
```

### API: Get Roles for Dashboard Permissions

```javascript
// GET /api/dashboards/:id/permissions
router.get('/dashboards/:id/permissions', requireAuth, async (req, res) => {
  const { id } = req.params;
  const { tenant_id } = req.user;
  
  try {
    // Get dashboard
    const dashResult = await db.query(
      'SELECT name FROM dashboards WHERE id = $1',
      [id]
    );
    
    if (dashResult.rows.length === 0) {
      return res.status(404).json({ error: 'Dashboard not found' });
    }
    
    // Get all roles for this tenant
    const rolesResult = await db.query(
      `SELECT id, name, description, origin, permissions 
       FROM roles 
       WHERE tenant_id = $1 
       ORDER BY name`,
      [tenant_id]
    );
    
    // Get dashboard permissions
    const dashPermsResult = await db.query(
      `SELECT role_id, can_view, can_edit, can_manage
       FROM dashboard_permissions
       WHERE dashboard_id = $1`,
      [id]
    );
    
    // Get widgets
    const widgetsResult = await db.query(
      'SELECT id, title FROM widgets WHERE dashboard_id = $1',
      [id]
    );
    
    // Get widget permissions
    const widgetPermsResult = await db.query(
      `SELECT widget_id, role_id, can_view, can_edit
       FROM widget_permissions
       WHERE widget_id = ANY($1)`,
      [widgetsResult.rows.map(w => w.id)]
    );
    
    // Format response
    const dashboardPermissions = dashPermsResult.rows.map(p => ({
      roleId: p.role_id,
      roleName: rolesResult.rows.find(r => r.id === p.role_id)?.name,
      canView: p.can_view,
      canEdit: p.can_edit,
      canManage: p.can_manage,
    }));
    
    const widgetPermissions = widgetPermsResult.rows.map(p => ({
      widgetId: p.widget_id,
      roleId: p.role_id,
      roleName: rolesResult.rows.find(r => r.id === p.role_id)?.name,
      canView: p.can_view,
      canEdit: p.can_edit,
    }));
    
    res.json({
      dashboardId: id,
      dashboardName: dashResult.rows[0].name,
      roles: rolesResult.rows,
      dashboardPermissions,
      widgets: widgetsResult.rows,
      widgetPermissions,
    });
  } catch (error) {
    console.error('Get permissions error:', error);
    res.status(500).json({ error: 'Failed to load permissions' });
  }
});
```

---

## 4. API Token Management

### Database Schema

```sql
-- API tokens for embedded dashboards
CREATE TABLE api_tokens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    name VARCHAR(255) NOT NULL,
    token_hash VARCHAR(255) UNIQUE NOT NULL,
    permissions JSONB DEFAULT '{}', -- e.g., {"dashboards": ["uuid1", "uuid2"], "scopes": ["read", "write"]}
    expires_at TIMESTAMP,
    last_used_at TIMESTAMP,
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMP DEFAULT NOW(),
    is_active BOOLEAN DEFAULT TRUE
);

CREATE INDEX idx_api_tokens_hash ON api_tokens(token_hash);
CREATE INDEX idx_api_tokens_tenant ON api_tokens(tenant_id);
```

### Generate API Token

```javascript
// POST /api/admin/api-tokens
router.post('/admin/api-tokens', requireAuth, requireAdmin, async (req, res) => {
  const { name, permissions, expires_in_days, user_id } = req.body;
  const { tenant_id, id: created_by } = req.user;
  
  try {
    // Generate token (show once)
    const token = `${tenant_id.substring(0, 8)}_${crypto.randomBytes(32).toString('hex')}`;
    const token_hash = crypto.createHash('sha256').update(token).digest('hex');
    
    // Calculate expiration
    let expires_at = null;
    if (expires_in_days) {
      expires_at = new Date();
      expires_at.setDate(expires_at.getDate() + expires_in_days);
    }
    
    // Create token
    const result = await db.query(
      `INSERT INTO api_tokens (tenant_id, user_id, name, token_hash, permissions, expires_at, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, name, created_at, expires_at`,
      [tenant_id, user_id, name, token_hash, JSON.stringify(permissions), expires_at, created_by]
    );
    
    // Log audit event
    await auditLog.create({
      user_id: created_by,
      tenant_id,
      action: 'api_token.created',
      details: { token_id: result.rows[0].id, name },
    });
    
    res.status(201).json({
      success: true,
      token, // IMPORTANT: Only shown once
      token_info: result.rows[0],
      message: 'Store this token securely. It will not be shown again.',
    });
  } catch (error) {
    console.error('Create token error:', error);
    res.status(500).json({ error: 'Failed to create API token' });
  }
});
```

### Validate API Token (Middleware)

```javascript
// middleware/apiToken.js
const validateApiToken = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'API token required' });
  }
  
  const token = authHeader.substring(7);
  const token_hash = crypto.createHash('sha256').update(token).digest('hex');
  
  try {
    const result = await db.query(
      `SELECT t.*, u.email as user_email, u.name as user_name
       FROM api_tokens t
       LEFT JOIN users u ON t.user_id = u.id
       WHERE t.token_hash = $1 AND t.is_active = true
       AND (t.expires_at IS NULL OR t.expires_at > NOW())`,
      [token_hash]
    );
    
    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Invalid or expired API token' });
    }
    
    const tokenData = result.rows[0];
    
    // Update last_used_at
    await db.query(
      'UPDATE api_tokens SET last_used_at = NOW() WHERE id = $1',
      [tokenData.id]
    );
    
    // Attach token info to request
    req.apiToken = tokenData;
    req.tenant_id = tokenData.tenant_id;
    req.user = {
      id: tokenData.user_id,
      email: tokenData.user_email,
      name: tokenData.user_name,
      tenant_id: tokenData.tenant_id,
      via_api_token: true,
    };
    
    next();
  } catch (error) {
    console.error('Token validation error:', error);
    res.status(500).json({ error: 'Failed to validate token' });
  }
};

// Use in routes that accept API tokens
router.get('/api/embed/dashboards/:id', validateApiToken, async (req, res) => {
  const { id } = req.params;
  const { tenant_id, apiToken } = req;
  
  // Check if token has permission for this dashboard
  const permissions = apiToken.permissions || {};
  const allowedDashboards = permissions.dashboards || [];
  
  if (allowedDashboards.length > 0 && !allowedDashboards.includes(id)) {
    return res.status(403).json({ error: 'Token does not have access to this dashboard' });
  }
  
  // ... rest of dashboard logic
});
```

---

## 5. Database Schema (Complete)

```sql
-- Tenants
CREATE TABLE tenants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    slug VARCHAR(100) UNIQUE NOT NULL,
    plan VARCHAR(50) DEFAULT 'free',
    is_active BOOLEAN DEFAULT TRUE,
    settings JSONB DEFAULT '{}',
    created_at TIMESTAMP DEFAULT NOW()
);

-- Users
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    email VARCHAR(255) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    name VARCHAR(255),
    is_tenant_owner BOOLEAN DEFAULT FALSE,
    is_active BOOLEAN DEFAULT TRUE,
    must_change_password BOOLEAN DEFAULT FALSE,
    onboarding_complete BOOLEAN DEFAULT FALSE,
    last_login TIMESTAMP,
    invited_by UUID REFERENCES users(id),
    created_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(tenant_id, email)
);

-- Roles
CREATE TABLE roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    origin VARCHAR(20) DEFAULT 'local', -- 'local' or 'external'
    external_id VARCHAR(255), -- For SSO/AD sync
    is_system BOOLEAN DEFAULT FALSE,
    permissions JSONB DEFAULT '[]',
    created_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(tenant_id, name)
);

-- User-Role Assignments
CREATE TABLE user_roles (
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role_id UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    assigned_by UUID REFERENCES users(id),
    assigned_at TIMESTAMP DEFAULT NOW(),
    PRIMARY KEY (user_id, role_id)
);

-- User Invitations
CREATE TABLE user_invitations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    email VARCHAR(255) NOT NULL,
    name VARCHAR(255),
    token VARCHAR(255) UNIQUE NOT NULL,
    role_ids JSONB DEFAULT '[]',
    message TEXT,
    invited_by UUID REFERENCES users(id),
    status VARCHAR(20) DEFAULT 'pending',
    created_at TIMESTAMP DEFAULT NOW(),
    expires_at TIMESTAMP DEFAULT NOW() + INTERVAL '7 days',
    accepted_at TIMESTAMP,
    UNIQUE(tenant_id, email, status)
);

-- API Tokens
CREATE TABLE api_tokens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    name VARCHAR(255) NOT NULL,
    token_hash VARCHAR(255) UNIQUE NOT NULL,
    permissions JSONB DEFAULT '{}',
    expires_at TIMESTAMP,
    last_used_at TIMESTAMP,
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMP DEFAULT NOW(),
    is_active BOOLEAN DEFAULT TRUE
);

-- Audit Log
CREATE TABLE audit_log (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    action VARCHAR(100) NOT NULL,
    resource_type VARCHAR(50),
    resource_id UUID,
    details JSONB DEFAULT '{}',
    ip_address INET,
    user_agent TEXT,
    created_at TIMESTAMP DEFAULT NOW()
);

-- Indexes
CREATE INDEX idx_users_tenant ON users(tenant_id);
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_roles_tenant ON roles(tenant_id);
CREATE INDEX idx_user_roles_user ON user_roles(user_id);
CREATE INDEX idx_user_roles_role ON user_roles(role_id);
CREATE INDEX idx_invitations_token ON user_invitations(token);
CREATE INDEX idx_invitations_email ON user_invitations(email);
CREATE INDEX idx_invitations_status ON user_invitations(status);
CREATE INDEX idx_api_tokens_hash ON api_tokens(token_hash);
CREATE INDEX idx_api_tokens_tenant ON api_tokens(tenant_id);
CREATE INDEX idx_audit_log_tenant ON audit_log(tenant_id);
CREATE INDEX idx_audit_log_user ON audit_log(user_id);
CREATE INDEX idx_audit_log_action ON audit_log(action);
```

---

## 6. Security Best Practices

### Password Requirements

- Minimum 8 characters
- Must include uppercase, lowercase, number, and special character
- Check against common password lists
- Use bcrypt with cost factor 12+

### Token Security

- Use crypto.randomBytes() for token generation
- Hash tokens before storing in database
- Set reasonable expiration times
- Allow token revocation
- Log all token usage

### Rate Limiting

```javascript
const rateLimit = require('express-rate-limit');

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // 5 attempts
  message: 'Too many login attempts, please try again later',
  standardHeaders: true,
  legacyHeaders: false,
});

app.post('/api/auth/login', loginLimiter, loginHandler);
```

### Input Validation

```javascript
const { body, validationResult } = require('express-validator');

const validateUserInvitation = [
  body('email').isEmail().normalizeEmail(),
  body('name').optional().trim().isLength({ min: 1, max: 255 }),
  body('role_ids').optional().isArray(),
  body('message').optional().trim().isLength({ max: 1000 }),
];

router.post('/tenant/users/invite', validateUserInvitation, async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }
  // ... rest of handler
});
```

---

## 7. Environment Configuration

### Required Environment Variables

```env
# Database
DATABASE_URL=postgresql://user:password@localhost:5432/dashboard_db

# Frontend URL
FRONTEND_URL=http://localhost:3000

# JWT Secret
JWT_SECRET=your-super-secret-jwt-key-change-in-production
JWT_EXPIRES_IN=30d

# SMTP Configuration (Example: Gmail)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-specific-password
SMTP_FROM_EMAIL=noreply@yourdomain.com
SMTP_FROM_NAME=Dashboard Engine

# Alternative: SendGrid
# SMTP_HOST=smtp.sendgrid.net
# SMTP_PORT=587
# SMTP_USER=apikey
# SMTP_PASS=your-sendgrid-api-key

# Alternative: AWS SES
# SMTP_HOST=email-smtp.us-east-1.amazonaws.com
# SMTP_PORT=587
# SMTP_USER=your-ses-smtp-username
# SMTP_PASS=your-ses-smtp-password

# Session
SESSION_SECRET=your-session-secret-change-in-production

# API Rate Limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100
```

### Testing Email in Development

Use a service like [Mailtrap](https://mailtrap.io/) or [MailHog](https://github.com/mailhog/MailHog) for testing:

```env
# Mailtrap
SMTP_HOST=smtp.mailtrap.io
SMTP_PORT=2525
SMTP_USER=your-mailtrap-user
SMTP_PASS=your-mailtrap-pass
```

---

## Testing Checklist

- [ ] User can register and create a tenant
- [ ] Admin can invite users via email
- [ ] Invitation email is received with correct details
- [ ] User can accept invitation and create account
- [ ] Password strength validation works
- [ ] Roles are correctly assigned to invited users
- [ ] Invitation expires after 7 days
- [ ] Duplicate invitations are prevented
- [ ] Invitation can be resent with new token
- [ ] Invitation can be cancelled
- [ ] API tokens can be created with permissions
- [ ] API tokens are validated correctly
- [ ] Dashboard permissions use unified role system
- [ ] Widget permissions inherit from dashboard
- [ ] Audit log records all important actions
- [ ] Rate limiting prevents brute force attacks
- [ ] All emails are properly formatted and deliverable

---

## Production Deployment Notes

1. **Email Service**: Use a transactional email service (SendGrid, AWS SES, Postmark) instead of SMTP for reliability
2. **Database**: Enable SSL/TLS for database connections
3. **Secrets**: Use environment variables or secret management service (AWS Secrets Manager, HashiCorp Vault)
4. **Monitoring**: Log all authentication events and set up alerts for suspicious activity
5. **Backup**: Regular database backups with point-in-time recovery
6. **SSL/TLS**: Ensure all endpoints use HTTPS
7. **CORS**: Configure CORS properly for your domain
8. **Session Security**: Use secure, httpOnly cookies for sessions
9. **Token Rotation**: Implement token refresh mechanism for long-lived sessions
10. **Compliance**: Ensure GDPR/CCPA compliance for user data

---

## Support

For questions or issues:
- Check the API documentation
- Review audit logs for debugging
- Contact: support@yourdomain.com

