import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useEffect } from 'react'
import Navbar from './Navbar'
import { useAuth } from '../hooks/useAuth'

function Layout() {
  const { user, loading } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()

  useEffect(() => {
    if (loading || !user || user.role === 'admin') return
    if (location.pathname === '/completar-perfil' || location.pathname === '/registro') return

    const missingProfile = !user.name?.trim() || !user.phone?.trim()
    if (missingProfile) {
      navigate(`/completar-perfil?redirect=${encodeURIComponent(location.pathname + location.search)}`, { replace: true })
    }
  }, [loading, user, location.pathname, location.search, navigate])

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50">
      <Navbar />
      <main className="pt-16">
        <Outlet />
      </main>
    </div>
  )
}

export default Layout
