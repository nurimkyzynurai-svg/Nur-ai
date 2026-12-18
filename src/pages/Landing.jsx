import { useState } from 'react'
import { Link } from 'react-router-dom'
import Logo from '../components/Logo.jsx'
import { Aurora, Reel, REELS } from '../components/Vivid.jsx'
import { AGENTS, COMING_SOON, PLANS } from '../data.js'
import { EARLY_ACCESS_LINE } from '../components/EarlyAccess.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import FeedbackForm from '../components/FeedbackForm.jsx'
import { FAQ, FAQ_SUBTITLE, FAQ_TITLE } from '../content/faq.js'
import useReveal from '../lib/useReveal.js'

// One colour per agent card, cycling through the brand accents.
const AGENT_TINTS = [
  'from-indigo-500 to-pop',
  'from-spark to-indigo-500',
  'from-sunset to-pop',
  'from-zest to-sunset',
  'from-pop to-indigo-600',
  'from-indigo-400 to-spark',
  'from-pop to-sunset',
  'from-spark to-zest',
  'from-indigo-600 to-indigo-400',
  'from-sunset to-zest',
]

function Eyebrow({ children }) {
  return (
    <p className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3.5 py-1 text-xs font-bold uppercase tracking-[0.2em] text-white/80">
      <span className="h-1.5 w-1.5 rounded-full bg-spark shadow-[0_0_10px_#2ef2ff]" />
      {children}
    </p>
  )
}

function Nav() {
  const { user } = useAuth()
  const [open, setOpen] = useState(false)
  const links = [
    ['#agents', 'AI Agents'],
    ['#how', 'How it works'],
    ['#pricing', 'Pricing'],
    ['#faq', 'FAQ'],
  ]

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-night/70 backdrop-blur-xl">
      <nav className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Logo dark />
        <div className="hidden items-center gap-1 md:flex">
          {links.map(([href, label]) => (
            <a key={href} href={href} className="rounded-full px-4 py-2 text-sm font-semibold text-white/70 transition hover:bg-white/10 hover:text-white">
              {label}
            </a>
          ))}
        </div>
        <div className="hidden items-center gap-3 md:flex">
          {user ? (
            <Link to="/dashboard" className="btn-pop !px-5 !py-2 text-sm">
              Dashboard
            </Link>
          ) : (
            <>
              <Link to="/login" className="rounded-full px-4 py-2 text-sm font-semibold text-white/80 hover:text-white">Log in</Link>
              <Link to="/register" className="btn-pop !px-5 !py-2 text-sm">
                Get early access
              </Link>
            </>
          )}
        </div>
        <button className="rounded-md p-2 text-white md:hidden" onClick={() => setOpen(!open)} aria-label="Toggle menu" aria-expanded={open}>
          <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
            {open ? <path d="M6 18L18 6M6 6l12 12" /> : <path d="M4 6h16M4 12h16M4 18h16" />}
          </svg>
        </button>
      </nav>
      {open && (
        <div className="space-y-1 border-t border-white/10 bg-night px-4 py-3 md:hidden">
          {links.map(([href, label]) => (
            <a key={href} href={href} onClick={() => setOpen(false)} className="block rounded-lg px-3 py-2 font-semibold text-white/80 hover:bg-white/10">
              {label}
            </a>
          ))}
          <Link to={user ? '/dashboard' : '/login'} className="block rounded-lg px-3 py-2 font-semibold text-white/80 hover:bg-white/10">
            {user ? 'Dashboard' : 'Log in'}
          </Link>
          {!user && (
            <Link to="/register" className="btn-pop mt-2 w-full">
              Get early access
            </Link>
          )}
        </div>
      )}
    </header>
  )
}

function Hero() {
  return (
    <section className="grain relative overflow-hidden bg-night text-white">
      <Aurora />
      {/* faint grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 opacity-[0.15] [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]"
        style={{ backgroundImage: 'linear-gradient(rgba(255,255,255,.08) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.08) 1px, transparent 1px)', backgroundSize: '56px 56px' }}
      />
      <div className="relative z-[2] mx-auto grid max-w-7xl items-center gap-14 px-4 pb-24 pt-16 sm:px-6 sm:pt-24 lg:grid-cols-[1.05fr_1fr] lg:pb-32">
        <div className="text-center lg:text-left">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-1.5 text-sm font-semibold text-white/90 backdrop-blur">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-pop opacity-75 motion-reduce:animate-none" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-pop" />
            </span>
            Early access · 10 AI agents, one content team
          </span>
          <h1 className="mt-8 font-display text-5xl font-extrabold uppercase leading-[0.95] tracking-tight sm:text-7xl xl:text-[5.5rem]">
            Go viral.
            <span className="mt-2 block text-gradient animate-shine motion-reduce:animate-none">Effortlessly.</span>
          </h1>
          <p className="mx-auto mt-7 max-w-xl text-lg text-white/70 sm:text-xl lg:mx-0">
            Tell Viply your niche, voice and goal. A team of AI agents researches today’s market, proposes ideas and writes
            hooks, scripts and captions — and checks the work before you see it. You film and post.
          </p>
          <div className="mt-10 flex flex-col items-center gap-4 sm:flex-row sm:justify-center lg:justify-start">
            <Link to="/register" className="btn-pop w-full text-base sm:w-auto">
              Try it on your brand
              <span aria-hidden="true">→</span>
            </Link>
            <a
              href="#agents"
              className="w-full rounded-full border border-white/20 bg-white/5 px-7 py-3.5 text-center font-semibold text-white backdrop-blur transition hover:border-white/40 hover:bg-white/10 sm:w-auto"
            >
              Meet the agents
            </a>
          </div>
          <p className="mx-auto mt-6 max-w-xl text-sm text-white/50 lg:mx-0">{EARLY_ACCESS_LINE}</p>
        </div>

        {/* Reel wall */}
        <div className="relative mx-auto w-full max-w-xl">
          <div className="grid grid-cols-3 items-center gap-3 sm:gap-5">
            <Reel reel={REELS[0]} tilt={-4} delay={0} className="translate-y-8" compact />
            <Reel reel={REELS[2]} tilt={0} delay={1.6} className="scale-110" />
            <Reel reel={REELS[1]} tilt={4} delay={3.2} className="translate-y-10" compact />
          </div>
          {/* floating chips */}
          <div className="absolute -left-2 top-6 hidden rounded-2xl border border-white/15 bg-night-2/80 px-4 py-3 shadow-xl backdrop-blur sm:block animate-float motion-reduce:animate-none [animation-delay:-2s]">
            <p className="text-[11px] font-bold uppercase tracking-wider text-white/50">Quality agent</p>
            <p className="mt-0.5 text-sm font-bold text-white">Sent back with fixes → <span className="text-spark">passed</span></p>
          </div>
          <div className="absolute -right-2 bottom-2 hidden rounded-2xl border border-white/15 bg-night-2/80 px-4 py-3 shadow-xl backdrop-blur sm:block animate-float motion-reduce:animate-none [animation-delay:-4s]">
            <p className="text-[11px] font-bold uppercase tracking-wider text-white/50">Market fit</p>
            <p className="mt-0.5 text-sm font-bold text-white">Why it can work <span className="text-zest">now</span> + sources</p>
          </div>
          <p className="mt-16 text-center text-xs text-white/40">Illustrations of the hooks and checks Viply makes for a brand.</p>
        </div>
      </div>
    </section>
  )
}

function Ticker() {
  const words = ['Brand DNA', 'Market research', 'Ideas', 'Hooks', 'Scripts', 'Quality check', 'Market fit', 'Captions', 'TikTok', 'Reels', 'Shorts', 'LinkedIn', 'Threads']
  const row = [...words, ...words]
  return (
    <div className="relative z-10 -mt-6 -rotate-[1.5deg] overflow-hidden bg-pop-gradient py-4 shadow-[0_20px_60px_-20px_rgba(255,46,136,0.7)]">
      <div className="flex w-max animate-marquee gap-8 whitespace-nowrap motion-reduce:animate-none" aria-hidden="true">
        {row.map((w, i) => (
          <span key={i} className="flex items-center gap-8 font-display text-lg font-bold uppercase tracking-wide text-white sm:text-xl">
            {w}
            <span className="text-night/70">✦</span>
          </span>
        ))}
      </div>
      <p className="sr-only">{words.join(', ')}</p>
    </div>
  )
}

function Agents() {
  return (
    <section id="agents" className="relative overflow-hidden bg-night py-28 text-white">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="mx-auto max-w-3xl text-center" data-reveal>
          <Eyebrow>Your AI team</Eyebrow>
          <h2 className="mt-5 font-display text-4xl font-bold uppercase leading-tight tracking-tight sm:text-5xl">
            10 agents that <span className="text-gradient">check each other’s work</span>
          </h2>
          <p className="mt-5 text-lg text-white/65">
            Each agent is a specialist. Together they take you from market research to a ready-to-film script and captions.
          </p>
        </div>
        <div className="mt-16 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {AGENTS.map((agent, i) => (
            <div
              key={agent.name}
              data-reveal
              style={{ '--reveal-delay': `${(i % 5) * 70}ms` }}
              className="group relative overflow-hidden rounded-3xl border border-white/10 bg-night-2 p-6 transition duration-300 hover:-translate-y-1.5 hover:border-white/25"
            >
              <div className={`pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-gradient-to-br ${AGENT_TINTS[i % AGENT_TINTS.length]} opacity-20 blur-2xl transition duration-500 group-hover:scale-150 group-hover:opacity-50`} />
              <div className="relative flex items-center justify-between">
                <span className={`grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br ${AGENT_TINTS[i % AGENT_TINTS.length]} text-2xl shadow-lg`}>
                  {agent.icon}
                </span>
                <span className="font-display text-sm font-bold text-white/25">{String(i + 1).padStart(2, '0')}</span>
              </div>
              <h3 className="relative mt-5 font-display text-base font-bold">{agent.name}</h3>
              <p className="relative mt-2 text-sm leading-relaxed text-white/60">{agent.desc}</p>
            </div>
          ))}
        </div>

        <div className="mt-14 rounded-3xl border border-dashed border-white/20 bg-white/[0.03] p-6 sm:p-8" data-reveal>
          <div className="flex flex-wrap items-center gap-3">
            <span className="rounded-full bg-zest px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-night">Coming soon</span>
            <p className="text-sm text-white/60">Planned, not available yet. We’ll announce each one when it’s ready.</p>
          </div>
          <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {COMING_SOON.map((item) => (
              <li key={item.name} className="flex gap-3 rounded-2xl border border-white/10 bg-night-2/70 p-4">
                <span className="grid h-10 w-10 flex-none place-items-center rounded-xl bg-white/5 text-xl opacity-70 grayscale">{item.icon}</span>
                <span>
                  <span className="block font-semibold text-white/85">{item.name}</span>
                  <span className="block text-sm text-white/50">{item.desc}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}

function HowItWorks() {
  const steps = [
    ['Set up your Brand DNA', 'Share a few of your best posts and answer five short questions about your voice. You do this once.', 'from-indigo-500 to-pop'],
    ['Create or bring your plan', 'Generate a single piece, or enter your campaign plan — executed exactly as written or improved with your approval.', 'from-pop to-sunset'],
    ['Review, film and post', 'Get hooks, a checked script, captions and a market-fit note with sources. You film it and post it yourself.', 'from-sunset to-zest'],
  ]
  return (
    <section id="how" className="grain relative overflow-hidden bg-night-2 py-28 text-white">
      <Aurora className="opacity-40" />
      <div className="relative z-[2] mx-auto max-w-7xl px-4 sm:px-6">
        <div className="mx-auto max-w-3xl text-center" data-reveal>
          <Eyebrow>How it works</Eyebrow>
          <h2 className="mt-5 font-display text-4xl font-bold uppercase leading-tight tracking-tight sm:text-5xl">
            From your brand to <span className="text-gradient">ready-to-film</span> content
          </h2>
        </div>
        <div className="relative mt-16 grid gap-6 md:grid-cols-3">
          <div aria-hidden="true" className="absolute left-[16%] right-[16%] top-14 hidden h-px bg-gradient-to-r from-indigo-500 via-pop to-zest md:block" />
          {steps.map(([title, desc, tint], i) => (
            <div
              key={title}
              data-reveal
              style={{ '--reveal-delay': `${i * 120}ms` }}
              className="relative rounded-3xl border border-white/10 bg-night/70 p-8 backdrop-blur"
            >
              <span className={`relative grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br ${tint} font-display text-2xl font-extrabold text-white shadow-lg`}>
                {i + 1}
              </span>
              <h3 className="mt-7 font-display text-xl font-bold">{title}</h3>
              <p className="mt-3 leading-relaxed text-white/65">{desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

function Pricing() {
  return (
    <section id="pricing" className="relative overflow-hidden bg-night py-28 text-white">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="mx-auto max-w-2xl text-center" data-reveal>
          <Eyebrow>Pricing</Eyebrow>
          <h2 className="mt-5 font-display text-4xl font-bold uppercase tracking-tight sm:text-5xl">Simple plans</h2>
          <p className="mt-5 text-lg text-white/65">{EARLY_ACCESS_LINE}</p>
          <p className="mt-2 text-sm text-white/45">Payments aren’t switched on yet — no one is charged today.</p>
        </div>
        <div className="mx-auto mt-16 grid max-w-6xl items-stretch gap-6 lg:grid-cols-3">
          {PLANS.map((plan, i) => (
            <div
              key={plan.id}
              data-reveal
              style={{ '--reveal-delay': `${i * 100}ms`, ...(plan.popular ? { '--ring-fill': '#1a0f2e' } : {}) }}
              className={`relative flex flex-col rounded-[2rem] p-8 ${
                plan.popular ? 'ring-pop shadow-[0_30px_100px_-30px_rgba(255,46,136,0.7)] lg:-mt-4 lg:mb-4' : 'border border-white/10 bg-night-2'
              }`}
            >
              {plan.popular && (
                <span className="absolute -top-4 left-1/2 -translate-x-1/2 rounded-full bg-pop-gradient px-4 py-1.5 text-xs font-extrabold uppercase tracking-wider text-white shadow-lg">
                  Most popular
                </span>
              )}
              <h3 className="font-display text-lg font-bold">{plan.name}</h3>
              <p className="mt-2 text-sm text-white/55">{plan.tagline}</p>
              <p className="mt-6 flex items-baseline gap-1">
                <span className={`font-display text-5xl font-extrabold tracking-tight ${plan.popular ? 'text-gradient' : ''}`}>${plan.price}</span>
                <span className="text-white/50">/month</span>
              </p>
              <ul className="mt-8 flex-1 space-y-3 text-sm">
                {plan.features.map((f) => (
                  <li key={f.text} className={`flex items-start gap-3 ${f.soon ? 'opacity-70' : ''}`}>
                    {f.soon ? (
                      <span aria-hidden="true" className="mt-1 h-3.5 w-3.5 flex-none rounded-full border-2 border-white/30" />
                    ) : (
                      <span aria-hidden="true" className="mt-0.5 grid h-5 w-5 flex-none place-items-center rounded-full bg-gradient-to-br from-spark to-indigo-500 text-[11px] font-black text-night">
                        ✓
                      </span>
                    )}
                    <span className="text-white/80">
                      {f.text}
                      {f.soon && (
                        <span className="ml-2 rounded-full bg-zest/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-zest">Coming soon</span>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
              <Link
                to={`/register?plan=${plan.id}`}
                className={
                  plan.popular
                    ? 'btn-pop mt-8 w-full'
                    : 'mt-8 block rounded-full border border-white/20 px-6 py-3.5 text-center font-semibold text-white transition hover:border-white/50 hover:bg-white/10'
                }
              >
                Try free · {plan.name}
              </Link>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

function CTA() {
  return (
    <section className="bg-night px-4 py-20 sm:px-6">
      <div className="grain relative mx-auto max-w-6xl overflow-hidden rounded-[2.5rem] bg-pop-gradient px-8 py-20 text-center text-white" data-reveal>
        <div aria-hidden="true" className="absolute -left-16 -top-24 h-72 w-72 rounded-full bg-spark/40 blur-3xl animate-blob" />
        <div aria-hidden="true" className="absolute -bottom-24 -right-10 h-80 w-80 rounded-full bg-zest/40 blur-3xl animate-blob [animation-delay:-7s]" />
        <div className="relative z-[2]">
          <h2 className="font-display text-4xl font-extrabold uppercase leading-tight tracking-tight sm:text-6xl">Try it on your own brand</h2>
          <p className="mx-auto mt-5 max-w-xl text-lg text-white/85">{EARLY_ACCESS_LINE}</p>
          <Link
            to="/register"
            className="mt-10 inline-flex items-center gap-2 rounded-full bg-night px-9 py-4 font-bold text-white shadow-2xl transition hover:-translate-y-0.5 hover:bg-black"
          >
            Get early access <span aria-hidden="true">→</span>
          </Link>
        </div>
      </div>
    </section>
  )
}

function FaqItem({ item, index, open, onToggle }) {
  const id = `faq-${index}`
  return (
    <li className="border-b border-white/10 last:border-b-0">
      <h3>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          aria-controls={`${id}-panel`}
          id={`${id}-button`}
          className="flex w-full items-center justify-between gap-4 rounded-lg py-5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-spark focus-visible:ring-offset-4 focus-visible:ring-offset-night-2"
        >
          <span className="text-base font-bold text-white sm:text-lg">{item.q}</span>
          <span
            aria-hidden="true"
            className={`grid h-9 w-9 flex-none place-items-center rounded-full text-lg font-bold transition duration-300 ${
              open ? 'rotate-45 bg-pop-gradient text-white' : 'border border-white/20 text-white/80'
            }`}
          >
            +
          </span>
        </button>
      </h3>
      <div
        id={`${id}-panel`}
        role="region"
        aria-labelledby={`${id}-button`}
        className={`grid transition-all duration-300 ${open ? 'grid-rows-[1fr] pb-5' : 'grid-rows-[0fr]'}`}
      >
        <div className="overflow-hidden">
          <p className="max-w-3xl leading-relaxed text-white/65">{item.a}</p>
        </div>
      </div>
    </li>
  )
}

function Faq() {
  const [open, setOpen] = useState(0)
  return (
    <section id="faq" className="bg-night py-24 text-white">
      <div className="mx-auto max-w-4xl px-4 sm:px-6">
        <div className="text-center" data-reveal>
          <Eyebrow>FAQ</Eyebrow>
          <h2 className="mt-5 font-display text-3xl font-bold uppercase tracking-tight sm:text-4xl">{FAQ_TITLE}</h2>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-white/60">{FAQ_SUBTITLE}</p>
        </div>
        <ul className="mt-12 rounded-[2rem] border border-white/10 bg-night-2 px-5 sm:px-8" data-reveal>
          {FAQ.map((item, i) => (
            <FaqItem key={item.q} item={item} index={i} open={open === i} onToggle={() => setOpen(open === i ? -1 : i)} />
          ))}
        </ul>
      </div>
    </section>
  )
}

// Shown only if VITE_CONTACT_EMAIL is set in .env; otherwise the contact block shows just the form.
const CONTACT_EMAIL = (import.meta.env.VITE_CONTACT_EMAIL || '').trim()

function Footer() {
  return (
    <footer id="contact" className="grain relative overflow-hidden border-t border-white/10 bg-night-2 text-white">
      <Aurora className="opacity-30" />
      <div className="relative z-[2] mx-auto grid max-w-7xl gap-12 px-4 py-20 sm:px-6 lg:grid-cols-[1fr_460px]">
        <div>
          <Eyebrow>Contact</Eyebrow>
          <h2 className="mt-5 font-display text-3xl font-bold uppercase tracking-tight sm:text-4xl">Partnerships and support</h2>
          <p className="mt-4 max-w-md text-white/65">
            Questions, problems, partnership ideas or early-access requests — send us a message and a real person will read it.
          </p>
          {CONTACT_EMAIL && (
            <p className="mt-6">
              <span className="block text-xs font-semibold uppercase tracking-wide text-white/45">Email</span>
              <a href={`mailto:${CONTACT_EMAIL}`} className="mt-1 inline-block break-all font-display text-xl font-bold text-white underline decoration-pop decoration-2 underline-offset-4">
                {CONTACT_EMAIL}
              </a>
            </p>
          )}
          <div className="mt-12 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-6">
            <Logo dark />
            <p className="text-sm text-white/45">© {new Date().getFullYear()} Viply. All rights reserved.</p>
          </div>
        </div>
        <div className="rounded-[2rem] bg-white p-6 text-slate-900 shadow-2xl shadow-black/40">
          <FeedbackForm source="landing" defaultType="question" />
        </div>
      </div>
    </footer>
  )
}

export default function Landing() {
  useReveal()
  return (
    <div className="bg-night">
      <Nav />
      <main>
        <Hero />
        <Ticker />
        <Agents />
        <HowItWorks />
        <Pricing />
        <CTA />
        <Faq />
      </main>
      <Footer />
    </div>
  )
}
