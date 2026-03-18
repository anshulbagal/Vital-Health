import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import TopBar  from './components/TopBar'
import Sidebar from './components/Sidebar'
import HomePage     from './pages/HomePage'
import AuthPage     from './pages/AuthPage'
import DashboardPage from './pages/DashboardPage'
import PredictPage  from './pages/PredictPage'
import ReportPage   from './pages/ReportPage'
import './index.css'

// Redirects to /auth if not logged in
function PrivateRoute({ children }) {
  const { user, loading } = useAuth()
  if (loading) return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div className="spin" />
    </div>
  )
  return user ? children : <Navigate to="/auth" replace />
}

// Authenticated layout — topbar + sidebar + content
function AppLayout({ children }) {
  return (
    <div className="app-layout">
      <Sidebar />
      <div className="mc">{children}</div>
    </div>
  )
}

function AppRoutes() {
  const { user } = useAuth()
  return (
    <>
      <TopBar />
      <Routes>
        {/* Public */}
        <Route path="/"     element={<HomePage />} />
        <Route path="/auth" element={user ? <Navigate to="/dashboard" replace /> : <AuthPage />} />

        {/* Protected */}
        <Route path="/dashboard" element={
          <PrivateRoute><AppLayout><DashboardPage /></AppLayout></PrivateRoute>
        } />
        <Route path="/predict" element={
          <PrivateRoute><AppLayout><PredictPage /></AppLayout></PrivateRoute>
        } />
        <Route path="/reports" element={
          <PrivateRoute><AppLayout><ReportPage /></AppLayout></PrivateRoute>
        } />

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  )
}
