import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import client from '../api/client'

export default function VerifyEmailPage() {
  const [params] = useSearchParams()
  const token = params.get('token')
  const [status, setStatus] = useState('loading')
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (!token) { setStatus('error'); setMessage('No verification token provided.'); return }
    client.get(`/api/auth/verify-email?token=${token}`)
      .then(({ data }) => { setStatus('success'); setMessage(data.data?.message || 'Email verified!') })
      .catch((err) => { setStatus('error'); setMessage(err.response?.data?.message || 'Verification failed or link expired.') })
  }, [token])

  return (
    <div className="auth-page">
      <div className="auth-card" style={{ textAlign: 'center' }}>
        <div className="auth-logo"><h1>📦 LeanStock</h1></div>
        {status === 'loading' && <><div className="spinner" style={{ margin: '24px auto' }} /><p>Verifying your email…</p></>}
        {status === 'success' && (
          <>
            <div style={{ fontSize: 48, marginBottom: 16 }}>✅</div>
            <h2 className="auth-title">Email Verified!</h2>
            <p className="auth-subtitle">{message}</p>
            <Link to="/login" className="btn btn-primary btn-full" style={{ marginTop: 16 }}>Go to Login</Link>
          </>
        )}
        {status === 'error' && (
          <>
            <div style={{ fontSize: 48, marginBottom: 16 }}>❌</div>
            <h2 className="auth-title">Verification Failed</h2>
            <div className="alert alert-error">{message}</div>
            <div className="auth-footer"><Link to="/login">← Back to login</Link></div>
          </>
        )}
      </div>
    </div>
  )
}
