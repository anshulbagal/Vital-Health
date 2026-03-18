// ─── METRIC CONFIG ────────────────────────────────────────────
// Centralised so changing colors/labels updates everywhere
export const METRICS = [
  {
    key:   'stress',
    label: 'Stress Level',
    icon:  '🧠',
    color: '#6366f1',
    light: '#eef2ff',
    grad:  'linear-gradient(135deg,#6366f1,#8b5cf6)',
  },
  {
    key:   'fatigue',
    label: 'Fatigue Score',
    icon:  '⚡',
    color: '#ef4444',
    light: '#fef2f2',
    grad:  'linear-gradient(135deg,#ef4444,#f97316)',
  },
  {
    key:   'dehydration',
    label: 'Dehydration Risk',
    icon:  '💧',
    color: '#0ea5e9',
    light: '#f0f9ff',
    grad:  'linear-gradient(135deg,#0ea5e9,#06b6d4)',
  },
  {
    key:   'anemia',
    label: 'Anemia Probability',
    icon:  '🩸',
    color: '#ec4899',
    light: '#fdf2f8',
    grad:  'linear-gradient(135deg,#ec4899,#f43f5e)',
  },
]

// ─── RISK HELPERS ──────────────────────────────────────────────
export const pct        = v => Math.round(v * 100)
export const riskLevel  = v => v >= 0.65 ? 'High' : v >= 0.4 ? 'Moderate' : 'Low'
export const riskColor  = v => v >= 0.65 ? '#ef4444' : v >= 0.4 ? '#f59e0b' : '#22c55e'
export const riskBg     = v => v >= 0.65 ? '#fef2f2' : v >= 0.4 ? '#fffbeb' : '#f0fdf4'
export const initials   = name => name?.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase() || 'U'
