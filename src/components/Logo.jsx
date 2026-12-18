import { Link } from 'react-router-dom'

/** Viply mark: a play-button "V" on the brand gradient. `dark` sets the wordmark for dark backgrounds. */
export function LogoMark({ className = 'h-8 w-8' }) {
  return (
    <span className={`relative grid flex-none place-items-center rounded-[10px] bg-pop-gradient text-white shadow-[0_6px_20px_-6px_rgba(255,46,136,0.8)] ${className}`}>
      <svg viewBox="0 0 32 32" className="h-[62%] w-[62%]" aria-hidden="true">
        <path d="M8 9.5l8 14 8-14" fill="none" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="25.5" cy="6.5" r="2.4" fill="#2ef2ff" />
      </svg>
    </span>
  )
}

export default function Logo({ className = '', compact = false, dark = false }) {
  const word = dark ? 'text-white' : 'text-slate-900'
  return (
    <Link to="/" className={`flex items-center gap-2 font-display text-xl font-bold tracking-tight ${className}`}>
      <LogoMark />
      <span className={compact ? `hidden sm:inline ${word}` : word}>viply</span>
    </Link>
  )
}
