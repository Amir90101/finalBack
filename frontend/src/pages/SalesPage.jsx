import { useEffect, useState, useCallback } from 'react'
import { getSales, createSale } from '../api/sales'
import { getProducts } from '../api/products'
import { getLocations } from '../api/locations'
import { useAuth } from '../contexts/AuthContext'
import Modal from '../components/Modal'

export default function SalesPage() {
  const { isManager } = useAuth()
  const [sales, setSales] = useState([])
  const [products, setProducts] = useState([])
  const [locations, setLocations] = useState([])
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState(false)
  const [form, setForm] = useState({ productId: '', locationId: '', quantity: '', soldAt: '' })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const { data } = await getSales()
      setSales(Array.isArray(data.data) ? data.data : [])
    } catch { setSales([]) } finally { setLoading(false) }
  }, [])

  useEffect(() => { load() }, [load])
  useEffect(() => {
    getProducts({ pageSize: 200 }).then(({ data }) => setProducts(data.data ?? [])).catch(() => {})
    getLocations({ pageSize: 100 }).then(({ data }) => setLocations(data.data ?? [])).catch(() => {})
  }, [])

  const handle = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  const save = async (e) => {
    e.preventDefault(); setSaving(true); setError('')
    const payload = { ...form, quantity: parseInt(form.quantity) }
    if (!payload.soldAt) delete payload.soldAt
    try {
      await createSale(payload)
      setModal(false); load()
    } catch (err) { setError(err.response?.data?.error?.message || err.response?.data?.message || 'Failed to record sale.') } finally { setSaving(false) }
  }

  const totalRevenue = sales.reduce((sum, s) => sum + (s.product?.sellingPrice ?? 0) * s.quantity, 0)

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Sales Records</h2>
          <p className="text-muted" style={{ fontSize: 13, marginTop: 2 }}>
            {sales.length} records · Est. revenue: <strong>${totalRevenue.toFixed(2)}</strong>
          </p>
        </div>
        {isManager && <button className="btn btn-primary" onClick={() => { setForm({ productId: '', locationId: '', quantity: '', soldAt: '' }); setError(''); setModal(true) }}>+ Record Sale</button>}
      </div>

      <div className="card">
        <div className="table-wrapper">
          <table>
            <thead><tr><th>Date</th><th>Product</th><th>Location</th><th>Qty</th><th>Unit Price</th><th>Revenue</th></tr></thead>
            <tbody>
              {loading ? (
                Array(5).fill(0).map((_, i) => <tr key={i}>{Array(6).fill(0).map((_, j) => <td key={j}><div className="skeleton" style={{ height: 18, width: '80%' }} /></td>)}</tr>)
              ) : sales.length === 0 ? (
                <tr><td colSpan={6}><div className="empty-state"><div className="empty-state-icon">💰</div><h3>No sales yet</h3><p>Record your first sale.</p></div></td></tr>
              ) : sales.map((s) => {
                const price = s.product?.sellingPrice ?? 0
                return (
                  <tr key={s.id}>
                    <td>{new Date(s.soldAt ?? s.createdAt).toLocaleDateString()}</td>
                    <td className="fw-600">{s.product?.name ?? s.productId}</td>
                    <td>{s.location?.name ?? s.locationId}</td>
                    <td><span className="badge badge-blue">×{s.quantity}</span></td>
                    <td>${price.toFixed(2)}</td>
                    <td className="fw-700">${(price * s.quantity).toFixed(2)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      {modal && (
        <Modal title="Record Sale" onClose={() => setModal(false)}
          footer={<><button className="btn btn-outline" onClick={() => setModal(false)}>Cancel</button><button className="btn btn-primary" form="sale-form" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Record'}</button></>}>
          {error && <div className="alert alert-error">{error}</div>}
          <form id="sale-form" onSubmit={save}>
            <div className="form-group">
              <label className="form-label">Product</label>
              <select name="productId" className="form-select" value={form.productId} onChange={handle} required>
                <option value="">Select product…</option>
                {products.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Location</label>
              <select name="locationId" className="form-select" value={form.locationId} onChange={handle} required>
                <option value="">Select location…</option>
                {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
              </select>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Quantity</label>
                <input name="quantity" type="number" min="1" className="form-input" value={form.quantity} onChange={handle} required />
              </div>
              <div className="form-group">
                <label className="form-label">Sale Date (optional)</label>
                <input name="soldAt" type="date" className="form-input" value={form.soldAt} onChange={handle} />
              </div>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}
