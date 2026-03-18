import axios from 'axios'

const BASE = '/api'

// ── Axios instance ─────────────────────────────────────────────
// withCredentials: true  →  sends the httpOnly refresh cookie automatically
const api = axios.create({
  baseURL:         BASE,
  withCredentials: true,   // REQUIRED for httpOnly cookie to be sent
})

// ── In-memory access token store ──────────────────────────────
// Access token lives ONLY in JS memory (never localStorage / sessionStorage)
// Wiped on page refresh — that's fine, /auth/refresh restores it via cookie
let accessToken = null

export const setAccessToken = (token) => { accessToken = token }
export const getAccessToken = ()      => accessToken
export const clearAccessToken = ()    => { accessToken = null }

// ── REQUEST INTERCEPTOR ────────────────────────────────────────
// Attach access token to every outgoing request
api.interceptors.request.use((config) => {
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`
  }
  return config
})

// ── RESPONSE INTERCEPTOR ──────────────────────────────────────
// If any request gets a 401 (access token expired):
//   1. Call /auth/refresh  (httpOnly cookie is sent automatically)
//   2. Store the new access token in memory
//   3. Retry the original failed request with the new token
//   4. If refresh also fails → user is logged out

let isRefreshing    = false   // flag to prevent multiple simultaneous refresh calls
let failedQueue     = []      // queue of requests that arrived during a refresh

const processQueue = (error, token = null) => {
  failedQueue.forEach(({ resolve, reject }) => {
    if (error) reject(error)
    else       resolve(token)
  })
  failedQueue = []
}

api.interceptors.response.use(
  (response) => response,  // pass through successful responses

  async (error) => {
    const originalRequest = error.config

    const isExpired =
      error.response?.status === 401 &&
      !originalRequest._retry &&                    // prevent infinite retry loop
      !originalRequest.url.includes('/auth/refresh') // don't retry the refresh call itself

    if (!isExpired) {
      return Promise.reject(error)
    }

    // If a refresh is already in progress, queue this request
    if (isRefreshing) {
      return new Promise((resolve, reject) => {
        failedQueue.push({ resolve, reject })
      }).then((token) => {
        originalRequest.headers.Authorization = `Bearer ${token}`
        return api(originalRequest)
      }).catch((err) => Promise.reject(err))
    }

    // Start refresh
    originalRequest._retry = true
    isRefreshing            = true

    try {
      // Call refresh endpoint — httpOnly cookie is sent automatically
      const { data } = await api.post('/auth/refresh')

      // Store new access token in memory
      setAccessToken(data.accessToken)

      // Update the failed request's header
      originalRequest.headers.Authorization = `Bearer ${data.accessToken}`

      // Resolve any queued requests
      processQueue(null, data.accessToken)

      // Retry the original request
      return api(originalRequest)
    } catch (refreshError) {
      // Refresh token also expired/invalid → force logout
      processQueue(refreshError, null)
      clearAccessToken()

      // Redirect to auth page
      window.location.href = '/auth'
      return Promise.reject(refreshError)
    } finally {
      isRefreshing = false
    }
  }
)

// ── AUTH ENDPOINTS ─────────────────────────────────────────────
export const loginUser    = (email, password)       => api.post('/auth/login',    { email, password })
export const registerUser = (name, email, password) => api.post('/auth/register', { name, email, password })
export const refreshTokens= ()                      => api.post('/auth/refresh')
export const logoutUser   = ()                      => api.post('/auth/logout')
export const getMe        = ()                      => api.get('/auth/me')

// ── PREDICTIONS ────────────────────────────────────────────────
export const runPrediction = (payload) => {
  const isForm = payload instanceof FormData
  return api.post('/predict', payload, {
    headers: isForm ? { 'Content-Type': 'multipart/form-data' } : {},
  })
}

// ── HISTORY ────────────────────────────────────────────────────
export const getHistory   = ()   => api.get('/history')
export const getReport    = (id) => api.get(`/history/${id}`)
export const deleteReport = (id) => api.delete(`/history/${id}`)

export default api
