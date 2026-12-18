import Logo from './Logo.jsx'
import { Aurora, Reel, REELS } from './Vivid.jsx'

export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="flex min-h-screen bg-white">
      <div className="flex flex-1 flex-col justify-center px-4 py-12 sm:px-6 lg:px-20">
        <div className="mx-auto w-full max-w-sm">
          <Logo />
          <h1 className="mt-10 font-display text-3xl font-bold tracking-tight text-slate-900">{title}</h1>
          <p className="mt-2 text-sm text-slate-600">{subtitle}</p>
          <div className="mt-8">{children}</div>
          <p className="mt-8 text-center text-sm text-slate-600">{footer}</p>
        </div>
      </div>
      <div className="grain relative hidden flex-1 items-center justify-center overflow-hidden bg-night lg:flex">
        <Aurora />
        <div className="relative z-[2] grid max-w-xl grid-cols-[1fr_200px] items-center gap-10 px-12 text-white">
          <div>
            <p className="font-display text-4xl font-extrabold uppercase leading-[1.05]">
              Go viral.
              <span className="block text-gradient">Effortlessly.</span>
            </p>
            <ul className="mt-8 space-y-4 text-base text-white/75">
              <li>🧬 Your Brand DNA, followed by every agent</li>
              <li>🔍 Scripts checked for quality and market fit before you see them</li>
              <li>🌐 Live market research with source links</li>
              <li>📋 Your campaign plan, executed or improved with your approval</li>
            </ul>
            <p className="mt-8 text-sm text-white/50">Early access: 3 free generations on your own brand. Payments aren’t switched on yet.</p>
          </div>
          <Reel reel={REELS[3]} tilt={3} />
        </div>
      </div>
    </div>
  )
}
