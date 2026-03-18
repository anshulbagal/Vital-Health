require('dotenv').config()

const cluster = require('cluster')
const os      = require('os')
const process = require('process')

const TOTAL_CORES = Number(process.env.WEB_CONCURRENCY) || 1

if (cluster.isPrimary) {
  console.log(``)
  console.log(`╔════════════════════════════════════════╗`)
  console.log(`║   VitalHealth Monitor — API Server     ║`)
  console.log(`╚════════════════════════════════════════╝`)
  console.log(``)
  console.log(`🖥️  CPU Cores detected : ${TOTAL_CORES}`)
  console.log(`⚡  Spawning workers   : ${TOTAL_CORES}`)
  console.log(``)

  for (let i = 0; i < TOTAL_CORES; i++) {
    cluster.fork()
  }

  // If worker exits with code 1 = config error (wrong MONGO_URI etc)
  // Stop everything instead of infinite restart loop
  cluster.on('exit', (worker, code, signal) => {
    if (code === 1) {
      console.log(``)
      console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`)
      console.log(`❌  SERVER FAILED TO START`)
      console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`)
      console.log(``)
      console.log(`Most likely cause: Wrong MONGO_URI in server/.env`)
      console.log(``)
      console.log(`Check these things:`)
      console.log(`  1. No double MONGO_URI=MONGO_URI= in .env`)
      console.log(`  2. Password is correct`)
      console.log(`  3. /vitalhealth is in the URL before the ?`)
      console.log(``)
      console.log(`Then restart: npm run dev`)
      console.log(``)
      process.exit(1)
    }
    // Normal crash — restart worker
    console.log(`⚠️  Worker ${worker.process.pid} died. Restarting...`)
    cluster.fork()
  })

  cluster.on('online', (worker) => {
    console.log(`✅  Worker ${worker.process.pid} is online`)
  })

} else {

  const express      = require('express')
  const mongoose     = require('mongoose')
  const cors         = require('cors')
  const cookieParser = require('cookie-parser')

  const authRoutes    = require('./routes/auth')
  const predictRoutes = require('./routes/predict')
  const historyRoutes = require('./routes/history')

  const app = express()

  app.use(cors({
    origin:      process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true,
  }))
  app.use(express.json({ limit: '10mb' }))
  app.use(express.urlencoded({ extended: true, limit: '10mb' }))
  app.use(cookieParser())

  app.use('/api/auth',    authRoutes)
  app.use('/api/predict', predictRoutes)
  app.use('/api/history', historyRoutes)

  app.get('/api/health', (req, res) => {
    res.json({
      status:    'ok',
      message:   'VitalHealth API is running',
      worker:    process.pid,
      cores:     TOTAL_CORES,
      timestamp: new Date().toISOString(),
    })
  })

  app.use((req, res) => {
    res.status(404).json({ message: 'Route not found' })
  })

  app.use((err, req, res, next) => {
    console.error(`[Worker ${process.pid}]`, err.stack)
    res.status(500).json({ message: 'Internal server error', error: err.message })
  })

  const PORT = process.env.PORT || 5000

  mongoose.connect(process.env.MONGO_URI, {
    maxPoolSize: 10,
    minPoolSize: 2,
    socketTimeoutMS: 45000,
    serverSelectionTimeoutMS: 5000,
  })
    .then(() => {
      app.listen(PORT, () => {
        console.log(`🚀  Worker ${process.pid}  →  http://localhost:${PORT}`)
      })
    })
    .catch(err => {
      console.error(`❌  Worker ${process.pid} MongoDB failed:`, err.message)
      process.exit(1)
    })
}