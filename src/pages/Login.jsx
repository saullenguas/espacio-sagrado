import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import arcturusSeal from '../assets/arcturus-seal-login.webp'

function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [rememberMe, setRememberMe] = useState(false)
  const [error, setError] = useState('')
  const { login, loginWithGoogle } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  const redirectTo = searchParams.get('redirect') || '/'
  const registerPath = redirectTo === '/'
    ? '/registro'
    : `/registro?redirect=${encodeURIComponent(redirectTo)}`

  const handleLogin = async (e) => {
    e.preventDefault()
    setError('')

    if (!email || !password) {
      setError('Por favor, completa todos los campos.')
      return
    }

    try {
      await login(email, password)
      navigate(redirectTo, { replace: true })
    } catch (error) {
      console.error('Error al iniciar sesión:', error)
      if (
        error.code === 'auth/user-not-found' ||
        error.code === 'auth/wrong-password' ||
        error.code === 'auth/invalid-credential' ||
        error.code === 'auth/invalid-email'
      ) {
        setError('Correo o contraseña incorrectos.')
      } else {
        setError('Ocurrió un error al iniciar sesión. Inténtalo de nuevo.')
      }
    }
  }

  const handleGoogleLogin = async () => {
    setError('')
    try {
      await loginWithGoogle()
      navigate(redirectTo, { replace: true })
    } catch (error) {
      console.error('Error al continuar con Google:', error)
      if (error.code === 'auth/popup-closed-by-user') return
      if (error.code === 'auth/account-exists-with-different-credential') {
        setError('Ya existe una cuenta con este correo. Entra con correo y contraseña.')
      } else {
        setError('No se pudo iniciar con Google. Intenta de nuevo.')
      }
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-indigo-50 via-white to-purple-50 px-4 py-10">
      <div className="relative bg-white p-6 sm:p-10 rounded-3xl shadow-xl w-full max-w-md border border-white/70">
          <div
            className="mx-auto mb-5 h-20 w-20 overflow-hidden border border-indigo-100 bg-white shadow-[0_12px_30px_rgba(79,70,229,0.16)]"
            style={{ borderRadius: '9999px', padding: '3px' }}
          >
            <img
              src={arcturusSeal}
              alt="Sello Arcturus Melquizedec"
              className="h-full w-full object-cover"
              style={{ borderRadius: '9999px' }}
            />
          </div>

          <h1 className="text-3xl sm:text-4xl font-semibold text-indigo-900 mb-2 text-center leading-tight text-balance">
            Arcturus Melquizedec
          </h1>
          <p className="text-indigo-500 text-center mb-8">Escuela de conciencia</p>

          <button
            type="button"
            onClick={handleGoogleLogin}
            className="mb-5 flex w-full items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 font-semibold text-slate-700 shadow-sm transition hover:border-indigo-200 hover:bg-indigo-50"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white text-base font-bold text-indigo-600 shadow-sm">
              G
            </span>
            Continuar con Google
          </button>

          <div className="mb-5 flex items-center gap-3 text-xs text-slate-400">
            <span className="h-px flex-1 bg-slate-200" />
            <span>o entra con correo</span>
            <span className="h-px flex-1 bg-slate-200" />
          </div>

          <form onSubmit={handleLogin} className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Correo electronico
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-indigo-400 focus:border-indigo-400 outline-none transition bg-gray-50/50"
                placeholder="tu@correo.com"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Contrasena
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-gray-300 bg-gray-50/50 px-4 py-2.5 pr-20 outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400"
                  placeholder="********"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(prev => !prev)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg px-3 py-1 text-sm font-semibold text-indigo-600 transition hover:bg-indigo-50 hover:text-indigo-800"
                >
                  {showPassword ? 'Ocultar' : 'Ver'}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-4 text-sm">
              <label className="flex items-center gap-2 text-gray-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-400"
                />
                Recordar sesión
              </label>
              <Link
                to="/reset-password"
                className="text-indigo-600 hover:text-indigo-800 hover:underline transition"
              >
                ¿Olvidaste tu contraseña?
              </Link>
            </div>

            {error && (
              <p className="text-red-500 text-sm text-center bg-red-50 py-2 px-4 rounded-lg">
                {error}
              </p>
            )}

            <button
              type="submit"
              className="w-full bg-indigo-600 text-white py-2.5 rounded-xl font-semibold hover:bg-indigo-700 transition duration-200"
            >
              Iniciar sesión
            </button>
          </form>

          <p className="text-center text-sm text-gray-500 mt-6">
            No tienes cuenta?{' '}
            <Link to={registerPath} className="text-indigo-700 font-medium hover:underline">
              Registrate aqui
            </Link>
          </p>
      </div>
    </div>
  )
}

export default Login
