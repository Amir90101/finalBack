import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getProducts } from '../api/products'
import { getInventory } from '../api/inventory'
import { getSales } from '../api/sales'
import { getTransfers } from '../api/transfers'
import { useAuth } from '../contexts/AuthContext'

export default function DashboardPage() {
  const { user } = useAuth()
  const [stats, setStats] = useState({ products: 0, lowStock: 0, sales: 0, transfers: 0 })
  const [recentSales, setRecentSales] = useState([])
  const [recentTransfers, setRecentTransfers] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.allSettled([
      getProducts({ pageSize: 100 }),
      getInventory({ pageSize: 100 }),
      getSales(),
      getTransfers({ pageSize: 5 }),
    ]).then(([products, inventory, sales, transfers]) => {
      const productData = products.value?.data?.data ?? []
      const inventoryData = inventory.value?.data?.data ?? []
      const salesData = Array.isArray(sales.value?.data?.data) ? sales.value.data.data : []
      const transferData = transfers.value?.data?.data ?? []

      const lowStock = inventoryData.filter((i) => {
        const rp = i.product?.reorderPoint ?? 0
        return i.quantity <= rp && rp > 0
      }).length

      setStats({
        products: products.value?.data?.pagination?.total ?? productData.length,
        lowStock,
        sales: salesData.length,
        transfers: transfers.value?.data?.pagination?.total ?? 0,
      })
      setRecentSales(salesData.slice(0, 5))
      setRecentTransfers(transferData.slice(0, 5))
    }).finally(() => setLoading(false))
  }, [])

  const statCards = [
    { icon: '📦', label: 'Total Products', value: stats.products, color: '#4f46e5' },
    { icon: '⚠️', label: 'Low Stock Items', value: stats.lowStock, color: '#ef4444' },
    { icon: '💰', label: 'Sales Records', value: stats.sales, color: '#22c55e' },
    { icon: '🔄', label: 'Transfers', value: stats.transfers, color: '#f59e0b' },
  ]

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Good day, {user?.firstName}! 👋</h2>
          <p className="text-muted" style={{ marginTop: 4, fontSize: 13 }}>Here's what's happening in your stores today.</p>
        </div>
        <Link to="/inventory" className="btn btn-primary">View Inventory</Link>
      </div>

      <div className="stats-grid">
        {statCards.map((s) => (
          <div key={s.label} className="stat-card">
            <div className="stat-card-inner">
              <div>
                {loading
                  ? <div className="skeleton" style={{ width: 60, height: 32, borderRadius: 6 }} />
                  : <div className="stat-value" style={{ color: s.color }}>{s.value}</div>}
                <div className="stat-label">{s.label}</div>
              </div>
              <div className="stat-icon">{s.icon}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="dashboard-grid">
        <div className="card">
          <div className="card-header">
            <h3>Recent Sales</h3>
            <Link to="/sales" className="btn btn-ghost btn-sm">View all →</Link>
          </div>
          <div className="card-body" style={{ padding: 0 }}>
            {loading ? (
              <div style={{ padding: 20 }}>
                {[1,2,3].map(i => <div key={i} className="skeleton" style={{ height: 36, marginBottom: 8 }} />)}
              </div>
            ) : recentSales.length === 0 ? (
              <div className="empty-state" style={{ padding: '32px 20px' }}>
                <div className="empty-state-icon">💰</div>
                <p>No sales yet. <Link to="/sales">Record a sale</Link></p>
              </div>
            ) : (
              <ul className="recent-list" style={{ padding: '0 20px' }}>
                {recentSales.map((s) => (
                  <li key={s.id} className="recent-item">
                    <div>
                      <div className="recent-item-name">{s.product?.name ?? s.productId}</div>
                      <div className="recent-item-meta">{s.location?.name ?? s.locationId}</div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <span className="badge badge-green">×{s.quantity}</span>
                      <div className="recent-item-meta">{new Date(s.soldAt ?? s.createdAt).toLocaleDateString()}</div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h3>Recent Transfers</h3>
            <Link to="/transfers" className="btn btn-ghost btn-sm">View all →</Link>
          </div>
          <div className="card-body" style={{ padding: 0 }}>
            {loading ? (
              <div style={{ padding: 20 }}>
                {[1,2,3].map(i => <div key={i} className="skeleton" style={{ height: 36, marginBottom: 8 }} />)}
              </div>
            ) : recentTransfers.length === 0 ? (
              <div className="empty-state" style={{ padding: '32px 20px' }}>
                <div className="empty-state-icon">🔄</div>
                <p>No transfers yet. <Link to="/transfers">Create one</Link></p>
              </div>
            ) : (
              <ul className="recent-list" style={{ padding: '0 20px' }}>
                {recentTransfers.map((t) => (
                  <li key={t.id} className="recent-item">
                    <div>
                      <div className="recent-item-name">
                        {t.from?.name ?? '?'} → {t.to?.name ?? '?'}
                      </div>
                      <div className="recent-item-meta">{new Date(t.createdAt).toLocaleDateString()}</div>
                    </div>
                    <span className={`badge badge-${t.status === 'COMPLETED' ? 'green' : t.status === 'CANCELLED' ? 'red' : 'yellow'}`}>
                      {t.status}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
