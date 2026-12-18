import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { admin, SUPABASE } from './supabase.js'

// Tiny document store: named JSON documents ("feedback.json", "briefs/abc.json", "usage/<user id>.json").
// With Supabase configured, documents live in the public.documents table (see supabase/schema.sql).
// Without it, they are files in /data (git-ignored), which is fine for local development but
// is lost on hostings that wipe the disk on restart.
export const DATA_DIR = process.env.DATA_DIR || path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'data')
export const STORAGE = SUPABASE ? 'supabase' : 'files'

const TABLE = 'documents'
const locks = new Map()

// One writer at a time per document within this server process.
// If you ever run several server instances, move counters to database functions first.
function withLock(name, fn) {
  const prev = locks.get(name) || Promise.resolve()
  const next = prev.then(fn, fn)
  const tail = next.catch(() => {})
  locks.set(name, tail)
  tail.then(() => {
    if (locks.get(name) === tail) locks.delete(name)
  })
  return next
}

function checkName(name) {
  if (typeof name !== 'string' || !/^[\w.@-]+(\/[\w.@-]+)*$/.test(name) || name.includes('..')) throw new Error(`Bad document name: ${name}`)
  return name
}

async function readFileDoc(name, fallback) {
  try {
    return JSON.parse(await fs.readFile(path.join(DATA_DIR, name), 'utf8'))
  } catch (err) {
    if (err.code === 'ENOENT') return fallback
    throw err
  }
}

async function writeFileDoc(name, value) {
  const file = path.join(DATA_DIR, name)
  await fs.mkdir(path.dirname(file), { recursive: true })
  const tmp = `${file}.${process.pid}.tmp`
  await fs.writeFile(tmp, JSON.stringify(value, null, 2))
  await fs.rename(tmp, file)
}

async function readDbDoc(name, fallback) {
  const { data, error } = await admin.from(TABLE).select('value').eq('name', name).maybeSingle()
  if (error) throw new Error(`Database read failed (${name}): ${error.message}`)
  return data ? data.value : fallback
}

async function writeDbDoc(name, value) {
  const { error } = await admin.from(TABLE).upsert({ name, value, updated_at: new Date().toISOString() })
  if (error) throw new Error(`Database write failed (${name}): ${error.message}`)
}

export function readJSON(name, fallback) {
  checkName(name)
  return SUPABASE ? readDbDoc(name, fallback) : readFileDoc(name, fallback)
}

export function writeJSON(name, value) {
  checkName(name)
  return SUPABASE ? writeDbDoc(name, value) : writeFileDoc(name, value)
}

/** Read-modify-write a document safely (one writer at a time per document). */
export function updateJSON(name, fallback, fn) {
  return withLock(checkName(name), async () => {
    const next = await fn(await readJSON(name, fallback))
    await writeJSON(name, next)
    return next
  })
}
