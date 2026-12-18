import crypto from 'node:crypto'
import { promisify } from 'node:util'
import { isAdminEmail } from './admins.js'
import { readJSON, updateJSON } from './store.js'
import { admin, appUrl, authClient, SUPABASE } from './supabase.js'

// Accounts and sessions, in one of two modes:
// - Supabase (production): Supabase Auth confirms the email before the first log-in and handles password resets.
//   The browser gets Supabase's access token (about 1 hour) and refresh token.
// - Files (local development): data/users.json with scrypt-hashed passwords and data/sessions.json with hashed
//   30-day session tokens. No email confirmation or password reset in this mode.

export const AUTH_MODE = SUPABASE ? 'supabase' : 'files'

const scrypt = promisify(crypto.scrypt)
const USERS = 'users.json'
const SESSIONS = 'sessions.json'
const SESSION_DAYS = 30
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PLAN_IDS = ['start', 'pro', 'multi']

const normEmail = (e) => String(e || '').trim().toLowerCase()
const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex')
const fail = (status, message, code) => Object.assign(new Error(message), { status, code })

export function validateRegistration({ name, email, password, plan } = {}) {
  name = String(name || '').trim()
  email = normEmail(email)
  if (!name || name.length > 80) return { error: 'Please enter your name (up to 80 characters).' }
  if (!EMAIL.test(email) || email.length > 254) return { error: 'Please enter a valid email address.' }
  if (typeof password !== 'string' || password.length < 8 || password.length > 200) return { error: 'Password must be at least 8 characters.' }
  return { value: { name, email, password, plan: PLAN_IDS.includes(plan) ? plan : 'pro' } }
}

export const validatePassword = (p) => typeof p === 'string' && p.length >= 8 && p.length <= 200

const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, plan: u.plan, isAdmin: isAdminEmail(u.email) })

// ---------- Files mode ----------

async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex')
  const key = await scrypt(password, salt, 64)
  return `${salt}:${key.toString('hex')}`
}

async function checkPassword(password, stored) {
  const [salt, hex] = String(stored || '').split(':')
  if (!salt || !hex) return false
  const key = await scrypt(password, salt, 64)
  const expected = Buffer.from(hex, 'hex')
  return expected.length === key.length && crypto.timingSafeEqual(expected, key)
}

async function createFileSession(userId) {
  const token = crypto.randomBytes(32).toString('base64url')
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86400000).toISOString()
  await updateJSON(SESSIONS, {}, (sessions) => {
    const now = new Date().toISOString()
    const live = Object.fromEntries(Object.entries(sessions).filter(([, s]) => s.expiresAt > now))
    return { ...live, [sha256(token)]: { userId, expiresAt } }
  })
  return { token }
}

const files = {
  async register({ name, email, password, plan }) {
    const passwordHash = await hashPassword(password)
    let created = null
    await updateJSON(USERS, {}, (users) => {
      if (users[email]) return users
      created = { id: crypto.randomUUID(), name, email, plan, passwordHash, createdAt: new Date().toISOString() }
      return { ...users, [email]: created }
    })
    if (!created) throw fail(409, 'An account with this email already exists. Log in instead.')
    return { user: publicUser(created), session: await createFileSession(created.id) }
  },

  async login(email, password) {
    const users = await readJSON(USERS, {})
    const user = users[normEmail(email)]
    // Run the hash even when the user doesn't exist, so timing doesn't reveal which emails are registered.
    const ok = await checkPassword(String(password || ''), user?.passwordHash || 'x:00')
    if (!ok || !user) throw fail(401, 'Invalid email or password.')
    return { user: publicUser(user), session: await createFileSession(user.id) }
  },

  async userFromToken(token) {
    const session = (await readJSON(SESSIONS, {}))[sha256(token)]
    if (!session || session.expiresAt < new Date().toISOString()) return null
    const users = await readJSON(USERS, {})
    const user = Object.values(users).find((u) => u.id === session.userId)
    return user ? publicUser(user) : null
  },

  async logout(token) {
    await updateJSON(SESSIONS, {}, (sessions) => {
      const { [sha256(token)]: _removed, ...rest } = sessions
      return rest
    })
  },
}

// ---------- Supabase mode ----------

const fromSupabase = (u) =>
  publicUser({
    id: u.id,
    email: normEmail(u.email),
    name: String(u.user_metadata?.name || '').slice(0, 80) || normEmail(u.email).split('@')[0],
    plan: PLAN_IDS.includes(u.user_metadata?.plan) ? u.user_metadata.plan : 'pro',
  })

const sessionOf = (s) => ({ token: s.access_token, refreshToken: s.refresh_token, expiresAt: s.expires_at })

// Checking a token asks Supabase, so remember the answer for a minute.
const tokenCache = new Map() // sha256(token) -> { user, until }
setInterval(() => {
  const now = Date.now()
  for (const [k, v] of tokenCache) if (v.until < now) tokenCache.delete(k)
}, 60_000).unref()

function authError(error, fallback) {
  const status = error?.status
  if (error?.code === 'over_email_send_rate_limit' || status === 429) return fail(429, 'Too many emails were sent just now. Please try again in a few minutes.')
  if (error?.code === 'weak_password') return fail(400, 'Please choose a stronger password.')
  console.error('Supabase auth error:', error?.code || status, error?.message)
  return fail(500, fallback)
}

const supabase = {
  async register({ name, email, password, plan }) {
    const { error } = await authClient().auth.signUp({
      email,
      password,
      options: { data: { name, plan }, emailRedirectTo: `${appUrl()}/auth/callback` },
    })
    // For an email that already has an account, Supabase answers the same way on purpose,
    // so nobody can find out which emails are registered.
    if (error && !['user_already_exists', 'email_exists'].includes(error.code)) throw authError(error, 'Could not create the account.')
    return { needsConfirmation: true, email }
  },

  async login(email, password) {
    const { data, error } = await authClient().auth.signInWithPassword({ email: normEmail(email), password: String(password || '') })
    if (error) {
      if (error.code === 'email_not_confirmed') throw fail(403, 'Please confirm your email first: open the link we sent you.', 'EMAIL_NOT_CONFIRMED')
      if (error.code === 'invalid_credentials' || error.status === 400) throw fail(401, 'Invalid email or password.')
      throw authError(error, 'Could not log in right now. Please try again.')
    }
    return { user: fromSupabase(data.user), session: sessionOf(data.session) }
  },

  async refresh(refreshToken) {
    const { data, error } = await authClient().auth.refreshSession({ refresh_token: String(refreshToken || '') })
    if (error || !data.session) throw fail(401, 'Please log in again.', 'AUTH_REQUIRED')
    return { user: fromSupabase(data.user), session: sessionOf(data.session) }
  },

  async userFromToken(token) {
    const key = sha256(token)
    const hit = tokenCache.get(key)
    if (hit && hit.until > Date.now()) return hit.user
    const { data, error } = await admin.auth.getUser(token)
    if (error || !data?.user || !data.user.email_confirmed_at) return null
    const user = fromSupabase(data.user)
    tokenCache.set(key, { user, until: Date.now() + 60_000 })
    return user
  },

  async logout(token) {
    tokenCache.delete(sha256(token))
    await admin.auth.admin.signOut(token, 'local').catch(() => {})
  },

  async resendConfirmation(email) {
    const { error } = await authClient().auth.resend({ type: 'signup', email: normEmail(email), options: { emailRedirectTo: `${appUrl()}/auth/callback` } })
    if (error && (error.code === 'over_email_send_rate_limit' || error.status === 429)) throw authError(error)
  },

  async sendPasswordReset(email) {
    const { error } = await authClient().auth.resetPasswordForEmail(normEmail(email), { redirectTo: `${appUrl()}/reset-password` })
    if (error && (error.code === 'over_email_send_rate_limit' || error.status === 429)) throw authError(error)
  },

  /** The recovery link signs the person in for a short time; that token lets them set a new password once. */
  async resetPassword(recoveryToken, password) {
    const { data, error } = await admin.auth.getUser(String(recoveryToken || ''))
    if (error || !data?.user) throw fail(400, 'This reset link has expired. Please ask for a new one.')
    const { error: updateError } = await admin.auth.admin.updateUserById(data.user.id, { password })
    if (updateError) throw authError(updateError, 'Could not change the password.')
    await admin.auth.admin.signOut(String(recoveryToken), 'others').catch(() => {})
  },
}

// ---------- Public API (the same in both modes) ----------

const impl = SUPABASE ? supabase : files
const supabaseOnly = (name) =>
  SUPABASE ? supabase[name] : async () => {
    throw fail(501, 'This needs Supabase. Set it up as described in SUPABASE.md.')
  }

/** Files mode: { user, session }. Supabase mode: { needsConfirmation, email } (log in after confirming). */
export const registerUser = (value) => impl.register(value)
/** { user, session } or throws { status, message, code }. */
export const loginUser = (email, password) => impl.login(email, password)
export const userFromToken = (token) => (token ? impl.userFromToken(token) : null)
export const deleteSession = (token) => (token ? impl.logout(token) : undefined)
export const refreshSession = supabaseOnly('refresh')
export const resendConfirmation = supabaseOnly('resendConfirmation')
export const sendPasswordReset = supabaseOnly('sendPasswordReset')
export const resetPassword = supabaseOnly('resetPassword')
