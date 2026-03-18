const express    = require('express')
const auth       = require('../middleware/auth')
const Prediction = require('../models/Prediction')

const router = express.Router()

// ── GET /api/history — get user's prediction history ──────────
router.get('/', auth, async (req, res) => {
  try {
    const history = await Prediction
      .find({ userId: req.user._id })
      .sort({ timestamp: -1 })
      .limit(50)
    res.json(history)
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch history', error: err.message })
  }
})

// ── GET /api/history/:id — get single report ──────────────────
router.get('/:id', auth, async (req, res) => {
  try {
    const prediction = await Prediction.findOne({ _id: req.params.id, userId: req.user._id })
    if (!prediction) return res.status(404).json({ message: 'Report not found' })
    res.json(prediction)
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch report', error: err.message })
  }
})

// ── DELETE /api/history/:id — delete a report ─────────────────
router.delete('/:id', auth, async (req, res) => {
  try {
    const prediction = await Prediction.findOneAndDelete({ _id: req.params.id, userId: req.user._id })
    if (!prediction) return res.status(404).json({ message: 'Report not found' })
    res.json({ message: 'Report deleted', id: req.params.id })
  } catch (err) {
    res.status(500).json({ message: 'Failed to delete report', error: err.message })
  }
})

module.exports = router
