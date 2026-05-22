import { useEffect, useState, useCallback } from 'react'
import { getSuppliers, createSupplier, updateSupplier, deleteSupplier, addSupplierProduct } from '../api/suppliers'
import { getProducts } from '../api/products'
import { useAuth } from '../contexts/AuthContext'
import Modal from '../components/Modal'

export default function SuppliersPage() {
  const { isManager, isAdmin } = useAuth()
  const [suppliers, setSuppliers] = useState([])
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 })
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [modal, setModal] = useState(null)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState({ name: '', email: '', phone: '' })
  const [linkForm, setLinkForm] = useState({ productId: '', unitCost: '', moq: '' })
  const [selectedSupplier, setSelectedSupplier] = useState(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const { data } = await getSuppliers({ page, pageSize: 20 })
      setSuppliers(data.data ?? [])
      setPagination(data.pagination ?? { total: 0, totalPages: 1 })
    } catch { setSuppliers([]) } finally { setLoading(false) }
  }, [page])

  useEffect(() => { load() }, [load])
  useEffect(() => {
    getProducts({ pageSize: 200 }).then(({ data }) => setProducts(data.data ?? [])).catch(() => {})
  }, [])

  const handle = (e) => setForm({ ...form, [e.target.name]: e.target.value })
  const handleLink = (e) => setLinkForm({ ...linkForm, [e.target.name]: e.target.value })

  const save = async (e) => {
    e.preventDefault(); setSaving(true); setError('')
    try {
      if (editing) await updateSupplier(editing.id, form)
      else await createSupplier(form)
      setModal(null); load()
    } catch (err) { setError(err.response?.data?.error?.message || err.response?.data?.message || 'Failed.') } finally { setSaving(false) }
  }

  const saveLink = async (e) => {
    e.preventDefault(); setSaving(true); setError('')
    try {
      await addSupplierProduct(selectedSupplier.id, { ...linkForm, unitCost: parseFloat(linkForm.unitCost), moq: parseInt(linkForm.moq) })
      setModal(null); load()
    } catch (err) { setError(err.response?.data?.error?.message || err.response?.data?.message || 'Failed.') } finally { setSaving(false) }
  }

  const remove = async (id) => {
    if (!confirm('Delete this supplier?')) return
    try { await deleteSupplier(id); load() } catch (err) { alert(err.response?.data?.error?.message || err.response?.data?.message || 'Failed') }
  }

  const openLink = (s) => { setSelectedSupplier(s); setLinkForm({ productId: '', unitCost: '', moq: '' }); setError(''); setModal('link') }

  return (
    <div>
      <div className="page-header">
        <h2>Suppliers <span className="badge badge-gray">{pagination.total}</span></h2>
        {isManager && <button className="btn btn-primary" onClick={() => { setForm({ name: '', email: '', phone: '' }); setEditing(null); setError(''); setModal('form') }}>+ Add Supplier</button>}
      </div>

      <div className="card">
        <div className="table-wrapper">
          <table>
            <thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Products</th>{isManager && <th>Actions</th>}</tr></thead>
            <tbody>
              {loading ? (
                Array(4).fill(0).map((_, i) => <tr key={i}>{Array(isManager ? 5 : 4).fill(0).map((_, j) => <td key={j}><div className="skeleton" style={{ height: 18, width: '80%' }} /></td>)}</tr>)
              ) : suppliers.length === 0 ? (
                <tr><td colSpan={isManager ? 5 : 4}><div className="empty-state"><div className="empty-state-icon">🚚</div><h3>No suppliers yet</h3></div></td></tr>
              ) : suppliers.map((s) => (
                <tr key={s.id}>
                  <td className="fw-600">🚚 {s.name}</td>
                  <td>{s.email ?? <span className="text-muted">—</span>}</td>
                  <td>{s.phone ?? <span className="text-muted">—</span>}</td>
                  <td><span className="badge badge-blue">{s.products?.length ?? 0} products</span></td>
                  {isManager && (
                    <td>
                      <div className="flex gap-8">
                        <button className="btn btn-outline btn-sm" onClick={() => { setForm({ name: s.name, email: s.email ?? '', phone: s.phone ?? '' }); setEditing(s); setError(''); setModal('form') }}>Edit</button>
                        <button className="btn btn-success btn-sm" onClick={() => openLink(s)}>+ Product</button>
                        {isAdmin && <button className="btn btn-danger btn-sm" onClick={() => remove(s.id)}>Del</button>}
                      </div>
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

      {modal === 'form' && (
        <Modal title={editing ? 'Edit Supplier' : 'Add Supplier'} onClose={() => setModal(null)}
          footer={<><button className="btn btn-outline" onClick={() => setModal(null)}>Cancel</button><button className="btn btn-primary" form="sup-form" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button></>}>
          {error && <div className="alert alert-error">{error}</div>}
          <form id="sup-form" onSubmit={save}>
            <div className="form-group">
              <label className="form-label">Supplier Name</label>
              <input name="name" className="form-input" value={form.name} onChange={handle} required />
            </div>
            <div className="form-group">
              <label className="form-label">Email</label>
              <input name="email" type="email" className="form-input" value={form.email} onChange={handle} />
            </div>
            <div className="form-group">
              <label className="form-label">Phone</label>
              <input name="phone" className="form-input" value={form.phone} onChange={handle} />
            </div>
          </form>
        </Modal>
      )}

      {modal === 'link' && (
        <Modal title={`Link Product to ${selectedSupplier?.name}`} onClose={() => setModal(null)}
          footer={<><button className="btn btn-outline" onClick={() => setModal(null)}>Cancel</button><button className="btn btn-primary" form="link-form" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Link'}</button></>}>
          {error && <div className="alert alert-error">{error}</div>}
          <form id="link-form" onSubmit={saveLink}>
            <div className="form-group">
              <label className="form-label">Product</label>
              <select name="productId" className="form-select" value={linkForm.productId} onChange={handleLink} required>
                <option value="">Select product…</option>
                {products.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>)}
              </select>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Unit Cost ($)</label>
                <input name="unitCost" type="number" step="0.01" min="0" className="form-input" value={linkForm.unitCost} onChange={handleLink} required />
              </div>
              <div className="form-group">
                <label className="form-label">Min. Order Qty (MOQ)</label>
                <input name="moq" type="number" min="1" className="form-input" value={linkForm.moq} onChange={handleLink} required />
              </div>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}
