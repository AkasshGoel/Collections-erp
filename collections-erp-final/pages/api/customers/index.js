const { query } = require('../../../lib/db')
const { getUserFromRequest } = require('../../../lib/auth')

export default async function handler(req, res) {
  const user = getUserFromRequest(req)
  if (!user) return res.status(401).json({ error: 'Unauthorized' })

  const { companyId, search, page = 1 } = req.query
  const limit = 20
  const offset = (parseInt(page) - 1) * limit

  try {
    let whereClause = 'WHERE 1=1'
    const params = []

    if (companyId) {
      params.push(companyId)
      whereClause += ` AND c.company_id = $${params.length}`
    }
    if (search) {
      params.push(`%${search}%`)
      whereClause += ` AND (c.name ILIKE $${params.length} OR c.gst ILIKE $${params.length})`
    }

    params.push(limit)
    params.push(offset)

    const result = await query(
      `SELECT c.*, co.name as company_name, co.code as company_code,
        (SELECT COUNT(*) FROM invoices WHERE customer_id = c.id) as invoice_count
       FROM customers c
       JOIN companies co ON co.id = c.company_id
       ${whereClause}
       ORDER BY c.name
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    )

    return res.status(200).json({ customers: result.rows })
  } catch (err) {
    console.error('Customers error:', err)
    return res.status(500).json({ error: 'Server error' })
  }
}
