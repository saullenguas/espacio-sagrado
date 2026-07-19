import { useState } from 'react'
import { Link } from 'react-router-dom'
import { doc, updateDoc } from 'firebase/firestore'
import { useSession } from '../hooks/useSession'
import { useAuth } from '../hooks/useAuth'
import { createBillingPortalSession } from '../services/paymentService'
import { db } from '../firebase/config'

function Profile() {
  const { user, isPremium, refreshUser } = useSession()
  const { resetPassword } = useAuth()
  const [resetSent, setResetSent] = useState(false)
  const [resetError, setResetError] = useState('')
  const [loading, setLoading] = useState(false)
  const [portalLoading, setPortalLoading] = useState(false)
  const [portalError, setPortalError] = useState('')
  const [editingProfile, setEditingProfile] = useState(false)
  const [profileForm, setProfileForm] = useState({ name: '', phone: '' })
  const [profileSaving, setProfileSaving] = useState(false)
  const [profileError, setProfileError] = useState('')
  const [profileSaved, setProfileSaved] = useState(false)

  const handleResetPassword = async () => {
    setLoading(true)
    setResetError('')
    try {
      await resetPassword(user.email)
      setResetSent(true)
    } catch {
      setResetError('No se pudo enviar el correo. Intenta de nuevo.')
    } finally {
      setLoading(false)
    }
  }

  const formatDate = (date) => {
    if (!date) return null
    const d = date?.toDate?.() || new Date(date)
    return d.toLocaleDateString('es-MX', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    })
  }

  const subscription = user.subscription || null
  const hasStripeSubscription = subscription?.provider === 'stripe' && subscription?.customerId

  const startProfileEdit = () => {
    setProfileForm({
      name: user.name || '',
      phone: user.phone || '',
    })
    setProfileError('')
    setProfileSaved(false)
    setEditingProfile(true)
  }

  const saveProfile = async (e) => {
    e.preventDefault()
    const name = profileForm.name.trim()
    const phone = profileForm.phone.trim()

    if (!name) {
      setProfileError('Escribe tu nombre.')
      return
    }
    if (phone && !/^[0-9+\s()-]{7,20}$/.test(phone)) {
      setProfileError('El teléfono no tiene un formato válido.')
      return
    }

    setProfileSaving(true)
    setProfileError('')
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        name,
        phone,
        profileCompleted: Boolean(name && phone),
        profileCompletedAt: name && phone ? new Date() : null,
        updatedAt: new Date(),
      })
      await refreshUser()
      setProfileSaved(true)
      setEditingProfile(false)
    } catch {
      setProfileError('No se pudieron guardar tus datos. Intenta de nuevo.')
    } finally {
      setProfileSaving(false)
    }
  }

  const handleBillingPortal = async () => {
    setPortalLoading(true)
    setPortalError('')
    try {
      const url = await createBillingPortalSession()
      window.location.href = url
    } catch {
      setPortalError('No se pudo abrir la gestión de renovación. Intenta de nuevo.')
    } finally {
      setPortalLoading(false)
    }
  }

  const getSubscriptionCopy = () => {
    if (!subscription) return null
    if (subscription.status === 'canceling') {
      return 'Renovacion cancelada. Tu acceso permanece activo hasta el final del periodo pagado.'
    }
    if (subscription.status === 'past_due') {
      const graceUntil = subscription.graceUntil ? formatDate(subscription.graceUntil) : null
      return graceUntil
        ? `Tu ultimo pago esta pendiente. Conservas acceso hasta el ${graceUntil} mientras Stripe intenta procesarlo nuevamente.`
        : 'Tu ultimo pago esta pendiente. Stripe intentara procesarlo nuevamente.'
    }
    if (subscription.status === 'canceled') {
      return 'Suscripcion cancelada.'
    }
    return 'Renovacion activa.'
  }

  if (!user) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin h-12 w-12 border-4 border-indigo-600 border-t-transparent rounded-full" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-indigo-50 via-white to-purple-50 p-6">
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="text-center py-8">
          <div className="text-6xl mb-4">Luz</div>
          <h1 className="text-2xl font-bold text-slate-800">Mi espacio</h1>
          <p className="text-slate-500 mt-2">{user.name || user.email}</p>
        </div>

        <section className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
          <div className="mb-4 flex items-center justify-between gap-4">
            <h2 className="text-lg font-semibold text-slate-700">Mis datos</h2>
            {!editingProfile && (
              <button
                type="button"
                onClick={startProfileEdit}
                className="rounded-lg bg-slate-100 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-200"
              >
                Editar
              </button>
            )}
          </div>

          {editingProfile ? (
            <form onSubmit={saveProfile} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-600 mb-1">Nombre</label>
                <input
                  type="text"
                  value={profileForm.name}
                  onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-4 py-2 outline-none focus:ring-2 focus:ring-indigo-500"
                  maxLength={80}
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-600 mb-1">Telefono</label>
                <input
                  type="tel"
                  value={profileForm.phone}
                  onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-4 py-2 outline-none focus:ring-2 focus:ring-indigo-500"
                  maxLength={20}
                  placeholder="5512345678"
                />
              </div>
              {profileError && <p className="text-sm text-red-500">{profileError}</p>}
              <div className="flex flex-wrap gap-3">
                <button
                  type="submit"
                  disabled={profileSaving}
                  className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-50"
                >
                  {profileSaving ? 'Guardando...' : 'Guardar datos'}
                </button>
                <button
                  type="button"
                  onClick={() => setEditingProfile(false)}
                  disabled={profileSaving}
                  className="rounded-lg bg-slate-100 px-5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-200 disabled:opacity-50"
                >
                  Cancelar
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-3 text-sm">
              {profileSaved && (
                <p className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-700">
                  Datos actualizados.
                </p>
              )}
              <div>
                <p className="text-slate-400">Nombre</p>
                <p className="text-slate-700 font-medium">{user.name || '-'}</p>
              </div>
              <div>
                <p className="text-slate-400">Telefono</p>
                <p className="text-slate-700 font-medium">{user.phone || '-'}</p>
              </div>
              <div>
                <p className="text-slate-400">Correo</p>
                <p className="text-slate-700 font-medium">{user.email}</p>
              </div>
            </div>
          )}
        </section>

        <section className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
          <h2 className="text-lg font-semibold text-slate-700 mb-4">Mi acceso</h2>

          {user.accessType === 'all' ? (
            <div className="bg-purple-50 rounded-xl p-4 border border-purple-100">
              <p className="text-purple-700 font-medium">Acceso total activo</p>
              {user.premiumExpiry && (
                <p className="text-purple-500 text-sm mt-1">
                  Valido hasta: {formatDate(user.premiumExpiry)}
                </p>
              )}
              {subscription ? (
                <div className="mt-4 rounded-lg border border-purple-100 bg-white/70 p-3 text-sm">
                  <p className="text-slate-600">
                    Plan: <span className="font-semibold">{subscription.planLabel || subscription.plan || 'Acceso total'}</span>
                  </p>
                  <p className="mt-1 text-slate-500">{getSubscriptionCopy()}</p>
                  {subscription.currentPeriodEnd && (
                    <p className="mt-1 text-slate-500">
                      Proxima fecha de referencia: {formatDate(subscription.currentPeriodEnd)}
                    </p>
                  )}
                  {hasStripeSubscription && (
                    <button
                      type="button"
                      onClick={handleBillingPortal}
                      disabled={portalLoading}
                      className="mt-3 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-50"
                    >
                      {portalLoading ? 'Abriendo...' : 'Gestionar renovación'}
                    </button>
                  )}
                  {portalError && <p className="mt-2 text-sm text-red-500">{portalError}</p>}
                </div>
              ) : (
                <p className="mt-3 text-sm text-purple-500">
                  Este acceso no tiene renovación automática.
                </p>
              )}
              {!isPremium && user.premiumExpiry && (
                <div className="mt-3 bg-amber-50 rounded-lg p-3 border border-amber-100">
                  <p className="text-amber-700 text-sm">Tu acceso premium ha vencido.</p>
                  <Link
                    to="/checkout?type=premium"
                    className="inline-block mt-2 text-sm bg-indigo-600 text-white px-4 py-1.5 rounded-lg hover:bg-indigo-700 transition"
                  >
                    Renovar acceso
                  </Link>
                </div>
              )}
            </div>
          ) : user.enrolledCourses?.length > 0 ? (
            <div className="bg-indigo-50 rounded-xl p-4 border border-indigo-100">
              <p className="text-indigo-700 font-medium">
                {user.enrolledCourses.length} curso(s) adquirido(s)
              </p>
              <Link
                to="/checkout?type=premium"
                className="inline-block mt-3 text-sm bg-purple-600 text-white px-4 py-1.5 rounded-lg hover:bg-purple-700 transition"
              >
                Actualizar a acceso total
              </Link>
            </div>
          ) : (
            <div className="bg-slate-50 rounded-xl p-4 border border-slate-100">
              <p className="text-slate-500">Aún no tienes cursos adquiridos.</p>
              <Link
                to="/suscribirse"
                className="inline-block mt-3 text-sm bg-indigo-600 text-white px-4 py-1.5 rounded-lg hover:bg-indigo-700 transition"
              >
                Explorar cursos
              </Link>
            </div>
          )}
        </section>

        <section className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
          <h2 className="text-lg font-semibold text-slate-700 mb-4">Seguridad</h2>

          {resetSent ? (
            <div className="bg-green-50 rounded-xl p-4 border border-green-100">
              <p className="text-green-700 text-sm">
                Te enviamos un correo a <strong>{user.email}</strong> para cambiar tu contraseña.
              </p>
            </div>
          ) : (
            <div>
              <p className="text-slate-500 text-sm mb-4">
                Te enviaremos un correo con un enlace para cambiar tu contraseña.
              </p>
              {resetError && (
                <p className="text-red-500 text-sm mb-3">{resetError}</p>
              )}
              <button
                onClick={handleResetPassword}
                disabled={loading}
                className="bg-slate-100 text-slate-700 px-6 py-2 rounded-lg hover:bg-slate-200 transition font-medium disabled:opacity-50"
              >
                {loading ? 'Enviando...' : 'Cambiar contraseña'}
              </button>
            </div>
          )}
        </section>

        <div className="text-center pb-8">
          <Link to="/" className="text-indigo-600 hover:text-indigo-800 transition font-medium">
            Volver al inicio
          </Link>
        </div>
      </div>
    </div>
  )
}

export default Profile
