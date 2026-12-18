// One-time copy of the local /data files into Supabase (public.documents).
// Run after creating the table from supabase/schema.sql and filling in the SUPABASE_* values in .env:
//   npm run import-data
// Accounts (users.json, sessions.json) are not copied: people sign up again with Supabase Auth,
// which confirms their email. Their old free-generation counts don't carry over for the same reason.
import 'dotenv/config'
import fs from 'node:fs/promises'
import path from 'node:path'
import { DATA_DIR, STORAGE, writeJSON } from '../server/store.js'

const SKIP = new Set(['users.json', 'sessions.json', 'usage.json'])
const SKIP_DIRS = new Set(['usage', 'userdata'])

async function* walk(dir, rel = '') {
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    const name = rel ? `${rel}/${entry.name}` : entry.name
    if (entry.isDirectory()) {
      if (!rel && SKIP_DIRS.has(entry.name)) continue
      yield* walk(path.join(dir, entry.name), name)
    } else if (entry.name.endsWith('.json') && !SKIP.has(name)) yield name
  }
}

if (STORAGE !== 'supabase') {
  console.error('Supabase is not configured. Fill in SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY in .env first.')
  process.exit(1)
}

let count = 0
try {
  for await (const name of walk(DATA_DIR)) {
    const value = JSON.parse(await fs.readFile(path.join(DATA_DIR, name), 'utf8'))
    await writeJSON(name, value)
    console.log(`Copied ${name}`)
    count++
  }
} catch (err) {
  if (err.code === 'ENOENT') console.log(`No data folder at ${DATA_DIR}, nothing to copy.`)
  else throw err
}
console.log(`Done: ${count} file(s) copied to Supabase.`)
