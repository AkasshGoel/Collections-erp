import { useEffect, useState } from 'react'
import { useRouter } from 'next/router'
import Sidebar from '../components/Sidebar'
export default function Followups() {
  const router=useRouter()
  const [user,setUser]=useState(null)
  useEffect(()=>{fetch('/api/auth/me').then(r=>r.ok?r.json():null).then(u=>{if(!u)router.push('/');else setUser(u)})},[])
  return (
    <div><Sidebar user={user}/>
      <div className="main"><div className="page">
        <div className="page-header"><h1>Follow-ups</h1><p>Customer follow-up tracking</p></div>
        <div className="card" style={{textAlign:'center',padding:48}}><p style={{color:'#94a3b8'}}>Follow-ups module coming soon. Upload data via Import Center first.</p></div>
      </div></div>
    </div>
  )
}
