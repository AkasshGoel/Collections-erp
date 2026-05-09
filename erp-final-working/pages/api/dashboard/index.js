const { query } = require('../../../lib/db')
const { getUserFromRequest } = require('../../../lib/auth')
export default async function handler(req, res) {
  const user = getUserFromRequest(req)
  if (!user) return res.status(401).json({ error: 'Unauthorized' })
  try {
    const cId = req.query.companyId
    const today = new Date(); today.setHours(0,0,0,0)
    const monthStart = new Date(today.getFullYear(), today.getMonth(), 1)
    const snaps = await query(
      `SELECT DISTINCT ON (ds.invoice_id) ds.outstanding_amount::float, i.due_date FROM daily_snapshots ds JOIN invoices i ON i.id=ds.invoice_id WHERE ds.outstanding_amount>0 ${cId?'AND i.company_id=$1':''} ORDER BY ds.invoice_id, ds.snapshot_date DESC`,
      cId?[cId]:[]
    )
    let total=0, due=0, notDue=0
    const buckets=[{l:'0-30 days',a:0,c:0},{l:'31-60 days',a:0,c:0},{l:'61-90 days',a:0,c:0},{l:'91-120 days',a:0,c:0},{l:'121-180 days',a:0,c:0},{l:'181-365 days',a:0,c:0},{l:'365+ days',a:0,c:0}]
    for(const r of snaps.rows){
      const a=parseFloat(r.outstanding_amount), d=Math.floor((today-new Date(r.due_date))/86400000)
      total+=a
      if(d>0){due+=a; const i=d<=30?0:d<=60?1:d<=90?2:d<=120?3:d<=180?4:d<=365?5:6; buckets[i].a+=a; buckets[i].c++}
      else notDue+=a
    }
    const mR = await query(`SELECT COALESCE(SUM(r.amount_received),0)::float as t FROM recoveries r JOIN invoices i ON i.id=r.invoice_id WHERE r.recovery_date>=$1 ${cId?'AND i.company_id=$2':''}`, cId?[monthStart,cId]:[monthStart])
    const trend = await query(`SELECT TO_CHAR(DATE_TRUNC('month',r.recovery_date),'Mon YY') as month, SUM(r.amount_received)::float as amount FROM recoveries r JOIN invoices i ON i.id=r.invoice_id WHERE r.recovery_date>=NOW()-INTERVAL '6 months' ${cId?'AND i.company_id=$1':''} GROUP BY DATE_TRUNC('month',r.recovery_date) ORDER BY 1`, cId?[cId]:[])
    return res.status(200).json({ totalOutstanding:total, dueOutstanding:due, notDue, advancesReceived:0, collectionThisMonth:mR.rows[0]?.t||0, agingBuckets:buckets.map(b=>({label:b.l,amount:b.a,count:b.c})), collectionTrend:trend.rows })
  } catch(e){ console.error(e); return res.status(500).json({error:'Server error'}) }
}
