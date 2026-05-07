import { useEffect, useState } from 'react'
import { useRouter } from 'next/router'
import Sidebar from '../components/Sidebar'

export default function Customers() {
  const router = useRouter()
  const [user, setUser] = useState(null)
  const [customers, setCustomers] = useState([])
  const [search, setSearch] = useState('')
  const [company, setCompany] = useState('')

  useEffect(() => {
    fetch('/api/auth/me').then(r=>r.ok?r.json():null).then(u=>{if(!u)router.push('/');else setUser(u)})
  }, [])

  useEffect(() => {
    let url = '/api/customers?'
    if (company) url += `companyId=${company}&`
    if (search) url += `search=${encodeURIComponent(search)}`
    fetch(url).then(r=>r.json()).then(d=>setCustomers(d.customers||[])).catch(()=>setCustomers([]))
  }, [company, search])

  return (
    <div>
      <Sidebar user={user} />
      <div className="main">
        <div className="page">
          <div className="page-header"><h1>Customers</h1><p>All customers across companies</p></div>
          <div className="card">
            <div style={{display:'flex',gap:12,marginBottom:16}}>
              <select className="input" style={{width:180}} value={company} onChange={e=>setCompany(e.target.value)}>
                <option value="">All Companies</option>
                <option value="company-sepl-001">SEPL</option>
                <option value="company-se-001">SE</option>
              </select>
              <input className="input" placeholder="Search by name or GST…" value={search} onChange={e=>setSearch(e.target.value)}/>
            </div>
            <table>
              <thead><tr><th>Customer Name</th><th>Company</th><th>GST</th><th>Contact</th><th>Credit Days</th><th style={{textAlign:'right'}}>Invoices</th></tr></thead>
              <tbody>
                {customers.length === 0 && <tr><td colSpan={6} style={{textAlign:'center',color:'#94a3b8',padding:32}}>No customers found. Upload an Excel file to import customers.</td></tr>}
                {customers.map((c,i)=>(
                  <tr key={i}>
                    <td style={{fontWeight:500}}>{c.name}</td>
                    <td><span className="badge badge-blue">{c.company_code}</span></td>
                    <td style={{color:'#64748b',fontSize:12}}>{c.gst||'—'}</td>
                    <td style={{color:'#64748b'}}>{c.contact_person||'—'}</td>
                    <td>{c.credit_days} days</td>
                    <td style={{textAlign:'right'}}>{c.invoice_count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}
