export const config = { api: { bodyParser: { sizeLimit: '10mb' } } }
const { query } = require('../../../lib/db')
const { getUserFromRequest } = require('../../../lib/auth')

function parseDate(v) {
  if (!v) return new Date().toISOString().split('T')[0]
  if (v instanceof Date) return v.toISOString().split('T')[0]
  const s = String(v).trim()
  const m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/)
  if (m) return `${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`
  const d = new Date(s)
  if (!isNaN(d.getTime())) return d.toISOString().split('T')[0]
  return new Date().toISOString().split('T')[0]
}

export default async function handler(req, res) {
  const user = getUserFromRequest(req)
  if (!user) return res.status(401).json({ error: 'Unauthorized' })

  if (req.method === 'GET') {
    const { companyId } = req.query
    const r = await query(`SELECT ul.*, u.name as uploaded_by_name, co.code as company_code FROM upload_logs ul JOIN users u ON u.id=ul.uploaded_by_id JOIN companies co ON co.id=ul.company_id ${companyId?'WHERE ul.company_id=$1':''} ORDER BY ul.created_at DESC LIMIT 50`, companyId?[companyId]:[])
    return res.status(200).json(r.rows)
  }

  if (req.method !== 'POST') return res.status(405).end()

  try {
    const { companyId, fileData, fileName } = req.body
    if (!companyId || !fileData) return res.status(400).json({ error: 'Company and file required' })

    const co = await query('SELECT * FROM companies WHERE id=$1', [companyId])
    if (!co.rows[0]) return res.status(404).json({ error: 'Company not found' })

    const XLSX = require('xlsx')
    const buffer = Buffer.from(fileData, 'base64')
    const wb = XLSX.read(buffer, { type: 'buffer', cellDates: true })
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { raw: false })

    const log = await query('INSERT INTO upload_logs (uploaded_by_id,company_id,file_name,upload_type,status) VALUES ($1,$2,$3,$4,$5) RETURNING id', [user.id, companyId, fileName||'upload.xlsx', 'OUTSTANDING', 'PROCESSING'])
    const logId = log.rows[0].id

    let newR=0, updR=0, recCount=0
    const recoveries=[]
    const today = new Date().toISOString().split('T')[0]
    const yest = new Date(); yest.setDate(yest.getDate()-1); const yesterdayStr = yest.toISOString().split('T')[0]

    for (const row of rows) {
      const invNo = String(row['Invoice No']||row['Invoice Number']||row['INV NO']||'').trim()
      const custName = String(row['Customer Name']||row['Party Name']||row['Customer']||'').trim()
      const outstanding = parseFloat(String(row['Outstanding Amount']||row['Outstanding']||row['OS Amount']||'0').replace(/,/g,''))
      const invAmt = parseFloat(String(row['Invoice Amount']||row['Amount']||row['Inv Amount']||outstanding).replace(/,/g,''))
      const gst = String(row['GST No']||row['GSTIN']||'').trim()
      const invDate = parseDate(row['Invoice Date']||row['Inv Date']||row['Date'])
      const dueDate = parseDate(row['Due Date']||row['Payment Due Date'])
      if (!invNo||!custName||isNaN(outstanding)) continue

      let custR = await query('SELECT id FROM customers WHERE name=$1 AND company_id=$2',[custName,companyId])
      let custId = custR.rows[0]?.id
      if (!custId) { const nc=await query('INSERT INTO customers (name,gst,company_id) VALUES ($1,$2,$3) RETURNING id',[custName,gst||null,companyId]); custId=nc.rows[0].id }

      let invR = await query('SELECT id FROM invoices WHERE invoice_number=$1 AND company_id=$2',[invNo,companyId])
      let invId = invR.rows[0]?.id
      if (invId) { await query('UPDATE invoices SET invoice_amount=$1,due_date=$2 WHERE id=$3',[invAmt,dueDate,invId]); updR++ }
      else { const ni=await query('INSERT INTO invoices (invoice_number,invoice_date,due_date,invoice_amount,company_id,customer_id) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id',[invNo,invDate,dueDate,invAmt,companyId,custId]); invId=ni.rows[0].id; newR++ }

      const prev = await query('SELECT outstanding_amount FROM daily_snapshots WHERE invoice_id=$1 AND snapshot_date=$2',[invId,yesterdayStr])
      if (prev.rows[0]) {
        const prevAmt=parseFloat(prev.rows[0].outstanding_amount)
        if (outstanding<prevAmt) { const amt=prevAmt-outstanding; await query('INSERT INTO recoveries (invoice_id,recovery_date,amount_received,is_auto_detected,notes) VALUES ($1,$2,$3,true,$4)',[invId,today,amt,`Auto: ${prevAmt}→${outstanding}`]); recoveries.push({invoiceNumber:invNo,recoveryAmount:amt}); recCount++ }
      }
      await query('INSERT INTO daily_snapshots (invoice_id,snapshot_date,outstanding_amount) VALUES ($1,$2,$3) ON CONFLICT (invoice_id,snapshot_date) DO UPDATE SET outstanding_amount=$3',[invId,today,outstanding])
    }

    await query('UPDATE upload_logs SET total_records=$1,new_records=$2,updated_records=$3,status=$4 WHERE id=$5',[rows.length,newR,updR,'SUCCESS',logId])
    return res.status(200).json({ success:true, totalRecords:rows.length, newRecords:newR, updatedRecords:updR, recoveriesDetected:recCount, recoveries })
  } catch(e) { console.error(e); return res.status(500).json({ error: e.message }) }
}
