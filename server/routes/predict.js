const express    = require('express')
const multer     = require('multer')
const fetch      = require('node-fetch')
const FormData   = require('form-data')
const auth       = require('../middleware/auth')
const Prediction = require('../models/Prediction')

const router = express.Router()
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 25 * 1024 * 1024 } })

const makeReportId = () => 'RPT-' + Math.random().toString(36).slice(2, 8).toUpperCase()

// ─────────────────────────────────────────────────────────────
// POST /api/predict
// Handles 4 input methods:
//   file    → multipart FormData (image / audio / motion files)
//   live    → multipart FormData (captured frame)
//   sensor  → JSON  { accel, gyro, steps, motionHistory }
//   manual  → JSON  { age, gender, activity, sleep, heartRate, hydration, stressSelf }
// ─────────────────────────────────────────────────────────────
router.post(
  '/',
  auth,
  upload.fields([
    { name: 'image',  maxCount: 1 },
    { name: 'audio',  maxCount: 1 },
    { name: 'motion', maxCount: 1 },
  ]),
  async (req, res) => {
    try {
      // Parse method — works for both FormData and JSON body
      const method = req.body.method || 'file'

console.log('Content-Type:', req.headers['content-type'])
console.log('Method detected:', method)
console.log('Body keys:', Object.keys(req.body || {}))
      let scores

      // ════════════════════════════════════════════════════════
      // FLASK DL MODEL — All predictions go through Flask
      // ════════════════════════════════════════════════════════
      if (method === 'manual' || method === 'sensor') {
        // JSON methods — send as JSON to Flask
        const resp = await fetch(`${process.env.FLASK_API_URL}/predict`, {
          method:  'POST',
          headers: { 'Content-Type': 'application/json' },
          body:    JSON.stringify({ method, ...req.body }),
        })

        if (!resp.ok) {
          const err = await resp.json()
          throw new Error(err.error || 'Flask prediction failed')
        }

        scores = await resp.json()

      } else {
        // File/live methods — send as multipart FormData to Flask
        const form = new FormData()
        form.append('method', method)

        if (req.files?.image) {
          form.append('image', req.files.image[0].buffer, {
            filename:    req.files.image[0].originalname,
            contentType: req.files.image[0].mimetype,
          })
        }
        if (req.files?.audio) {
          form.append('audio', req.files.audio[0].buffer, {
            filename:    req.files.audio[0].originalname,
            contentType: req.files.audio[0].mimetype,
          })
        }
        if (req.files?.motion) {
          form.append('motion', req.files.motion[0].buffer, {
            filename:    req.files.motion[0].originalname,
            contentType: req.files.motion[0].mimetype,
          })
        }

        const resp = await fetch(`${process.env.FLASK_API_URL}/predict`, {
          method: 'POST',
          body:   form,
        })

        if (!resp.ok) {
          const err = await resp.json()
          throw new Error(err.error || 'Flask prediction failed')
        }

        scores = await resp.json()
      }

      // Map raw method key → display label
      const methodLabels = {
        file:   'File Upload',
        live:   'Live Capture',
        sensor: 'Live Sensors',
        manual: 'Manual Entry',
      }
      const methodLabel = methodLabels[method] || method

      // Save prediction to MongoDB
      const prediction = await Prediction.create({
        userId:      req.user._id,
        reportId:    makeReportId(),
        method:      methodLabel,
        stress:      scores.stress,
        fatigue:     scores.fatigue,
        dehydration: scores.dehydration,
        anemia:      scores.anemia,
        confidence:  scores.confidence,
        model:       scores.model,
        timestamp:   new Date(),
      })

      res.json({
        reportId:    prediction.reportId,
        method:      prediction.method,
        stress:      prediction.stress,
        fatigue:     prediction.fatigue,
        dehydration: prediction.dehydration,
        anemia:      prediction.anemia,
        confidence:  prediction.confidence,
        model:       prediction.model,
        timestamp:   prediction.timestamp,
        ...(scores.sensorData && { sensorData: scores.sensorData }),
      })

    } catch (err) {
      console.error('Predict error:', err.message)
      res.status(500).json({ message: 'Prediction failed', error: err.message })
    }
  }
)

module.exports = router