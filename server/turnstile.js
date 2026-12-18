// Cloudflare Turnstile (a privacy-friendly captcha) on sign-up.
// Off until TURNSTILE_SECRET_KEY is set on the server and VITE_TURNSTILE_SITE_KEY for the website.

export const TURNSTILE = Boolean(process.env.TURNSTILE_SECRET_KEY)

/** Returns true when the token is valid (or when Turnstile isn't set up). */
export async function verifyTurnstile(token, ip) {
  if (!TURNSTILE) return true
  if (typeof token !== 'string' || !token || token.length > 2048) return false
  try {
    const body = new URLSearchParams({ secret: process.env.TURNSTILE_SECRET_KEY, response: token })
    if (ip) body.set('remoteip', ip)
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body })
    const data = await res.json()
    return data.success === true
  } catch (err) {
    console.error('Turnstile check failed:', err.message)
    return false
  }
}
