import { useEffect, useState, useCallback } from 'react'
import { getUsers, inviteUser, updateUser } from '../api/users'
import { useAuth } from '../contexts/AuthContext'
import Modal from '../components/Modal'

const INVITE_ROLES = ['MANAGER', 'USER']
const EDIT_ROLES = ['TENANT_ADMIN', 'MANAGER', 'USER']

export default function UsersPage() {
  const { isAdmin, user: me } = useAuth()
  const [users, setUsers] = useState([])
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 })
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [modal, setModal] = useState(null)
  const [editing, setEditing] = useState(null)
  const [inviteForm, setInviteForm] = useState({ email: '', firstName: '', lastName: '', role: 'USER' })
  const [editForm, setEditForm] = useState({ role: 'USER', isActive: true })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const { data } = await getUsers({ page, pageSize: 20 })
      setUsers(data.data ?? [])
      setPagination(data.pagination ?? { total: 0, totalPages: 1 })
    } catch { setUsers([]) } finally { setLoading(false) }
  }, [page])

  useEffect(() => { load() }, [load])

  const saveInvite = async (e) => {
    e.preventDefault(); setSaving(true); setError('')
    try { await inviteUser(inviteForm); setModal(null); load() }
    catch (err) { setError(err.response?.data?.error?.message || err.response?.data?.message || 'Failed to invite user.') }
    finally { setSaving(false) }
  }

  const saveEdit = async (e) => {
    e.preventDefault(); setSaving(true); setError('')
    try { await updateUser(editing.id, editForm); setModal(null); load() }
    catch (err) { setError(err.response?.data?.error?.message || err.response?.data?.message || 'Failed to update user.') }
    finally { setSaving(false) }
  }

  const roleBadge = (r) => {
    const map = { SUPER_ADMIN: 'badge-purple', TENANT_ADMIN: 'badge-blue', MANAGER: 'badge-yellow', USER: 'badge-gray' }
    return map[r] ?? 'badge-gray'
  }

  if (!isAdmin) {
    return (
      <div className="empty-state" style={{ paddingTop: 80 }}>
        <div className="empty-state-icon">🔒</div>
        <h3>Access Restricted</h3>
        <p>You need admin privileges to manage users.</p>
      </div>
    )
  }

  return (
    <div>
      <div className="page-header">
        <h2>Users <span className="badge badge-gray">{pagination.total}</span></h2>
        <button className="btn btn-primary" onClick={() => { setInviteForm({ email: '', firstName: '', lastName: '', role: 'USER' }); setError(''); setModal('invite') }}>
          + Invite User
        </button>
      </div>

      <div className="card">
        <div className="table-wrapper">
          <table>
            <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Last Login</th><th>Actions</th></tr></thead>
            <tbody>
              {loading ? (
                Array(4).fill(0).map((_, i) => <tr key={i}>{Array(6).fill(0).map((_, j) => <td key={j}><div className="skeleton" style={{ height: 18, width: '80%' }} /></td>)}</tr>)
              ) : users.length === 0 ? (
                <tr><td colSpan={6}><div className="empty-state"><div className="empty-state-icon">👥</div><h3>No users found</h3></div></td></tr>
              ) : users.map((u) => (
                <tr key={u.id}>
                  <td className="fw-600">
                    {u.firstName} {u.lastName}
                    {u.id === me?.id && <span className="badge badge-purple" style={{ marginLeft: 6 }}>You</span>}
                  </td>
                  <td>{u.email}</td>
                  <td><span className={`badge ${roleBadge(u.role)}`}>{u.role}</span></td>
                  <td>
                    {u.isVerified
                      ? <span className={`badge ${u.isActive ? 'badge-green' : 'badge-red'}`}>{u.isActive ? 'Active' : 'Inactive'}</span>
                      : <span className="badge badge-yellow">Unverified</span>}
                  </td>
                  <td>{u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleDateString() : <span className="text-muted">Never</span>}</td>
                  <td>
                    {u.id !== me?.id && (
                      <button className="btn btn-outline btn-sm" onClick={() => { setEditing(u); setEditForm({ role: EDIT_ROLES.includes(u.role) ? u.role : 'USER', isActive: u.isActive }); setError(''); setModal('edit') }}>
                        Edit
                      </button>
                    )}
                  </td>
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

      {modal === 'invite' && (
        <Modal title="Invite User" onClose={() => setModal(null)}
          footer={<><button className="btn btn-outline" onClick={() => setModal(null)}>Cancel</button><button className="btn btn-primary" form="invite-form" type="submit" disabled={saving}>{saving ? 'Sending…' : 'Send Invite'}</button></>}>
          {error && <div className="alert alert-error">{error}</div>}
          <div className="alert alert-info">An invitation email will be sent to the user.</div>
          <form id="invite-form" onSubmit={saveInvite}>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">First Name</label>
                <input className="form-input" value={inviteForm.firstName} onChange={(e) => setInviteForm({ ...inviteForm, firstName: e.target.value })} required />
              </div>
              <div className="form-group">
                <label className="form-label">Last Name</label>
                <input className="form-input" value={inviteForm.lastName} onChange={(e) => setInviteForm({ ...inviteForm, lastName: e.target.value })} required />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Email</label>
              <input type="email" className="form-input" value={inviteForm.email} onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })} required />
            </div>
            <div className="form-group">
              <label className="form-label">Role</label>
              <select className="form-select" value={inviteForm.role} onChange={(e) => setInviteForm({ ...inviteForm, role: e.target.value })}>
                {INVITE_ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
            </div>
          </form>
        </Modal>
      )}

      {modal === 'edit' && editing && (
        <Modal title={`Edit ${editing.firstName} ${editing.lastName}`} onClose={() => setModal(null)}
          footer={<><button className="btn btn-outline" onClick={() => setModal(null)}>Cancel</button><button className="btn btn-primary" form="edit-user-form" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button></>}>
          {error && <div className="alert alert-error">{error}</div>}
          <form id="edit-user-form" onSubmit={saveEdit}>
            <div className="form-group">
              <label className="form-label">Role</label>
              <select className="form-select" value={editForm.role} onChange={(e) => setEditForm({ ...editForm, role: e.target.value })}>
                {EDIT_ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Status</label>
              <select className="form-select" value={editForm.isActive ? 'true' : 'false'} onChange={(e) => setEditForm({ ...editForm, isActive: e.target.value === 'true' })}>
                <option value="true">Active</option>
                <option value="false">Inactive</option>
              </select>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}
