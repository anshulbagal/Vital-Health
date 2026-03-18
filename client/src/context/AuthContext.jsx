import { createContext, useContext, useState, useEffect, useCallback } from 'react'
import {
  loginUser, registerUser, logoutUser,
  refreshTokens, getMe,
  setAccessToken, clearAccessToken,
} from '../api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user,    setUser]    = useState(null)
  const [loading, setLoading] = useState(true)  // true while checking existing session

  // ── Restore session on page load/refresh ──────────────────
  // Access token is in memory (wiped on refresh), but the
  // httpOnly refresh cookie is still in the browser.
  // So we call /auth/refresh on mount to silently restore the session.
  useEffect(() => {
    const restoreSession = async () => {
      try {
        const { data } = await refreshTokens()
        setAccessToken(data.accessToken)
        setUser(data.user)
      } catch {
        // No valid refresh cookie → user is not logged in, that's fine
        clearAccessToken()
        setUser(null)
      } finally {
        setLoading(false)
      }
    }
    restoreSession()
  }, [])

  // ── Login ─────────────────────────────────────────────────
  const login = async (email, password) => {
    const { data } = await loginUser(email, password)
    // Access token → memory only
    setAccessToken(data.accessToken)
    // Refresh token → set as httpOnly cookie by server automatically
    setUser(data.user)
    return data
  }

  // ── Register ──────────────────────────────────────────────
  const register = async (name, email, password) => {
    const { data } = await registerUser(name, email, password)
    setAccessToken(data.accessToken)
    setUser(data.user)
    return data
  }

  // ── Logout ────────────────────────────────────────────────
  // Calls server to clear the httpOnly cookie
  // Then wipes access token from memory
  const logout = useCallback(async () => {
    try {
      await logoutUser()  // server clears the httpOnly cookie
    } catch {
      // Even if server call fails, clear client state
    } finally {
      clearAccessToken()
      setUser(null)
    }
  }, [])

  // ── Silent refresh (called by axios interceptor) ───────────
  // This is handled automatically inside api.js interceptor.
  // Exposed here in case any component needs to trigger it manually.
  const silentRefresh = useCallback(async () => {
    try {
      const { data } = await refreshTokens()
      setAccessToken(data.accessToken)
      setUser(data.user)
      return data.accessToken
    } catch {
      clearAccessToken()
      setUser(null)
      return null
    }
  }, [])

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, silentRefresh }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
