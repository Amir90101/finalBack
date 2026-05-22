import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { resetPassword } from '../api/auth'

export default function ResetPasswordPage() {
  const [params] = useSearchParams()
  const token = params.get('token') || ''
  const [password, setPassword] = useState('')
  const [done, setDone] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await resetPassword({ token, newPassword: password })
      setDone(true)
    } catch (err) {
      setError(err.response?.data?.message || 'Invalid or expired reset link.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-logo"><h1>📦 LeanStock</h1></div>
        <h2 className="auth-title">Set new password</h2>
        {done ? (
          <>
            <div className="alert alert-success">Password reset successfully!</div>
            <div className="auth-footer"><Link to="/login">Sign in with new password</Link></div>
          </>
        ) : (
          <>
            {error && <div className="alert alert-error">{error}</div>}
            {!token && <div className="alert alert-warning">No reset token found. Please use the link from your email.</div>}
            <form onSubmit={submit}>
              <div className="form-group">
                <label className="form-label">New Password</label>
                <input type="password" className="form-input" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Min. 8 characters" required minLength={8} />
              </div>
              <button type="submit" className="btn btn-primary btn-full" disabled={loading || !token}>
                {loading ? 'Resetting…' : 'Reset Password'}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  )
}
