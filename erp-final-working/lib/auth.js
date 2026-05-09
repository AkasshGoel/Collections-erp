const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const SECRET = process.env.JWT_SECRET || 'changeme'
async function hashPassword(p) { return bcrypt.hash(p, 12) }
async function verifyPassword(p, h) { return bcrypt.compare(p, h) }
function signToken(u) { return jwt.sign({ id: u.id, email: u.email, role: u.role, name: u.name }, SECRET, { expiresIn: '8h' }) }
function verifyToken(t) { try { return jwt.verify(t, SECRET) } catch { return null } }
function getUserFromRequest(req) {
  const c = req.headers.cookie || ''
  const m = c.match(/auth_token=([^;]+)/)
  if (!m) return null
  return verifyToken(m[1])
}
module.exports = { hashPassword, verifyPassword, signToken, verifyToken, getUserFromRequest }
