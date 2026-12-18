import { useEffect, useRef } from 'react'

// Cloudflare Turnstile widget (the "I'm human" check on sign-up). Shown only when
// VITE_TURNSTILE_SITE_KEY is set; the server checks the answer with TURNSTILE_SECRET_KEY.
export const TURNSTILE_SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY || ''
const SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'

let loading = null
function loadScript() {
  if (window.turnstile) return Promise.resolve()
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const s = document.createElement('script')
      s.src = SCRIPT
      s.async = true
      s.onload = resolve
      s.onerror = () => {
        loading = null
        reject(new Error('Could not load the human check.'))
      }
      document.head.appendChild(s)
    })
  }
  return loading
}

/** Calls onToken(token) when solved and onToken('') when the answer expires. resetKey re-runs the check. */
export default function Turnstile({ onToken, resetKey = 0 }) {
  const box = useRef(null)
  const onTokenRef = useRef(onToken)
  onTokenRef.current = onToken

  useEffect(() => {
    if (!TURNSTILE_SITE_KEY) return
    let id = null
    let cancelled = false
    loadScript()
      .then(() => {
        if (cancelled || !box.current) return
        id = window.turnstile.render(box.current, {
          sitekey: TURNSTILE_SITE_KEY,
          callback: (t) => onTokenRef.current(t),
          'expired-callback': () => onTokenRef.current(''),
          'error-callback': () => onTokenRef.current(''),
        })
      })
      .catch(() => onTokenRef.current(''))
    return () => {
      cancelled = true
      if (id != null) window.turnstile?.remove(id)
    }
  }, [resetKey])

  if (!TURNSTILE_SITE_KEY) return null
  return <div ref={box} className="min-h-[65px]" />
}
