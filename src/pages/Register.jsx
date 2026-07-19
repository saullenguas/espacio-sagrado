import { useState, useEffect } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'

const normalizePhone = (value) => value.replace(/[^\d+]/g, '').trim()

const buildPostRegisterRedirect = (searchParams) => {
  const redirect = searchParams.get('redirect')
  const type = searchParams.get('type') || 'premium'
  const courseId = searchParams.get('courseId') || ''
  const checkoutRedirect = `/checkout?type=${encodeURIComponent(type)}&courseId=${encodeURIComponent(courseId)}`

  if (!redirect) return checkoutRedirect
  if (redirect === '/checkout') return checkoutRedirect
  if (!redirect.startsWith('/') || redirect.startsWith('//')) return '/'
  return redirect
}

function Register() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()

  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [pendingRedirect, setPendingRedirect] = useState(null)
  const { register, loginWithGoogle, refreshUser, user } = useAuth()

  useEffect(() => {
    if (user && pendingRedirect) {
      navigate(pendingRedirect, { replace: true })
    }
  }, [user, pendingRedirect, navigate])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    const cleanName = name.trim().replace(/\s+/g, ' ')
    const cleanPhone = normalizePhone(phone)

    if (cleanName.length < 2) {
      setError('Ingresa tu nombre completo.')
      return
    }

    if (cleanPhone.replace(/\D/g, '').length < 8) {
      setError('Ingresa un teléfono válido.')
      return
    }

    if (password !== confirmPassword) {
      setError('Las contraseñas no coinciden.')
      return
    }

    if (password.length < 6) {
      setError('La contraseña debe tener al menos 6 caracteres.')
      return
    }

    try {
      setLoading(true)
      await register(email.trim(), password, {
        name: cleanName,
        phone: cleanPhone,
      })
      await refreshUser()

      setPendingRedirect(buildPostRegisterRedirect(searchParams))
    } catch (err) {
      if (err.code === 'auth/email-already-in-use') {
        setError('Ya existe una cuenta con este correo.')
      } else if (err.code === 'auth/invalid-email') {
        setError('El formato del correo no es válido.')
      } else {
        setError(err.message || 'Error al crear la cuenta.')
      }
      setLoading(false)
    }
  }

  const handleGoogleRegister = async () => {
    setError('')
    try {
      setLoading(true)
      await loginWithGoogle()
      await refreshUser()
      setPendingRedirect(buildPostRegisterRedirect(searchParams))
    } catch (err) {
      if (err.code === 'auth/popup-closed-by-user') {
        setLoading(false)
        return
      }
      if (err.code === 'auth/account-exists-with-different-credential') {
        setError('Ya existe una cuenta con este correo. Inicia sesión con correo y contraseña.')
      } else {
        setError(err.message || 'No se pudo continuar con Google.')
      }
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-indigo-50 via-white to-purple-50 px-4">
      <div className="bg-white rounded-2xl shadow-lg border border-slate-200 p-8 w-full max-w-md">
        <div className="text-center mb-6">
          <h1 className="text-3xl font-bold text-slate-800">Crear cuenta</h1>
          <p className="text-slate-500 mt-2">Únete a Arcturus Melquizedec</p>
        </div>

        {error && (
          <div className="bg-red-50 text-red-600 p-3 rounded-lg mb-4 text-sm border border-red-200">
            {error}
            {error.includes('correo') && (
              <Link to="/login" className="block mt-1 text-indigo-600 hover:underline font-medium">
                Ir a iniciar sesión
              </Link>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={handleGoogleRegister}
          disabled={loading}
          className="mb-5 flex w-full items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 font-semibold text-slate-700 shadow-sm transition hover:border-indigo-200 hover:bg-indigo-50 disabled:opacity-50"
        >
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white text-base font-bold text-indigo-600 shadow-sm">
            G
          </span>
          Continuar con Google
        </button>

        <div className="mb-5 flex items-center gap-3 text-xs text-slate-400">
          <span className="h-px flex-1 bg-slate-200" />
          <span>o crea tu cuenta manualmente</span>
          <span className="h-px flex-1 bg-slate-200" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Nombre completo
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              autoComplete="name"
              className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none transition"
              placeholder="Tu nombre"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Teléfono
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
              autoComplete="tel"
              className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none transition"
              placeholder="Tu teléfono"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Correo electrónico
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none transition"
              placeholder="tu@correo.com"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Contraseña
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
                autoComplete="new-password"
                className="w-full rounded-lg border border-slate-300 px-4 py-2 pr-20 outline-none transition focus:ring-2 focus:ring-indigo-500"
                placeholder="Mínimo 6 caracteres"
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

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Confirmar contraseña
            </label>
            <div className="relative">
              <input
                type={showConfirmPassword ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                minLength={6}
                autoComplete="new-password"
                className="w-full rounded-lg border border-slate-300 px-4 py-2 pr-20 outline-none transition focus:ring-2 focus:ring-indigo-500"
                placeholder="Repite la contraseña"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword(prev => !prev)}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg px-3 py-1 text-sm font-semibold text-indigo-600 transition hover:bg-indigo-50 hover:text-indigo-800"
              >
                {showConfirmPassword ? 'Ocultar' : 'Ver'}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-gradient-to-r from-indigo-600 to-purple-600 text-white py-2.5 rounded-lg font-semibold hover:from-indigo-700 hover:to-purple-700 transition shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? 'Creando cuenta...' : 'Registrarme'}
          </button>
        </form>

        <p className="text-center text-slate-500 mt-6 text-sm">
          ¿Ya tienes cuenta?{' '}
          <Link to="/login" className="text-indigo-600 hover:text-indigo-800 font-medium">
            Inicia sesión
          </Link>
        </p>
      </div>
    </div>
  )
}

export default Register
