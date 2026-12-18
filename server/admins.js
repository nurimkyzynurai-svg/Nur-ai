// Team accounts: emails with no free-generation limit that also see the Market Intel tab.
// The list lives only on the server (ADMIN_EMAILS in .env) and never reaches the website's code.
// The Market Intel admin API itself is still protected by ADMIN_TOKEN.

let warned = false

function adminList() {
  let raw = process.env.ADMIN_EMAILS
  if (raw == null && process.env.VITE_ADMIN_EMAILS) {
    // Older .env files used VITE_ADMIN_EMAILS. Keep it working, but ask to rename it.
    if (!warned) {
      console.warn('⚠ VITE_ADMIN_EMAILS is deprecated. Rename it to ADMIN_EMAILS in your .env file.')
      warned = true
    }
    raw = process.env.VITE_ADMIN_EMAILS
  }
  return String(raw || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean)
}

export const isAdminEmail = (email) => Boolean(email) && adminList().includes(String(email).trim().toLowerCase())
