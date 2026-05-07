import { useEffect, useState } from 'react'
import { useRouter } from 'next/router'
import Sidebar from '../components/Sidebar'

function fmt(n) {
  if (!n) return '₹0'
  if (n >= 10000000) return `₹${(n/10000000).toFixed(2)} Cr`
  if (n >= 100000) return `₹${(n/100000).toFixed(2)} L`
  return `₹${Number(n).toLocaleString('en-IN')}`
}

export default function Aging() {
  const router = useRouter()
  const [user, setUser] = useState(null)
  const [data, setData] = useState(null)
  const [company, setCompany] = useState('')

  useEffect(() => {
    fetch('/api/auth/me').then(r=>r.ok?r.json():null).then(u=>{if(!u)router.push('/');else setUser(u)})
  }, [])

  useEffect(() => {
    const url = company ? `/api/dashboard?companyId=${company}` : '/api/dashboard'
    fetch(url).then(r=>r.json()).then(setData).catch(console.error)
  }, [company])

  return (
    <div>
      <Sidebar user={user} />
      <div className="main">
        <div className="page">
          <div className="page-header" style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start'}}>
            <div><h1>Aging Report</h1><p>Outstanding by overdue days</p></div>
            <select className="input" style={{width:180}} value={company} onChange={e=>setCompany(e.target.value)}>
              <option value="">All Companies</option>
              <option value="company-sepl-001">SEPL</option>
              <option value="company-se-001">SE</option>
            </select>
          </div>

          <div className="kpi-grid" style={{gridTemplateColumns:'repeat(3,1fr)'}}>
            <div className="kpi-card"><div className="kpi-label">Total Outstanding</div><div className="kpi-value kpi-blue">{data?fmt(data.totalOutstanding):'—'}</div></div>
            <div className="kpi-card"><div className="kpi-label">Due (Overdue)</div><div className="kpi-value kpi-red">{data?fmt(data.dueOutstanding):'—'}</div></div>
            <div className="kpi-card"><div className="kpi-label">Not Due</div><div className="kpi-value kpi-green">{data?fmt(data.notDue):'—'}</div></div>
          </div>

          <div className="card">
            <h2>Aging bucket breakdown</h2>
            <table>
              <thead><tr><th>Bucket</th><th style={{textAlign:'right'}}>Invoice Count</th><th style={{textAlign:'right'}}>Amount</th><th style={{textAlign:'right'}}>% Share</th><th>Risk</th></tr></thead>
              <tbody>
                {data?.agingBuckets.map((b,i)=>(
                  <tr key={i}>
                    <td style={{fontWeight:500}}>{b.label}</td>
                    <td style={{textAlign:'right',color:'#64748b'}}>{b.count}</td>
                    <td style={{textAlign:'right',fontWeight:600}}>{fmt(b.amount)}</td>
                    <td style={{textAlign:'right',color:'#94a3b8'}}>{data.totalOutstanding>0?`${((b.amount/data.totalOutstanding)*100).toFixed(1)}%`:'0%'}</td>
                    <td>
                      <span className={`badge ${i<=1?'badge-green':i<=3?'badge-amber':'badge-red'}`}>
                        {i<=1?'Low':i<=3?'Medium':'High'}
                      </span>
                    </td>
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
