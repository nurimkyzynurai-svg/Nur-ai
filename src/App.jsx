import { Navigate, Route, Routes } from 'react-router-dom'
import Landing from './pages/Landing.jsx'
import Login from './pages/Login.jsx'
import Register from './pages/Register.jsx'
import ForgotPassword from './pages/ForgotPassword.jsx'
import ResetPassword from './pages/ResetPassword.jsx'
import AuthCallback from './pages/AuthCallback.jsx'
import Dashboard from './pages/Dashboard.jsx'
import CreateContent from './pages/CreateContent.jsx'
import MarketIntel from './pages/MarketIntel.jsx'
import ContentPlan from './pages/ContentPlan.jsx'
import { useAuth } from './context/AuthContext.jsx'

function RequireAuth({ children }) {
  const { user, ready } = useAuth()
  if (!user) return <Navigate to="/login" replace />
  // Wait until the account's saved data (Brand DNA, plans, calendar) is loaded from the server.
  if (!ready) return <div className="flex min-h-screen items-center justify-center text-sm text-slate-500">Loading your workspace…</div>
  return children
}

function GuestOnly({ children }) {
  const { user } = useAuth()
  return user ? <Navigate to="/dashboard" replace /> : children
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<GuestOnly><Login /></GuestOnly>} />
      <Route path="/register" element={<GuestOnly><Register /></GuestOnly>} />
      <Route path="/forgot-password" element={<GuestOnly><ForgotPassword /></GuestOnly>} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/auth/callback" element={<AuthCallback />} />
      <Route path="/dashboard" element={<RequireAuth><Dashboard /></RequireAuth>} />
      <Route path="/dashboard/create" element={<RequireAuth><CreateContent /></RequireAuth>} />
      <Route path="/dashboard/plan" element={<RequireAuth><ContentPlan /></RequireAuth>} />
      <Route path="/admin/market-intel" element={<RequireAuth><MarketIntel /></RequireAuth>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
