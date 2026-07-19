import { memo } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { signOut } from 'firebase/auth'
import { auth } from '../firebase/config'
import { useAuth } from '../hooks/useAuth'
import { useSettings } from '../context/SettingsContext'
import { prefetchCourses } from '../services/courseService'

function Navbar() {
  const { user } = useAuth()
  const { settings } = useSettings()
  const navigate = useNavigate()
  const location = useLocation()
  const displayName = user?.name || user?.email

  const handleLogout = async () => {
    try {
      await signOut(auth)
      navigate('/login', { replace: true })
    } catch (error) {
      console.error('Error al cerrar sesión:', error)
    }
  }

  const isActive = (path) => {
    if (path === '/') return location.pathname === '/'
    return location.pathname.startsWith(path)
  }

  const linkClass = (path) =>
    `px-3 py-2 rounded-lg text-sm font-medium transition ${
      isActive(path)
        ? 'bg-indigo-100 text-indigo-700'
        : 'text-slate-600 hover:text-slate-800 hover:bg-slate-100'
    }`

  return (
    <nav className="sticky top-0 z-50 backdrop-blur-md bg-white/75 border-b border-white/40 shadow-[0_4px_20px_rgba(120,100,255,0.05)]">
      <div className="max-w-6xl mx-auto px-6 py-3 flex justify-between items-center">

        <Link
          to="/"
          className="flex items-center gap-2 text-xl font-bold text-indigo-600 hover:text-indigo-700 transition"
        >
          {settings.logoUrl && (
            <img
              src={settings.logoUrl}
              alt={settings.schoolName}
              className="h-8 w-8 object-contain rounded"
              onError={(e) => { e.target.style.display = 'none' }}
            />
          )}
          <span className="hidden sm:inline">{settings.schoolName}</span>
        </Link>

        <div className="flex items-center gap-1">
          <Link to="/" className={linkClass('/')}>Inicio</Link>
          <Link
            to="/suscribirse"
            className={linkClass('/suscribirse')}
            onMouseEnter={prefetchCourses}
            onFocus={prefetchCourses}
            onTouchStart={prefetchCourses}
          >
            Cursos
          </Link>
          {user?.role === 'admin' && (
            <Link to="/admin" className={linkClass('/admin')}>Admin</Link>
          )}
        </div>

        <div className="flex items-center gap-3">
          {user ? (
            <>
              <Link
                to="/perfil"
                className="rounded-lg bg-indigo-50 px-3 py-2 text-sm font-medium text-indigo-700 transition hover:bg-indigo-100 hover:text-indigo-800 md:bg-transparent md:px-0 md:py-0 md:text-slate-500 md:hover:bg-transparent md:hover:text-indigo-600"
              >
                <span className="md:hidden">Perfil</span>
                <span className="hidden md:inline">{displayName}</span>
              </Link>
              <button
                onClick={handleLogout}
                className="bg-slate-100 text-slate-700 px-4 py-2 rounded-lg hover:bg-slate-200 transition text-sm font-medium"
              >
                Cerrar sesión
              </button>
            </>
          ) : (
            <Link
              to="/login"
              className="bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 transition text-sm font-medium shadow-sm"
            >
              Iniciar sesión
            </Link>
          )}
        </div>
      </div>
    </nav>
  )
}


export default memo(Navbar)
