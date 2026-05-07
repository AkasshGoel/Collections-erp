const { getUserFromRequest } = require('../../../lib/auth')

export default function handler(req, res) {
  const user = getUserFromRequest(req)
  if (!user) return res.status(401).json({ error: 'Unauthorized' })
  return res.status(200).json(user)
}
