import axios from 'axios'

const BASE = '/api'

const api = axios.create({
  baseURL:         BASE,
  withCredentials: true,
})

let accessToken = null
export const setAccessToken  = (token) => { accessToken = token }
export const getAccessToken  = ()      => accessToken
export const clearAccessToken = ()     => { accessToken = null }

api.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`
  return config
})

let isRefreshing = false
let failedQueue  = []

const processQueue = (error, token = null) => {
  failedQueue.forEach(({ resolve, reject }) => {
    if (error) reject(error)
    else       resolve(token)
  })
  failedQueue = []
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config
    const isExpired =
      error.response?.status === 401 &&
      !originalRequest._retry &&
      !originalRequest.url.includes('/auth/refresh')

    if (!isExpired) return Promise.reject(error)

    if (isRefreshing) {
      return new Promise((resolve, reject) => {
        failedQueue.push({ resolve, reject })
      }).then((token) => {
        originalRequest.headers.Authorization = `Bearer ${token}`
        return api(originalRequest)
      }).catch((err) => Promise.reject(err))
    }

    originalRequest._retry = true
    isRefreshing            = true

    try {
      const { data } = await api.post('/auth/refresh')
      setAccessToken(data.accessToken)
      originalRequest.headers.Authorization = `Bearer ${data.accessToken}`
      processQueue(null, data.accessToken)
      return api(originalRequest)
    } catch (refreshError) {
      processQueue(refreshError, null)
      clearAccessToken()
      window.location.href = '/auth'
      return Promise.reject(refreshError)
    } finally {
      isRefreshing = false
    }
  }
)

// ── AUTH ───────────────────────────────────────────────────────
export const loginUser    = (email, password)       => api.post('/auth/login',    { email, password })
export const registerUser = (name, email, password) => api.post('/auth/register', { name, email, password })
export const refreshTokens = ()                     => api.post('/auth/refresh')
export const logoutUser   = ()                      => api.post('/auth/logout')
export const getMe        = ()                      => api.get('/auth/me')

// ── PREDICTIONS ────────────────────────────────────────────────
// Always receives FormData (manual fields + optional files)
// multer on Node side handles both cases fine
export const runPrediction = (formData) =>
  api.post('/predict', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })

// ── HISTORY ────────────────────────────────────────────────────
export const getHistory   = ()   => api.get('/history')
export const getReport    = (id) => api.get(`/history/${id}`)
export const deleteReport = (id) => api.delete(`/history/${id}`)

export default api