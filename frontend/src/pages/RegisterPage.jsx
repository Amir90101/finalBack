import { useState } from 'react'
import { Link } from 'react-router-dom'
import { register, registerUser } from '../api/auth'

// Auto-generate slug from business name
function toSlug(str) {
  return str
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 50)
}

const ADMIN_EMPTY = { firstName: '', lastName: '', tenantName: '', tenantSlug: '', email: '', password: '', organizationPassword: '' }
const USER_EMPTY = { firstName: '', lastName: '', tenantSlug: '', email: '', password: '' }

export default function RegisterPage() {
  const [tab, setTab] = useState('user') // 'user' | 'admin'
  const [adminForm, setAdminForm] = useState(ADMIN_EMPTY)
  const [userForm, setUserForm] = useState(USER_EMPTY)
  const [slugEdited, setSlugEdited] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [loading, setLoading] = useState(false)

  const handleAdmin = (e) => {
    const { name, value } = e.target
    setAdminForm((prev) => {
      const next = { ...prev, [name]: value }
      if (name === 'tenantName' && !slugEdited) {
        next.tenantSlug = toSlug(value)
      }
      return next
    })
  }

  const handleAdminSlug = (e) => {
    setSlugEdited(true)
    setAdminForm((prev) => ({ ...prev, tenantSlug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '') }))
  }

  const handleUser = (e) => {
    const { name, value } = e.target
    setUserForm((prev) => ({ ...prev, [name]: value }))
  }

  const submitAdmin = async (e) => {
    e.preventDefault()
    setError('')
    if (adminForm.organizationPassword !== 'admin1234') {
      setError('Invalid organization password')
      return
    }
    setLoading(true)
    try {
      await register(adminForm)
      setSuccess('Account created! Please check your email — we sent you a verification link.')
    } catch (err) {
      setError(err.response?.data?.message || err.response?.data?.error?.message || 'Registration failed. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const submitUser = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await registerUser(userForm)
      setSuccess('Account created! Please check your email — we sent you a verification link.')
    } catch (err) {
      setError(err.response?.data?.message || err.response?.data?.error?.message || 'Registration failed. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  if (success) {
    return (
      <div className="auth-page">
        <div className="auth-card">
          <div className="auth-logo"><h1>📦 LeanStock</h1></div>
          <div style={{ textAlign: 'center', padding: '16px 0' }}>
            <div style={{ fontSize: 52, marginBottom: 12 }}>📬</div>
            <h2 style={{ marginBottom: 8 }}>Check your inbox!</h2>
            <p style={{ color: 'var(--text-muted)', marginBottom: 20 }}>{success}</p>
          </div>
          <div className="auth-footer"><Link to="/login">Go to login</Link></div>
        </div>
      </div>
    )
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-logo">
          <h1>📦 LeanStock</h1>
          <p>Smart Inventory for Retail</p>
        </div>
        <h2 className="auth-title">Create Account</h2>

        {/* Tabs */}
        <div style={{ display: 'flex', borderBottom: '2px solid var(--border)', marginBottom: 20 }}>
          <button
            type="button"
            onClick={() => { setTab('user'); setError('') }}
            style={{
              flex: 1, padding: '10px 0', border: 'none', background: 'none', cursor: 'pointer',
              fontWeight: tab === 'user' ? 700 : 400,
              borderBottom: tab === 'user' ? '2px solid var(--primary)' : '2px solid transparent',
              marginBottom: -2, color: tab === 'user' ? 'var(--primary)' : 'var(--text-muted)',
            }}
          >
            User
          </button>
          <button
            type="button"
            onClick={() => { setTab('admin'); setError('') }}
            style={{
              flex: 1, padding: '10px 0', border: 'none', background: 'none', cursor: 'pointer',
              fontWeight: tab === 'admin' ? 700 : 400,
              borderBottom: tab === 'admin' ? '2px solid var(--primary)' : '2px solid transparent',
              marginBottom: -2, color: tab === 'admin' ? 'var(--primary)' : 'var(--text-muted)',
            }}
          >
            Admin
          </button>
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        {tab === 'user' ? (
          <form onSubmit={submitUser}>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">First Name</label>
                <input name="firstName" className="form-input" value={userForm.firstName} onChange={handleUser} placeholder="John" required />
              </div>
              <div className="form-group">
                <label className="form-label">Last Name</label>
                <input name="lastName" className="form-input" value={userForm.lastName} onChange={handleUser} placeholder="Smith" required />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Business Slug <span style={{ color: 'var(--text-muted)', fontWeight: 400, fontSize: 11, marginLeft: 6 }}>(your organization's slug)</span></label>
              <input name="tenantSlug" className="form-input" value={userForm.tenantSlug} onChange={handleUser} placeholder="my-org-slug" required />
            </div>
            <div className="form-group">
              <label className="form-label">Email</label>
              <input name="email" type="email" className="form-input" value={userForm.email} onChange={handleUser} placeholder="you@example.com" required />
            </div>
            <div className="form-group">
              <label className="form-label">Password</label>
              <input name="password" type="password" className="form-input" value={userForm.password} onChange={handleUser} placeholder="Min. 8 characters" required minLength={8} />
            </div>
            <button type="submit" className="btn btn-primary btn-full" disabled={loading}>
              {loading ? 'Creating account…' : 'Create Account'}
            </button>
          </form>
        ) : (
          <form onSubmit={submitAdmin}>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">First Name</label>
                <input name="firstName" className="form-input" value={adminForm.firstName} onChange={handleAdmin} placeholder="John" required />
              </div>
              <div className="form-group">
                <label className="form-label">Last Name</label>
                <input name="lastName" className="form-input" value={adminForm.lastName} onChange={handleAdmin} placeholder="Smith" required />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Business Name</label>
              <input name="tenantName" className="form-input" value={adminForm.tenantName} onChange={handleAdmin} placeholder="My Store" required />
            </div>
            <div className="form-group">
              <label className="form-label">
                Business Slug
                <span style={{ color: 'var(--text-muted)', fontWeight: 400, fontSize: 11, marginLeft: 6 }}>
                  (a-z, 0-9, hyphens only — unique ID)
                </span>
              </label>
              <input
                name="tenantSlug"
                className="form-input"
                value={adminForm.tenantSlug}
                onChange={handleAdminSlug}
                placeholder="my-store"
                pattern="[a-z0-9-]+"
                minLength={2}
                maxLength={50}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Email</label>
              <input name="email" type="email" className="form-input" value={adminForm.email} onChange={handleAdmin} placeholder="you@example.com" required />
            </div>
            <div className="form-group">
              <label className="form-label">Password</label>
              <input name="password" type="password" className="form-input" value={adminForm.password} onChange={handleAdmin} placeholder="Min. 8 characters" required minLength={8} />
            </div>
            <div className="form-group">
              <label className="form-label">Organization Password</label>
              <input name="organizationPassword" type="password" className="form-input" value={adminForm.organizationPassword} onChange={handleAdmin} placeholder="Enter org password" required />
            </div>
            <button type="submit" className="btn btn-primary btn-full" disabled={loading}>
              {loading ? 'Creating account…' : 'Create Account'}
            </button>
          </form>
        )}

        <div className="auth-footer">
          Already have an account? <Link to="/login">Sign In</Link>
        </div>
      </div>
    </div>
  )
}
