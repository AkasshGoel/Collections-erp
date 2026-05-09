const { query } = require('../../../lib/db')
const { getUserFromRequest } = require('../../../lib/auth')
export default async function handler(req, res) {
  const user = getUserFromRequest(req)
  if (!user) return res.status(401).json({ error: 'Unauthorized' })
  try {
    const { companyId, search } = req.query
    let w='WHERE 1=1', p=[]
    if(companyId){p.push(companyId); w+=` AND c.company_id=$${p.length}`}
    if(search){p.push(`%${search}%`); w+=` AND c.name ILIKE $${p.length}`}
    const r = await query(`SELECT c.*, co.name as company_name, co.code as company_code, (SELECT COUNT(*) FROM invoices WHERE customer_id=c.id) as invoice_count FROM customers c JOIN companies co ON co.id=c.company_id ${w} ORDER BY c.name LIMIT 50`, p)
    return res.status(200).json({ customers: r.rows })
  } catch(e){ return res.status(500).json({error:'Server error'}) }
}
