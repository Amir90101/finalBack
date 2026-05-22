import { useEffect, useState, useCallback } from 'react'
import { getInventory, adjustInventory, createInventory } from '../api/inventory'
import { getProducts } from '../api/products'
import { getLocations } from '../api/locations'
import { useAuth } from '../contexts/AuthContext'
import Modal from '../components/Modal'
import { Link } from 'react-router-dom'

export default function InventoryPage() {
  const { isManager } = useAuth()
  const [inventory, setInventory] = useState([])
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 })
  const [products, setProducts] = useState([])
  const [locations, setLocations] = useState([])
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [filterLocation, setFilterLocation] = useState('')
  const [modal, setModal] = useState(null)
  const [form, setForm] = useState({ productId: '', locationId: '', quantity: '', currentPrice: '' })
  const [adjustForm, setAdjustForm] = useState({ productId: '', locationId: '', quantityDelta: '' })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const params = { page, pageSize: 20 }
      if (filterLocation) params.locationId = filterLocation
      const { data } = await getInventory(params)
      setInventory(data.data ?? [])
      setPagination(data.pagination ?? { page: 1, totalPages: 1, total: 0 })
    } catch { setInventory([]) } finally { setLoading(false) }
  }, [page, filterLocation])

  useEffect(() => { load() }, [load])
  useEffect(() => {
    getProducts({ pageSize: 100 }).then(({ data }) => setProducts(data.data ?? [])).catch(() => {})
    getLocations({ pageSize: 100, active: 'true' }).then(({ data }) => setLocations(data.data ?? [])).catch(() => {})
  }, [])

  const handle = (e, setter) => setter((f) => ({ ...f, [e.target.name]: e.target.value }))

  const saveStock = async (e) => {
    e.preventDefault(); setSaving(true); setError('')
    try {
      await createInventory({ ...form, quantity: parseInt(form.quantity), currentPrice: parseFloat(form.currentPrice) })
      setModal(null); load()
    } catch (err) { setError(err.response?.data?.error?.message || err.response?.data?.message || 'Failed to add stock.') } finally { setSaving(false) }
  }

  const saveAdjust = async (e) => {
    e.preventDefault(); setSaving(true); setError('')
    try {
      // Backend upsert: quantity increments (use negative to remove)
      await adjustInventory({ productId: adjustForm.productId, locationId: adjustForm.locationId, quantity: parseInt(adjustForm.quantityDelta) })
      setModal(null); load()
    } catch (err) { setError(err.response?.data?.error?.message || err.response?.data?.message || 'Failed to adjust stock.') } finally { setSaving(false) }
  }

  const getStockStatus = (item) => {
    const rp = item.product?.reorderPoint ?? 0
    if (item.quantity === 0) return { label: 'Out of Stock', cls: 'badge-red' }
    if (rp > 0 && item.quantity <= rp) return { label: 'Low Stock', cls: 'badge-yellow' }
    return { label: 'In Stock', cls: 'badge-green' }
  }

  return (
    <div>
      <div className="page-header">
        <h2>Stock Levels <span className="badge badge-gray">{pagination.total}</span></h2>
        <div className="page-header-actions">
          {isManager && (
            <>
              <button className="btn btn-outline" onClick={() => { setAdjustForm({ productId: '', locationId: '', quantityDelta: '' }); setError(''); setModal('adjust') }}>Adjust Stock</button>
              <button className="btn btn-primary" onClick={() => { setForm({ productId: '', locationId: '', quantity: '', currentPrice: '' }); setError(''); setModal('add') }}>+ Add Stock</button>
            </>
          )}
        </div>
      </div>

      <div className="card">
        <div className="card-body" style={{ paddingBottom: 0 }}>
          <div className="toolbar">
            <select className="filter-select" value={filterLocation} onChange={(e) => { setFilterLocation(e.target.value); setPage(1) }}>
              <option value="">All Locations</option>
              {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </select>
          </div>
        </div>
        <div className="table-wrapper">
          <table>
            <thead>
              <tr><th>Product</th><th>SKU</th><th>Location</th><th>Qty</th><th>Price</th><th>Status</th><th>Last Restocked</th></tr>
            </thead>
            <tbody>
              {loading ? (
                Array(5).fill(0).map((_, i) => <tr key={i}>{Array(7).fill(0).map((_, j) => <td key={j}><div className="skeleton" style={{ height: 18, width: '80%' }} /></td>)}</tr>)
              ) : inventory.length === 0 ? (
                <tr><td colSpan={7}><div className="empty-state"><div className="empty-state-icon">🏪</div><h3>No inventory records</h3></div></td></tr>
              ) : inventory.map((item) => {
                const status = getStockStatus(item)
                return (
                  <tr key={item.id}>
                    <td className="fw-600">{item.product?.name ?? '—'}</td>
                    <td><span className="tag">{item.product?.sku ?? '—'}</span></td>
                    <td>{item.location?.name ?? '—'}</td>
                    <td className="fw-700" style={{ fontSize: 15 }}>{item.quantity}</td>
                    <td>${item.currentPrice?.toFixed(2)}</td>
                    <td><span className={`badge ${status.cls}`}>{status.label}</span></td>
                    <td>{item.lastRestockedAt ? new Date(item.lastRestockedAt).toLocaleDateString() : '—'}</td>
                  </tr>
                )
              })}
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

      {modal === 'add' && (
        <Modal title="Add Stock Entry" onClose={() => setModal(null)}
          footer={<><button className="btn btn-outline" onClick={() => setModal(null)}>Cancel</button><button className="btn btn-primary" form="stock-form" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button></>}>
          {error && <div className="alert alert-error">{error}</div>}
          <form id="stock-form" onSubmit={saveStock}>
            <div className="form-group">
              <label className="form-label">Product</label>
              <select name="productId" className="form-input" value={form.productId} onChange={(e) => handle(e, setForm)} required>
                <option value="">Select product…</option>
                {products.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Location</label>
              {locations.length === 0 ? (
                <div className="alert alert-error" style={{ marginTop: 4 }}>
                  No locations available. <Link to="/locations" style={{ color: 'inherit', fontWeight: 600 }}>Create a location →</Link>
                </div>
              ) : (
                <select name="locationId" className="form-input" value={form.locationId} onChange={(e) => handle(e, setForm)} required>
                  <option value="">Select location…</option>
                  {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                </select>
              )}
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Quantity</label>
                <input name="quantity" type="number" min="0" className="form-input" value={form.quantity} onChange={(e) => handle(e, setForm)} required />
              </div>
              <div className="form-group">
                <label className="form-label">Current Price ($)</label>
                <input name="currentPrice" type="number" step="0.01" min="0" className="form-input" value={form.currentPrice} onChange={(e) => handle(e, setForm)} required />
              </div>
            </div>
          </form>
        </Modal>
      )}

      {modal === 'adjust' && (
        <Modal title="Adjust Stock" onClose={() => setModal(null)}
          footer={<><button className="btn btn-outline" onClick={() => setModal(null)}>Cancel</button><button className="btn btn-primary" form="adjust-form" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Adjust'}</button></>}>
          {error && <div className="alert alert-error">{error}</div>}
          <div className="alert alert-info">Use positive numbers to add stock, negative to remove.</div>
          <form id="adjust-form" onSubmit={saveAdjust}>
            <div className="form-group">
              <label className="form-label">Product</label>
              <select name="productId" className="form-input" value={adjustForm.productId} onChange={(e) => handle(e, setAdjustForm)} required>
                <option value="">Select product…</option>
                {products.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Location</label>
              {locations.length === 0 ? (
                <div className="alert alert-error" style={{ marginTop: 4 }}>
                  No locations available. <Link to="/locations" style={{ color: 'inherit', fontWeight: 600 }}>Create a location →</Link>
                </div>
              ) : (
                <select name="locationId" className="form-input" value={adjustForm.locationId} onChange={(e) => handle(e, setAdjustForm)} required>
                  <option value="">Select location…</option>
                  {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                </select>
              )}
            </div>
            <div className="form-group">
              <label className="form-label">Quantity Delta (+ add / − remove)</label>
              <input name="quantityDelta" type="number" className="form-input" value={adjustForm.quantityDelta} onChange={(e) => handle(e, setAdjustForm)} required placeholder="e.g. 10 or -5" />
            </div>
          </form>
        </Modal>
      )}

    </div>
  )
}
