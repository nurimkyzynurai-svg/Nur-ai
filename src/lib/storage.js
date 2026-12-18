import { authHeaders } from './session.js'

// localStorage helpers that never throw (private mode, blocked storage).
function readLocal(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

function writeLocal(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // storage unavailable
  }
}

export const brandKey = (email) => `viply_brand_${email}`
export const dashboardKey = (email) => `viply_dashboard_${email}`
export const plansKey = (email) => `viply_plans_${email}`

// ---------- Server copy of the client's data ----------
// Brand DNA, plans and the calendar are saved on the Viply server, so they follow the client to any
// browser or device. Pages read and write the browser copy (fast, works offline for a moment);
// every change is sent to the server shortly after.

const SYNCED = { brand: brandKey, plans: plansKey, dashboard: dashboardKey }
const UPLOAD_DELAY_MS = 1500
const dirtyKey = (email) => `viply_unsaved_${email}`

let syncedEmail = null
const timers = new Map() // data key -> timeout

const syncedKeyOf = (storageKey) => (syncedEmail ? Object.keys(SYNCED).find((k) => SYNCED[k](syncedEmail) === storageKey) : null)

function markDirty(email, key, dirty) {
  const set = new Set(readLocal(dirtyKey(email), []))
  if (dirty) set.add(key)
  else set.delete(key)
  writeLocal(dirtyKey(email), [...set])
}

async function upload(email, key) {
  timers.delete(key)
  const value = readLocal(SYNCED[key](email), null)
  if (!value) return
  try {
    const res = await fetch(`/api/me/data/${key}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({ value }),
    })
    if (res.ok) markDirty(email, key, false)
  } catch {
    // offline: stays marked unsaved and is sent on the next change or the next visit
  }
}

function scheduleUpload(key) {
  const email = syncedEmail
  clearTimeout(timers.get(key))
  timers.set(key, setTimeout(() => upload(email, key), UPLOAD_DELAY_MS))
}

/** Sends any change that is still waiting. Call before signing out. */
export async function flushUserData() {
  if (!syncedEmail) return
  const email = syncedEmail
  const pending = [...timers.keys()]
  for (const key of pending) clearTimeout(timers.get(key))
  await Promise.all(pending.map((key) => upload(email, key)))
}

/**
 * After sign-in: brings the server copy into this browser. Changes made here that never reached
 * the server are sent instead of being overwritten. Data an older browser-only version kept
 * here is uploaded the first time.
 */
export async function syncUserData(email) {
  syncedEmail = email
  const res = await fetch('/api/me/data', { headers: authHeaders() })
  if (!res.ok) throw Object.assign(new Error('Could not load your saved data.'), { status: res.status })
  const server = await res.json()
  const unsaved = new Set(readLocal(dirtyKey(email), []))
  for (const key of Object.keys(SYNCED)) {
    const local = readLocal(SYNCED[key](email), null)
    if (server[key] && !unsaved.has(key)) {
      const { savedAt: _savedAt, ...value } = server[key]
      writeLocal(SYNCED[key](email), value)
    } else if (local) {
      markDirty(email, key, true)
      upload(email, key)
    }
  }
}

/** Signing out: sends what's left, then removes this account's data from the browser. */
export async function stopSyncing() {
  const email = syncedEmail
  await flushUserData()
  syncedEmail = null
  if (!email) return
  try {
    for (const keyFn of Object.values(SYNCED)) localStorage.removeItem(keyFn(email))
    localStorage.removeItem(dirtyKey(email))
  } catch {
    // storage unavailable
  }
}

if (typeof window !== 'undefined') {
  // Closing the tab: try to send waiting changes (small ones fit in a keepalive request).
  window.addEventListener('pagehide', () => {
    if (!syncedEmail) return
    for (const key of timers.keys()) {
      clearTimeout(timers.get(key))
      const value = readLocal(SYNCED[key](syncedEmail), null)
      const body = JSON.stringify({ value })
      if (value && body.length < 60000) {
        fetch(`/api/me/data/${key}`, { method: 'PUT', keepalive: true, headers: { 'Content-Type': 'application/json', ...authHeaders() }, body }).catch(() => {})
      }
    }
  })
}

// ---------- Used by the pages ----------

export const load = (key, fallback) => readLocal(key, fallback)

export function save(key, value) {
  writeLocal(key, value)
  const synced = syncedKeyOf(key)
  if (synced) {
    markDirty(syncedEmail, synced, true)
    scheduleUpload(synced)
  }
}

/** Adds or replaces calendar posts (by id) in the Overview calendar. */
export function upsertCalendarPosts(email, posts) {
  const state = load(dashboardKey(email), { niche: '', posts: [] })
  const ids = new Set(posts.map((p) => p.id))
  save(dashboardKey(email), { ...state, posts: [...state.posts.filter((p) => !ids.has(p.id)), ...posts] })
}

export function removeCalendarPosts(email, predicate) {
  const state = load(dashboardKey(email), { niche: '', posts: [] })
  save(dashboardKey(email), { ...state, posts: state.posts.filter((p) => !predicate(p)) })
}
