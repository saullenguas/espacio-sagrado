import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { updateProfile } from 'firebase/auth'
import { doc, setDoc, serverTimestamp } from 'firebase/firestore'
import { auth, db } from '../firebase/config'
import { useAuth } from '../hooks/useAuth'

const normalizePhone = (value) => value.replace(/[^\d+]/g, '').trim()

function CompleteProfile() {
  const { user, refreshUser } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [name, setName] = useState(user?.name || auth.currentUser?.displayName || '')
  const [phone, setPhone] = useState(user?.phone || '')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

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

    if (!user?.uid) {
      setError('No pudimos identificar tu sesión. Vuelve a iniciar sesión.')
      return
    }

    try {
      setSaving(true)
      if (auth.currentUser) {
        await updateProfile(auth.currentUser, { displayName: cleanName })
      }

      await setDoc(doc(db, 'users', user.uid), {
        email: user.email || auth.currentUser?.email || null,
        name: cleanName,
        phone: cleanPhone,
        profileCompleted: true,
        profileCompletedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }, { merge: true })

      await refreshUser()
      navigate(searchParams.get('redirect') || '/', { replace: true })
    } catch (err) {
      console.error('Error completando perfil:', err)
      setError('No pudimos guardar tu perfil. Intenta de nuevo.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-indigo-50 via-white to-purple-50 px-4">
      <div className="bg-white rounded-2xl shadow-lg border border-slate-200 p-8 w-full max-w-md">
        <div className="text-center mb-6">
          <p className="text-sm font-medium text-indigo-500 mb-2">Un paso más</p>
          <h1 className="text-3xl font-bold text-slate-800">Completa tu perfil</h1>
          <p className="text-slate-500 mt-2">
            Estos datos nos ayudan a cuidar mejor tu acceso y comunicación.
          </p>
        </div>

        {error && (
          <div className="bg-red-50 text-red-600 p-3 rounded-lg mb-4 text-sm border border-red-200">
            {error}
          </div>
        )}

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

          <button
            type="submit"
            disabled={saving}
            className="w-full bg-gradient-to-r from-indigo-600 to-purple-600 text-white py-2.5 rounded-lg font-semibold hover:from-indigo-700 hover:to-purple-700 transition shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {saving ? 'Guardando...' : 'Guardar y entrar'}
          </button>
        </form>
      </div>
    </div>
  )
}

export default CompleteProfile
