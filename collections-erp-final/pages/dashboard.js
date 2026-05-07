import { useEffect, useState } from 'react'
import { useRouter } from 'next/router'
import Sidebar from '../components/Sidebar'
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'

const COLORS = ['#2563eb','#f59e0b','#ef4444','#8b5cf6','#10b981','#f97316','#6366f1']

function fmt(n) {
  if (!n) return '₹0'
  if (n >= 10000000) return `₹${(n/10000000).toFixed(2)} Cr`
  if (n >= 100000) return `₹${(n/100000).toFixed(2)} L`
  return `₹${Number(n).toLocaleString('en-IN')}`
}

export default function Dashboard() {
  const router = useRouter()
  const [data, setData] = useState(null)
  const [company, setCompany] = useState('')
  const [user, setUser] = useState(null)

  useEffect(() => {
    fetch('/api/auth/me').then(r => r.ok ? r.json() : null).then(u => {
      if (!u) router.push('/')
      else setUser(u)
    })
  }, [])

  useEffect(() => {
    const url = company ? `/api/dashboard?companyId=${company}` : '/api/dashboard'
    fetch(url).then(r => r.json()).then(setData).catch(console.error)
  }, [company])

  const kpis = [
    { label: 'Total Outstanding', value: data?.totalOutstanding, cls: 'kpi-blue' },
    { label: 'Due Outstanding', value: data?.dueOutstanding, cls: 'kpi-red' },
    { label: 'Not Due', value: data?.notDue, cls: 'kpi-green' },
    { label: 'Collection This Month', value: data?.collectionThisMonth, cls: 'kpi-purple' },
    { label: 'Advances Received', value: data?.advancesReceived, cls: 'kpi-amber' },
    { label: 'Old Recovery', value: 0, cls: 'kpi-gray' },
  ]

  return (
    <div>
      <Sidebar user={user} />
      <div className="main">
        <div className="page">
          <div className="page-header" style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start'}}>
            <div><h1>Dashboard</h1><p>Live receivables overview</p></div>
            <select className="input" style={{width:180}} value={company} onChange={e => setCompany(e.target.value)}>
              <option value="">All Companies</option>
              <option value="company-sepl-001">SEPL</option>
              <option value="company-se-001">SE</option>
            </select>
          </div>

          <div className="kpi-grid">
            {kpis.map(k => (
              <div key={k.label} className="kpi-card">
                <div className="kpi-label">{k.label}</div>
                <div className={`kpi-value ${k.cls}`}>{data ? fmt(k.value) : '—'}</div>
              </div>
            ))}
          </div>

          <div className="charts-row">
            <div className="card">
              <h2>Aging distribution</h2>
              {data && <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie data={data.agingBuckets.filter(b=>b.amount>0)} dataKey="amount" nameKey="label" cx="50%" cy="50%" outerRadius={80} label={({label,percent})=>`${(percent*100).toFixed(0)}%`} labelLine={false}>
                    {data.agingBuckets.map((_,i)=><Cell key={i} fill={COLORS[i%COLORS.length]}/>)}
                  </Pie>
                  <Tooltip formatter={v=>fmt(v)}/>
                </PieChart>
              </ResponsiveContainer>}
            </div>
            <div className="card">
              <h2>Collection trend (6 months)</h2>
              {data && <ResponsiveContainer width="100%" height={220}>
                <BarChart data={data.collectionTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9"/>
                  <XAxis dataKey="month" tick={{fontSize:12}}/>
                  <YAxis tickFormatter={v=>`₹${(v/100000).toFixed(0)}L`} tick={{fontSize:12}}/>
                  <Tooltip formatter={v=>fmt(v)}/>
                  <Bar dataKey="amount" fill="#2563eb" radius={[4,4,0,0]}/>
                </BarChart>
              </ResponsiveContainer>}
            </div>
          </div>

          <div className="card">
            <h2>Aging bucket detail</h2>
            <table>
              <thead><tr><th>Bucket</th><th style={{textAlign:'right'}}>Invoices</th><th style={{textAlign:'right'}}>Amount</th><th style={{textAlign:'right'}}>% of total</th></tr></thead>
              <tbody>
                {data?.agingBuckets.map((b,i)=>(
                  <tr key={i}>
                    <td style={{fontWeight:500}}>{b.label}</td>
                    <td style={{textAlign:'right',color:'#64748b'}}>{b.count}</td>
                    <td style={{textAlign:'right',fontWeight:500}}>{fmt(b.amount)}</td>
                    <td style={{textAlign:'right',color:'#94a3b8'}}>{data.totalOutstanding>0?`${((b.amount/data.totalOutstanding)*100).toFixed(1)}%`:'0%'}</td>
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
