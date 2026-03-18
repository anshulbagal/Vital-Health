const mongoose = require('mongoose')

const PredictionSchema = new mongoose.Schema({
  userId:   { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  reportId: { type: String, required: true },

  // Input method
  method: {
    type: String,
    enum: [
    'File Upload',
    'Live Capture',
    'Live Sensors',
    'Manual Entry',
    'Manual + Camera',
    'Manual + Audio',
    'Manual + Camera + Audio',
    'combined',
  ],
    required: true,
  },

  // ── Health scores (0.0 – 1.0) ──
  stress:      { type: Number, required: true, min: 0, max: 1 },
  fatigue:     { type: Number, required: true, min: 0, max: 1 },
  dehydration: { type: Number, required: true, min: 0, max: 1 },
  anemia:      { type: Number, required: true, min: 0, max: 1 },
  confidence:  { type: Number, required: true, min: 0, max: 1 },

  // Model metadata
  model: { type: String, default: 'Multimodal-CNN-LSTM-v1' },

  // Convenience date string for chart display  (YYYY-MM-DD)
  date: { type: String },

  // Raw timestamp
  timestamp: { type: Date, default: Date.now },
}, { timestamps: true })

// Auto-fill the date string before saving
PredictionSchema.pre('save', function (next) {
  if (!this.date) this.date = this.timestamp.toISOString().slice(0, 10)
  next()
})

module.exports = mongoose.model('Prediction', PredictionSchema)
