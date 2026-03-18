const express    = require('express')
const multer     = require('multer')
const fetch      = require('node-fetch')
const FormData   = require('form-data')
const auth       = require('../middleware/auth')
const Prediction = require('../models/Prediction')

const router = express.Router()
const upload = multer({
  storage: multer.memoryStorage(),
  limits:  { fileSize: 25 * 1024 * 1024 },
})

const makeReportId = () => 'RPT-' + Math.random().toString(36).slice(2, 8).toUpperCase()

// ─────────────────────────────────────────────────────────────
// POST /api/predict
//
// New combined flow:
//   method = 'combined' (always)
//   Manual fields ALWAYS present in req.body (from FormData)
//   Optional files in req.files: image, audio
//
// Node → Flask:
//   Always sends manual fields as form fields
//   Appends image/audio if present
//   Flask decides how much to use based on what's there
// ─────────────────────────────────────────────────────────────
router.post(
  '/',
  auth,
  upload.fields([
    { name: 'image', maxCount: 1 },
    { name: 'audio', maxCount: 1 },
  ]),
  async (req, res) => {
    try {
      const method = req.body.method || 'combined'

      // ── Build FormData to send to Flask ─────────────────────
      const form = new FormData()

      // Always forward all manual fields
      const manualFields = [
        'method', 'sleepHours', 'hydrationLiters', 'heartRate',
        'stressLevel', 'activityLevel', 'age', 'gender',
      ]
      manualFields.forEach(key => {
        if (req.body[key] !== undefined) {
          form.append(key, req.body[key])
        }
      })

      // Append image if provided
      if (req.files?.image) {
        form.append('image', req.files.image[0].buffer, {
          filename:    req.files.image[0].originalname,
          contentType: req.files.image[0].mimetype,
        })
      }

      // Append audio if provided
      if (req.files?.audio) {
        form.append('audio', req.files.audio[0].buffer, {
          filename:    req.files.audio[0].originalname,
          contentType: req.files.audio[0].mimetype,
        })
      }

      // ── Call Flask ───────────────────────────────────────────
      const resp = await fetch(`${process.env.FLASK_API_URL}/predict`, {
        method: 'POST',
        body:   form,
      })

      if (!resp.ok) {
        const err = await resp.json().catch(() => ({ error: 'Flask error' }))
        throw new Error(err.error || 'Flask prediction failed')
      }

      const scores = await resp.json()

      // ── Determine display label ──────────────────────────────
      const hasImage = !!req.files?.image
      const hasAudio = !!req.files?.audio
      let methodLabel = 'Manual Entry'
      if (hasImage && hasAudio) methodLabel = 'Manual + Camera + Audio'
      else if (hasImage)        methodLabel = 'Manual + Camera'
      else if (hasAudio)        methodLabel = 'Manual + Audio'

      // ── Save to MongoDB ──────────────────────────────────────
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
      })

    } catch (err) {
      console.error('Predict error:', err.message)
      res.status(500).json({ message: 'Prediction failed', error: err.message })
    }
  }
)

module.exports = router
