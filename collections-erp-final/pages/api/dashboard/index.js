const { query } = require('../../../lib/db')
const { getUserFromRequest } = require('../../../lib/auth')

export default async function handler(req, res) {
  const user = getUserFromRequest(req)
  if (!user) return res.status(401).json({ error: 'Unauthorized' })

  const companyId = req.query.companyId

  try {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const thisMonthStart = new Date(today.getFullYear(), today.getMonth(), 1)

    const companyFilter = companyId ? `AND i.company_id = $1` : ''
    const params = companyId ? [companyId] : []

    const snapshotQuery = `
      SELECT DISTINCT ON (ds.invoice_id)
        ds.outstanding_amount::float,
        i.due_date
      FROM daily_snapshots ds
      JOIN invoices i ON i.id = ds.invoice_id
      WHERE ds.outstanding_amount > 0
      ${companyFilter}
      ORDER BY ds.invoice_id, ds.snapshot_date DESC
    `
    const snapshots = await query(snapshotQuery, params)

    let totalOutstanding = 0, dueOutstanding = 0, notDue = 0
    const agingBuckets = [
      { label: '0–30 days', amount: 0, count: 0 },
      { label: '31–60 days', amount: 0, count: 0 },
      { label: '61–90 days', amount: 0, count: 0 },
      { label: '91–120 days', amount: 0, count: 0 },
      { label: '121–180 days', amount: 0, count: 0 },
      { label: '181–365 days', amount: 0, count: 0 },
      { label: '365+ days', amount: 0, count: 0 },
    ]

    for (const row of snapshots.rows) {
      const amt = parseFloat(row.outstanding_amount)
      const due = new Date(row.due_date)
      const days = Math.floor((today - due) / 86400000)
      totalOutstanding += amt
      if (days > 0) {
        dueOutstanding += amt
        if (days <= 30) { agingBuckets[0].amount += amt; agingBuckets[0].count++ }
        else if (days <= 60) { agingBuckets[1].amount += amt; agingBuckets[1].count++ }
        else if (days <= 90) { agingBuckets[2].amount += amt; agingBuckets[2].count++ }
        else if (days <= 120) { agingBuckets[3].amount += amt; agingBuckets[3].count++ }
        else if (days <= 180) { agingBuckets[4].amount += amt; agingBuckets[4].count++ }
        else if (days <= 365) { agingBuckets[5].amount += amt; agingBuckets[5].count++ }
        else { agingBuckets[6].amount += amt; agingBuckets[6].count++ }
      } else {
        notDue += amt
      }
    }

    const recoveryParams = companyId ? [thisMonthStart, companyId] : [thisMonthStart]
    const recoveryFilter = companyId ? `AND i.company_id = $2` : ''
    const monthlyR = await query(
      `SELECT COALESCE(SUM(r.amount_received),0)::float as total FROM recoveries r JOIN invoices i ON i.id = r.invoice_id WHERE r.recovery_date >= $1 ${recoveryFilter}`,
      recoveryParams
    )

    const trendParams = companyId ? [companyId] : []
    const trendFilter = companyId ? `AND i.company_id = $1` : ''
    const trend = await query(
      `SELECT TO_CHAR(DATE_TRUNC('month', r.recovery_date), 'Mon YY') as month, SUM(r.amount_received)::float as amount FROM recoveries r JOIN invoices i ON i.id = r.invoice_id WHERE r.recovery_date >= NOW() - INTERVAL '6 months' ${trendFilter} GROUP BY DATE_TRUNC('month', r.recovery_date) ORDER BY DATE_TRUNC('month', r.recovery_date)`,
      trendParams
    )

    return res.status(200).json({
      totalOutstanding,
      dueOutstanding,
      notDue,
      advancesReceived: 0,
      collectionThisMonth: monthlyR.rows[0]?.total || 0,
      agingBuckets,
      collectionTrend: trend.rows,
    })
  } catch (err) {
    console.error('Dashboard error:', err)
    return res.status(500).json({ error: 'Server error' })
  }
}
