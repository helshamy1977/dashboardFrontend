# Production Deployment Guide
## Multi-Tenant Dashboard Engine with Authentication

This comprehensive guide covers deploying your production-ready dashboard engine with multi-tenant authentication, user management, and API token systems.

---

## Table of Contents

1. [Architecture Overview](#architecture-overview)
2. [Prerequisites](#prerequisites)
3. [Database Setup](#database-setup)
4. [Backend Deployment](#backend-deployment)
5. [Frontend Deployment](#frontend-deployment)
6. [Email Configuration](#email-configuration)
7. [Environment Variables](#environment-variables)
8. [SSL/TLS Configuration](#ssltls-configuration)
9. [Monitoring & Logging](#monitoring--logging)
10. [Backup & Recovery](#backup--recovery)
11. [Security Checklist](#security-checklist)
12. [Scaling Considerations](#scaling-considerations)

---

## Architecture Overview

### System Components

```
┌─────────────────────────────────────────────────────────────┐
│                         Users                               │
│                           ↓                                 │
│                    Load Balancer                            │
│                    (Nginx/AWS ALB)                          │
└─────────────────────────────────────────────────────────────┘
            │                           │
            │                           │
    ┌───────▼──────┐           ┌───────▼──────┐
    │   Frontend    │           │   Backend    │
    │  (Next.js)    │◄─────────►│  (Express)   │
    │  Port: 3000   │           │  Port: 5001  │
    └───────────────┘           └───────┬──────┘
                                        │
                                ┌───────▼──────────┐
                                │   PostgreSQL     │
                                │   (Primary DB)   │
                                └──────────────────┘
                                        │
                                ┌───────▼──────────┐
                                │   DuckDB         │
                                │ (Analytics DB)   │
                                └──────────────────┘
                                        │
                                ┌───────▼──────────┐
                                │   Email Service  │
                                │  (SendGrid/SES)  │
                                └──────────────────┘
```

### Tech Stack

- **Frontend**: Next.js 16, React 19, NextAuth.js 5
- **Backend**: Node.js, Express.js
- **Databases**: PostgreSQL (metadata), DuckDB (analytics)
- **Email**: Nodemailer with SendGrid/AWS SES/SMTP
- **Authentication**: JWT tokens, bcrypt
- **Caching**: Redis (optional for sessions)
- **File Storage**: S3/MinIO (optional for uploads)

---

## Prerequisites

### Local Development Requirements

- Node.js 18+ and npm
- PostgreSQL 15+
- Git
- Docker (optional but recommended)

### Production Requirements

- **Compute**: 
  - Backend: 2+ CPU cores, 4GB+ RAM
  - Frontend: 2+ CPU cores, 4GB+ RAM
- **Database**: PostgreSQL with at least 20GB storage, replication enabled
- **Email Service**: SendGrid, AWS SES, or SMTP server
- **Domain**: Your own domain with SSL certificate
- **Backup Storage**: S3 or equivalent for database backups

### Recommended Cloud Providers

1. **AWS** - EC2, RDS, SES, S3, CloudFront
2. **DigitalOcean** - Droplets, Managed PostgreSQL, Spaces
3. **Vercel + Railway** - Frontend on Vercel, Backend on Railway
4. **Heroku** - Full stack deployment with add-ons

---

## Database Setup

### PostgreSQL Installation

#### Ubuntu/Debian

```bash
# Install PostgreSQL
sudo apt update
sudo apt install postgresql postgresql-contrib

# Start service
sudo systemctl start postgresql
sudo systemctl enable postgresql

# Create database and user
sudo -u postgres psql
```

```sql
-- In PostgreSQL shell
CREATE DATABASE dashboard_prod;
CREATE USER dashboard_user WITH ENCRYPTED PASSWORD 'your-secure-password';
GRANT ALL PRIVILEGES ON DATABASE dashboard_prod TO dashboard_user;
\q
```

#### Docker (Recommended for Development)

```yaml
# docker-compose.yml
version: '3.8'
services:
  postgres:
    image: postgres:15-alpine
    container_name: dashboard_postgres
    environment:
      POSTGRES_DB: dashboard_prod
      POSTGRES_USER: dashboard_user
      POSTGRES_PASSWORD: your-secure-password
    ports:
      - "5432:5432"
    volumes:
      - postgres_data:/var/lib/postgresql/data
    restart: unless-stopped

  redis:
    image: redis:7-alpine
    container_name: dashboard_redis
    ports:
      - "6379:6379"
    restart: unless-stopped

volumes:
  postgres_data:
```

```bash
docker-compose up -d
```

### Run Database Migrations

```bash
# Install migration tool (e.g., node-pg-migrate)
npm install -g node-pg-migrate

# Run migrations
DATABASE_URL=postgresql://dashboard_user:password@localhost:5432/dashboard_prod \
  node-pg-migrate up
```

Or use the migration SQL files:

```bash
psql -U dashboard_user -d dashboard_prod -f migrations/001_initial_schema.sql
psql -U dashboard_user -d dashboard_prod -f migrations/002_user_invitations.sql
psql -U dashboard_user -d dashboard_prod -f migrations/003_api_tokens.sql
```

### Database Schema (Production Tables)

See `docs/PRODUCTION_AUTH_BACKEND_IMPLEMENTATION.md` for complete schema.

---

## Backend Deployment

### Option 1: Traditional Server (Ubuntu/Debian)

#### 1. Install Node.js

```bash
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs
```

#### 2. Clone and Setup

```bash
# Clone repository
git clone https://github.com/your-org/dashboard-backend.git
cd dashboard-backend

# Install dependencies
npm ci --production

# Create environment file
cp .env.example .env
nano .env  # Edit with production values
```

#### 3. Configure PM2 (Process Manager)

```bash
# Install PM2
npm install -g pm2

# Create PM2 ecosystem file
cat > ecosystem.config.js << 'EOF'
module.exports = {
  apps: [{
    name: 'dashboard-backend',
    script: 'server.js',
    instances: 2,
    exec_mode: 'cluster',
    env: {
      NODE_ENV: 'production',
      PORT: 5001
    },
    error_file: './logs/error.log',
    out_file: './logs/out.log',
    log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
    max_memory_restart: '1G',
    autorestart: true,
    watch: false
  }]
}
EOF

# Start application
pm2 start ecosystem.config.js

# Save PM2 configuration
pm2 save

# Setup PM2 to start on boot
pm2 startup
```

#### 4. Configure Nginx as Reverse Proxy

```bash
# Install Nginx
sudo apt install nginx

# Create Nginx configuration
sudo nano /etc/nginx/sites-available/dashboard-api
```

```nginx
server {
    listen 80;
    server_name api.yourdomain.com;

    # Redirect HTTP to HTTPS
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name api.yourdomain.com;

    # SSL certificates (use Let's Encrypt certbot)
    ssl_certificate /etc/letsencrypt/live/api.yourdomain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/api.yourdomain.com/privkey.pem;
    
    # SSL configuration
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;
    ssl_prefer_server_ciphers on;

    # Security headers
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-XSS-Protection "1; mode=block" always;

    # Proxy settings
    location / {
        proxy_pass http://localhost:8000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
        
        # Timeout settings
        proxy_connect_timeout 60s;
        proxy_send_timeout 60s;
        proxy_read_timeout 60s;
    }

    # File upload limit
    client_max_body_size 100M;

    # Logging
    access_log /var/log/nginx/dashboard-api-access.log;
    error_log /var/log/nginx/dashboard-api-error.log;
}
```

```bash
# Enable site
sudo ln -s /etc/nginx/sites-available/dashboard-api /etc/nginx/sites-enabled/

# Test configuration
sudo nginx -t

# Restart Nginx
sudo systemctl restart nginx
```

#### 5. Setup SSL with Let's Encrypt

```bash
# Install Certbot
sudo apt install certbot python3-certbot-nginx

# Obtain certificate
sudo certbot --nginx -d api.yourdomain.com

# Auto-renewal is set up automatically
# Test renewal
sudo certbot renew --dry-run
```

### Option 2: Docker Deployment

#### Dockerfile

```dockerfile
FROM node:18-alpine

WORKDIR /app

# Install dependencies
COPY package*.json ./
RUN npm ci --production

# Copy source code
COPY . .

# Expose port
EXPOSE 5001

# Start application
CMD ["node", "server.js"]
```

#### docker-compose.yml (Complete Stack)

```yaml
version: '3.8'

services:
  postgres:
    image: postgres:15-alpine
    environment:
      POSTGRES_DB: dashboard_prod
      POSTGRES_USER: dashboard_user
      POSTGRES_PASSWORD: ${DB_PASSWORD}
    volumes:
      - postgres_data:/var/lib/postgresql/data
    restart: unless-stopped
    networks:
      - backend

  redis:
    image: redis:7-alpine
    restart: unless-stopped
    networks:
      - backend

  backend:
    build: .
    ports:
      - "5001:5001"
    environment:
      NODE_ENV: production
      DATABASE_URL: postgresql://dashboard_user:${DB_PASSWORD}@postgres:5432/dashboard_prod
      REDIS_URL: redis://redis:6379
      JWT_SECRET: ${JWT_SECRET}
      FRONTEND_URL: https://dashboard.yourdomain.com
      SMTP_HOST: ${SMTP_HOST}
      SMTP_PORT: ${SMTP_PORT}
      SMTP_USER: ${SMTP_USER}
      SMTP_PASS: ${SMTP_PASS}
    depends_on:
      - postgres
      - redis
    restart: unless-stopped
    networks:
      - backend

volumes:
  postgres_data:

networks:
  backend:
```

```bash
# Deploy
docker-compose up -d

# View logs
docker-compose logs -f backend
```

### Option 3: Platform-as-a-Service

#### Railway.app

1. Create account at railway.app
2. Connect GitHub repository
3. Add PostgreSQL plugin
4. Configure environment variables
5. Deploy automatically on push

#### Heroku

```bash
# Install Heroku CLI
npm install -g heroku

# Login
heroku login

# Create app
heroku create dashboard-backend-prod

# Add PostgreSQL addon
heroku addons:create heroku-postgresql:standard-0

# Set environment variables
heroku config:set NODE_ENV=production
heroku config:set JWT_SECRET=your-secret
heroku config:set FRONTEND_URL=https://dashboard.yourdomain.com

# Deploy
git push heroku main

# View logs
heroku logs --tail
```

---

## Frontend Deployment

### Option 1: Vercel (Recommended for Next.js)

#### 1. Install Vercel CLI

```bash
npm install -g vercel
```

#### 2. Deploy

```bash
# From frontend directory
cd dashboard-frontend

# Login
vercel login

# Deploy
vercel --prod
```

#### 3. Configure Environment Variables in Vercel Dashboard

- `NEXT_PUBLIC_API_URL` = https://api.yourdomain.com
- `NEXTAUTH_URL` = https://dashboard.yourdomain.com
- `NEXTAUTH_SECRET` = your-nextauth-secret

#### 4. Custom Domain

1. Go to project settings in Vercel
2. Add custom domain: dashboard.yourdomain.com
3. Add DNS records as instructed
4. SSL is automatically provisioned

### Option 2: Traditional Server (Ubuntu/Debian)

#### 1. Build Application

```bash
# Clone and install
git clone https://github.com/your-org/dashboard-frontend.git
cd dashboard-frontend
npm ci

# Build for production
npm run build

# The built files are in .next folder
```

#### 2. Run with PM2

```bash
# Create PM2 config
cat > ecosystem.config.js << 'EOF'
module.exports = {
  apps: [{
    name: 'dashboard-frontend',
    script: 'npm',
    args: 'start',
    cwd: '/path/to/dashboard-frontend',
    instances: 2,
    exec_mode: 'cluster',
    env: {
      NODE_ENV: 'production',
      PORT: 3000,
      NEXT_PUBLIC_API_URL: 'https://api.yourdomain.com',
      NEXTAUTH_URL: 'https://dashboard.yourdomain.com',
      NEXTAUTH_SECRET: 'your-secret'
    }
  }]
}
EOF

# Start
pm2 start ecosystem.config.js
pm2 save
```

#### 3. Configure Nginx

```nginx
server {
    listen 80;
    server_name dashboard.yourdomain.com;
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name dashboard.yourdomain.com;

    ssl_certificate /etc/letsencrypt/live/dashboard.yourdomain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/dashboard.yourdomain.com/privkey.pem;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }

    # Static files caching
    location /_next/static/ {
        proxy_pass http://localhost:3000;
        proxy_cache STATIC;
        proxy_cache_valid 200 60m;
        proxy_cache_use_stale error timeout invalid_header updating http_500 http_502 http_503 http_504;
        add_header Cache-Control "public, max-age=3600, immutable";
    }
}
```

### Option 3: Docker + Nginx

#### Dockerfile

```dockerfile
FROM node:18-alpine AS builder

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

FROM node:18-alpine AS runner

WORKDIR /app

ENV NODE_ENV production

COPY --from=builder /app/next.config.mjs ./
COPY --from=builder /app/public ./public
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static

EXPOSE 3000

CMD ["node", "server.js"]
```

---

## Email Configuration

### Option 1: SendGrid (Recommended)

1. Create account at sendgrid.com
2. Verify sender identity (domain or single email)
3. Create API key
4. Configure environment variables:

```env
SMTP_HOST=smtp.sendgrid.net
SMTP_PORT=587
SMTP_USER=apikey
SMTP_PASS=your-sendgrid-api-key
SMTP_FROM_EMAIL=noreply@yourdomain.com
SMTP_FROM_NAME=Dashboard Engine
```

### Option 2: AWS SES

1. Verify domain in AWS SES console
2. Move out of sandbox mode (production)
3. Create SMTP credentials
4. Configure:

```env
SMTP_HOST=email-smtp.us-east-1.amazonaws.com
SMTP_PORT=587
SMTP_USER=your-ses-smtp-username
SMTP_PASS=your-ses-smtp-password
SMTP_FROM_EMAIL=noreply@yourdomain.com
SMTP_FROM_NAME=Dashboard Engine
```

### Option 3: Gmail (Development/Small Scale Only)

1. Enable 2-factor authentication on Gmail account
2. Generate app-specific password
3. Configure:

```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-specific-password
SMTP_FROM_EMAIL=your-email@gmail.com
SMTP_FROM_NAME=Dashboard Engine
```

### Email Templates

All email templates are in the backend code (`services/emailService.js`). You can customize them:

1. Update HTML templates in `emailService.js`
2. Use variables like `${tenantName}`, `${userName}`, etc.
3. Test with a service like Mailtrap before going live

---

## Environment Variables

### Backend (.env)

```env
# Server
NODE_ENV=production
PORT=5001

# Database
DATABASE_URL=postgresql://dashboard_user:password@localhost:5432/dashboard_prod

# Redis (optional)
REDIS_URL=redis://localhost:6379

# JWT
JWT_SECRET=your-super-secret-jwt-key-change-in-production
JWT_EXPIRES_IN=30d

# Frontend URL
FRONTEND_URL=https://dashboard.yourdomain.com

# SMTP Configuration
SMTP_HOST=smtp.sendgrid.net
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=apikey
SMTP_PASS=your-sendgrid-api-key
SMTP_FROM_EMAIL=noreply@yourdomain.com
SMTP_FROM_NAME=Dashboard Engine

# Session
SESSION_SECRET=your-session-secret-change-in-production

# Rate Limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100

# CORS
CORS_ORIGIN=https://dashboard.yourdomain.com

# File Upload (if using S3)
AWS_ACCESS_KEY_ID=your-access-key
AWS_SECRET_ACCESS_KEY=your-secret-key
AWS_REGION=us-east-1
AWS_S3_BUCKET=your-bucket-name

# Monitoring (optional)
SENTRY_DSN=your-sentry-dsn
LOG_LEVEL=info
```

### Frontend (.env.local)

```env
# API URL
NEXT_PUBLIC_API_URL=https://api.yourdomain.com

# NextAuth
NEXTAUTH_URL=https://dashboard.yourdomain.com
NEXTAUTH_SECRET=your-nextauth-secret-key-change-in-production

# Public URL
NEXT_PUBLIC_SITE_URL=https://dashboard.yourdomain.com
```

---

## SSL/TLS Configuration

### Let's Encrypt (Free SSL)

```bash
# Install Certbot
sudo apt install certbot python3-certbot-nginx

# Obtain certificates for all domains
sudo certbot --nginx -d dashboard.yourdomain.com -d api.yourdomain.com

# Certificates are automatically renewed
# Verify auto-renewal
sudo certbot renew --dry-run
```

### CloudFlare (Free SSL + CDN)

1. Add your domain to CloudFlare
2. Update nameservers at your registrar
3. Enable "Full (strict)" SSL mode
4. CloudFlare handles SSL automatically
5. Your origin server can use self-signed cert or CloudFlare origin cert

---

## Monitoring & Logging

### Application Monitoring with PM2

```bash
# Monitor in real-time
pm2 monit

# View logs
pm2 logs

# View specific app logs
pm2 logs dashboard-backend
pm2 logs dashboard-frontend

# Restart on issues
pm2 restart all
```

### Structured Logging

Install Winston for better logging:

```bash
npm install winston
```

Configure in backend:

```javascript
const winston = require('winston');

const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  transports: [
    new winston.transports.File({ filename: 'error.log', level: 'error' }),
    new winston.transports.File({ filename: 'combined.log' }),
  ],
});

if (process.env.NODE_ENV !== 'production') {
  logger.add(new winston.transports.Console({
    format: winston.format.simple(),
  }));
}

module.exports = logger;
```

### Error Tracking with Sentry

```bash
npm install @sentry/node
```

```javascript
const Sentry = require('@sentry/node');

Sentry.init({
  dsn: process.env.SENTRY_DSN,
  environment: process.env.NODE_ENV,
  tracesSampleRate: 0.1,
});

// Error handler
app.use(Sentry.Handlers.errorHandler());
```

### Health Checks

Create health check endpoints:

```javascript
// Backend
app.get('/health', async (req, res) => {
  try {
    // Check database
    await db.query('SELECT 1');
    
    res.json({
      status: 'healthy',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      memory: process.memoryUsage(),
    });
  } catch (error) {
    res.status(503).json({
      status: 'unhealthy',
      error: error.message,
    });
  }
});
```

### Uptime Monitoring

Use services like:
- UptimeRobot (free)
- Pingdom
- StatusCake
- AWS CloudWatch

Configure to ping `/health` endpoint every 5 minutes.

---

## Backup & Recovery

### Database Backups

#### Automated Daily Backups

```bash
# Create backup script
cat > /usr/local/bin/backup-dashboard-db.sh << 'EOF'
#!/bin/bash

DATE=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="/backups/dashboard"
DB_NAME="dashboard_prod"
DB_USER="dashboard_user"

mkdir -p $BACKUP_DIR

# Create backup
pg_dump -U $DB_USER -d $DB_NAME | gzip > $BACKUP_DIR/dashboard_$DATE.sql.gz

# Keep only last 30 days
find $BACKUP_DIR -name "dashboard_*.sql.gz" -mtime +30 -delete

# Upload to S3 (optional)
aws s3 cp $BACKUP_DIR/dashboard_$DATE.sql.gz s3://your-backup-bucket/database/

echo "Backup completed: dashboard_$DATE.sql.gz"
EOF

chmod +x /usr/local/bin/backup-dashboard-db.sh

# Add to crontab (daily at 2 AM)
(crontab -l 2>/dev/null; echo "0 2 * * * /usr/local/bin/backup-dashboard-db.sh") | crontab -
```

#### Manual Backup

```bash
# Backup database
pg_dump -U dashboard_user -d dashboard_prod > dashboard_backup.sql

# Backup with compression
pg_dump -U dashboard_user -d dashboard_prod | gzip > dashboard_backup.sql.gz
```

#### Restore from Backup

```bash
# Restore from backup
psql -U dashboard_user -d dashboard_prod < dashboard_backup.sql

# Restore from compressed backup
gunzip < dashboard_backup.sql.gz | psql -U dashboard_user -d dashboard_prod
```

### Application Backups

```bash
# Backup environment files
tar -czf config_backup.tar.gz .env ecosystem.config.js

# Backup user uploads (if any)
tar -czf uploads_backup.tar.gz uploads/
```

---

## Security Checklist

### Pre-Launch Security Checks

- [ ] All environment variables use strong, random values
- [ ] Database uses strong password (20+ characters)
- [ ] JWT secret is at least 64 characters
- [ ] Session secret is random and secure
- [ ] All secrets are stored securely (not in code)
- [ ] HTTPS is enforced on all endpoints
- [ ] CORS is configured correctly
- [ ] Rate limiting is enabled on auth endpoints
- [ ] SQL injection protection (parameterized queries)
- [ ] XSS protection enabled
- [ ] CSRF protection enabled
- [ ] Headers (HSTS, CSP, X-Frame-Options) configured
- [ ] File upload validation enabled
- [ ] Error messages don't leak sensitive info
- [ ] Database backups are encrypted
- [ ] API tokens have expiration dates
- [ ] Password requirements enforced
- [ ] Failed login attempts are rate-limited
- [ ] Audit logs are enabled
- [ ] User sessions expire appropriately

### Security Headers (Nginx)

```nginx
add_header Strict-Transport-Security "max-age=31536000; includeSubDomains; preload" always;
add_header X-Frame-Options "SAMEORIGIN" always;
add_header X-Content-Type-Options "nosniff" always;
add_header X-XSS-Protection "1; mode=block" always;
add_header Referrer-Policy "strict-origin-when-cross-origin" always;
add_header Content-Security-Policy "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline';" always;
```

### Firewall Configuration

```bash
# UFW (Ubuntu)
sudo ufw allow 22/tcp    # SSH
sudo ufw allow 80/tcp    # HTTP
sudo ufw allow 443/tcp   # HTTPS
sudo ufw enable

# Block direct access to backend if behind proxy
sudo ufw deny 5001/tcp
```

---

## Scaling Considerations

### Horizontal Scaling

#### Load Balancer Configuration (Nginx)

```nginx
upstream backend_servers {
    least_conn;
    server backend1:5001;
    server backend2:5001;
    server backend3:5001;
}

server {
    listen 443 ssl http2;
    server_name api.yourdomain.com;

    location / {
        proxy_pass http://backend_servers;
        # ... other proxy settings
    }
}
```

### Database Scaling

1. **Read Replicas** - For heavy read workloads
   - Setup PostgreSQL replication
   - Route read queries to replicas
   - Write queries to primary

2. **Connection Pooling** - Use PgBouncer
   ```bash
   sudo apt install pgbouncer
   ```

3. **Query Optimization**
   - Add indexes on frequently queried columns
   - Use EXPLAIN ANALYZE for slow queries
   - Implement query result caching

### Caching Strategy

#### Redis for Session Storage

```javascript
const session = require('express-session');
const RedisStore = require('connect-redis')(session);
const redis = require('redis');

const redisClient = redis.createClient({
  url: process.env.REDIS_URL,
});

app.use(session({
  store: new RedisStore({ client: redisClient }),
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: true,
    httpOnly: true,
    maxAge: 1000 * 60 * 60 * 24 * 7, // 7 days
  },
}));
```

#### Application-Level Caching

```javascript
const NodeCache = require('node-cache');
const cache = new NodeCache({ stdTTL: 600 }); // 10 minutes

app.get('/api/dashboards', async (req, res) => {
  const cacheKey = `dashboards_${req.user.tenant_id}`;
  
  // Check cache
  const cached = cache.get(cacheKey);
  if (cached) {
    return res.json(cached);
  }
  
  // Fetch from database
  const dashboards = await db.query('SELECT * FROM dashboards WHERE tenant_id = $1', [req.user.tenant_id]);
  
  // Cache result
  cache.set(cacheKey, dashboards.rows);
  
  res.json(dashboards.rows);
});
```

### CDN Configuration

Use CloudFlare or AWS CloudFront for:
- Static assets (_next/static/)
- Public images
- Embedded dashboard files

---

## Troubleshooting Common Issues

### Issue: Email Not Sending

**Check:**
1. SMTP credentials are correct
2. SMTP port is not blocked by firewall
3. Email service is not in sandbox mode (AWS SES)
4. From address is verified
5. Check application logs for SMTP errors

### Issue: Database Connection Errors

**Check:**
1. PostgreSQL service is running
2. Database credentials are correct
3. Database allows remote connections (if needed)
4. Connection pool limits not exceeded
5. Network connectivity between app and database

### Issue: Session/Authentication Problems

**Check:**
1. JWT_SECRET is set correctly
2. NEXTAUTH_SECRET matches between frontend and backend
3. NEXTAUTH_URL is correct
4. Cookies are not blocked
5. HTTPS is configured if using secure cookies

### Issue: High Memory Usage

**Solutions:**
1. Reduce PM2 instances
2. Implement connection pooling
3. Add memory limits to PM2 config
4. Enable query result caching
5. Optimize database queries

---

## Post-Deployment Checklist

- [ ] All services are running
- [ ] Health checks return 200 OK
- [ ] Can register a new tenant
- [ ] Can send user invitation
- [ ] Can accept invitation and create account
- [ ] Can login with created account
- [ ] Can create dashboard
- [ ] Can create API token
- [ ] Emails are being delivered
- [ ] SSL certificates are valid
- [ ] Backups are running
- [ ] Monitoring is configured
- [ ] Logs are accessible
- [ ] Error tracking is working
- [ ] Load testing completed
- [ ] Security scan passed
- [ ] Documentation is updated

---

## Support & Maintenance

### Regular Maintenance Tasks

**Daily:**
- Monitor application logs
- Check error rates
- Verify backups completed

**Weekly:**
- Review security logs
- Check disk space
- Update dependencies (security patches)

**Monthly:**
- Review performance metrics
- Analyze slow queries
- Update SSL certificates if needed
- Test backup restoration

### Getting Help

- **Documentation**: /docs folder
- **Logs**: Check PM2 logs, Nginx logs, application logs
- **Monitoring**: Review Sentry/monitoring dashboard
- **Database**: Check PostgreSQL logs

---

## Appendix

### Useful Commands

```bash
# Check application status
pm2 status

# Restart application
pm2 restart dashboard-backend

# View real-time logs
pm2 logs --lines 100

# Database connection test
psql -U dashboard_user -d dashboard_prod -c "SELECT version();"

# Check disk space
df -h

# Check memory usage
free -h

# Test email sending (from Node.js REPL)
node
> const email = require('./services/emailService');
> email.sendEmail({ to: 'test@example.com', subject: 'Test', html: '<p>Test</p>', text: 'Test' });

# SSL certificate renewal
sudo certbot renew

# Nginx configuration test
sudo nginx -t

# View database size
psql -U dashboard_user -d dashboard_prod -c "SELECT pg_size_pretty(pg_database_size('dashboard_prod'));"
```

### Environment-Specific URLs

| Environment | Frontend | Backend | Database |
|-------------|----------|---------|----------|
| Development | http://localhost:3000 | http://localhost:8000 | localhost:5432 |
| Staging | https://staging.yourdomain.com | https://api-staging.yourdomain.com | staging-db.region.rds.amazonaws.com |
| Production | https://dashboard.yourdomain.com | https://api.yourdomain.com | prod-db.region.rds.amazonaws.com |

---

**Last Updated**: December 2025  
**Version**: 1.0.0

For questions or issues, contact: devops@yourdomain.com

