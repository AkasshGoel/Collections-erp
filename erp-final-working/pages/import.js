import { useState, useEffect } from 'react'
import { useRouter } from 'next/router'
import Sidebar from '../components/Sidebar'
export default function ImportCenter() {
  const router=useRouter()
  const [user,setUser]=useState(null)
  const [company,setCompany]=useState('')
  const [file,setFile]=useState(null)
  const [uploading,setUploading]=useState(false)
  const [result,setResult]=useState(null)
  const [logs,setLogs]=useState([])
  useEffect(()=>{fetch('/api/auth/me').then(r=>r.ok?r.json():null).then(u=>{if(!u)router.push('/');else setUser(u)})},[])
  async function upload() {
    if(!file||!company)return alert('Select company and file')
    setUploading(true);setResult(null)
    const reader=new FileReader()
    reader.onload=async(e)=>{
      const base64=e.target.result.split(',')[1]
      try{
        const res=await fetch('/api/import',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({companyId:company,fileData:base64,fileName:file.name})})
        setResult(await res.json())
      }catch{setResult({error:'Upload failed'})}
      setUploading(false)
    }
    reader.readAsDataURL(file)
  }
  async function loadLogs(){
    const r=await fetch(company?`/api/import?companyId=${company}`:'/api/import')
    setLogs(await r.json())
  }
  return (
    <div><Sidebar user={user}/>
      <div className="main"><div className="page" style={{maxWidth:720}}>
        <div className="page-header"><h1>Import Center</h1><p>Upload Excel files to sync outstanding data</p></div>
        <div className="card">
          <div className="form-group"><label>Company</label>
            <select className="input" value={company} onChange={e=>setCompany(e.target.value)}>
              <option value="">Select company</option>
              <option value="company-sepl-001">SEPL</option>
              <option value="company-se-001">SE</option>
            </select>
          </div>
          <div className="dropzone" onClick={()=>document.getElementById('fi').click()}
            onDrop={e=>{e.preventDefault();setFile(e.dataTransfer.files[0])}}
            onDragOver={e=>e.preventDefault()}>
            <input id="fi" type="file" accept=".xlsx,.xls" style={{display:'none'}} onChange={e=>setFile(e.target.files[0])}/>
            {file?<p style={{color:'#2563eb',fontWeight:500}}>{file.name}</p>:<><p>Drag & drop Excel file here</p><p style={{fontSize:11,color:'#94a3b8',marginTop:4}}>or click to browse · .xlsx or .xls</p></>}
          </div>
          <div style={{display:'flex',gap:12,marginTop:16}}>
            <button className="btn btn-primary" style={{flex:1}} onClick={upload} disabled={uploading||!file||!company}>{uploading?'Processing…':'Upload & Process'}</button>
            <button className="btn btn-secondary" onClick={loadLogs}>View logs</button>
          </div>
        </div>
        {result&&(
          <div className={result.success?'success-box':'error-box'}>
            {result.success?<><p style={{fontWeight:600,marginBottom:8}}>Upload successful</p><p>Total: {result.totalRecords} · New: {result.newRecords} · Updated: {result.updatedRecords} · Recoveries: {result.recoveriesDetected}</p></>:<p>{result.error}</p>}
          </div>
        )}
        {logs.length>0&&<div className="card"><h2>Upload history</h2>
          <table><thead><tr><th>File</th><th>Company</th><th style={{textAlign:'right'}}>Records</th><th>Status</th><th>Date</th></tr></thead>
            <tbody>{logs.map((l,i)=><tr key={i}><td style={{fontWeight:500}}>{l.file_name}</td><td>{l.company_code}</td><td style={{textAlign:'right'}}>{l.total_records}</td><td><span className={`badge badge-${l.status==='SUCCESS'?'green':'red'}`}>{l.status}</span></td><td style={{color:'#94a3b8',fontSize:11}}>{new Date(l.created_at).toLocaleString('en-IN')}</td></tr>)}</tbody>
          </table>
        </div>}
      </div></div>
    </div>
  )
}
