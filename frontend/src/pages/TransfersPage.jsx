import { useEffect, useState, useCallback } from 'react'
import { getTransfers, createTransfer, completeTransfer, cancelTransfer } from '../api/transfers'
import { getProducts } from '../api/products'
import { getLocations } from '../api/locations'
import { useAuth } from '../contexts/AuthContext'
import Modal from '../components/Modal'

export default function TransfersPage() {
  const { isManager } = useAuth()
  const [transfers, setTransfers] = useState([])
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 })
  const [products, setProducts] = useState([])
  const [locations, setLocations] = useState([])
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [statusFilter, setStatusFilter] = useState('')
  const [modal, setModal] = useState(false)
  const [items, setItems] = useState([{ productId: '', quantity: '' }])
  const [form, setForm] = useState({ fromLocationId: '', toLocationId: '' })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const params = { page, pageSize: 20 }
      if (statusFilter) params.status = statusFilter
      const { data } = await getTransfers(params)
      setTransfers(data.data ?? [])
      setPagination(data.pagination ?? { total: 0, totalPages: 1 })
    } catch { setTransfers([]) } finally { setLoading(false) }
  }, [page, statusFilter])

  useEffect(() => { load() }, [load])
  useEffect(() => {
    getProducts({ pageSize: 200 }).then(({ data }) => setProducts(data.data ?? [])).catch(() => {})
    getLocations({ pageSize: 100 }).then(({ data }) => setLocations(data.data ?? [])).catch(() => {})
  }, [])

  const handle = (e) => setForm({ ...form, [e.target.name]: e.target.value })
  const handleItem = (i, e) => setItems(items.map((it, idx) => idx === i ? { ...it, [e.target.name]: e.target.value } : it))
  const addItem = () => setItems([...items, { productId: '', quantity: '' }])
  const removeItem = (i) => setItems(items.filter((_, idx) => idx !== i))

  const save = async (e) => {
    e.preventDefault(); setSaving(true); setError('')
    try {
      // Backend expects fromId / toId (not fromLocationId / toLocationId)
      await createTransfer({
        fromId: form.fromLocationId,
        toId: form.toLocationId,
        items: items.map((it) => ({ productId: it.productId, quantity: parseInt(it.quantity) })),
      })
      setModal(false); load()
    } catch (err) { setError(err.response?.data?.error?.message || err.response?.data?.message || 'Failed.') } finally { setSaving(false) }
  }

  const action = async (id, fn) => {
    try { await fn(id); load() } catch (err) { alert(err.response?.data?.error?.message || err.response?.data?.message || 'Action failed') }
  }

  const statusBadge = (s) => {
    const map = { PENDING: 'badge-yellow', COMPLETED: 'badge-green', CANCELLED: 'badge-red' }
    return map[s] ?? 'badge-gray'
  }

  return (
    <div>
      <div className="page-header">
        <h2>Stock Transfers <span className="badge badge-gray">{pagination.total}</span></h2>
        {isManager && <button className="btn btn-primary" onClick={() => { setForm({ fromLocationId: '', toLocationId: '' }); setItems([{ productId: '', quantity: '' }]); setError(''); setModal(true) }}>+ New Transfer</button>}
      </div>

      <div className="card">
        <div className="card-body" style={{ paddingBottom: 0 }}>
          <div className="toolbar">
            <select className="filter-select" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1) }}>
              <option value="">All Statuses</option>
              <option value="PENDING">Pending</option>
              <option value="COMPLETED">Completed</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </div>
        </div>
        <div className="table-wrapper">
          <table>
            <thead><tr><th>Date</th><th>From</th><th>To</th><th>Items</th><th>Status</th>{isManager && <th>Actions</th>}</tr></thead>
            <tbody>
              {loading ? (
                Array(4).fill(0).map((_, i) => <tr key={i}>{Array(isManager ? 6 : 5).fill(0).map((_, j) => <td key={j}><div className="skeleton" style={{ height: 18, width: '80%' }} /></td>)}</tr>)
              ) : transfers.length === 0 ? (
                <tr><td colSpan={isManager ? 6 : 5}><div className="empty-state"><div className="empty-state-icon">🔄</div><h3>No transfers</h3><p>Create an inter-location stock transfer.</p></div></td></tr>
              ) : transfers.map((t) => (
                <tr key={t.id}>
                  <td>{new Date(t.createdAt).toLocaleDateString()}</td>
                  <td className="fw-600">📍 {t.from?.name ?? '—'}</td>
                  <td className="fw-600">📍 {t.to?.name ?? '—'}</td>
                  <td><span className="badge badge-blue">{t.items?.length ?? '—'} items</span></td>
                  <td><span className={`badge ${statusBadge(t.status)}`}>{t.status}</span></td>
                  {isManager && (
                    <td>
                      {t.status === 'PENDING' && (
                        <div className="flex gap-8">
                          <button className="btn btn-success btn-sm" onClick={() => action(t.id, completeTransfer)}>Complete</button>
                          <button className="btn btn-danger btn-sm" onClick={() => action(t.id, cancelTransfer)}>Cancel</button>
                        </div>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {pagination.totalPages > 1 && (
          <div className="pagination">
            <span className="pagination-info">Page {page} of {pagination.totalPages}</span>
            <button className="page-btn" onClick={() => setPage((p) => p - 1)} disabled={page === 1}>‹</button>
            <button className="page-btn active">{page}</button>
            <button className="page-btn" onClick={() => setPage((p) => p + 1)} disabled={page >= pagination.totalPages}>›</button>
          </div>
        )}
      </div>

      {modal && (
        <Modal title="Create Stock Transfer" onClose={() => setModal(false)}
          footer={<><button className="btn btn-outline" onClick={() => setModal(false)}>Cancel</button><button className="btn btn-primary" form="transfer-form" type="submit" disabled={saving}>{saving ? 'Creating…' : 'Create Transfer'}</button></>}>
          {error && <div className="alert alert-error">{error}</div>}
          <div className="alert alert-info">Transfers use ACID transactions to prevent over-selling across locations.</div>
          <form id="transfer-form" onSubmit={save}>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">From Location</label>
                <select name="fromLocationId" className="form-select" value={form.fromLocationId} onChange={handle} required>
                  <option value="">Select…</option>
                  {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">To Location</label>
                <select name="toLocationId" className="form-select" value={form.toLocationId} onChange={handle} required>
                  <option value="">Select…</option>
                  {locations.filter((l) => l.id !== form.fromLocationId).map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                </select>
              </div>
            </div>
            <div className="divider" />
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <label className="form-label" style={{ marginBottom: 0 }}>Items to Transfer</label>
              <button type="button" className="btn btn-outline btn-sm" onClick={addItem}>+ Add Item</button>
            </div>
            {items.map((item, i) => (
              <div key={i} className="form-row" style={{ alignItems: 'flex-end', marginBottom: 8 }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Product</label>
                  <select name="productId" className="form-select" value={item.productId} onChange={(e) => handleItem(i, e)} required>
                    <option value="">Select…</option>
                    {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Quantity</label>
                  <input name="quantity" type="number" min="1" className="form-input" value={item.quantity} onChange={(e) => handleItem(i, e)} required />
                </div>
                {items.length > 1 && <button type="button" className="btn btn-danger btn-sm btn-icon" onClick={() => removeItem(i)} style={{ marginBottom: 0 }}>×</button>}
              </div>
            ))}
          </form>
        </Modal>
      )}
    </div>
  )
}
