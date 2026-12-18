import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import AuthLayout from '../components/AuthLayout.jsx'
import Field from '../components/Field.jsx'
import { useAuth } from '../context/AuthContext.jsx'

export default function Login() {
  const { login, resendConfirmation, server } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ email: '', password: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [unconfirmed, setUnconfirmed] = useState(false)
  const [resent, setResent] = useState('')

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setUnconfirmed(false)
    setResent('')
    setLoading(true)
    try {
      await login(form)
      navigate('/dashboard')
    } catch (err) {
      setError(err.message)
      setUnconfirmed(err.code === 'EMAIL_NOT_CONFIRMED')
    } finally {
      setLoading(false)
    }
  }

  async function resend() {
    try {
      await resendConfirmation(form.email)
      setResent(`We sent a new confirmation link to ${form.email}.`)
    } catch (err) {
      setResent(err.message)
    }
  }

  const update = (key) => (e) => setForm({ ...form, [key]: e.target.value })

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Log in to manage your AI content team."
      footer={<>Don’t have an account? <Link to="/register" className="font-semibold text-indigo-600 hover:text-indigo-700">Sign up</Link></>}
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <Field label="Email" type="email" autoComplete="email" required value={form.email} onChange={update('email')} placeholder="you@example.com" />
        <Field label="Password" type="password" autoComplete="current-password" required value={form.password} onChange={update('password')} placeholder="••••••••" />
        {server.auth === 'supabase' && (
          <p className="-mt-2 text-right text-sm">
            <Link to="/forgot-password" className="font-medium text-indigo-600 hover:text-indigo-700">Forgot password?</Link>
          </p>
        )}
        {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{error}</p>}
        {unconfirmed && !resent && (
          <button type="button" onClick={resend} className="text-sm font-medium text-indigo-600 hover:text-indigo-700">
            Send the confirmation email again
          </button>
        )}
        {resent && <p className="text-sm text-slate-600">{resent}</p>}
        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-lg bg-indigo-600 px-4 py-3 font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          {loading ? 'Logging in…' : 'Log in'}
        </button>
      </form>
    </AuthLayout>
  )
}
