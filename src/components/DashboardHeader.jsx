import { NavLink } from 'react-router-dom'
import Logo from './Logo.jsx'
import FeedbackButton from './FeedbackButton.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { PLANS } from '../data.js'

const TABS = [
  ['/dashboard', 'Overview', 'Home'],
  ['/dashboard/create', 'Create Content', 'Create'],
  ['/dashboard/plan', 'Content Plan', 'Plan'],
]
const ADMIN_TAB = ['/admin/market-intel', 'Market Intel', 'Intel']

// Who sees the admin tab: the server marks team accounts (ADMIN_EMAILS in .env), so the list
// never ships in the website's code. The admin API itself is protected by ADMIN_TOKEN on the server.
export const isAdmin = (user) => Boolean(user?.isAdmin)

export default function DashboardHeader() {
  const { user, logout } = useAuth()
  const plan = PLANS.find((p) => p.id === user.plan) || PLANS[1]
  const tabs = isAdmin(user) ? [...TABS, ADMIN_TAB] : TABS

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-white/10 bg-night/95 text-white backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3 sm:gap-6">
            <Logo compact dark />
            <nav className="flex min-w-0 gap-1 overflow-x-auto">
              {tabs.map(([to, label, short]) => (
                <NavLink
                  key={to}
                  to={to}
                  end
                  className={({ isActive }) =>
                    `whitespace-nowrap rounded-full px-2.5 py-1.5 text-sm font-semibold transition sm:px-3.5 ${isActive ? 'bg-pop-gradient text-white shadow-[0_6px_20px_-8px_rgba(255,46,136,0.9)]' : 'text-white/65 hover:bg-white/10 hover:text-white'}`
                  }
                >
                  <span className="hidden sm:inline">{label}</span>
                  <span className="sm:hidden">{short}</span>
                </NavLink>
              ))}
            </nav>
          </div>
          <div className="flex flex-none items-center gap-4">
            <span className="hidden rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-semibold text-zest lg:inline">Early access · {plan.name}</span>
            <div className="hidden text-right lg:block">
              <p className="text-sm font-semibold text-white">{user.name}</p>
              <p className="text-xs text-white/50">{user.email}</p>
            </div>
            <button onClick={logout} className="whitespace-nowrap rounded-full border border-white/20 px-3.5 py-1.5 text-sm font-semibold text-white/80 transition hover:border-white/50 hover:text-white">
              Log out
            </button>
          </div>
        </div>
      </header>
      <FeedbackButton email={user.email} />
    </>
  )
}
