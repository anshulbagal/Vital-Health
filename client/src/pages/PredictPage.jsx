import { useState, useRef, useEffect } from 'react'
import { runPrediction } from '../api'
import { useSensors } from '../hooks/useSensors'
import { METRICS, pct, riskLevel, riskColor, riskBg } from '../theme'

const ACTIVITY_OPTS = ['sedentary','light','moderate','active','intense']

function PermBadge({ status, label }) {
  const cfg = {
    idle:        { bg:'#f1f5f9', color:'#94a3b8', dot:'#94a3b8', text:'Not requested' },
    granted:     { bg:'#f0fdf4', color:'#16a34a', dot:'#22c55e', text:'Granted ✓'     },
    denied:      { bg:'#fef2f2', color:'#dc2626', dot:'#ef4444', text:'Denied'         },
    unsupported: { bg:'#fffbeb', color:'#d97706', dot:'#f59e0b', text:'Not supported'  },
  }
  const c = cfg[status] || cfg.idle
  return (
    <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between',
                  padding:'8px 12px', background:c.bg, borderRadius:8, marginBottom:6 }}>
      <div style={{ display:'flex', alignItems:'center', gap:7 }}>
        <div style={{ width:7, height:7, borderRadius:'50%', background:c.dot }}/>
        <span style={{ fontSize:12, fontWeight:600, color:'var(--text)' }}>{label}</span>
      </div>
      <span style={{ fontSize:11, fontWeight:700, color:c.color }}>{c.text}</span>
    </div>
  )
}

function Toggle({ icon, label, active, onClick }) {
  return (
    <button
      onClick={onClick}
      style={{
        display:'flex', alignItems:'center', gap:8,
        padding:'9px 16px', borderRadius:10, cursor:'pointer',
        border: active ? '2px solid #6366f1' : '1.5px solid #e2e8f0',
        background: active ? '#eef2ff' : 'var(--card)',
        color: active ? '#4f46e5' : 'var(--t2)',
        fontWeight:600, fontSize:13, transition:'all .15s',
      }}
    >
      <span style={{ fontSize:16 }}>{icon}</span>
      {label}
      {active && <span style={{ marginLeft:'auto', fontSize:10, background:'#6366f1',
                                color:'white', padding:'2px 7px', borderRadius:20 }}>ON</span>}
    </button>
  )
}

export default function PredictPage() {
  // ── Manual state (always required) ──────────────────────────
  const [manual, setManual] = useState({
    age:22, gender:'male', activity:'moderate',
    sleep:6, heartRate:75, hydration:60, stressSelf:5,
  })

  // ── Optional input toggles ───────────────────────────────────
  const [showCamera, setShowCamera] = useState(false)
  const [showMic,    setShowMic]    = useState(false)
  const [showFile,   setShowFile]   = useState(false)

  // ── Optional file/capture state ──────────────────────────────
  const [imgFile,    setImgFile]    = useState(null)
  const [audioFile,  setAudioFile]  = useState(null)
  const [captured,   setCaptured]   = useState(false)
  const [micRecording, setMicRecording] = useState(false)
  const [audioBlob,  setAudioBlob]  = useState(null)

  // ── Result / loading ─────────────────────────────────────────
  const [result,  setResult]  = useState(null)
  const [loading, setLoading] = useState(false)

  const videoRef   = useRef(null)
  const mediaRecRef = useRef(null)
  const audioChunks = useRef([])

  const {
    permissions, mediaStream,
    requestCamera, stopCamera,
  } = useSensors()

  useEffect(() => {
    if (videoRef.current && mediaStream) videoRef.current.srcObject = mediaStream
  }, [mediaStream])

  useEffect(() => () => { stopCamera() }, []) // eslint-disable-line

  // ── Toggle handlers ──────────────────────────────────────────
  const toggleCamera = async () => {
    if (showCamera) {
      stopCamera(); setCaptured(false); setShowCamera(false)
    } else {
      setShowCamera(true)
      await requestCamera()
    }
  }

  const toggleMic = () => {
    if (showMic) {
      stopMicRecording(); setShowMic(false)
    } else {
      setShowMic(true)
    }
  }

  const toggleFile = () => {
    if (showFile) { setImgFile(null); setShowFile(false) }
    else setShowFile(true)
  }

  // ── Mic recording ────────────────────────────────────────────
  const startMicRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      audioChunks.current = []
      const recorder = new MediaRecorder(stream)
      recorder.ondataavailable = e => audioChunks.current.push(e.data)
      recorder.onstop = () => {
        const blob = new Blob(audioChunks.current, { type:'audio/webm' })
        setAudioBlob(blob)
      }
      recorder.start()
      mediaRecRef.current = recorder
      setMicRecording(true)
    } catch (e) {
      alert('Microphone access denied')
    }
  }

  const stopMicRecording = () => {
    if (mediaRecRef.current && micRecording) {
      mediaRecRef.current.stop()
      mediaRecRef.current.stream?.getTracks().forEach(t => t.stop())
      setMicRecording(false)
    }
  }

  // ── How many optional inputs are active ──────────────────────
  const hasImage  = (showCamera && captured) || (showFile && imgFile)
  const hasAudio  = showMic && audioBlob
  const anyOptional = hasImage || hasAudio
  const optionalCount = [hasImage, hasAudio].filter(Boolean).length

  // ── Run analysis ─────────────────────────────────────────────
  const run = async () => {
    setLoading(true); setResult(null)
    try {
      const fd = new FormData()

      // Always include manual fields
      fd.append('method',          'combined')
      fd.append('sleepHours',      String(manual.sleep))
      fd.append('hydrationLiters', String(manual.hydration / 25))
      fd.append('heartRate',       String(manual.heartRate))
      fd.append('stressLevel',     String(manual.stressSelf))
      fd.append('activityLevel',   manual.activity)
      fd.append('age',             String(manual.age))
      fd.append('gender',          manual.gender)

      // Optional: camera capture
      if (showCamera && captured && videoRef.current) {
        const canvas = document.createElement('canvas')
        canvas.width  = videoRef.current.videoWidth  || 640
        canvas.height = videoRef.current.videoHeight || 480
        canvas.getContext('2d').drawImage(videoRef.current, 0, 0)
        const blob = await new Promise(res => canvas.toBlob(res, 'image/jpeg', 0.85))
        fd.append('image', blob, 'capture.jpg')
      }

      // Optional: file image
      if (showFile && imgFile) {
        fd.append('image', imgFile.file, imgFile.name)
      }

      // Optional: mic audio
      if (showMic && audioBlob) {
        fd.append('audio', audioBlob, 'recording.webm')
      }

      const { data } = await runPrediction(fd)
      setResult(data)
    } catch (e) {
      alert('Analysis failed: ' + (e.response?.data?.message || e.message))
    }
    setLoading(false)
  }

  const fileUp = setter => e => {
    const f = e.target.files[0]
    if (f) setter({ name: f.name, file: f })
  }

  return (
    <div className="pw">
      <div className="ph">
        <div>
          <div className="ph-bc">Dashboard › <span>New Analysis</span></div>
          <h1 className="ph-title">Run Health Analysis</h1>
          <p className="ph-sub">Fill vitals below — optionally add camera or audio for higher accuracy</p>
        </div>
      </div>

      <div className="pred-grid">

        {/* ── LEFT: INPUT PANEL ─────────────────────────────── */}
        <div className="card">

          {/* Optional inputs row */}
          <div className="card-hdr" style={{ flexDirection:'column', alignItems:'stretch', gap:10 }}>
            <div className="c-title">Optional inputs
              <span style={{ fontSize:11, fontWeight:400, color:'var(--t3)', marginLeft:8 }}>
                add for higher accuracy
              </span>
            </div>
            <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
              <Toggle icon="📸" label="Camera"     active={showCamera} onClick={toggleCamera}/>
              <Toggle icon="🎙" label="Microphone" active={showMic}    onClick={toggleMic}/>
              <Toggle icon="📁" label="Image file" active={showFile}   onClick={toggleFile}/>
            </div>

            {/* Lower accuracy warning */}
            {!anyOptional && (
              <div style={{ display:'flex', alignItems:'center', gap:8, padding:'8px 12px',
                            background:'#fffbeb', border:'1px solid #fde68a',
                            borderRadius:8, fontSize:12, color:'#92400e' }}>
                <span>⚠</span>
                <span>Running on manual vitals only — predictions will be moderate accuracy.
                  Enable camera or mic above for better results.</span>
              </div>
            )}
            {anyOptional && (
              <div style={{ display:'flex', alignItems:'center', gap:8, padding:'8px 12px',
                            background:'#f0fdf4', border:'1px solid #bbf7d0',
                            borderRadius:8, fontSize:12, color:'#166534' }}>
                <span>✓</span>
                <span>{optionalCount} optional input{optionalCount>1?'s':''} active — higher accuracy mode</span>
              </div>
            )}
          </div>

          <div className="c-body">

            {/* ── CAMERA section (collapsible) ──────────────── */}
            {showCamera && (
              <div style={{ marginBottom:16, padding:14, background:'var(--bg)',
                            borderRadius:12, border:'1.5px solid #e2e8f0' }}>
                <div style={{ fontSize:12, fontWeight:700, color:'var(--text)', marginBottom:10 }}>
                  📸 Camera Capture
                </div>
                <PermBadge status={permissions.camera} label="Camera"/>
                <div className="cam" style={{ marginBottom:8 }}>
                  <video ref={videoRef} className="cam-v" autoPlay muted playsInline/>
                  {!mediaStream && (
                    <div className="cam-ov">
                      <div>
                        <div style={{ fontSize:28, marginBottom:6 }}>📸</div>
                        Click Start to activate camera
                      </div>
                    </div>
                  )}
                  {captured && (
                    <div style={{ position:'absolute', inset:0, background:'rgba(34,197,94,.2)',
                                  display:'flex', alignItems:'center', justifyContent:'center' }}>
                      <div style={{ background:'white', padding:'8px 18px', borderRadius:10,
                                    fontWeight:800, color:'#16a34a' }}>✓ Frame Captured</div>
                    </div>
                  )}
                </div>
                <div className="cam-ctrls">
                  {!mediaStream
                    ? <button className="bs bl" onClick={requestCamera}>▶ Start Camera</button>
                    : <>
                        <button className="bs bl" onClick={() => setCaptured(true)}
                                disabled={captured}>◉ Capture</button>
                        <button className="bs rd" onClick={() => { stopCamera(); setCaptured(false) }}>
                          ■ Stop
                        </button>
                      </>
                  }
                </div>
              </div>
            )}

            {/* ── MIC section (collapsible) ─────────────────── */}
            {showMic && (
              <div style={{ marginBottom:16, padding:14, background:'var(--bg)',
                            borderRadius:12, border:'1.5px solid #e2e8f0' }}>
                <div style={{ fontSize:12, fontWeight:700, color:'var(--text)', marginBottom:10 }}>
                  🎙 Breathing Audio
                </div>
                <div style={{ fontSize:12, color:'var(--t2)', marginBottom:10, lineHeight:1.6 }}>
                  Record 5–10 seconds of normal breathing for breathing rate analysis.
                </div>
                <div style={{ display:'flex', gap:8 }}>
                  {!micRecording
                    ? <button className="bs bl" onClick={startMicRecording}
                              style={{ flex:1, padding:'10px 0' }}>
                        ⏺ Start Recording
                      </button>
                    : <button className="bs rd" onClick={stopMicRecording}
                              style={{ flex:1, padding:'10px 0' }}>
                        ⏹ Stop Recording
                      </button>
                  }
                </div>
                {micRecording && (
                  <div style={{ marginTop:8, display:'flex', alignItems:'center', gap:6,
                                fontSize:12, color:'#ef4444', fontWeight:600 }}>
                    <div style={{ width:8, height:8, borderRadius:'50%', background:'#ef4444',
                                  animation:'pu 1s infinite' }}/>
                    Recording...
                  </div>
                )}
                {audioBlob && !micRecording && (
                  <div style={{ marginTop:8, fontSize:12, color:'#16a34a', fontWeight:600 }}>
                    ✓ Audio recorded — ready
                  </div>
                )}
              </div>
            )}

            {/* ── FILE UPLOAD section (collapsible) ─────────── */}
            {showFile && (
              <div style={{ marginBottom:16, padding:14, background:'var(--bg)',
                            borderRadius:12, border:'1.5px solid #e2e8f0' }}>
                <div style={{ fontSize:12, fontWeight:700, color:'var(--text)', marginBottom:10 }}>
                  📁 Upload Image
                </div>
                <label className={`uz ${imgFile ? 'filled' : ''}`}>
                  <input type="file" accept="image/*" onChange={fileUp(setImgFile)}
                         style={{ display:'none' }}/>
                  <div className="uz-i">{imgFile ? '✅' : '📷'}</div>
                  <div className="uz-t">Facial Image</div>
                  <div className="uz-d">JPG/PNG — face photo for pallor analysis</div>
                  {imgFile && <div className="uz-f">✓ {imgFile.name}</div>}
                </label>
              </div>
            )}

            {/* ── MANUAL ENTRY (always shown) ───────────────── */}
            <div style={{ marginBottom:4 }}>
              <div style={{ fontSize:13, fontWeight:700, color:'var(--text)',
                            marginBottom:12, paddingTop:4 }}>
                📝 Manual Vitals Entry
                <span style={{ fontSize:11, fontWeight:400, color:'var(--t3)', marginLeft:6 }}>
                  required
                </span>
              </div>

              <div className="frow">
                <div className="fg">
                  <label className="fl">Age</label>
                  <input className="fi" type="number" value={manual.age}
                         onChange={e => setManual(p => ({ ...p, age: +e.target.value }))}/>
                </div>
                <div className="fg">
                  <label className="fl">Biological Sex</label>
                  <select className="fsel" value={manual.gender}
                          onChange={e => setManual(p => ({ ...p, gender: e.target.value }))}>
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                    <option value="other">Other</option>
                  </select>
                </div>
              </div>

              <div className="frow">
                <div className="fg">
                  <label className="fl">Activity Level</label>
                  <select className="fsel" value={manual.activity}
                          onChange={e => setManual(p => ({ ...p, activity: e.target.value }))}>
                    {ACTIVITY_OPTS.map(a => (
                      <option key={a} value={a}>{a.charAt(0).toUpperCase() + a.slice(1)}</option>
                    ))}
                  </select>
                </div>
                <div className="fg">
                  <label className="fl">Heart Rate (bpm)</label>
                  <input className="fi" type="number" value={manual.heartRate}
                         onChange={e => setManual(p => ({ ...p, heartRate: +e.target.value }))}/>
                </div>
              </div>

              {[
                { key:'sleep',     label:'Sleep Duration',       min:0, max:12, step:.5, unit:'hrs' },
                { key:'hydration', label:'Hydration Level',      min:0, max:100, step:5,  unit:'%'   },
                { key:'stressSelf',label:'Self-Assessed Stress', min:0, max:10,  step:1,  unit:'/10' },
              ].map(s => (
                <div className="fg" key={s.key}>
                  <label className="fl">{s.label}</label>
                  <input className="slider" type="range"
                         min={s.min} max={s.max} step={s.step} value={manual[s.key]}
                         onChange={e => setManual(p => ({ ...p, [s.key]: +e.target.value }))}/>
                  <div className="sl-lbl"><span>{s.min}</span><span>{s.max}</span></div>
                  <div className="sl-v">{manual[s.key]}{s.unit}</div>
                </div>
              ))}
            </div>

            <button className="btn-f" style={{ marginTop:16 }}
                    onClick={run} disabled={loading}>
              {loading ? 'Running DL Inference...' : '▶  Analyse Health State'}
            </button>
          </div>
        </div>

        {/* ── RIGHT: RESULT PANEL ───────────────────────────── */}
        <div className="rp">
          {!loading && !result && (
            <div className="ep">
              <div style={{ fontSize:52, marginBottom:14, opacity:.15 }}>🔬</div>
              <div style={{ fontSize:15, fontWeight:800, color:'var(--text)', marginBottom:8 }}>
                No Analysis Yet
              </div>
              <div style={{ fontSize:13, color:'var(--t3)', lineHeight:1.7, maxWidth:220 }}>
                Fill in your vitals and click Analyse to generate a health risk report.
              </div>
            </div>
          )}

          {loading && (
            <div className="lp">
              <div className="spin"/>
              <div style={{ fontSize:14, fontWeight:700, color:'var(--t2)' }}>
                Processing sensor data
              </div>
              <div style={{ fontSize:11, color:'var(--t3)', marginTop:4 }}>
                Dense Network · 4-head output · Sigmoid
              </div>
            </div>
          )}

          {result && !loading && (
            <>
              <div className="rp-hdr">
                <div>
                  <h3>Health Risk Report</h3>
                  <p>{result.reportId} · {new Date(result.timestamp).toLocaleString()}</p>
                </div>
                <div className="conf-b">✓ {pct(result.confidence)}% conf.</div>
              </div>

              {/* Accuracy badge */}
              <div style={{
                margin:'0 16px 12px', padding:'8px 12px', borderRadius:8, fontSize:12,
                background: anyOptional ? '#f0fdf4' : '#fffbeb',
                border:     anyOptional ? '1px solid #bbf7d0' : '1px solid #fde68a',
                color:      anyOptional ? '#166534' : '#92400e',
              }}>
                {anyOptional
                  ? `✓ Multimodal prediction (manual + ${optionalCount} optional input${optionalCount>1?'s':''})`
                  : '⚠ Manual-only prediction — moderate accuracy'}
              </div>

              <div className="rp-body">
                {METRICS.map(m => {
                  const v = result[m.key]
                  return (
                    <div key={m.key} className="m-row">
                      <div className="m-ic" style={{ background: m.light }}>{m.icon}</div>
                      <div className="m-nm">{m.label}</div>
                      <div className="m-bg">
                        <div className="m-fg" style={{ width:`${v*100}%`, background:m.grad }}/>
                      </div>
                      <div className="m-pct" style={{ color:m.color }}>{pct(v)}%</div>
                      <div className="m-chip"
                           style={{ background:riskBg(v), color:riskColor(v) }}>
                        {riskLevel(v)}
                      </div>
                    </div>
                  )
                })}

                <div style={{ marginTop:12, padding:'11px 13px', background:'var(--bg)',
                              borderRadius:10, fontSize:11, color:'var(--t2)', lineHeight:1.8 }}>
                  <strong>Model:</strong> {result.model}<br/>
                  <strong>Method:</strong> {result.method}
                </div>
                <div className="warn-box">
                  ⚠ Research prototype — for academic purposes only. Do not use for clinical diagnosis.
                </div>
              </div>
            </>
          )}
        </div>

      </div>
    </div>
  )
}
