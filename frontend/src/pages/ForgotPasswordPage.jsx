import { useState } from 'react'
import { Link } from 'react-router-dom'
import { forgotPassword } from '../api/auth'

export default function ForgotPasswordPage() {
  const [form, setForm] = useState({ email: '', tenantSlug: '' })
  const [sent, setSent] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handle = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await forgotPassword(form)
      setSent(true)
    } catch (err) {
      setError(err.response?.data?.message || err.response?.data?.error?.message || 'Something went wrong.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-logo"><h1>📦 LeanStock</h1></div>
        <h2 className="auth-title">Password Recovery</h2>
        <p className="auth-subtitle">We'll send a reset link to your email</p>
        {sent ? (
          <div>
            <div style={{ textAlign: 'center', padding: '16px 0' }}>
              <div style={{ fontSize: 48, marginBottom: 12 }}>📬</div>
              <p style={{ color: 'var(--text-muted)' }}>
                If an account with that email exists, we've sent a password reset link to your inbox.
              </p>
            </div>
          </div>
        ) : (
          <>
            {error && <div className="alert alert-error">{error}</div>}
            <form onSubmit={submit}>
              <div className="form-group">
                <label className="form-label">Business Slug</label>
                <input
                  name="tenantSlug"
                  className="form-input"
                  value={form.tenantSlug}
                  onChange={handle}
                  placeholder="moy-magazin"
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Email</label>
                <input name="email" type="email" className="form-input" value={form.email} onChange={handle} placeholder="you@example.com" required />
              </div>
              <button type="submit" className="btn btn-primary btn-full" disabled={loading}>
                {loading ? 'Sending…' : 'Send Reset Link'}
              </button>
            </form>
          </>
        )}
        <div className="auth-footer"><Link to="/login">← Back to login</Link></div>
      </div>
    </div>
  )
}
