// Visual building blocks for Viply's vivid look: glowing colour blobs and short-video "reel" mockups.
// Pure decoration: everything here is aria-hidden and has no data or logic.

/** Soft, slowly moving colour blobs behind a dark section. */
export function Aurora({ className = '' }) {
  return (
    <div aria-hidden="true" className={`pointer-events-none absolute inset-0 -z-10 overflow-hidden ${className}`}>
      <div className="absolute -left-[10%] -top-[20%] h-[34rem] w-[34rem] rounded-full bg-indigo-600/50 blur-[110px] animate-blob" />
      <div className="absolute right-[-8%] top-[5%] h-[30rem] w-[30rem] rounded-full bg-pop/40 blur-[110px] animate-blob [animation-delay:-6s]" />
      <div className="absolute bottom-[-25%] left-[30%] h-[28rem] w-[28rem] rounded-full bg-sunset/30 blur-[120px] animate-blob [animation-delay:-11s]" />
      <div className="absolute bottom-[10%] right-[20%] h-[16rem] w-[16rem] rounded-full bg-spark/20 blur-[100px] animate-blob [animation-delay:-3s]" />
    </div>
  )
}

// Each reel is an abstract "frame" drawn with gradients, so the page needs no stock photos.
export const REELS = [
  {
    niche: 'Coffee shop',
    hook: 'Your latte has a secret menu',
    score: '9.4',
    bg: 'radial-gradient(circle at 30% 25%, #ffb36b 0, transparent 38%), radial-gradient(circle at 70% 70%, #ff2e88 0, transparent 45%), linear-gradient(160deg, #3b0c7a, #140c24)',
    shape: 'cup',
  },
  {
    niche: 'Fitness coach',
    hook: '3 moves. 7 minutes. No gym.',
    score: '9.1',
    bg: 'radial-gradient(circle at 70% 20%, #2ef2ff 0, transparent 35%), radial-gradient(circle at 20% 80%, #7a1ff0 0, transparent 50%), linear-gradient(200deg, #0b3b5c, #0b0714)',
    shape: 'bolt',
  },
  {
    niche: 'Beauty brand',
    hook: 'Stop buying serums like this',
    score: '9.6',
    bg: 'radial-gradient(circle at 50% 30%, #ffd84a 0, transparent 30%), radial-gradient(circle at 30% 75%, #ff2e88 0, transparent 50%), linear-gradient(170deg, #ff8a2a, #6514cc)',
    shape: 'drop',
  },
  {
    niche: 'Tech startup',
    hook: 'We fired our to-do app',
    score: '8.9',
    bg: 'radial-gradient(circle at 25% 30%, #a45cff 0, transparent 40%), radial-gradient(circle at 75% 75%, #2ef2ff 0, transparent 40%), linear-gradient(140deg, #1e1433, #0b0714)',
    shape: 'grid',
  },
]

function Shape({ type }) {
  const common = 'absolute left-1/2 top-[38%] -translate-x-1/2 -translate-y-1/2 text-white/85 drop-shadow-[0_8px_30px_rgba(0,0,0,0.35)]'
  if (type === 'cup')
    return (
      <svg viewBox="0 0 64 64" className={`${common} h-16 w-16`}>
        <path d="M14 24h30v14a14 14 0 0 1-14 14h-2a14 14 0 0 1-14-14z" fill="currentColor" />
        <path d="M44 28h4a6 6 0 0 1 0 12h-4" fill="none" stroke="currentColor" strokeWidth="4" />
        <path d="M22 10c0 4 4 4 4 8M30 8c0 4 4 4 4 8" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      </svg>
    )
  if (type === 'bolt')
    return (
      <svg viewBox="0 0 64 64" className={`${common} h-16 w-16`}>
        <path d="M36 4 12 36h16l-4 24 26-34H34z" fill="currentColor" />
      </svg>
    )
  if (type === 'drop')
    return (
      <svg viewBox="0 0 64 64" className={`${common} h-16 w-16`}>
        <path d="M32 6C24 18 14 28 14 40a18 18 0 0 0 36 0C50 28 40 18 32 6z" fill="currentColor" />
        <circle cx="26" cy="40" r="5" fill="#ff2e88" opacity=".6" />
      </svg>
    )
  return (
    <svg viewBox="0 0 64 64" className={`${common} h-16 w-16`}>
      {[0, 1, 2].map((r) =>
        [0, 1, 2].map((c) => <rect key={`${r}${c}`} x={8 + c * 18} y={8 + r * 18} width="12" height="12" rx="3" fill="currentColor" opacity={(r + c) % 2 ? 0.5 : 1} />),
      )}
    </svg>
  )
}

/** A vertical short-video frame with an animated hook caption, like a reel on a phone. */
export function Reel({ reel, className = '', delay = 0, tilt = 0, compact = false }) {
  return (
    <div
      aria-hidden="true"
      style={{ '--tilt': `${tilt}deg`, animationDelay: `${delay}s` }}
      className={`relative aspect-[9/16] overflow-hidden rounded-[1.75rem] border border-white/15 shadow-[0_30px_80px_-20px_rgba(122,31,240,0.6)] animate-float motion-reduce:animate-none ${className}`}
    >
      <div className="absolute inset-0" style={{ background: reel.bg }} />
      <Shape type={reel.shape} />
      {/* top bar */}
      <div className="absolute inset-x-3 top-3 flex items-center justify-between">
        <span className="rounded-full bg-black/35 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white backdrop-blur">
          {reel.niche}
        </span>
        <span className="h-1.5 w-1.5 rounded-full bg-pop shadow-[0_0_10px_#ff2e88]" />
      </div>
      {/* hook caption */}
      <div className="absolute inset-x-3 bottom-14">
        <p
          style={{ animationDelay: `${delay}s` }}
          className={`font-display font-bold leading-tight text-white [text-shadow:0_2px_16px_rgba(0,0,0,0.55)] animate-caption motion-reduce:animate-none ${compact ? 'text-sm' : 'text-base sm:text-lg'}`}
        >
          {reel.hook}
        </p>
      </div>
      {/* score chip + progress */}
      <div className="absolute inset-x-3 bottom-3 space-y-2">
        <div className="flex items-center gap-1.5">
          <span className="rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-extrabold text-night">Hook {reel.score}</span>
          <span className="rounded-full bg-spark/90 px-2 py-0.5 text-[10px] font-extrabold text-night">✓ Checked</span>
        </div>
        <div className="h-1 overflow-hidden rounded-full bg-white/25">
          <div className="h-full w-2/3 rounded-full bg-gradient-to-r from-pop to-sunset" />
        </div>
      </div>
    </div>
  )
}
