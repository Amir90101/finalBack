import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { login } from '../api/auth'
import { useAuth } from '../contexts/AuthContext'

export default function LoginPage() {
  const { signIn } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ email: '', password: '', tenantSlug: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handle = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const { data } = await login(form)
      signIn(data.data.accessToken, data.data.refreshToken, data.data.user)
      if (data.data.user.role === 'USER') {
        navigate('/shop')
      } else {
        navigate('/dashboard')
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.response?.data?.error?.message
      if (err.response?.status === 403) {
        setError('Email not verified. Please check your inbox and click the verification link.')
      } else {
        setError(msg || 'Invalid email, password or slug.')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-logo">
          <h1>📦 LeanStock</h1>
          <p>Smart Inventory for Retail</p>
        </div>
        <h2 className="auth-title">Welcome</h2>
        <p className="auth-subtitle">Sign in to your account</p>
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
          <div className="form-group">
            <label className="form-label">Password</label>
            <input name="password" type="password" className="form-input" value={form.password} onChange={handle} placeholder="••••••••" required />
          </div>
          <button type="submit" className="btn btn-primary btn-full" disabled={loading}>
            {loading ? 'Signing in…' : 'Sign In'}
          </button>
        </form>
        <div className="auth-footer">
          <Link to="/forgot-password">Forgot password?</Link>
          {' · '}
          <Link to="/register">Create account</Link>
        </div>
      </div>
    </div>
  )
}
