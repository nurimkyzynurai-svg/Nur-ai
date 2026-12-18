// Common throwaway-email services. Sign-ups with these addresses are refused.
// Not a complete list: email confirmation and the sign-up captcha do most of the work.
const DOMAINS = new Set([
  '10minutemail.com', '10minutemail.net', '20minutemail.com', 'dispostable.com', 'emailondeck.com', 'fakeinbox.com',
  'getairmail.com', 'getnada.com', 'guerrillamail.biz', 'guerrillamail.com', 'guerrillamail.de', 'guerrillamail.net',
  'guerrillamail.org', 'guerrillamailblock.com', 'inboxkitten.com', 'maildrop.cc', 'mailinator.com', 'mailinator.net',
  'mailnesia.com', 'mailpoof.com', 'mintemail.com', 'mohmal.com', 'moakt.com', 'mytemp.email', 'sharklasers.com',
  'spamgourmet.com', 'temp-mail.io', 'temp-mail.org', 'tempail.com', 'tempmail.com', 'tempmail.dev', 'tempmail.plus',
  'tempmailo.com', 'tempr.email', 'throwawaymail.com', 'trashmail.com', 'trashmail.de', 'yopmail.com', 'yopmail.fr',
  'yopmail.net', 'emailfake.com', 'dropmail.me', '1secmail.com', '1secmail.net', 'grr.la', 'mail.tm', 'burnermail.io',
])

export const isDisposableEmail = (email) => {
  const domain = String(email || '').split('@').pop().toLowerCase()
  return DOMAINS.has(domain) || [...DOMAINS].some((d) => domain.endsWith(`.${d}`))
}
