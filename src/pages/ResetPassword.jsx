import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import AuthLayout from '../components/AuthLayout.jsx'
import Field from '../components/Field.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { readAuthLink } from '../lib/authLink.js'

// Where the password-reset email brings people back.
export default function ResetPassword() {
  const { resetPassword } = useAuth()
  const [recoveryToken, setRecoveryToken] = useState('')
  const [linkError, setLinkError] = useState('')
  const [password, setPassword] = useState('')
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const read = useRef(false)

  useEffect(() => {
    if (read.current) return
    read.current = true
    const link = readAuthLink()
    if (link.error || !link.token) setLinkError(link.error || 'This reset link is not complete.')
    else setRecoveryToken(link.token)
  }, [])

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    if (password.length < 8) return setError('Password must be at least 8 characters.')
    setLoading(true)
    try {
      await resetPassword(recoveryToken, password)
      setDone(true)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const footer = <Link to="/login" className="font-semibold text-indigo-600 hover:text-indigo-700">Go to log in</Link>
  if (linkError) {
    return (
      <AuthLayout title="That link didn’t work" subtitle={`${linkError} Please ask for a new one.`} footer={<Link to="/forgot-password" className="font-semibold text-indigo-600 hover:text-indigo-700">Send a new link</Link>}>
        {null}
      </AuthLayout>
    )
  }
  return (
    <AuthLayout title={done ? 'Password changed' : 'Set a new password'} subtitle={done ? 'You can log in with your new password now.' : 'Choose a new password for your Viply account.'} footer={footer}>
      {!done && (
        <form onSubmit={handleSubmit} className="space-y-5">
          <Field label="New password" type="password" autoComplete="new-password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 8 characters" />
          {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{error}</p>}
          <button type="submit" disabled={loading || !recoveryToken} className="w-full rounded-lg bg-indigo-600 px-4 py-3 font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">
            {loading ? 'Saving…' : 'Save new password'}
          </button>
        </form>
      )}
    </AuthLayout>
  )
}
