import { NavLink } from 'react-router-dom'

const NAV = [
  { to: '/dashboard', icon: '📊', label: 'Overview'       },
  { to: '/predict',   icon: '🔬', label: 'New Analysis'   },
  { to: '/reports',   icon: '📋', label: 'Health Reports' },
]

export default function Sidebar() {
  return (
    <div className="sb">
      <div className="sb-sec">Main Menu</div>

      {NAV.map(item => (
        <NavLink
          key={item.to}
          to={item.to}
          className={({ isActive }) => `sb-btn${isActive ? ' on' : ''}`}
          style={{ textDecoration: 'none' }}
        >
          <div className="sb-ic">{item.icon}</div>
          {item.label}
        </NavLink>
      ))}

      <div className="sb-ft">
        MERN + Flask + TensorFlow<br />
        Group 13 · VI-A Capstone
      </div>
    </div>
  )
}
