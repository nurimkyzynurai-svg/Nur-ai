import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { authHeaders, getSession, setSession } from '../lib/session.js'
import { stopSyncing, syncUserData } from '../lib/storage.js'

// Accounts live on the Viply server (Supabase Auth in production, local files in development).
// The browser keeps the session tokens; Brand DNA, plans and the calendar are synced to the server.
const AuthContext = createContext(null)
const REFRESH_EARLY_S = 120 // renew the access token this many seconds before it expires

async function call(path, body, { auth = true } = {}) {
  let res
  try {
    res = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(auth ? authHeaders() : {}) }, body: JSON.stringify(body || {}) })
  } catch {
    throw new Error('Cannot reach the Viply server. Please try again in a moment.')
  }
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw Object.assign(new Error(data.error || `Something went wrong (${res.status}).`), { code: data.code, status: res.status })
  return data
}

const sessionFrom = (data, user) => ({ token: data.token, refreshToken: data.refreshToken, expiresAt: data.expiresAt, user: user || data.user })
const expiresSoon = (s) => Boolean(s?.expiresAt) && s.expiresAt - Date.now() / 1000 < REFRESH_EARLY_S

export function AuthProvider({ children }) {
  const [session, setState] = useState(() => getSession())
  const [usage, setUsage] = useState(null)
  const [ready, setReady] = useState(false) // saved data loaded for the signed-in account
  const [server, setServer] = useState({ auth: 'files', captcha: false })
  const user = session?.user || null
  const refreshing = useRef(null)

  const store = useCallback((next) => {
    setSession(next)
    setState(next)
  }, [])

  const logout = useCallback(async () => {
    const headers = authHeaders()
    await stopSyncing().catch(() => {})
    fetch('/api/auth/logout', { method: 'POST', headers }).catch(() => {})
    setSession(null)
    setState(null)
    setUsage(null)
    setReady(false)
  }, [])

  /** Swaps the refresh token for new tokens (Supabase). Resolves false when the session can't be renewed. */
  const refresh = useCallback(() => {
    const current = getSession()
    if (!current?.refreshToken) return Promise.resolve(false)
    if (!refreshing.current) {
      refreshing.current = call('/api/auth/refresh', { refreshToken: current.refreshToken }, { auth: false })
        .then((data) => {
          store(sessionFrom(data))
          return true
        })
        .catch((err) => (err.status === 401 ? false : null)) // null = network problem, try again later
        .finally(() => {
          refreshing.current = null
        })
    }
    return refreshing.current
  }, [store])

  const loadAccount = useCallback(async () => {
    const current = getSession()
    if (!current) return
    if (expiresSoon(current) && (await refresh()) === false) return logout()
    try {
      const res = await fetch('/api/auth/me', { headers: authHeaders() })
      if (res.status === 401) {
        if (await refresh()) return loadAccount()
        return logout()
      }
      if (!res.ok) return
      const data = await res.json()
      store({ ...getSession(), user: data.user })
      setUsage(data.usage)
      await syncUserData(data.user.email)
      setReady(true)
    } catch {
      // server unreachable: keep what we have and let the pages show their own errors
      setReady(true)
    }
  }, [refresh, logout, store])

  const refreshUsage = useCallback(async () => {
    if (!getSession()) return
    try {
      const res = await fetch('/api/usage', { headers: authHeaders() })
      if (res.ok) setUsage(await res.json())
    } catch {
      // keep the last known usage
    }
  }, [])

  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then((h) => setServer({ auth: h.auth || 'files', captcha: Boolean(h.captcha) }))
      .catch(() => {})
    loadAccount()
    // A 401 from any API call: try to renew the session once, otherwise sign out.
    const onSignedOut = async () => {
      if (!(await refresh())) logout()
    }
    window.addEventListener('viply:signed-out', onSignedOut)
    return () => window.removeEventListener('viply:signed-out', onSignedOut)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Renew Supabase tokens shortly before they expire, and when the tab comes back after a while.
  useEffect(() => {
    if (!session?.expiresAt) return
    const ms = Math.max(5000, (session.expiresAt - REFRESH_EARLY_S) * 1000 - Date.now())
    const timer = setTimeout(() => refresh().then((ok) => ok === false && logout()), ms)
    const onVisible = () => document.visibilityState === 'visible' && expiresSoon(getSession()) && refresh()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [session?.expiresAt, refresh, logout])

  async function signIn(data) {
    store(sessionFrom(data))
    setUsage(data.usage || null)
    await syncUserData(data.user.email).catch(() => {})
    setReady(true)
  }

  /** Returns { needsConfirmation, email } when the account must confirm its email first. */
  async function register({ name, email, password, plan, captchaToken }) {
    const data = await call('/api/auth/register', { name, email, password, plan, captchaToken }, { auth: false })
    if (data.needsConfirmation) return data
    await signIn(data)
    return {}
  }

  async function login({ email, password }) {
    await signIn(await call('/api/auth/login', { email, password }, { auth: false }))
  }

  /** The confirmation email brings the person back signed in: keep those tokens. */
  async function adoptSession({ token, refreshToken, expiresAt }) {
    store({ token, refreshToken, expiresAt: Number(expiresAt) || undefined, user: null })
    const res = await fetch('/api/auth/me', { headers: authHeaders() })
    if (!res.ok) {
      setSession(null)
      setState(null)
      throw new Error('This link has expired. Please log in, or ask for a new link.')
    }
    const data = await res.json()
    await signIn({ token, refreshToken, expiresAt: Number(expiresAt) || undefined, user: data.user, usage: data.usage })
  }

  const resendConfirmation = (email) => call('/api/auth/resend-confirmation', { email }, { auth: false })
  const forgotPassword = (email) => call('/api/auth/forgot-password', { email }, { auth: false })
  const resetPassword = (recoveryToken, password) => call('/api/auth/reset-password', { recoveryToken, password }, { auth: false })

  return (
    <AuthContext.Provider
      value={{ user, usage, ready, server, setUsage, refreshUsage, register, login, logout, adoptSession, resendConfirmation, forgotPassword, resetPassword }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}
