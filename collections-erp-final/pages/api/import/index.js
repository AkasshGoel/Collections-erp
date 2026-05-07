import formidable from 'formidable'
import fs from 'fs'
const XLSX = require('xlsx')
const { query } = require('../../../lib/db')
const { getUserFromRequest } = require('../../../lib/auth')

export const config = { api: { bodyParser: false } }

function parseDate(val) {
  if (!val) return new Date().toISOString().split('T')[0]
  if (val instanceof Date) return val.toISOString().split('T')[0]
  const s = String(val).trim()
  const dmy = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/)
  if (dmy) return `${dmy[3]}-${dmy[2].padStart(2,'0')}-${dmy[1].padStart(2,'0')}`
  const d = new Date(s)
  if (!isNaN(d.getTime())) return d.toISOString().split('T')[0]
  return new Date().toISOString().split('T')[0]
}

export default async function handler(req, res) {
  const user = getUserFromRequest(req)
  if (!user) return res.status(401).json({ error: 'Unauthorized' })
  if (user.role === 'VIEW_ONLY') return res.status(403).json({ error: 'No permission' })

  if (req.method === 'GET') {
    const { companyId } = req.query
    const params = companyId ? [companyId] : []
    const filter = companyId ? 'WHERE ul.company_id = $1' : ''
    const logs = await query(
      `SELECT ul.*, u.name as uploaded_by_name, co.code as company_code FROM upload_logs ul JOIN users u ON u.id = ul.uploaded_by_id JOIN companies co ON co.id = ul.company_id ${filter} ORDER BY ul.created_at DESC LIMIT 50`,
      params
    )
    return res.status(200).json(logs.rows)
  }

  if (req.method !== 'POST') return res.status(405).end()

  const form = formidable({ maxFileSize: 10 * 1024 * 1024 })

  form.parse(req, async (err, fields, files) => {
    if (err) return res.status(400).json({ error: 'File upload failed' })

    const companyId = Array.isArray(fields.companyId) ? fields.companyId[0] : fields.companyId
    const file = Array.isArray(files.file) ? files.file[0] : files.file

    if (!file || !companyId) return res.status(400).json({ error: 'File and company required' })

    const company = await query('SELECT * FROM companies WHERE id = $1', [companyId])
    if (!company.rows[0]) return res.status(404).json({ error: 'Company not found' })

    const log = await query(
      'INSERT INTO upload_logs (uploaded_by_id, company_id, file_name, upload_type, status) VALUES ($1,$2,$3,$4,$5) RETURNING id',
      [user.id, companyId, file.originalFilename, 'OUTSTANDING', 'PROCESSING']
    )
    const logId = log.rows[0].id

    try {
      const buffer = fs.readFileSync(file.filepath)
      const wb = XLSX.read(buffer, { type: 'buffer', cellDates: true })
      const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { raw: false })

      let newRecords = 0, updatedRecords = 0, recoveriesDetected = 0
      const todayStr = new Date().toISOString().split('T')[0]
      const yesterday = new Date(); yesterday.setDate(yesterday.getDate() - 1)
      const yesterdayStr = yesterday.toISOString().split('T')[0]
      const recoveries = []

      for (const row of rows) {
        const invNo = String(row['Invoice No'] || row['Invoice Number'] || row['INV NO'] || '').trim()
        const custName = String(row['Customer Name'] || row['Party Name'] || row['Customer'] || '').trim()
        const outstanding = parseFloat(String(row['Outstanding Amount'] || row['Outstanding'] || row['OS Amount'] || '0').replace(/,/g, ''))
        const invAmt = parseFloat(String(row['Invoice Amount'] || row['Amount'] || row['Inv Amount'] || outstanding).replace(/,/g, ''))
        const gst = String(row['GST No'] || row['GSTIN'] || '').trim()
        const invDate = parseDate(row['Invoice Date'] || row['Inv Date'] || row['Date'])
        const dueDate = parseDate(row['Due Date'] || row['Payment Due Date'])

        if (!invNo || !custName) continue

        let cust = await query('SELECT id FROM customers WHERE name = $1 AND company_id = $2', [custName, companyId])
        let custId
        if (cust.rows[0]) {
          custId = cust.rows[0].id
        } else {
          const nc = await query('INSERT INTO customers (name, gst, company_id) VALUES ($1,$2,$3) RETURNING id', [custName, gst || null, companyId])
          custId = nc.rows[0].id
        }

        let inv = await query('SELECT id FROM invoices WHERE invoice_number = $1 AND company_id = $2', [invNo, companyId])
        let invId
        if (inv.rows[0]) {
          invId = inv.rows[0].id
          await query('UPDATE invoices SET invoice_amount=$1, due_date=$2 WHERE id=$3', [invAmt, dueDate, invId])
          updatedRecords++
        } else {
          const ni = await query('INSERT INTO invoices (invoice_number, invoice_date, due_date, invoice_amount, company_id, customer_id) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id', [invNo, invDate, dueDate, invAmt, companyId, custId])
          invId = ni.rows[0].id
          newRecords++
        }

        const prev = await query('SELECT outstanding_amount FROM daily_snapshots WHERE invoice_id=$1 AND snapshot_date=$2', [invId, yesterdayStr])
        if (prev.rows[0]) {
          const prevAmt = parseFloat(prev.rows[0].outstanding_amount)
          if (outstanding < prevAmt) {
            const recoveryAmt = prevAmt - outstanding
            await query('INSERT INTO recoveries (invoice_id, recovery_date, amount_received, is_auto_detected, notes) VALUES ($1,$2,$3,true,$4)', [invId, todayStr, recoveryAmt, `Auto: ${prevAmt} → ${outstanding}`])
            recoveries.push({ invoiceNumber: invNo, recoveryAmount: recoveryAmt })
            recoveriesDetected++
          }
        }

        await query('INSERT INTO daily_snapshots (invoice_id, snapshot_date, outstanding_amount) VALUES ($1,$2,$3) ON CONFLICT (invoice_id, snapshot_date) DO UPDATE SET outstanding_amount=$3', [invId, todayStr, outstanding])
      }

      await query('UPDATE upload_logs SET total_records=$1, new_records=$2, updated_records=$3, status=$4 WHERE id=$5', [rows.length, newRecords, updatedRecords, 'SUCCESS', logId])

      return res.status(200).json({ success: true, totalRecords: rows.length, newRecords, updatedRecords, recoveriesDetected, recoveries })
    } catch (e) {
      await query('UPDATE upload_logs SET status=$1, error_message=$2 WHERE id=$3', ['FAILED', e.message, logId])
      return res.status(500).json({ error: 'Processing failed: ' + e.message })
    }
  })
}
