import { useEffect, useState, useCallback } from 'react'
import { getLocations, createLocation, updateLocation, deleteLocation } from '../api/locations'
import { useAuth } from '../contexts/AuthContext'
import Modal from '../components/Modal'

const LOCATION_TYPES = [
  { value: 'WAREHOUSE', label: 'Warehouse',  icon: '🏭' },
  { value: 'STORE',     label: 'Store',      icon: '🏪' },
  { value: 'OUTLET',    label: 'Outlet',     icon: '🛍️' },
  { value: 'VIRTUAL',   label: 'Virtual',    icon: '☁️' },
]

const typeInfo = (type) =>
  LOCATION_TYPES.find((t) => t.value === type) ?? { label: type, icon: '📍' }

const EMPTY = { name: '', address: '', type: 'WAREHOUSE' }

export default function LocationsPage() {
  const { isAdmin } = useAuth()
  const [locations, setLocations]   = useState([])
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 })
  const [loading, setLoading]       = useState(true)
  const [page, setPage]             = useState(1)
  const [modal, setModal]           = useState(null)
  const [editing, setEditing]       = useState(null)
  const [form, setForm]             = useState(EMPTY)
  const [saving, setSaving]         = useState(false)
  const [error, setError]           = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const { data } = await getLocations({ page, pageSize: 20 })
      setLocations(data.data ?? [])
      setPagination(data.pagination ?? { total: 0, totalPages: 1 })
    } catch { setLocations([]) } finally { setLoading(false) }
  }, [page])

  useEffect(() => { load() }, [load])

  const openCreate = () => {
    setForm(EMPTY); setEditing(null); setError(''); setModal('form')
  }
  const openEdit = (l) => {
    setForm({ name: l.name, address: l.address ?? '', type: l.type ?? 'WAREHOUSE' })
    setEditing(l); setError(''); setModal('form')
  }
  const handle = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  const save = async (e) => {
    e.preventDefault(); setSaving(true); setError('')
    try {
      if (editing) await updateLocation(editing.id, form)
      else await createLocation(form)
      setModal(null); load()
    } catch (err) {
      setError(err.response?.data?.error?.message || err.response?.data?.message || 'Failed to save.')
    } finally { setSaving(false) }
  }

  const remove = async (id) => {
    if (!confirm('Deactivate this location?')) return
    try { await deleteLocation(id); load() }
    catch (err) { alert(err.response?.data?.error?.message || 'Error') }
  }

  return (
    <div>
      <div className="page-header">
        <h2>Locations <span className="badge badge-gray">{pagination.total}</span></h2>
        {isAdmin && (
          <button className="btn btn-primary" onClick={openCreate}>
            + Add Location
          </button>
        )}
      </div>

      {/* Type summary cards */}
      <div className="stats-grid" style={{ marginBottom: 24 }}>
        {LOCATION_TYPES.map((t) => {
          const count = locations.filter((l) => l.type === t.value).length
          return (
            <div className="stat-card" key={t.value}>
              <div className="stat-icon">{t.icon}</div>
              <div>
                <div className="stat-value">{count}</div>
                <div className="stat-label">{t.label}</div>
              </div>
            </div>
          )
        })}
      </div>

      <div className="card">
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Name</th>
                <th>Type</th>
                <th>Address</th>
                <th>Created</th>
                {isAdmin && <th>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array(4).fill(0).map((_, i) => (
                  <tr key={i}>
                    {Array(isAdmin ? 6 : 5).fill(0).map((_, j) => (
                      <td key={j}><div className="skeleton" style={{ height: 18, width: '80%' }} /></td>
                    ))}
                  </tr>
                ))
              ) : locations.length === 0 ? (
                <tr>
                  <td colSpan={isAdmin ? 6 : 5}>
                    <div className="empty-state">
                      <div className="empty-state-icon">📍</div>
                      <h3>No locations</h3>
                      <p>Add warehouses and stores to manage inventory.</p>
                    </div>
                  </td>
                </tr>
              ) : locations.map((l, i) => {
                const { label, icon } = typeInfo(l.type)
                return (
                  <tr key={l.id}>
                    <td className="text-muted">{(page - 1) * 20 + i + 1}</td>
                    <td className="fw-600">{icon} {l.name}</td>
                    <td>
                      <span className="badge badge-blue">{label}</span>
                    </td>
                    <td>{l.address ?? <span className="text-muted">—</span>}</td>
                    <td>{new Date(l.createdAt).toLocaleDateString()}</td>
                    {isAdmin && (
                      <td>
                        <div className="flex gap-8">
                          <button className="btn btn-outline btn-sm" onClick={() => openEdit(l)}>Edit</button>
                          <button className="btn btn-danger btn-sm" onClick={() => remove(l.id)}>Delete</button>
                        </div>
                      </td>
                    )}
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

      {modal === 'form' && (
        <Modal
          title={editing ? 'Edit Location' : 'Add Location'}
          onClose={() => setModal(null)}
          footer={
            <>
              <button className="btn btn-outline" onClick={() => setModal(null)}>Cancel</button>
              <button className="btn btn-primary" form="loc-form" type="submit" disabled={saving}>
                {saving ? 'Saving…' : 'Save'}
              </button>
            </>
          }
        >
          {error && <div className="alert alert-error">{error}</div>}
          <form id="loc-form" onSubmit={save}>
            <div className="form-group">
              <label className="form-label">Location Name</label>
              <input
                name="name"
                className="form-input"
                value={form.name}
                onChange={handle}
                placeholder="e.g. Main Warehouse"
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Location Type</label>
              <select name="type" className="form-input" value={form.type} onChange={handle}>
                {LOCATION_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.icon} {t.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Address (optional)</label>
              <input
                name="address"
                className="form-input"
                value={form.address}
                onChange={handle}
                placeholder="123 Main St"
              />
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}
