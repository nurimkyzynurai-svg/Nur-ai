import { createClient } from '@supabase/supabase-js'

// Supabase connection. When SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY are set,
// accounts use Supabase Auth (email confirmation, password reset) and all data lives in the database.
// Without them, Viply runs as before: local JSON files in /data and its own simple accounts (good for development).

const url = process.env.SUPABASE_URL || ''
const anonKey = process.env.SUPABASE_ANON_KEY || ''
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || ''

export const SUPABASE = Boolean(url && anonKey && serviceKey)
if (!SUPABASE && (url || anonKey || serviceKey)) {
  console.warn('⚠ Supabase is only partly configured. Set SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY, or none of them.')
}

// The server never keeps a browser session itself: each client gets its own tokens.
const options = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, flowType: 'implicit' } }

/** Full-access client (service role key). Server only — never send this key to the browser. */
export const admin = SUPABASE ? createClient(url, serviceKey, options) : null

/** A fresh public client for one auth action (sign-up, sign-in, refresh, password-reset email). */
export const authClient = () => createClient(url, anonKey, options)

/** Where links in emails (confirmation, password reset) send people back to. */
export const appUrl = () => String(process.env.APP_URL || '').replace(/\/+$/, '')
