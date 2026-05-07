import { useRouter } from 'next/router'

const NAV = [
  { href: '/dashboard', label: 'Dashboard' },
  { href: '/customers', label: 'Customers' },
  { href: '/aging', label: 'Aging Report' },
  { href: '/import', label: 'Import Center' },
  { href: '/followups', label: 'Follow-ups' },
]

export default function Sidebar({ user }) {
  const router = useRouter()

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' })
    router.push('/')
  }

  return (
    <div className="sidebar">
      <div className="sidebar-logo">
        <h2>Collections ERP</h2>
        <p>Multi-company</p>
      </div>
      <nav className="sidebar-nav">
        {NAV.map(item => (
          <button
            key={item.href}
            className={`nav-link ${router.pathname === item.href ? 'active' : ''}`}
            onClick={() => router.push(item.href)}
          >
            {item.label}
          </button>
        ))}
      </nav>
      <div className="sidebar-user">
        <div className="user-info">
          <p>{user?.name || 'User'}</p>
          <span>{user?.role || ''}</span>
        </div>
        <button className="nav-link" style={{color:'#ef4444',width:'100%'}} onClick={logout}>
          Sign out
        </button>
      </div>
    </div>
  )
}
