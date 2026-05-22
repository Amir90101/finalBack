import { useEffect, useState, useCallback } from 'react'
import { getProducts, createProduct, updateProduct, deleteProduct, uploadProductImage } from '../api/products'
import { useAuth } from '../contexts/AuthContext'
import Modal from '../components/Modal'

const EMPTY = { sku: '', name: '', costPrice: '', sellingPrice: '', reorderPoint: '', reorderQty: '', categoryName: '', imageUrl: '' }

function ProductImage({ src, size = 40 }) {
  if (src) {
    return (
      <img
        src={src}
        alt="product"
        style={{ width: size, height: size, objectFit: 'cover', borderRadius: 6, display: 'block' }}
        onError={(e) => { e.target.style.display = 'none'; e.target.nextSibling.style.display = 'flex' }}
      />
    )
  }
  return (
    <div style={{ width: size, height: size, background: '#f0f0f0', borderRadius: 6, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: size * 0.5, flexShrink: 0 }}>
      📦
    </div>
  )
}

export default function ProductsPage() {
  const { isManager, isAdmin } = useAuth()
  const [products, setProducts] = useState([])
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 })
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState(null) // null | 'create' | 'edit'
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(EMPTY)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [page, setPage] = useState(1)
  const [imageFile, setImageFile] = useState(null)
  const [imagePreview, setImagePreview] = useState('')
  const [uploadingImage, setUploadingImage] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const { data } = await getProducts({ search: search || undefined, page, pageSize: 20 })
      setProducts(data.data ?? [])
      setPagination(data.pagination ?? { page: 1, totalPages: 1, total: 0 })
    } catch { setProducts([]) } finally { setLoading(false) }
  }, [search, page])

  useEffect(() => { load() }, [load])

  const openCreate = () => {
    setForm(EMPTY)
    setEditing(null)
    setError('')
    setImageFile(null)
    setImagePreview('')
    setModal('create')
  }

  const openEdit = (p) => {
    setForm({
      sku: p.sku,
      name: p.name,
      costPrice: p.costPrice,
      sellingPrice: p.sellingPrice,
      reorderPoint: p.reorderPoint,
      reorderQty: p.reorderQty,
      categoryName: p.category?.name ?? '',
      imageUrl: p.imageUrl ?? '',
    })
    setEditing(p)
    setError('')
    setImageFile(null)
    setImagePreview(p.imageUrl ?? '')
    setModal('edit')
  }

  const handle = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  const handleImageChange = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    setImageFile(file)
    setImagePreview(URL.createObjectURL(file))
    setUploadingImage(true)
    try {
      const { data } = await uploadProductImage(file)
      setForm((prev) => ({ ...prev, imageUrl: data.data.imageUrl }))
    } catch {
      setError('Image upload failed. Please try again.')
    } finally {
      setUploadingImage(false)
    }
  }

  const save = async (e) => {
    e.preventDefault()
    setSaving(true); setError('')
    const payload = {
      ...form,
      costPrice: parseFloat(form.costPrice),
      sellingPrice: parseFloat(form.sellingPrice),
      reorderPoint: parseInt(form.reorderPoint),
      reorderQty: parseInt(form.reorderQty),
    }
    try {
      if (editing) await updateProduct(editing.id, payload)
      else await createProduct(payload)
      setModal(null)
      load()
    } catch (err) {
      setError(err.response?.data?.error?.message || err.response?.data?.message || 'Failed to save product.')
    } finally { setSaving(false) }
  }

  const remove = async (id) => {
    if (!confirm('Delete this product?')) return
    try { await deleteProduct(id); load() } catch (err) { alert(err.response?.data?.error?.message || err.response?.data?.message || 'Delete failed') }
  }

  return (
    <div>
      <div className="page-header">
        <h2>Products <span className="badge badge-gray">{pagination.total}</span></h2>
        {isManager && <button className="btn btn-primary" onClick={openCreate}>+ Add Product</button>}
      </div>

      <div className="card">
        <div className="card-body" style={{ paddingBottom: 0 }}>
          <div className="toolbar">
            <input className="search-input" placeholder="Search products…" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1) }} />
          </div>
        </div>
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th style={{ width: 56 }}>Image</th>
                <th>SKU</th><th>Name</th><th>Category</th><th>Cost</th><th>Price</th><th>Reorder Pt.</th><th>Reorder Qty</th>
                {isManager && <th>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array(5).fill(0).map((_, i) => (
                  <tr key={i}>{Array(isManager ? 9 : 8).fill(0).map((_, j) => <td key={j}><div className="skeleton" style={{ height: 18, width: '80%' }} /></td>)}</tr>
                ))
              ) : products.length === 0 ? (
                <tr><td colSpan={isManager ? 9 : 8}><div className="empty-state"><div className="empty-state-icon">📦</div><h3>No products yet</h3><p>Add your first product to get started.</p></div></td></tr>
              ) : (
                products.map((p) => (
                  <tr key={p.id}>
                    <td>
                      {p.imageUrl ? (
                        <img
                          src={p.imageUrl}
                          alt={p.name}
                          style={{ width: 40, height: 40, objectFit: 'cover', borderRadius: 6, display: 'block' }}
                        />
                      ) : (
                        <div style={{ width: 40, height: 40, background: '#f0f0f0', borderRadius: 6, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20 }}>
                          📦
                        </div>
                      )}
                    </td>
                    <td><span className="tag">{p.sku}</span></td>
                    <td className="fw-600">{p.name}</td>
                    <td>{p.category?.name ?? '—'}</td>
                    <td>${p.costPrice?.toFixed(2)}</td>
                    <td className="fw-600">${p.sellingPrice?.toFixed(2)}</td>
                    <td>{p.reorderPoint}</td>
                    <td>{p.reorderQty}</td>
                    {isManager && (
                      <td>
                        <div className="flex gap-8">
                          <button className="btn btn-outline btn-sm" onClick={() => openEdit(p)}>Edit</button>
                          {isAdmin && <button className="btn btn-danger btn-sm" onClick={() => remove(p.id)}>Del</button>}
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {pagination.totalPages > 1 && (
          <div className="pagination">
            <span className="pagination-info">Showing page {page} of {pagination.totalPages} ({pagination.total} total)</span>
            <button className="page-btn" onClick={() => setPage((p) => p - 1)} disabled={page === 1}>‹</button>
            <button className="page-btn active">{page}</button>
            <button className="page-btn" onClick={() => setPage((p) => p + 1)} disabled={page >= pagination.totalPages}>›</button>
          </div>
        )}
      </div>

      {modal && (
        <Modal title={modal === 'edit' ? 'Edit Product' : 'Add Product'} onClose={() => setModal(null)}
          footer={<><button className="btn btn-outline" onClick={() => setModal(null)}>Cancel</button><button className="btn btn-primary" form="product-form" type="submit" disabled={saving || uploadingImage}>{saving ? 'Saving…' : 'Save'}</button></>}>
          {error && <div className="alert alert-error">{error}</div>}
          <form id="product-form" onSubmit={save}>
            {/* Image upload */}
            <div className="form-group">
              <label className="form-label">Product Image</label>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                {imagePreview ? (
                  <img src={imagePreview} alt="preview" style={{ width: 64, height: 64, objectFit: 'cover', borderRadius: 8, border: '1px solid var(--border)' }} />
                ) : (
                  <div style={{ width: 64, height: 64, background: '#f0f0f0', borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 28, border: '1px solid var(--border)' }}>
                    📦
                  </div>
                )}
                <div>
                  <input type="file" accept="image/*" onChange={handleImageChange} style={{ display: 'none' }} id="image-upload" />
                  <label htmlFor="image-upload" className="btn btn-outline btn-sm" style={{ cursor: 'pointer' }}>
                    {uploadingImage ? 'Uploading…' : 'Choose Image'}
                  </label>
                  {imagePreview && (
                    <button type="button" className="btn btn-sm" style={{ marginLeft: 8 }} onClick={() => { setImagePreview(''); setImageFile(null); setForm((f) => ({ ...f, imageUrl: '' })) }}>
                      Remove
                    </button>
                  )}
                </div>
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">SKU</label>
                <input name="sku" className="form-input" value={form.sku} onChange={handle} required />
              </div>
              <div className="form-group">
                <label className="form-label">Category</label>
                <input name="categoryName" className="form-input" value={form.categoryName} onChange={handle} placeholder="e.g. Electronics" />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Product Name</label>
              <input name="name" className="form-input" value={form.name} onChange={handle} required />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Cost Price ($)</label>
                <input name="costPrice" type="number" step="0.01" min="0" className="form-input" value={form.costPrice} onChange={handle} required />
              </div>
              <div className="form-group">
                <label className="form-label">Selling Price ($)</label>
                <input name="sellingPrice" type="number" step="0.01" min="0" className="form-input" value={form.sellingPrice} onChange={handle} required />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Reorder Point</label>
                <input name="reorderPoint" type="number" min="0" className="form-input" value={form.reorderPoint} onChange={handle} required />
              </div>
              <div className="form-group">
                <label className="form-label">Reorder Quantity</label>
                <input name="reorderQty" type="number" min="1" className="form-input" value={form.reorderQty} onChange={handle} required />
              </div>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}
