import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { getHistory, deleteReport } from '../api'
import { METRICS, pct, riskLevel, riskColor, riskBg } from '../theme'

export default function ReportPage() {
  const [history, setHistory] = useState([])
  const [loading, setLoading] = useState(true)
  const [filter,  setFilter]  = useState('all')
  const navigate = useNavigate()

  useEffect(() => {
    getHistory()
      .then(res => setHistory(res.data))
      .catch(() => setHistory([]))
      .finally(() => setLoading(false))
  }, [])

  const handleDelete = async (id) => {
    if (!confirm('Delete this report?')) return
    await deleteReport(id)
    setHistory(h => h.filter(r => r._id !== id))
  }

  const filtered = filter === 'all'
    ? history
    : history.filter(h => h.method?.toLowerCase().includes(filter))

  const avg = key =>
    history.length ? (history.reduce((a, h) => a + (h[key] || 0), 0) / history.length * 100).toFixed(0) : '—'

  return (
    <div className="pw">
      <div className="ph">
        <div>
          <div className="ph-bc">Dashboard › <span>Health Reports</span></div>
          <h1 className="ph-title">Health History</h1>
          <p className="ph-sub">Complete record of all analyses — stored in MongoDB Atlas</p>
        </div>
        <button className="btn-b" onClick={() => navigate('/predict')}>+ New Analysis</button>
      </div>

      {/* Summary Strip */}
      <div className="ss">
        {[
          { i:'🧠', l:'Avg. Stress',       v:`${avg('stress')}%`,       c:'#6366f1', bg:'#eef2ff' },
          { i:'⚡', l:'Avg. Fatigue',      v:`${avg('fatigue')}%`,      c:'#ef4444', bg:'#fef2f2' },
          { i:'💧', l:'Avg. Dehydration',  v:`${avg('dehydration')}%`,  c:'#0ea5e9', bg:'#f0f9ff' },
          { i:'📊', l:'Total Records',     v: history.length,           c:'var(--text)', bg:'var(--s2)' },
        ].map(s => (
          <div key={s.l} className="ss-card">
            <div className="ss-ic" style={{ background: s.bg }}>{s.i}</div>
            <div className="ss-l">{s.l}</div>
            <div className="ss-v" style={{ color: s.c }}>{s.v}</div>
          </div>
        ))}
      </div>

      {/* Table */}
      <div className="card">
        <div className="card-hdr">
          <div>
            <div className="c-title">Analysis Records</div>
            <div className="c-sub">{filtered.length} of {history.length} records</div>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            {[['all','All'],['file','File'],['live','Live'],['manual','Manual']].map(([k, l]) => (
              <button key={k}
                style={{ padding:'5px 12px', borderRadius:20, border:'1.5px solid', borderColor: filter===k ? 'var(--blue)' : 'var(--border)', fontSize:12, fontWeight:700, background: filter===k ? 'var(--blue-l)' : 'white', color: filter===k ? 'var(--blue)' : 'var(--t2)', cursor:'pointer', transition:'all .15s' }}
                onClick={() => setFilter(k)}
              >{l}</button>
            ))}
          </div>
        </div>

        <div className="tbl-wrap">
          {loading ? (
            <div style={{ padding: 48, textAlign: 'center' }}><div className="spin" style={{ margin: '0 auto' }} /></div>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Report ID</th>
                  <th>Date</th>
                  <th>Method</th>
                  <th>Stress</th>
                  <th>Fatigue</th>
                  <th>Dehydration</th>
                  <th>Anemia</th>
                  <th>Confidence</th>
                  <th>Overall</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(row => {
                  const avgRisk = (row.stress + row.fatigue + row.dehydration + row.anemia) / 4
                  const mc = row.method?.includes('File') ? 'mb-file' : row.method?.includes('Live') ? 'mb-live' : 'mb-manual'
                  return (
                    <tr key={row._id}>
                      <td><span style={{ fontSize:11, color:'var(--t3)', fontWeight:600 }}>{row.reportId}</span></td>
                      <td><span style={{ fontSize:12, fontWeight:600, color:'var(--t2)' }}>{row.date}</span></td>
                      <td><span className={`mb-badge ${mc}`}>{row.method}</span></td>
                      {[row.stress, row.fatigue, row.dehydration, row.anemia].map((v, i) => (
                        <td key={i}>
                          <div style={{ display:'flex', alignItems:'center', gap:5 }}>
                            <div className="bw"><div className="bf" style={{ width:`${v*100}%`, background: riskColor(v) }} /></div>
                            <span style={{ color: riskColor(v), fontWeight:800, fontSize:12 }}>{pct(v)}%</span>
                          </div>
                        </td>
                      ))}
                      <td><span style={{ fontSize:12, fontWeight:700, color:'#16a34a' }}>{pct(row.confidence)}%</span></td>
                      <td>
                        <span style={{ fontSize:11, fontWeight:700, padding:'3px 10px', borderRadius:20, background: riskBg(avgRisk), color: riskColor(avgRisk) }}>
                          {riskLevel(avgRisk)}
                        </span>
                      </td>
                      <td>
                        <button
                          onClick={() => handleDelete(row._id)}
                          style={{ background:'#fef2f2', border:'1px solid #fca5a5', color:'#dc2626', padding:'3px 10px', borderRadius:8, fontSize:11, fontWeight:700, cursor:'pointer' }}
                        >Delete</button>
                      </td>
                    </tr>
                  )
                })}
                {filtered.length === 0 && (
                  <tr><td colSpan={10} style={{ textAlign:'center', padding:40, color:'var(--t3)', fontSize:13 }}>No records found</td></tr>
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <div className="info-box" style={{ marginTop: 16 }}>
        ℹ Records stored in MongoDB Atlas with timestamp, sensor metadata, model version, and input method.
      </div>
    </div>
  )
}
