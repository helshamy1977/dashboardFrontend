# 🚀 Quick Start - Backend on Port 8000

Your entire frontend has been updated to communicate with the backend on **port 8000**.

---

## ✅ What Was Updated

**59 files** across the entire frontend:
- ✅ All API calls now use `http://127.0.0.1:8000`
- ✅ All authentication flows updated
- ✅ All admin panels updated
- ✅ All documentation updated
- ✅ All test scripts updated

---

## 🎯 How to Test

### Step 1: Start Backend (Port 8000)
```bash
# In your backend directory
python app.py
# Backend should be running on http://localhost:8000
```

### Step 2: Test Backend is Running
```bash
curl http://localhost:8000/health
# or
curl http://localhost:8000/api/v2/auth/me
```

### Step 3: Test Registration
```bash
curl -X POST "http://localhost:8000/api/auth/register" \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@test.com","password":"Test123!","name":"Admin","tenant_name":"Test Co"}'
```

**You should see:** A JSON response with a token

### Step 4: Start Frontend (Port 3000)
```bash
# In this directory
npm run dev
```

### Step 5: Open Browser
```
http://localhost:3000
```

Try to:
- Register a new account
- Login
- Invite users
- Access dashboards

---

## 📚 Documentation

- **Full API Test Commands**: `docs/QUICK_API_TEST_PORT_8000.md`
- **Port Update Details**: `docs/PORT_8000_UPDATE.md`
- **API Testing Manual**: `docs/API_TESTING_MANUAL.md` (updated)
- **Automated Test Script**: `docs/test-api.sh` (updated)

---

## 🐛 Troubleshooting

### Backend Not Responding?
```bash
# Check if backend is running
lsof -i :8000

# Check if port is available
netstat -an | grep 8000
```

### Frontend Can't Connect?
1. Check browser console (F12)
2. Look for CORS errors
3. Verify backend allows `http://localhost:3000`

### Still Using Old Port?
```bash
# Verify no old ports remain
grep -r "5000\|5001" app/ components/ lib/ contexts/
# Should return nothing
```

---

## ⚡ Quick Reference

| Service | Port | URL |
|---------|------|-----|
| Frontend | 3000 | http://localhost:3000 |
| Backend API | 8000 | http://localhost:8000 |
| Backend (Alternative) | 8000 | http://127.0.0.1:8000 |

---

## 🎉 You're Ready!

Everything is configured for port 8000. Just start your backend on port 8000 and your frontend will connect automatically.

**Last Updated:** December 21, 2025
