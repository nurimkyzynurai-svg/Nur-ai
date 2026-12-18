// Links in Supabase emails come back with the result after "#": tokens, or an error.
export function readAuthLink() {
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''))
  const query = new URLSearchParams(window.location.search)
  const get = (k) => hash.get(k) || query.get(k) || ''
  // Remove the tokens from the address bar and the browser history.
  if (window.location.hash || query.has('error')) window.history.replaceState(null, '', window.location.pathname)
  return {
    type: get('type'),
    token: get('access_token'),
    refreshToken: get('refresh_token'),
    expiresAt: get('expires_at'),
    error: get('error_description') || get('error'),
  }
}
