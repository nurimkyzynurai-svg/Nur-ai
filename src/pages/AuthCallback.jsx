import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import AuthLayout from '../components/AuthLayout.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { readAuthLink } from '../lib/authLink.js'

// Where the "Confirm your email" link brings people back.
export default function AuthCallback() {
  const { adoptSession } = useAuth()
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const started = useRef(false)

  useEffect(() => {
    if (started.current) return
    started.current = true
    const link = readAuthLink()
    if (link.error || !link.token) {
      setError(link.error ? `${link.error}. Please log in, or ask for a new confirmation email.` : 'This link is not complete. Please log in.')
      return
    }
    adoptSession(link)
      .then(() => navigate('/dashboard', { replace: true }))
      .catch((err) => setError(err.message))
  }, [adoptSession, navigate])

  return (
    <AuthLayout
      title={error ? 'That link didn’t work' : 'Confirming your email…'}
      subtitle={error || 'One moment, we’re signing you in.'}
      footer={<Link to="/login" className="font-semibold text-indigo-600 hover:text-indigo-700">Go to log in</Link>}
    >
      {null}
    </AuthLayout>
  )
}
