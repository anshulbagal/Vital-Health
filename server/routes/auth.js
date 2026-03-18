const express = require('express')
const jwt     = require('jsonwebtoken')
const User    = require('../models/User')
const authMiddleware = require('../middleware/auth')

const router = express.Router()

// ── Token helpers ──────────────────────────────────────────────

/**
 * Access token — short lived (15 min)
 * Sent in JSON response body, stored in React memory (never localStorage)
 * XSS protection: even if page is compromised, attacker only gets 15 min
 */
const signAccessToken = (userId) =>
  jwt.sign(
    { userId, type: 'access' },
    process.env.JWT_SECRET,
    { expiresIn: '15m' }
  )

/**
 * Refresh token — long lived (7 days)
 * Sent ONLY as httpOnly cookie — JavaScript can never read it
 * CSRF protection: cookie is sameSite:'strict' so cross-site requests can't use it
 */
const signRefreshToken = (userId) =>
  jwt.sign(
    { userId, type: 'refresh' },
    process.env.REFRESH_TOKEN_SECRET,
    { expiresIn: '7d' }
  )

/**
 * Set refresh token as httpOnly cookie
 * httpOnly   → JS can't read it (XSS safe)
 * sameSite   → only sent from same site (CSRF safe)
 * secure     → only sent over HTTPS in production
 */
const setRefreshCookie = (res, token) => {
  res.cookie('vh_refresh', token, {
    httpOnly: true,
    sameSite: 'strict',
    secure:   process.env.NODE_ENV === 'production',
    maxAge:   7 * 24 * 60 * 60 * 1000,  // 7 days in ms
    path:     '/api/auth',               // cookie only sent to /api/auth/* routes
  })
}

/** Clear the refresh cookie on logout */
const clearRefreshCookie = (res) => {
  res.clearCookie('vh_refresh', {
    httpOnly: true,
    sameSite: 'strict',
    secure:   process.env.NODE_ENV === 'production',
    path:     '/api/auth',
  })
}

/** Standard user payload sent to frontend */
const userPayload = (user) => ({
  id:      user._id,
  name:    user.name,
  email:   user.email,
  role:    user.role,
  groupId: user.groupId,
})


// ── POST /api/auth/register ────────────────────────────────────
router.post('/register', async (req, res) => {
  try {
    const { name, email, password } = req.body

    // Validation
    if (!name || !email || !password)
      return res.status(400).json({ message: 'All fields are required' })
    if (name.trim().length < 2)
      return res.status(400).json({ message: 'Name must be at least 2 characters' })
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      return res.status(400).json({ message: 'Invalid email format' })
    if (password.length < 6)
      return res.status(400).json({ message: 'Password must be at least 6 characters' })

    const exists = await User.findOne({ email: email.toLowerCase().trim() })
    if (exists)
      return res.status(409).json({ message: 'Email already registered' })

    const user = await User.create({ name: name.trim(), email, password })

    // Issue both tokens
    const accessToken  = signAccessToken(user._id)
    const refreshToken = signRefreshToken(user._id)

    setRefreshCookie(res, refreshToken)

    res.status(201).json({
      accessToken,
      user: userPayload(user),
    })
  } catch (err) {
    console.error('Register error:', err.message)
    res.status(500).json({ message: 'Registration failed', error: err.message })
  }
})


// ── POST /api/auth/login ───────────────────────────────────────
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body

    if (!email || !password)
      return res.status(400).json({ message: 'Email and password are required' })

    const user = await User.findOne({ email: email.toLowerCase().trim() })
    if (!user)
      return res.status(401).json({ message: 'Invalid email or password' })

    const match = await user.comparePassword(password)
    if (!match)
      return res.status(401).json({ message: 'Invalid email or password' })

    // Issue both tokens
    const accessToken  = signAccessToken(user._id)
    const refreshToken = signRefreshToken(user._id)

    setRefreshCookie(res, refreshToken)

    res.json({
      accessToken,
      user: userPayload(user),
    })
  } catch (err) {
    console.error('Login error:', err.message)
    res.status(500).json({ message: 'Login failed', error: err.message })
  }
})


// ── POST /api/auth/refresh ─────────────────────────────────────
// Called automatically by the frontend axios interceptor when
// it receives a 401. Reads the httpOnly cookie, verifies it,
// and issues a fresh access token (+ rotates the refresh token).
router.post('/refresh', async (req, res) => {
  try {
    const token = req.cookies?.vh_refresh

    if (!token)
      return res.status(401).json({ message: 'No refresh token' })

    // Verify the refresh token
    let decoded
    try {
      decoded = jwt.verify(token, process.env.REFRESH_TOKEN_SECRET)
    } catch (err) {
      clearRefreshCookie(res)
      return res.status(401).json({ message: 'Refresh token expired or invalid — please log in again' })
    }

    if (decoded.type !== 'refresh')
      return res.status(401).json({ message: 'Invalid token type' })

    // Check user still exists in DB
    const user = await User.findById(decoded.userId).select('-password')
    if (!user) {
      clearRefreshCookie(res)
      return res.status(401).json({ message: 'User no longer exists' })
    }

    // Issue fresh tokens (token rotation — old refresh token is replaced)
    const newAccessToken  = signAccessToken(user._id)
    const newRefreshToken = signRefreshToken(user._id)

    setRefreshCookie(res, newRefreshToken)

    res.json({
      accessToken: newAccessToken,
      user:        userPayload(user),
    })
  } catch (err) {
    console.error('Refresh error:', err.message)
    res.status(500).json({ message: 'Token refresh failed' })
  }
})


// ── POST /api/auth/logout ──────────────────────────────────────
// Clears the httpOnly cookie — both tokens are now dead
router.post('/logout', (req, res) => {
  clearRefreshCookie(res)
  res.json({ message: 'Logged out successfully' })
})


// ── GET /api/auth/me ───────────────────────────────────────────
// Returns current user from a valid access token
// Used on app startup to verify the user is still authenticated
router.get('/me', authMiddleware, async (req, res) => {
  res.json({ user: userPayload(req.user) })
})


module.exports = router
