# VitalHealth Monitor — Complete Setup Guide
### Group 13, VI-A — Deep Learning Capstone Project
### Stack: React + Node.js + Express + MongoDB + Flask + TensorFlow

---

# ══════════════════════════════════════════════
# STEP 0 — THINGS YOU NEED TO INSTALL FIRST
# (Do this ONE TIME on your computer)
# ══════════════════════════════════════════════

## 0.1 — Node.js
Download and install from: https://nodejs.org
→ Download the LTS version (the green button)
→ Install it like a normal software

Check it installed correctly:
  node --version       ← should print v18.x.x or higher
  npm --version        ← should print 9.x.x or higher

---

## 0.2 — Python
Download from: https://www.python.org/downloads
→ Version 3.10 or 3.11
→ ⚠️ IMPORTANT: During install, tick "Add Python to PATH" checkbox

Check it installed correctly:
  python --version     ← should print Python 3.10.x or 3.11.x
  pip --version        ← should print pip 23.x.x or higher

---

## 0.3 — Git (optional but recommended)
Download from: https://git-scm.com
→ Install with default settings

---

## 0.4 — VS Code
Download from: https://code.visualstudio.com
→ Install with default settings

---

# ══════════════════════════════════════════════
# STEP 1 — MONGODB ATLAS (FREE DATABASE)
# Do this ONE TIME before running the project
# ══════════════════════════════════════════════

1. Go to: https://cloud.mongodb.com
2. Click "Try Free" → create an account
3. Create a FREE cluster (M0 Sandbox — $0/month)
4. When asked "How would you like to authenticate?" → choose Username + Password
5. Create a username and password → SAVE THEM SOMEWHERE
6. When asked "Where would you like to connect from?" → click "Allow access from anywhere"
7. Click "Connect" → "Drivers" → copy the connection string

   It looks like:
   mongodb+srv://yourname:yourpassword@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority

8. Open: vitalhealth-prohealth/server/.env
9. Replace the MONGO_URI line with your string:
   MONGO_URI=mongodb+srv://yourname:yourpassword@cluster0.xxxxx.mongodb.net/vitalhealth?retryWrites=true&w=majority

   ⚠️ Make sure you add /vitalhealth before the ? — that's your database name

---

# ══════════════════════════════════════════════
# STEP 2 — INSTALL ALL PACKAGES
# Run these commands ONCE after extracting the zip
# ══════════════════════════════════════════════

Open VS Code → open the vitalhealth-prohealth folder
Then open the terminal inside VS Code (Ctrl + ` backtick)

## 2.1 — Install React frontend packages
  cd client
  npm install

  What this installs:
  - react, react-dom          (the UI framework)
  - react-router-dom          (page navigation)
  - axios                     (HTTP requests)
  - vite                      (fast dev server)

---

## 2.2 — Install Node.js backend packages
  cd ../server
  npm install

  What this installs:
  - express                   (web server framework)
  - mongoose                  (MongoDB connection)
  - jsonwebtoken              (JWT access tokens)
  - bcryptjs                  (password hashing)
  - cookie-parser             (read httpOnly refresh token cookie)
  - cors                      (allow React to talk to Node)
  - dotenv                    (read .env file)
  - multer                    (handle file uploads)
  - nodemon                   (auto-restart on code change)
  - node-fetch                (call Flask from Node)
  - form-data                 (send files to Flask)

---

## 2.3 — Install Python Flask packages
  cd ../flask-api
  pip install -r requirements.txt

  What this installs:
  - flask                     (Python web server)
  - flask-cors                (allow Node to call Flask)
  - gunicorn                  (production server — handles multiple users at once)

---

# ══════════════════════════════════════════════
# STEP 3 — RUN THE PROJECT
# Open 3 separate terminals in VS Code
# (Click the + button in the terminal panel to open new ones)
# ══════════════════════════════════════════════

## Terminal 1 — React Frontend
  cd client
  npm run dev

  ✅ You should see:  VITE v5.x.x  ready in xxx ms
  ✅ Open browser:    http://localhost:5173

---

## Terminal 2 — Node.js Backend
  cd server
  npm run dev

  ✅ You should see:
     ╔════════════════════════════════════════╗
     ║   VitalHealth Monitor — API Server     ║
     ╚════════════════════════════════════════╝
     🖥️  CPU Cores detected : 8
     ⚡  Spawning workers   : 8
     ✅  Worker 12345 is online
     ✅  Worker 12346 is online
     ...
     ✅  MongoDB connected
     🚀  Worker 12345  →  http://localhost:5000

---

## Terminal 3 — Flask DL API

  Development (for testing):
    cd flask-api
    python app.py

  Production (for real users — Gunicorn with 4 workers):
    cd flask-api
    gunicorn -w 4 -b 0.0.0.0:8000 app:app

  ✅ You should see:  [INFO] Listening at: http://0.0.0.0:8000

  -w 4 means 4 workers = 4 users can get predictions at the same time
  You can increase to -w 8 if your machine has 8+ cores

---

# ══════════════════════════════════════════════
# STEP 4 — VERIFY EVERYTHING IS WORKING
# ══════════════════════════════════════════════

Open browser and check these URLs:

  React app  →  http://localhost:5173          ← should show VitalHealth homepage
  Node API   →  http://localhost:5000/api/health  ← should show JSON with worker info
  Flask API  →  http://localhost:8000/health      ← should show {"status": "ok"}

---

# ══════════════════════════════════════════════
# COMPLETE TERMINAL COMMAND CHEATSHEET
# Copy-paste these exactly
# ══════════════════════════════════════════════

# ── ONE TIME SETUP ─────────────────────────────
cd client && npm install
cd ../server && npm install
cd ../flask-api && pip install -r requirements.txt

# ── EVERY TIME YOU WANT TO RUN THE APP ─────────

# Terminal 1 (React):
cd client
npm run dev

# Terminal 2 (Node — development):
cd server
npm run dev

# Terminal 3 (Flask — development):
cd flask-api
python app.py

# Terminal 3 (Flask — production / 100+ users):
cd flask-api
gunicorn -w 4 -b 0.0.0.0:8000 app:app

---

# ══════════════════════════════════════════════
# COMMON ERRORS AND FIXES
# ══════════════════════════════════════════════

ERROR: "npm not found" or "node not found"
FIX:   Node.js not installed → go to nodejs.org and install it

ERROR: "pip not found" or "python not found"
FIX:   Python not installed, or not added to PATH
       Reinstall Python and tick "Add Python to PATH" during install

ERROR: "MongoServerError: bad auth"
FIX:   Wrong username/password in MONGO_URI inside server/.env
       Double check your MongoDB Atlas credentials

ERROR: "MongooseServerSelectionError: connect ECONNREFUSED"
FIX:   Your IP is not whitelisted in MongoDB Atlas
       Go to Atlas → Network Access → Add IP Address → Allow from Anywhere

ERROR: "EADDRINUSE: port 5000 already in use"
FIX:   Something else is using port 5000
       Change PORT=5001 in server/.env

ERROR: "gunicorn: command not found"
FIX:   Run:  pip install gunicorn

ERROR: "ModuleNotFoundError: No module named 'flask'"
FIX:   Run:  pip install -r requirements.txt   inside the flask-api folder

ERROR: Cannot POST /api/auth/login  (404 from React)
FIX:   Node server is not running → start it in Terminal 2

---

# ══════════════════════════════════════════════
# HOW MANY USERS CAN USE IT NOW
# ══════════════════════════════════════════════

With clustering + Gunicorn added:

  Node.js (clustered)     →  handles ~200 users simultaneously
  Flask (4 Gunicorn workers) →  handles 4 DL predictions at once
  MongoDB Atlas M0 (free) →  handles ~20 users (upgrade to M2 for $9/mo for 500+)

  For college presentation (10-15 people) → perfectly fine as-is ✅
  For public deployment (100+ users)      → upgrade MongoDB Atlas to M2 ✅

---

# ══════════════════════════════════════════════
# PROJECT STRUCTURE
# ══════════════════════════════════════════════

vitalhealth-prohealth/
├── client/                    ← React frontend (Vite)
│   ├── src/
│   │   ├── pages/             ← HomePage, AuthPage, DashboardPage, PredictPage, ReportPage
│   │   ├── components/        ← TopBar, Sidebar
│   │   ├── context/           ← AuthContext (JWT + refresh token logic)
│   │   ├── hooks/             ← useSensors (accelerometer, gyroscope, step counter)
│   │   ├── api.js             ← all API calls + auto refresh interceptor
│   │   ├── theme.js           ← colors, metric config, helper functions
│   │   └── index.css          ← ProHealth theme CSS
│   └── package.json
│
├── server/                    ← Node.js + Express backend (CLUSTERED)
│   ├── routes/
│   │   ├── auth.js            ← login, register, refresh token, logout, /me
│   │   ├── predict.js         ← run health analysis, save to MongoDB
│   │   └── history.js         ← get reports, delete reports
│   ├── models/
│   │   ├── User.js            ← user schema with password hashing
│   │   └── Prediction.js      ← health prediction schema
│   ├── middleware/
│   │   └── auth.js            ← JWT access token verification
│   ├── .env                   ← ⚠️ add your MONGO_URI here
│   └── index.js               ← clustered server (uses all CPU cores)
│
└── flask-api/                 ← Python Flask DL API
    ├── app.py                 ← prediction endpoints (file/live/sensor/manual)
    ├── requirements.txt       ← flask + gunicorn + tensorflow (when ready)
    └── model/
        └── README.txt         ← place your health_model.h5 here

