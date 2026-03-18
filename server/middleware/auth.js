const jwt  = require('jsonwebtoken')
const User = require('../models/User')

/**
 * Auth middleware — verifies the ACCESS token from Authorization header
 * Access token is short-lived (15 min)
 * When expired, frontend axios interceptor auto-calls /auth/refresh
 */
module.exports = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ message: 'No access token provided' })
    }

    const token = authHeader.split(' ')[1]

    // Verify the access token
    let decoded
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET)
    } catch (err) {
      if (err.name === 'TokenExpiredError') {
        // Send a specific code so frontend knows to refresh (not just "invalid")
        return res.status(401).json({ message: 'Access token expired', code: 'TOKEN_EXPIRED' })
      }
      return res.status(401).json({ message: 'Invalid access token' })
    }

    // Ensure it's an access token, not a refresh token being misused
    if (decoded.type !== 'access') {
      return res.status(401).json({ message: 'Invalid token type' })
    }

    const user = await User.findById(decoded.userId).select('-password')
    if (!user) {
      return res.status(401).json({ message: 'User not found' })
    }

    req.user = user
    next()
  } catch (err) {
    return res.status(500).json({ message: 'Auth middleware error', error: err.message })
  }
}
