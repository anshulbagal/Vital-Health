import { useNavigate } from 'react-router-dom'
import { useAuth }     from '../context/AuthContext'
import { initials }    from '../theme'

export default function TopBar() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = async () => {
    await logout()
    navigate('/')
  }

  return (
    <div className="tb">
      <div className="tb-in">

        {/* Brand */}
        <div className="brand" onClick={() => navigate(user ? '/dashboard' : '/')}>
          <div className="brand-ic">💙</div>
          <div className="brand-nm">Vital<span>Health</span></div>
        </div>

        {/* Right side */}
        {!user ? (
          <div style={{ display:'flex', gap:8, alignItems:'center' }}>
            <button className="btn-o" style={{ fontSize:13 }} onClick={() => navigate('/')}>Home</button>
            <button className="btn-b" onClick={() => navigate('/auth')}>Get Started →</button>
          </div>
        ) : (
          <div className="tb-right">

            {/* JWT security badge — shows users their session is secure */}
            <div style={{
              display:'flex', alignItems:'center', gap:5,
              background:'#f0fdf4', border:'1px solid #bbf7d0',
              padding:'4px 10px', borderRadius:20,
            }}>
              <div style={{ width:6, height:6, borderRadius:'50%', background:'#22c55e', animation:'pu 2s infinite' }} />
              <span style={{ fontSize:10, fontWeight:700, color:'#15803d' }}>
                🔒 Secure Session
              </span>
            </div>

            <div className="notif">🔔<div className="notif-dot" /></div>

            <div className="usr-btn">
              <div className="av">{initials(user.name)}</div>
              <span className="u-nm">{user.name}</span>
            </div>

            <button className="so-btn" onClick={handleLogout}>Sign out</button>
          </div>
        )}
      </div>
    </div>
  )
}
