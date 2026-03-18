import { useState, useRef, useEffect } from 'react'
import { runPrediction } from '../api'
import { useSensors }   from '../hooks/useSensors'
import { METRICS, pct, riskLevel, riskColor, riskBg } from '../theme'

function PermBadge({ status, label }) {
  const cfg = {
    idle:        { bg:'#f1f5f9', color:'#94a3b8', dot:'#94a3b8', text:'Not requested' },
    granted:     { bg:'#f0fdf4', color:'#16a34a', dot:'#22c55e', text:'Granted ✓'    },
    denied:      { bg:'#fef2f2', color:'#dc2626', dot:'#ef4444', text:'Denied'        },
    unsupported: { bg:'#fffbeb', color:'#d97706', dot:'#f59e0b', text:'Not supported' },
  }
  const c = cfg[status] || cfg.idle
  return (
    <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', padding:'8px 12px', background:c.bg, borderRadius:8, marginBottom:6 }}>
      <div style={{ display:'flex', alignItems:'center', gap:7 }}>
        <div style={{ width:7, height:7, borderRadius:'50%', background:c.dot }} />
        <span style={{ fontSize:12, fontWeight:600, color:'var(--text)' }}>{label}</span>
      </div>
      <span style={{ fontSize:11, fontWeight:700, color:c.color }}>{c.text}</span>
    </div>
  )
}

function AccelGraph({ data }) {
  const max = Math.max(...data, 2)
  return (
    <div style={{ display:'flex', alignItems:'flex-end', gap:1.5, height:52, padding:'6px 0' }}>
      {data.length === 0 && (
        <div style={{ width:'100%', display:'flex', alignItems:'center', justifyContent:'center', color:'var(--t3)', fontSize:11 }}>Move your device to see live data...</div>
      )}
      {data.map((v, i) => (
        <div key={i} style={{ flex:1, minWidth:3, height:`${Math.min(100,(v/max)*100)}%`, background: i===data.length-1 ? '#6366f1' : '#6366f155', borderRadius:'2px 2px 0 0', transition:'height .1s' }} />
      ))}
    </div>
  )
}

function SVal({ label, value, unit, color='var(--blue)' }) {
  return (
    <div style={{ textAlign:'center', background:'var(--bg)', borderRadius:10, padding:'10px 8px' }}>
      <div style={{ fontSize:10, color:'var(--t3)', fontWeight:600, textTransform:'uppercase', letterSpacing:.5, marginBottom:4 }}>{label}</div>
      <div style={{ fontSize:20, fontWeight:900, color, letterSpacing:'-1px', lineHeight:1 }}>{value}</div>
      <div style={{ fontSize:10, color:'var(--t3)', marginTop:3 }}>{unit}</div>
    </div>
  )
}

export default function PredictPage() {
  const [method,     setMethod]     = useState('file')
  const [result,     setResult]     = useState(null)
  const [loading,    setLoading]    = useState(false)
  const [imgFile,    setImgFile]    = useState(null)
  const [audioFile,  setAudioFile]  = useState(null)
  const [motionFile, setMotionFile] = useState(null)
  const [captured,   setCaptured]   = useState(false)
  const [manual, setManual] = useState({ age:22, gender:'male', activity:'moderate', sleep:6, heartRate:75, hydration:60, stressSelf:5 })
  const videoRef = useRef(null)

  const {
    permissions, mediaStream, requestCamera, stopCamera,
    accel, gyro, steps, motionHistory,
    requestMotion, stopMotion, resetSteps,
    getSensorSnapshot,
  } = useSensors()

  useEffect(() => { if (videoRef.current && mediaStream) videoRef.current.srcObject = mediaStream }, [mediaStream])
  useEffect(() => () => { stopCamera(); stopMotion() }, []) // eslint-disable-line

  const handleStopCamera = () => { stopCamera(); setCaptured(false) }

  const canRun = () => {
    if (method==='file')   return imgFile || audioFile || motionFile
    if (method==='live')   return captured && permissions.camera==='granted'
    if (method==='sensor') return permissions.motion==='granted'
    return true
  }
  const fileUp = setter => e => { const f=e.target.files[0]; if(f) setter({name:f.name,file:f}) }

  const run = async () => {
    setLoading(true); setResult(null)
    try {
      let payload

      if (method === 'manual') {
        // ── Plain object → axios sends as JSON automatically ──
        payload = {
          method:          'manual',
          sleepHours:      manual.sleep,
          hydrationLiters: manual.hydration / 25,
          heartRate:       manual.heartRate,
          stressLevel:     manual.stressSelf,
          activityLevel:   ['sedentary','light','moderate','active','intense'].indexOf(manual.activity) / 4,
        }

      } else if (method === 'sensor') {
        // ── Plain object → axios sends as JSON automatically ──
        const snap = getSensorSnapshot()
        payload = {
          method:        'sensor',
          accel:         snap.accel,
          gyro:          snap.gyro,
          steps:         snap.steps,
          motionHistory: snap.motionHistory,
        }

      } else {
        // ── FormData for file/live uploads ──
        payload = new FormData()
        payload.append('method', method === 'live' ? 'live' : 'file')
        if (imgFile)    payload.append('image',  imgFile.file)
        if (audioFile)  payload.append('audio',  audioFile.file)
        if (motionFile) payload.append('motion', motionFile.file)
      }

      const { data } = await runPrediction(payload)
      setResult(data)
    } catch (e) {
      alert('Analysis failed: ' + (e.response?.data?.message || e.message))
    }
    setLoading(false)
  }

  return (
    <div className="pw">
      <div className="ph">
        <div>
          <div className="ph-bc">Dashboard › <span>New Analysis</span></div>
          <h1 className="ph-title">Run Health Analysis</h1>
          <p className="ph-sub">Camera · Microphone · Accelerometer · Step Counter · Gyroscope</p>
        </div>
      </div>

      <div className="info-box">ℹ Your browser will ask permission to access sensors. All data is processed locally and only prediction scores are saved.</div>

      <div className="m-tabs">
        {[['file','📁 File Upload'],['live','📸 Camera + Mic'],['sensor','📱 Live Sensors'],['manual','📝 Manual']].map(([k,l])=>(
          <button key={k} className={`m-tab ${method===k?'on':''}`} onClick={()=>setMethod(k)}>{l}</button>
        ))}
      </div>

      <div className="pred-grid">
        {/* INPUT PANEL */}
        <div className="card">
          <div className="card-hdr">
            <div className="c-title">
              {method==='file'   && '📁 Upload Sensor Files'}
              {method==='live'   && '📸 Live Camera + Microphone'}
              {method==='sensor' && '📱 Live Accelerometer + Gyroscope'}
              {method==='manual' && '📝 Manual Vitals Entry'}
            </div>
            {method==='sensor' && permissions.motion==='granted' && (
              <div style={{display:'flex',alignItems:'center',gap:5,fontSize:11,fontWeight:700,color:'#16a34a',background:'#f0fdf4',padding:'3px 10px',borderRadius:20}}>
                <div style={{width:6,height:6,borderRadius:'50%',background:'#22c55e',animation:'pu 1.2s infinite'}}/>Sensor Active
              </div>
            )}
          </div>
          <div className="c-body">

            {/* ── FILE UPLOAD ── */}
            {method==='file' && (
              <>
                {[
                  {icon:'📷',title:'Facial Image',desc:'JPG/PNG — face photo for pallor & eye fatigue analysis',setter:setImgFile,state:imgFile,accept:'image/*'},
                  {icon:'🎙',title:'Breathing Audio',desc:'WAV/MP3 — 5–10 second breathing recording',setter:setAudioFile,state:audioFile,accept:'audio/*'},
                  {icon:'📱',title:'Motion Data',desc:'CSV/JSON — accelerometer time-series data',setter:setMotionFile,state:motionFile,accept:'.csv,.json'},
                ].map(u=>(
                  <label key={u.title} className={`uz ${u.state?'filled':''}`}>
                    <input type="file" accept={u.accept} onChange={fileUp(u.setter)} style={{display:'none'}}/>
                    <div className="uz-i">{u.state?'✅':u.icon}</div>
                    <div className="uz-t">{u.title}</div>
                    <div className="uz-d">{u.desc}</div>
                    {u.state && <div className="uz-f">✓ {u.state.name}</div>}
                  </label>
                ))}
              </>
            )}

            {/* ── LIVE CAMERA ── */}
            {method==='live' && (
              <>
                <div style={{marginBottom:12}}>
                  <PermBadge status={permissions.camera}     label="📷 Camera"/>
                  <PermBadge status={permissions.microphone} label="🎙 Microphone"/>
                </div>
                <div className="cam">
                  <video ref={videoRef} className="cam-v" autoPlay muted playsInline/>
                  {!mediaStream && <div className="cam-ov"><div><div style={{fontSize:32,marginBottom:8}}>📸</div>Click "Start Camera" — browser will ask for permission</div></div>}
                  {captured && <div style={{position:'absolute',inset:0,background:'rgba(34,197,94,.2)',display:'flex',alignItems:'center',justifyContent:'center'}}><div style={{background:'white',padding:'9px 20px',borderRadius:10,fontWeight:800,color:'#16a34a',boxShadow:'var(--sh2)'}}>✓ Frame Captured</div></div>}
                </div>
                <div className="cam-ctrls">
                  {!mediaStream
                    ? <button className="bs bl" onClick={requestCamera}>▶ Start Camera + Mic</button>
                    : <><button className="bs bl" onClick={()=>setCaptured(true)} disabled={captured}>◉ Capture Frame</button><button className="bs rd" onClick={handleStopCamera}>■ Stop</button></>
                  }
                </div>
                {permissions.camera==='denied' && <div style={{marginTop:10,background:'#fef2f2',border:'1px solid #fca5a5',color:'#dc2626',padding:'10px 13px',borderRadius:10,fontSize:12,fontWeight:500}}>⚠ Camera denied. Go to browser Settings → Site Permissions → Camera → Allow.</div>}
                <div className={`lv-badge ${mediaStream?'on':'off'}`}>
                  <div className={`pdot ${mediaStream?'go':'no'}`}/>
                  {mediaStream?(captured?'Frame captured — ready to analyse':'Live — capture a frame to continue'):'Camera inactive'}
                </div>
              </>
            )}

            {/* ── LIVE SENSORS ── */}
            {method==='sensor' && (
              <>
                <div style={{marginBottom:12}}>
                  <PermBadge status={permissions.motion} label="🔄 Accelerometer + Gyroscope"/>
                </div>

                {permissions.motion!=='granted' ? (
                  <div>
                    <button className="bs bl" style={{width:'100%',marginBottom:12,padding:13,fontSize:13,borderRadius:10}} onClick={requestMotion}>
                      📱 Allow Motion Sensor Access
                    </button>
                    <div style={{fontSize:12,color:'var(--t2)',lineHeight:1.8,padding:'12px 14px',background:'var(--bg)',borderRadius:10}}>
                      <strong>What will be accessed:</strong><br/>
                      · Accelerometer (x, y, z acceleration)<br/>
                      · Gyroscope (device rotation angles)<br/>
                      · Step estimation (calculated locally)<br/><br/>
                      <strong>iPhone users:</strong> iOS 13+ requires a tap to grant.<br/>
                      <strong>Android/Chrome:</strong> Auto-granted on most devices.
                    </div>
                    {permissions.motion==='unsupported' && <div style={{marginTop:10,background:'#fffbeb',border:'1px solid #fde68a',color:'#92400e',padding:'10px 13px',borderRadius:10,fontSize:12}}>⚠ Motion sensors not available. Try opening this on a smartphone.</div>}
                    {permissions.motion==='denied' && <div style={{marginTop:10,background:'#fef2f2',border:'1px solid #fca5a5',color:'#dc2626',padding:'10px 13px',borderRadius:10,fontSize:12}}>⚠ Motion access denied. On iPhone: Settings → Safari → Motion & Orientation Access → On.</div>}
                  </div>
                ) : (
                  <>
                    {/* Accelerometer Live Graph */}
                    <div style={{background:'var(--bg)',borderRadius:12,padding:'14px 16px',marginBottom:12}}>
                      <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:8}}>
                        <div style={{fontSize:12,fontWeight:700,color:'var(--text)'}}>📊 Accelerometer — Live Feed</div>
                        <div style={{fontSize:10,color:'var(--t3)',fontWeight:600}}>magnitude (g)</div>
                      </div>
                      <AccelGraph data={motionHistory}/>
                      <div style={{display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:6,marginTop:10}}>
                        <SVal label="X-axis" value={accel.x} unit="m/s²" color="#6366f1"/>
                        <SVal label="Y-axis" value={accel.y} unit="m/s²" color="#ef4444"/>
                        <SVal label="Z-axis" value={accel.z} unit="m/s²" color="#0ea5e9"/>
                      </div>
                    </div>

                    {/* Step Counter */}
                    <div style={{background:'linear-gradient(135deg,#eef2ff,#f0f9ff)',border:'1px solid #c7d2fe',borderRadius:12,padding:'16px',marginBottom:12}}>
                      <div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}>
                        <div>
                          <div style={{fontSize:11,fontWeight:700,color:'#6366f1',textTransform:'uppercase',letterSpacing:.8}}>👣 Estimated Steps</div>
                          <div style={{fontSize:42,fontWeight:900,color:'#4f46e5',letterSpacing:'-2px',lineHeight:1.1,marginTop:4}}>{steps}</div>
                          <div style={{fontSize:11,color:'var(--t3)',marginTop:3}}>~{(steps*0.762).toFixed(0)}m walked · ~{(steps*0.04).toFixed(1)} kcal</div>
                        </div>
                        <button onClick={resetSteps} style={{background:'white',border:'1.5px solid #c7d2fe',color:'#6366f1',padding:'7px 14px',borderRadius:9,fontSize:12,fontWeight:700,cursor:'pointer'}}>Reset</button>
                      </div>
                      <div style={{marginTop:12,height:4,background:'rgba(99,102,241,.15)',borderRadius:3,overflow:'hidden'}}>
                        <div style={{height:'100%',width:`${Math.min(100,steps/10000*100)}%`,background:'linear-gradient(90deg,#6366f1,#8b5cf6)',borderRadius:3,transition:'width .3s'}}/>
                      </div>
                      <div style={{fontSize:10,color:'var(--t3)',marginTop:4}}>{steps} / 10,000 daily goal</div>
                    </div>

                    {/* Gyroscope */}
                    <div style={{background:'var(--bg)',borderRadius:12,padding:'14px 16px',marginBottom:12}}>
                      <div style={{fontSize:12,fontWeight:700,color:'var(--text)',marginBottom:10}}>🔄 Gyroscope — Device Orientation</div>
                      <div style={{display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:6}}>
                        <SVal label="Alpha (Z)" value={gyro.alpha} unit="°" color="#ec4899"/>
                        <SVal label="Beta (X)"  value={gyro.beta}  unit="°" color="#f59e0b"/>
                        <SVal label="Gamma (Y)" value={gyro.gamma} unit="°" color="#22c55e"/>
                      </div>
                    </div>

                    <button className="bs rd" style={{width:'100%',marginBottom:10}} onClick={stopMotion}>■ Stop Sensors</button>
                    <div style={{fontSize:11,color:'var(--t3)',textAlign:'center',lineHeight:1.7}}>Walk for 10–30s for accurate step estimation. All data processed on-device.</div>
                  </>
                )}
              </>
            )}

            {/* ── MANUAL ENTRY ── */}
            {method==='manual' && (
              <>
                <div className="frow">
                  <div className="fg"><label className="fl">Age</label><input className="fi" type="number" value={manual.age} onChange={e=>setManual(p=>({...p,age:+e.target.value}))}/></div>
                  <div className="fg"><label className="fl">Biological Sex</label><select className="fsel" value={manual.gender} onChange={e=>setManual(p=>({...p,gender:e.target.value}))}><option value="male">Male</option><option value="female">Female</option><option value="other">Other</option></select></div>
                </div>
                <div className="frow">
                  <div className="fg"><label className="fl">Activity Level</label><select className="fsel" value={manual.activity} onChange={e=>setManual(p=>({...p,activity:e.target.value}))}>{['sedentary','light','moderate','active','intense'].map(a=><option key={a} value={a}>{a.charAt(0).toUpperCase()+a.slice(1)}</option>)}</select></div>
                  <div className="fg"><label className="fl">Heart Rate (bpm)</label><input className="fi" type="number" value={manual.heartRate} onChange={e=>setManual(p=>({...p,heartRate:+e.target.value}))}/></div>
                </div>
                {[{key:'sleep',label:'Sleep Duration',min:0,max:12,step:.5,unit:'hrs'},{key:'hydration',label:'Hydration Level',min:0,max:100,step:5,unit:'%'},{key:'stressSelf',label:'Self-Assessed Stress',min:0,max:10,step:1,unit:'/10'}].map(s=>(
                  <div className="fg" key={s.key}>
                    <label className="fl">{s.label}</label>
                    <input className="slider" type="range" min={s.min} max={s.max} step={s.step} value={manual[s.key]} onChange={e=>setManual(p=>({...p,[s.key]:+e.target.value}))}/>
                    <div className="sl-lbl"><span>{s.min}</span><span>{s.max}</span></div>
                    <div className="sl-v">{manual[s.key]}{s.unit}</div>
                  </div>
                ))}
              </>
            )}

            <button className="btn-f" style={{marginTop:16}} onClick={run} disabled={loading||!canRun()}>
              {loading?'Running DL Inference...':'▶  Analyse Health State'}
            </button>
            {!canRun() && (
              <div style={{fontSize:11,color:'var(--t3)',textAlign:'center',marginTop:6}}>
                {method==='file'   && 'Upload at least one file to continue'}
                {method==='live'   && 'Start camera and capture a frame first'}
                {method==='sensor' && 'Grant motion sensor access to continue'}
              </div>
            )}
          </div>
        </div>

        {/* RESULT PANEL */}
        <div className="rp">
          {!loading && !result && (
            <div className="ep">
              <div style={{fontSize:52,marginBottom:14,opacity:.15}}>🔬</div>
              <div style={{fontSize:15,fontWeight:800,color:'var(--text)',marginBottom:8}}>No Analysis Yet</div>
              <div style={{fontSize:13,color:'var(--t3)',lineHeight:1.7,maxWidth:220}}>Choose your input method and click Analyse to generate a health risk report.</div>
              {method==='sensor' && permissions.motion==='granted' && (
                <div style={{marginTop:20,background:'#eef2ff',border:'1px solid #c7d2fe',borderRadius:12,padding:'14px 18px',textAlign:'left',width:'100%'}}>
                  <div style={{fontSize:12,fontWeight:700,color:'#4f46e5',marginBottom:8}}>📊 Live Data Ready</div>
                  <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:6}}>
                    {[['Steps',steps],['Magnitude',`${accel.magnitude}g`],['Readings',motionHistory.length],['Beta',`${gyro.beta}°`]].map(([l,v])=>(
                      <div key={l} style={{fontSize:11,color:'var(--t2)'}}>{l}: <strong style={{color:'#4f46e5'}}>{v}</strong></div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
          {loading && (
            <div className="lp">
              <div className="spin"/>
              <div style={{fontSize:14,fontWeight:700,color:'var(--t2)'}}>Processing sensor data</div>
              <div style={{fontSize:11,color:'var(--t3)',marginTop:4}}>CNN · LSTM · Attention Fusion · Sigmoid</div>
            </div>
          )}
          {result && !loading && (
            <>
              <div className="rp-hdr">
                <div><h3>Health Risk Report</h3><p>{result.reportId} · {new Date(result.timestamp).toLocaleString()}</p></div>
                <div className="conf-b">✓ {pct(result.confidence)}% conf.</div>
              </div>
              <div className="rp-body">
                {METRICS.map(m=>{
                  const v=result[m.key]
                  return (
                    <div key={m.key} className="m-row">
                      <div className="m-ic" style={{background:m.light}}>{m.icon}</div>
                      <div className="m-nm">{m.label}</div>
                      <div className="m-bg"><div className="m-fg" style={{width:`${v*100}%`,background:m.grad}}/></div>
                      <div className="m-pct" style={{color:m.color}}>{pct(v)}%</div>
                      <div className="m-chip" style={{background:riskBg(v),color:riskColor(v)}}>{riskLevel(v)}</div>
                    </div>
                  )
                })}
                {result.sensorData && (
                  <div style={{marginTop:14,background:'#eef2ff',borderRadius:10,padding:'10px 13px',fontSize:11}}>
                    <div style={{fontWeight:700,color:'#4f46e5',marginBottom:5}}>📱 Sensor Input Used</div>
                    <div style={{color:'var(--t2)',lineHeight:1.8}}>
                      Steps: <strong>{result.sensorData.steps}</strong> · Readings: <strong>{result.sensorData.readings}</strong> · Avg. magnitude: <strong>{result.sensorData.avgMag}g</strong>
                    </div>
                  </div>
                )}
                <div style={{marginTop:12,padding:'11px 13px',background:'var(--bg)',borderRadius:10,fontSize:11,color:'var(--t2)',lineHeight:1.8}}>
                  <strong>Model:</strong> {result.model}<br/><strong>Method:</strong> {result.method}
                </div>
                <div className="warn-box">⚠ Research prototype — for academic purposes only. Do not use for clinical diagnosis.</div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
