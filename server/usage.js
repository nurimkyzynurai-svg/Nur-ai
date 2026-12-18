import { isAdminEmail } from './admins.js'
import { readJSON, STORAGE, updateJSON } from './store.js'

// Free-generation limit, counted on the server: one document per account (usage/<user id>.json).
// One Create Content run = 1 generation. Each produced Content Plan day = 1 generation.
// "Improve it" doesn't use a generation, but each account gets FREE_IMPROVES_PER_DAY of them (UTC day).
// Emails in ADMIN_EMAILS (the founder/team, see admins.js) have no limit.

const fileOf = (user) => `usage/${user.id}.json`
const LEGACY_FILE = 'usage.json' // older versions kept every account in one file (files mode only)

// Today's counts for one account; falls back to the older shared file once.
async function readEntry(user) {
  const entry = await readJSON(fileOf(user), null)
  if (entry) return entry
  if (STORAGE !== 'files') return { used: 0 }
  return (await readJSON(LEGACY_FILE, {}))[user.id] || { used: 0 }
}
const num = (v, d) => (Number.isInteger(Number(v)) && Number(v) >= 0 ? Number(v) : d)
export const FREE_GENERATIONS = num(process.env.FREE_GENERATIONS, 3)
export const FREE_IMPROVES_PER_DAY = num(process.env.FREE_IMPROVES_PER_DAY, 5)

// One limit check at a time per account, so two requests sent at once can't both pass it.
const userLocks = new Map()
function withUserLock(userId, fn) {
  const prev = userLocks.get(userId) || Promise.resolve()
  const next = prev.then(fn, fn)
  const tail = next.catch(() => {})
  userLocks.set(userId, tail)
  tail.then(() => {
    if (userLocks.get(userId) === tail) userLocks.delete(userId)
  })
  return next
}

const reserved = new Map() // userId -> generations currently running (not yet counted)

export async function getUsage(user) {
  const unlimited = isAdminEmail(user.email)
  const used = (await readEntry(user)).used || 0
  const pending = reserved.get(user.id) || 0
  return { used, limit: FREE_GENERATIONS, remaining: unlimited ? null : Math.max(0, FREE_GENERATIONS - used - pending), unlimited }
}

export class LimitError extends Error {
  constructor(message, usage) {
    super(message)
    this.code = 'FREE_LIMIT_REACHED'
    this.usage = usage
  }
}

/**
 * Reserves n generations before work starts, so two requests at once can't go over the limit.
 * Returns { commit(k), release() }: commit counts finished generations, release frees the rest.
 */
export function reserve(user, n) {
  return withUserLock(user.id, () => reserveNow(user, n))
}

async function reserveNow(user, n) {
  const usage = await getUsage(user)
  if (!usage.unlimited && usage.remaining < n) {
    const message =
      usage.remaining === 0
        ? `You’ve used your ${FREE_GENERATIONS} free generations. Join early access to keep creating — founding members lock in their price.`
        : `This needs ${n} generations, but you have ${usage.remaining} free generation${usage.remaining === 1 ? '' : 's'} left. Choose fewer days, or join early access.`
    throw new LimitError(message, usage)
  }
  reserved.set(user.id, (reserved.get(user.id) || 0) + n)
  let open = n
  return {
    async commit(k = 1) {
      const take = Math.min(k, open)
      if (take <= 0) return
      open -= take
      reserved.set(user.id, Math.max(0, (reserved.get(user.id) || 0) - take))
      const entry = await readEntry(user)
      await updateJSON(fileOf(user), entry, (e) => ({ ...e, used: (e.used || 0) + take, updatedAt: new Date().toISOString() }))
    },
    release() {
      reserved.set(user.id, Math.max(0, (reserved.get(user.id) || 0) - open))
      open = 0
    },
  }
}

export class ImproveLimitError extends Error {
  constructor(message) {
    super(message)
    this.code = 'IMPROVE_LIMIT_REACHED'
  }
}

const today = () => new Date().toISOString().slice(0, 10)

/**
 * Counts one "Improve it" run for today, or throws ImproveLimitError when the daily limit is used up.
 * Counted when the run starts, because it costs API calls even if it is stopped halfway.
 */
export function useImprove(user) {
  if (isAdminEmail(user.email)) return Promise.resolve()
  return withUserLock(user.id, async () => {
    let allowed = false
    const entry = await readEntry(user)
    await updateJSON(fileOf(user), entry, (e) => {
      const count = e.improves?.date === today() ? e.improves.count : 0
      if (count >= FREE_IMPROVES_PER_DAY) return e
      allowed = true
      return { ...e, improves: { date: today(), count: count + 1 }, updatedAt: new Date().toISOString() }
    })
    if (!allowed) {
      throw new ImproveLimitError(`You’ve used today’s ${FREE_IMPROVES_PER_DAY} “Improve it” runs. You can improve plans again tomorrow, or generate this plan as it is.`)
    }
  })
}
