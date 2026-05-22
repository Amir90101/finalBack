import { Outlet, useLocation } from 'react-router-dom'
import Sidebar from './Sidebar'

const TITLES = {
  '/dashboard': 'Dashboard',
  '/products': 'Products',
  '/inventory': 'Stock Levels',
  '/transfers': 'Stock Transfers',
  '/sales': 'Sales Records',
  '/suppliers': 'Suppliers',
  '/locations': 'Locations',
  '/users': 'User Management',
  '/shop': 'Shop',
}

export default function Layout() {
  const { pathname } = useLocation()
  const title = TITLES[pathname] ?? 'LeanStock'

  return (
    <div className="layout">
      <Sidebar />
      <div className="main-area">
        <header className="navbar">
          <span className="navbar-title">{title}</span>
          <span className="navbar-badge">LeanStock</span>
        </header>
        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
