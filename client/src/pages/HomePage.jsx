import { useNavigate } from 'react-router-dom'
import { METRICS, pct } from '../theme'

const PREVIEW_METRICS = [
  { name: 'Stress Level',       val: 0.72, color: '#6366f1', grad: 'linear-gradient(90deg,#6366f1,#8b5cf6)' },
  { name: 'Fatigue Score',      val: 0.41, color: '#ef4444', grad: 'linear-gradient(90deg,#ef4444,#f97316)' },
  { name: 'Dehydration Risk',   val: 0.33, color: '#0ea5e9', grad: 'linear-gradient(90deg,#0ea5e9,#06b6d4)' },
  { name: 'Anemia Probability', val: 0.18, color: '#ec4899', grad: 'linear-gradient(90deg,#ec4899,#f43f5e)' },
]

export default function HomePage() {
  const navigate = useNavigate()

  return (
    <div>
      {/* ── HERO ── */}
      <div className="hero">
        <div className="h-blob" style={{ width: 420, height: 420, background: '#bfdbfe', top: -130, right: -80 }} />
        <div className="h-blob" style={{ width: 300, height: 300, background: '#ddd6fe', bottom: -60,  left:  -60 }} />
        <div className="h-in">
          <div>
            <div className="h-badge">⬡ Multimodal · Smartphone · Deep Learning</div>
            <h1 className="h-title">
              Your AI-Powered<br />
              <span>Health Intelligence</span><br />
              Platform
            </h1>
            <p className="h-desc">
              Advanced deep learning analysis of facial imagery, breathing audio, and motion
              signals — delivering real-time health risk scores for stress, fatigue,
              dehydration, and anemia.
            </p>
            <div className="h-btns">
              <button className="btn-hero" onClick={() => navigate('/auth')}>
                Start Health Analysis →
              </button>
              <button className="btn-hero-o">Learn More</button>
            </div>
            <div className="h-stats">
              {[['4','Health Indicators'],['3','Sensor Modalities'],['87%','Avg. Confidence'],['2s','Inference Time']].map(([n, l]) => (
                <div key={l}>
                  <div className="hs-num">{n}</div>
                  <div className="hs-lbl">{l}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Preview card */}
          <div className="preview">
            <div className="pv-hdr">
              <div>
                <div className="pv-title">Health Risk Report</div>
                <div style={{ fontSize: 11, color: 'var(--t3)', marginTop: 2 }}>RPT-A3F7C2 · Sample Preview</div>
              </div>
              <div className="pv-ok">✓ Complete</div>
            </div>
            <div className="pv-body">
              {PREVIEW_METRICS.map(m => (
                <div key={m.name} className="pv-m">
                  <div className="pv-top">
                    <span className="pv-nm">{m.name}</span>
                    <span className="pv-v" style={{ color: m.color }}>{pct(m.val)}%</span>
                  </div>
                  <div className="pv-brbg">
                    <div className="pv-brfg" style={{ width: `${m.val * 100}%`, background: m.grad }} />
                  </div>
                </div>
              ))}
            </div>
            <div className="pv-ft">
              <span className="pv-model">Multimodal-CNN-LSTM-v1</span>
              <span className="pv-conf">✓ Confidence: 87%</span>
            </div>
          </div>
        </div>
      </div>

      {/* ── FEATURES ── */}
      <div style={{ background: 'white', borderTop: '1px solid var(--border)', borderBottom: '1px solid var(--border)' }}>
        <div className="sec">
          <div className="sec-badge">What We Detect</div>
          <h2 className="sec-title">Four Health Indicators</h2>
          <p className="sec-desc">Multi-label deep learning classification across four critical health dimensions simultaneously.</p>
          <div className="feat-grid">
            {[
              { i:'🧠', t:'Stress Level',        d:'Voice frequency and facial action unit detection via dual-branch CNN + Audio model.',     bg:'#eef2ff' },
              { i:'⚡', t:'Fatigue Score',       d:'Eye aperture, blink frequency, and micro-expression scoring via MobileNet + LSTM.',      bg:'#fef2f2' },
              { i:'💧', t:'Dehydration Risk',    d:'Lip dryness, skin pallor gradient, and activity correlation via attention fusion.',      bg:'#f0f9ff' },
              { i:'🩸', t:'Anemia Probability',  d:'Conjunctival pallor and nail bed chromaticity via ResNet-18 image branch.',              bg:'#fdf2f8' },
            ].map(f => (
              <div key={f.t} className="fc">
                <div className="fc-ic" style={{ background: f.bg }}>{f.i}</div>
                <div className="fc-title">{f.t}</div>
                <div className="fc-desc">{f.d}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── PIPELINE ── */}
      <div className="sec">
        <div className="sec-badge">How It Works</div>
        <h2 className="sec-title">Four-Stage Pipeline</h2>
        <p className="sec-desc">From raw sensor input to clinical-grade risk scores in under 3 seconds.</p>
        <div className="pipe-row">
          {[
            { n:1, t:'Sensor Input',       d:'Upload files, live camera/mic capture, or manual vitals entry.'      },
            { n:2, t:'Signal Processing',  d:'Normalisation, Mel spectrogram, time-series smoothing.'              },
            { n:3, t:'DL Inference',       d:'CNN + LSTM + Attention fusion for combined multimodal prediction.'   },
            { n:4, t:'Risk Report',        d:'4 health scores with confidence, stored in MongoDB Atlas.'           },
          ].map(s => (
            <div key={s.n} className="ps">
              <div className="ps-num">{s.n}</div>
              <div className="ps-title">{s.t}</div>
              <div className="ps-desc">{s.d}</div>
            </div>
          ))}
        </div>
      </div>

      {/* ── CTA ── */}
      <div className="cta-sec">
        <h2 className="cta-title">Ready to analyse your health?</h2>
        <p className="cta-desc">Sign in to access the full prediction portal — dashboard, analysis, and reports.</p>
        <button className="btn-w" onClick={() => navigate('/auth')}>Get Started Free →</button>
      </div>

      {/* ── FOOTER ── */}
      <footer>
        <div className="ft-in">
          <div className="ft-brand">
            <h3>VitalHealth Monitor</h3>
            <p>Multimodal deep learning for smartphone-based health state prediction.<br />Capstone Project — Group 13, VI-A.</p>
          </div>
          {[
            ['System',   ['Dashboard', 'New Analysis', 'Health Reports']],
            ['AI Stack', ['TensorFlow + Keras', 'CNN + LSTM + Attention', 'Flask / FastAPI']],
            ['Web Stack',['MongoDB Atlas', 'Express.js', 'React + Node.js']],
          ].map(([h, items]) => (
            <div key={h} className="ft-col">
              <h4>{h}</h4>
              {items.map(i => <a key={i}>{i}</a>)}
            </div>
          ))}
        </div>
        <div className="ft-bot">
          <p>© 2026 VitalHealth Monitor · Group 13, VI-A Capstone</p>
          <div className="ft-tech">
            {['MongoDB','Express','React','Node.js','Flask','TensorFlow'].map(t => (
              <span key={t} className="ft">{t}</span>
            ))}
          </div>
        </div>
      </footer>
    </div>
  )
}
