import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { getHistory } from '../api'
import { METRICS, pct, riskLevel, riskColor, riskBg } from '../theme'

export default function DashboardPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [history, setHistory] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    getHistory()
      .then(res => setHistory(res.data))
      .catch(() => setHistory([]))
      .finally(() => setLoading(false))
  }, [])

  const latest = history[0]

  return (
    <div className="pw">
      {/* Welcome Banner */}
      <div className="welcome">
        <div>
          <div style={{ fontSize: 12, color: 'rgba(255,255,255,.6)', fontWeight: 600, marginBottom: 3 }}>Good day,</div>
          <div style={{ fontSize: 22, fontWeight: 900, color: 'white', letterSpacing: '-.5px' }}>{user?.name} 👋</div>
          <div style={{ fontSize: 12, color: 'rgba(255,255,255,.5)', marginTop: 3 }}>{user?.groupId} · Student Researcher</div>
        </div>
        <button className="welcome-btn" onClick={() => navigate('/predict')}>+ New Analysis</button>
      </div>

      {/* No data hint */}
      {!latest && !loading && (
        <div className="info-box">
          ℹ Run your first analysis to populate the dashboard with your health metrics.
        </div>
      )}

      {/* KPI Cards */}
      <div className="kpi-grid">
        {METRICS.map(m => {
          const v = latest ? latest[m.key] : null
          return (
            <div key={m.key} className="kpi">
              <div className="kpi-bar" style={{ background: m.grad }} />
              <div className="kpi-ic" style={{ background: m.light }}>{m.icon}</div>
              <div className="kpi-v" style={{ color: v ? m.color : 'var(--t3)' }}>{v ? `${pct(v)}%` : '—'}</div>
              <div className="kpi-l">{m.label}</div>
              {v ? (
                <div className="risk-pill" style={{ background: riskBg(v), color: riskColor(v) }}>
                  <div className="risk-dot" style={{ background: riskColor(v) }} />
                  {riskLevel(v)} Risk
                </div>
              ) : (
                <div className="risk-pill" style={{ background: 'var(--s2)', color: 'var(--t3)' }}>
                  <div className="risk-dot" style={{ background: 'var(--t3)' }} />No Data
                </div>
              )}
            </div>
          )
        })}
      </div>

      {/* Chart + Latest Report */}
      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 18, marginBottom: 20 }}>

        {/* 7-Day Chart */}
        <div className="card">
          <div className="card-hdr">
            <div>
              <div className="c-title">7-Day Health Trend</div>
              <div className="c-sub">Stress · Fatigue · Dehydration</div>
            </div>
            <div style={{ fontSize: 11, fontWeight: 700, background: '#dcfce7', color: '#166534', padding: '3px 10px', borderRadius: 20 }}>● Live</div>
          </div>
          <div className="c-body">
            {loading ? (
              <div style={{ display: 'flex', justifyContent: 'center', padding: 28 }}><div className="spin" /></div>
            ) : (
              <div className="chart">
                <div className="bars">
                  {[...history].reverse().map(d => (
                    <div key={d._id} className="bg">
                      <div className="b" style={{ height: `${d.stress * 100}%`, background: '#6366f1' }} title={`Stress ${pct(d.stress)}%`} />
                      <div className="b" style={{ height: `${d.fatigue * 100}%`, background: '#ef4444' }} title={`Fatigue ${pct(d.fatigue)}%`} />
                      <div className="b" style={{ height: `${d.dehydration * 100}%`, background: '#0ea5e9' }} title={`Dehy. ${pct(d.dehydration)}%`} />
                    </div>
                  ))}
                </div>
                <div className="xlabels">
                  {[...history].reverse().map(d => <div key={d._id} className="xl">{d.date?.slice(5)}</div>)}
                </div>
                <div className="legend">
                  {[['#6366f1','Stress'],['#ef4444','Fatigue'],['#0ea5e9','Dehydration']].map(([c, l]) => (
                    <div key={l} className="leg"><div className="ld" style={{ background: c }} />{l}</div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Latest Report Summary */}
        <div className="card">
          <div className="card-hdr"><div className="c-title">Latest Report</div></div>
          <div className="c-body">
            {latest ? (
              <>
                <div style={{ fontSize: 11, color: 'var(--t3)', fontWeight: 600, marginBottom: 14 }}>
                  {latest.reportId} · {latest.date}
                </div>
                {METRICS.map(m => {
                  const v = latest[m.key]
                  return (
                    <div key={m.key} style={{ marginBottom: 11 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5 }}>
                        <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--t2)' }}>{m.icon} {m.label}</span>
                        <span style={{ fontSize: 12, fontWeight: 900, color: m.color, letterSpacing: '-.5px' }}>{pct(v)}%</span>
                      </div>
                      <div style={{ height: 5, background: 'var(--s2)', borderRadius: 3, overflow: 'hidden' }}>
                        <div style={{ height: '100%', width: `${v * 100}%`, background: m.grad, borderRadius: 3, transition: 'width 1s' }} />
                      </div>
                    </div>
                  )
                })}
                <div style={{ marginTop: 14, padding: '9px 11px', background: 'var(--bg)', borderRadius: 9, fontSize: 11, color: 'var(--t2)', fontWeight: 500 }}>
                  Confidence: <strong style={{ color: '#16a34a' }}>{pct(latest.confidence)}%</strong> · {latest.method}
                </div>
              </>
            ) : (
              <div style={{ textAlign: 'center', padding: '28px 0', color: 'var(--t3)' }}>
                <div style={{ fontSize: 36, marginBottom: 8 }}>📋</div>
                <div style={{ fontSize: 13, fontWeight: 600 }}>No report yet</div>
                <div style={{ fontSize: 11, marginTop: 4 }}>Run an analysis first</div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Activity Feed */}
      <div className="card">
        <div className="card-hdr">
          <div>
            <div className="c-title">Recent Activity</div>
            <div className="c-sub">Your latest health events</div>
          </div>
          <button className="btn-o" style={{ fontSize: 12, padding: '6px 14px' }} onClick={() => navigate('/reports')}>
            View All →
          </button>
        </div>
        {history.slice(0, 4).map((h, i) => {
          const avgRisk = (h.stress + h.fatigue + h.dehydration + h.anemia) / 4
          const icons = ['🔬', '📋', '⚠️', '🧠']
          const bgs   = ['#eef2ff', '#f0fdf4', '#fffbeb', '#fdf2f8']
          return (
            <div key={h._id} className="a-row">
              <div className="a-ic" style={{ background: bgs[i % 4] }}>{icons[i % 4]}</div>
              <div style={{ flex: 1 }}>
                <div className="a-main">Analysis · Stress {pct(h.stress)}% · Fatigue {pct(h.fatigue)}%</div>
                <div className="a-sub">{h.reportId} · {h.method} · Confidence {pct(h.confidence)}%</div>
              </div>
              <div className="a-time">{h.date}</div>
            </div>
          )
        })}
        {history.length === 0 && !loading && (
          <div style={{ padding: '24px 20px', textAlign: 'center', color: 'var(--t3)', fontSize: 13 }}>No activity yet</div>
        )}
      </div>
    </div>
  )
}
