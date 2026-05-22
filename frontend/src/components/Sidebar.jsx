import { NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { logout } from '../api/auth'

const ADMIN_NAV = [
  { section: 'Overview', links: [{ to: '/dashboard', icon: '📊', label: 'Dashboard' }] },
  {
    section: 'Inventory',
    links: [
      { to: '/products', icon: '📦', label: 'Products' },
      { to: '/inventory', icon: '🏪', label: 'Stock Levels' },
      { to: '/transfers', icon: '🔄', label: 'Transfers' },
    ],
  },
  {
    section: 'Operations',
    links: [
      { to: '/sales', icon: '💰', label: 'Sales' },
      { to: '/suppliers', icon: '🚚', label: 'Suppliers' },
      { to: '/locations', icon: '📍', label: 'Locations' },
    ],
  },
  { section: 'Admin', links: [{ to: '/users', icon: '👥', label: 'Users' }] },
]

const USER_NAV = [
  { section: 'Shop', links: [{ to: '/shop', icon: '🛒', label: 'Shop' }] },
]

export default function Sidebar() {
  const { user, signOut, isAdmin } = useAuth()
  const navigate = useNavigate()

  const isRegularUser = user?.role === 'USER'
  const NAV = isRegularUser ? USER_NAV : ADMIN_NAV

  const handleLogout = async () => {
    const rt = localStorage.getItem('refreshToken')
    try { await logout(rt) } catch { /* ignore */ }
    signOut()
    navigate('/login')
  }

  const initials = `${user?.firstName?.[0] ?? ''}${user?.lastName?.[0] ?? ''}`.toUpperCase() || 'U'

  return (
    <aside className="sidebar">
      <div className="sidebar-logo">
        <h1>📦 LeanStock</h1>
        <span>Smart Inventory</span>
      </div>

      <nav className="sidebar-nav">
        {NAV.map(({ section, links }) => {
          const visibleLinks = section === 'Admin' ? (isAdmin ? links : []) : links
          if (!visibleLinks.length) return null
          return (
            <div key={section} className="nav-section">
              <div className="nav-section-label">{section}</div>
              {visibleLinks.map(({ to, icon, label }) => (
                <NavLink
                  key={to}
                  to={to}
                  className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
                >
                  <span className="nav-icon">{icon}</span>
                  {label}
                </NavLink>
              ))}
            </div>
          )
        })}
      </nav>

      <div className="sidebar-footer">
        <div className="sidebar-user">
          <div className="sidebar-avatar">{initials}</div>
          <div className="sidebar-user-info">
            <div className="sidebar-user-name">{user?.firstName} {user?.lastName}</div>
            <div className="sidebar-user-role">{user?.role}</div>
          </div>
          <button className="logout-btn" onClick={handleLogout} title="Logout">↩</button>
        </div>
      </div>
    </aside>
  )
}
