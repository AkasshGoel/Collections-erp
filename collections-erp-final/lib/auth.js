const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')

const JWT_SECRET = process.env.JWT_SECRET || 'fallback-secret-change-this'

async function hashPassword(password) {
  return bcrypt.hash(password, 12)
}

async function verifyPassword(password, hash) {
  return bcrypt.compare(password, hash)
}

function signToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role, name: user.name },
    JWT_SECRET,
    { expiresIn: '8h' }
  )
}

function verifyToken(token) {
  try {
    return jwt.verify(token, JWT_SECRET)
  } catch {
    return null
  }
}

function getUserFromRequest(req) {
  const cookie = req.headers.cookie || ''
  const match = cookie.match(/auth_token=([^;]+)/)
  if (!match) return null
  return verifyToken(match[1])
}

module.exports = { hashPassword, verifyPassword, signToken, verifyToken, getUserFromRequest }
