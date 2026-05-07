import { useState, useEffect } from 'react'
import { useRouter } from 'next/router'
import Sidebar from '../components/Sidebar'

export default function ImportCenter() {
  const router = useRouter()
  const [user, setUser] = useState(null)
  const [company, setCompany] = useState('')
  const [file, setFile] = useState(null)
  const [drag, setDrag] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [result, setResult] = useState(null)
  const [logs, setLogs] = useState([])

  useEffect(() => {
    fetch('/api/auth/me').then(r => r.ok ? r.json() : null).then(u => {
      if (!u) router.push('/'); else setUser(u)
    })
  }, [])

  async function upload() {
    if (!file || !company) return alert('Please select a company and file')
    setUploading(true); setResult(null)
    const form = new FormData()
    form.append('file', file)
    form.append('companyId', company)
    try {
      const res = await fetch('/api/import', { method: 'POST', body: form })
      setResult(await res.json())
    } catch { setResult({ error: 'Upload failed' }) }
    setUploading(false)
  }

  async function loadLogs() {
    const url = company ? `/api/import?companyId=${company}` : '/api/import'
    const r = await fetch(url)
    setLogs(await r.json())
  }

  return (
    <div>
      <Sidebar user={user} />
      <div className="main">
        <div className="page" style={{maxWidth:720}}>
          <div className="page-header"><h1>Import Center</h1><p>Upload Excel files to sync outstanding data</p></div>

          <div className="card">
            <div className="select-row">
              <div style={{flex:1}}>
                <div className="form-group" style={{marginBottom:0}}>
                  <label>Company</label>
                  <select className="input" value={company} onChange={e=>setCompany(e.target.value)}>
                    <option value="">Select company</option>
                    <option value="company-sepl-001">SEPL</option>
                    <option value="company-se-001">SE</option>
                  </select>
                </div>
              </div>
            </div>

            <div style={{marginTop:16}}>
              <div
                className={`dropzone ${drag?'drag':''}`}
                onDrop={e=>{e.preventDefault();setDrag(false);const f=e.dataTransfer.files[0];if(f)setFile(f)}}
                onDragOver={e=>{e.preventDefault();setDrag(true)}}
                onDragLeave={()=>setDrag(false)}
                onClick={()=>document.getElementById('fi').click()}
              >
                <input id="fi" type="file" accept=".xlsx,.xls" style={{display:'none'}} onChange={e=>setFile(e.target.files[0])}/>
                {file
                  ? <p className="file-name">{file.name}</p>
                  : <><p>Drag & drop your Excel file here</p><p style={{fontSize:11,marginTop:4,color:'#94a3b8'}}>or click to browse · .xlsx or .xls</p></>
                }
              </div>
            </div>

            <div style={{display:'flex',gap:12,marginTop:16}}>
              <button className="btn btn-primary" style={{flex:1}} onClick={upload} disabled={uploading||!file||!company}>
                {uploading?'Processing…':'Upload & Process'}
              </button>
              <button className="btn btn-secondary" onClick={loadLogs}>View logs</button>
            </div>
          </div>

          {result && (
            <div className={result.success ? 'success-box' : 'error-box'}>
              {result.success ? (
                <>
                  <p style={{fontWeight:600,marginBottom:8}}>Upload successful</p>
                  <p>Total rows: {result.totalRecords} · New: {result.newRecords} · Updated: {result.updatedRecords} · Recoveries: {result.recoveriesDetected}</p>
                  {result.recoveries?.length > 0 && (
                    <div style={{marginTop:8}}>
                      {result.recoveries.map((r,i)=>(
                        <p key={i} style={{marginTop:4}}>{r.invoiceNumber} — ₹{r.recoveryAmount?.toLocaleString('en-IN')} recovered</p>
                      ))}
                    </div>
                  )}
                </>
              ) : <p>{result.error}</p>}
            </div>
          )}

          {logs.length > 0 && (
            <div className="card">
              <h2>Upload history</h2>
              <table>
                <thead><tr><th>File</th><th>Company</th><th style={{textAlign:'right'}}>Records</th><th>Status</th><th>Date</th></tr></thead>
                <tbody>
                  {logs.map((l,i)=>(
                    <tr key={i}>
                      <td style={{fontWeight:500,maxWidth:180,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{l.file_name}</td>
                      <td>{l.company_code}</td>
                      <td style={{textAlign:'right'}}>{l.total_records}</td>
                      <td><span className={`badge badge-${l.status==='SUCCESS'?'green':'red'}`}>{l.status}</span></td>
                      <td style={{color:'#94a3b8',fontSize:11}}>{new Date(l.created_at).toLocaleString('en-IN')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
