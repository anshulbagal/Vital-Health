import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export default function AuthPage() {
  const [tab,      setTab]      = useState('login')
  const [name,     setName]     = useState('')
  const [email,    setEmail]    = useState('')
  const [password, setPassword] = useState('')
  const [confirm,  setConfirm]  = useState('')
  const [loading,  setLoading]  = useState(false)
  const [error,    setError]    = useState('')

  const { login, register } = useAuth()
  const navigate = useNavigate()

  const submit = async () => {
    setError(''); setLoading(true)
    try {
      if (tab === 'login') {
        await login(email, password)
      } else {
        if (password !== confirm) throw new Error('Passwords do not match')
        await register(name, email, password)
      }
      navigate('/dashboard')
    } catch (e) {
      setError(e.response?.data?.message || e.message || 'Something went wrong')
    }
    setLoading(false)
  }

  return (
    <div className="auth-pg">
      <div className="auth-blob" style={{ width: 500, height: 500, background: '#bfdbfe', top: -200, right: -100 }} />
      <div className="auth-blob" style={{ width: 350, height: 350, background: '#ddd6fe', bottom: -100, left: -80 }} />

      <div className="auth-card">
        {/* Header */}
        <div className="auth-top">
          <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
            <div style={{ width: 42, height: 42, background: 'rgba(255,255,255,.2)', borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22 }}>💙</div>
            <div>
              <div style={{ fontSize: 16, fontWeight: 900, color: 'white', letterSpacing: '-.3px' }}>VitalHealth Monitor</div>
              <div style={{ fontSize: 11, color: 'rgba(255,255,255,.5)' }}>AI Health Intelligence Platform</div>
            </div>
          </div>
          <div className="auth-tabs">
            {['login', 'register'].map(t => (
              <button key={t} className={`at ${tab === t ? 'on' : ''}`} onClick={() => { setTab(t); setError('') }}>
                {t === 'login' ? 'Sign In' : 'Register'}
              </button>
            ))}
          </div>
        </div>

        {/* Body */}
        <div className="auth-body">
          <div style={{ marginBottom: 20 }}>
            <div style={{ fontSize: 20, fontWeight: 900, color: 'var(--text)', letterSpacing: '-.5px' }}>
              {tab === 'login' ? 'Welcome back 👋' : 'Create account 🚀'}
            </div>
            <div style={{ fontSize: 12, color: 'var(--t3)', marginTop: 4 }}>
              {tab === 'login' ? 'Sign in to your VitalHealth account' : 'Join the health intelligence platform'}
            </div>
          </div>

          {error && <div className="err-box">⚠ {error}</div>}

          {tab === 'register' && (
            <div className="fg">
              <label className="fl">Full Name</label>
              <input className="fi" placeholder="e.g. Anshu Sharma" value={name} onChange={e => setName(e.target.value)} />
            </div>
          )}
          <div className="fg">
            <label className="fl">Email Address</label>
            <input className="fi" type="email" placeholder="you@example.com" value={email} onChange={e => setEmail(e.target.value)} onKeyDown={e => e.key === 'Enter' && submit()} />
          </div>
          <div className="fg">
            <label className="fl">Password</label>
            <input className="fi" type="password" placeholder="••••••••" value={password} onChange={e => setPassword(e.target.value)} onKeyDown={e => e.key === 'Enter' && submit()} />
          </div>
          {tab === 'register' && (
            <div className="fg">
              <label className="fl">Confirm Password</label>
              <input className="fi" type="password" placeholder="••••••••" value={confirm} onChange={e => setConfirm(e.target.value)} onKeyDown={e => e.key === 'Enter' && submit()} />
            </div>
          )}

          <button className="btn-f" onClick={submit} disabled={loading}>
            {loading ? 'Please wait...' : tab === 'login' ? 'Sign In →' : 'Create Account →'}
          </button>
        </div>

        <div className="auth-ft">Group 13 · VI-A · Deep Learning Capstone Project</div>
      </div>
    </div>
  )
}
