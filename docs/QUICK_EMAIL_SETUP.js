// services/emailService.js - MINIMAL VERSION FOR QUICK TESTING

const nodemailer = require('nodemailer');

class EmailService {
  constructor() {
    this.transporter = nodemailer.createTransporter({
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT || '587'),
      secure: process.env.SMTP_SECURE === 'true',
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
  }

  async sendEmail({ to, subject, html, text }) {
    try {
      const info = await this.transporter.sendMail({
        from: `"${process.env.SMTP_FROM_NAME || 'Dashboard Engine'}" <${process.env.SMTP_FROM_EMAIL}>`,
        to,
        subject,
        text,
        html,
      });
      
      console.log('✅ Email sent:', info.messageId);
      return { success: true, messageId: info.messageId };
    } catch (error) {
      console.error('❌ Email failed:', error);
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
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: #3b82f6; color: white; padding: 30px; text-align: center; border-radius: 8px 8px 0 0; }
          .content { background: #ffffff; padding: 30px; border: 1px solid #e5e7eb; }
          .button { display: inline-block; padding: 12px 24px; background: #3b82f6; color: white; text-decoration: none; border-radius: 6px; margin: 20px 0; }
          .footer { text-align: center; color: #6b7280; font-size: 12px; padding: 20px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>You're Invited!</h1>
            <p>Join ${tenantName} on Dashboard Engine</p>
          </div>
          <div class="content">
            <p>Hi ${name || 'there'},</p>
            <p><strong>${inviterName}</strong> has invited you to join <strong>${tenantName}</strong>.</p>
            
            ${message ? `<p><em>"${message}"</em></p>` : ''}
            
            ${roles && roles.length > 0 ? `<p><strong>Your Roles:</strong> ${roles.join(', ')}</p>` : ''}
            
            <p>Click the button below to accept the invitation:</p>
            <div style="text-align: center;">
              <a href="${acceptUrl}" class="button">Accept Invitation</a>
            </div>
            
            <p style="color: #6b7280; font-size: 12px;">Or copy this link: ${acceptUrl}</p>
            <p style="color: #6b7280; font-size: 12px;">This invitation expires in 7 days.</p>
          </div>
          <div class="footer">
            <p>If you didn't expect this, you can ignore this email.</p>
          </div>
        </div>
      </body>
      </html>
    `;
    
    const text = `
      You're Invited!
      
      ${inviterName} has invited you to join ${tenantName} on Dashboard Engine.
      
      ${message ? `Message: "${message}"\n\n` : ''}
      ${roles && roles.length > 0 ? `Your Roles: ${roles.join(', ')}\n\n` : ''}
      
      Accept this invitation: ${acceptUrl}
      
      This invitation expires in 7 days.
    `;
    
    console.log('📧 Sending invitation email to:', email);
    
    return this.sendEmail({
      to: email,
      subject: `You're invited to join ${tenantName}`,
      html,
      text,
    });
  }
}

module.exports = new EmailService();

