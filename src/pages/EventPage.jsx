import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { doc, getDoc } from 'firebase/firestore'
import { db } from '../firebase/config'
import { useSession } from '../hooks/useSession'
import { createEventRegistration } from '../services/eventRegistrationService'

function EventPage() {
  const { eventId } = useParams()
  const { user, loading: sessionLoading } = useSession()
  const [event, setEvent] = useState(null)
  const [loadingEvent, setLoadingEvent] = useState(true)
  const [eventError, setEventError] = useState(false)
  const [form, setForm] = useState({ name: '', email: '', phone: '', country: '' })
  const [submitting, setSubmitting] = useState(false)
  const [message, setMessage] = useState(null)

  useEffect(() => {
    const loadEvent = async () => {
      try {
        const snapshot = await getDoc(doc(db, 'announcements', eventId))
        if (!snapshot.exists() || snapshot.data().active === false) {
          setEventError(true)
          return
        }
        setEvent({ id: snapshot.id, ...snapshot.data() })
      } catch (error) {
        console.error('Error cargando evento:', error)
        setEventError(true)
      } finally {
        setLoadingEvent(false)
      }
    }

    loadEvent()
  }, [eventId])

  useEffect(() => {
    if (!user) return
    setForm((current) => ({
      ...current,
      name: current.name || user.name || '',
      email: current.email || user.email || '',
      phone: current.phone || user.phone || '',
    }))
  }, [user])

  const detailsLines = useMemo(() => {
    if (!event?.details) return []
    return String(event.details)
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
  }, [event])

  const handleSubmit = async (submitEvent) => {
    submitEvent.preventDefault()
    setSubmitting(true)
    setMessage(null)

    try {
      const result = await createEventRegistration(eventId, form, user, event.title)
      setMessage({
        type: 'success',
        text: result.alreadyRegistered
          ? 'Tu registro ya estaba guardado para este evento.'
          : 'Registro recibido. Gracias por abrir este espacio de encuentro.',
      })
    } catch (error) {
      setMessage({ type: 'error', text: error.message || 'No pudimos guardar tu registro.' })
    } finally {
      setSubmitting(false)
    }
  }

  if (loadingEvent || sessionLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-indigo-50 via-white to-purple-50 p-6">
        <div className="mx-auto flex min-h-[55vh] max-w-4xl items-center justify-center">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-indigo-600 border-t-transparent" />
        </div>
      </div>
    )
  }

  if (eventError || !event) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-indigo-50 via-white to-purple-50 p-6">
        <div className="mx-auto max-w-3xl rounded-3xl border border-indigo-100 bg-white/85 p-8 text-center shadow-sm">
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-indigo-500">Evento</p>
          <h1 className="mt-3 text-3xl font-bold text-slate-800">Este enlace no esta disponible</h1>
          <p className="mt-3 text-slate-600">
            Puede que el evento haya terminado o que la invitacion ya no este activa.
          </p>
          <Link to="/" className="mt-6 inline-flex rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white">
            Volver al inicio
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-indigo-50 via-white to-purple-50 p-5 text-slate-800 sm:p-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <Link to="/" className="inline-flex text-sm font-semibold text-indigo-600 transition hover:text-indigo-800">
          Volver al espacio
        </Link>

        <section className="grid overflow-hidden rounded-[2rem] border border-indigo-100 bg-white/86 shadow-[0_20px_60px_rgba(79,70,229,0.09)] lg:grid-cols-[1.05fr_0.95fr]">
          <div className="p-7 sm:p-10">
            <p className="text-xs font-bold uppercase tracking-[0.24em] text-indigo-500">
              {event.eyebrow || 'Invitacion evento'}
            </p>
            <h1 className="mt-4 text-balance text-4xl font-bold leading-tight text-slate-900 sm:text-5xl">
              {event.title}
            </h1>
            <p className="mt-5 text-lg leading-relaxed text-slate-600">
              {event.summary}
            </p>

            {event.imageUrl && (
              <div className="mt-7 overflow-hidden rounded-3xl border border-indigo-100 bg-indigo-50 shadow-sm">
                <img
                  src={event.imageUrl}
                  alt={event.title || 'Evento'}
                  className="aspect-[16/9] w-full object-cover object-center"
                  loading="lazy"
                  onError={(loadEvent) => { loadEvent.currentTarget.parentElement.style.display = 'none' }}
                />
              </div>
            )}

            {detailsLines.length > 0 && (
              <div className="mt-7 space-y-3">
                {detailsLines.map((line, index) => (
                  <p key={`${line}-${index}`} className="rounded-2xl border border-indigo-100 bg-indigo-50/70 px-4 py-3 leading-relaxed text-slate-700">
                    {line}
                  </p>
                ))}
              </div>
            )}

            {event.url && (
              <p className="mt-8 rounded-2xl border border-indigo-100 bg-indigo-50/70 px-4 py-3 text-sm leading-relaxed text-indigo-700">
                Para recibir el enlace o informacion de acceso, confirma tu registro en el formulario.
              </p>
            )}
          </div>

          <div className="border-t border-indigo-100 bg-gradient-to-br from-indigo-50 via-white to-purple-50 p-7 sm:p-10 lg:border-l lg:border-t-0">
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-indigo-500">Registro</p>
            <h2 className="mt-3 text-2xl font-bold text-slate-800">Recibir informacion del evento</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-500">
              Si ya tienes cuenta, solo confirma tu participacion. Si llegas por primera vez, deja tus datos para recibir enlaces o avisos relacionados.
            </p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <label className="block">
                <span className="text-sm font-semibold text-slate-700">Nombre</span>
                <input
                  value={form.name}
                  onChange={(event) => setForm({ ...form, name: event.target.value })}
                  className="mt-1 w-full rounded-xl border border-indigo-100 bg-white px-4 py-3 text-slate-800 outline-none transition focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100"
                  placeholder="Tu nombre"
                />
              </label>

              <label className="block">
                <span className="text-sm font-semibold text-slate-700">Correo</span>
                <input
                  type="email"
                  value={form.email}
                  onChange={(event) => setForm({ ...form, email: event.target.value })}
                  className="mt-1 w-full rounded-xl border border-indigo-100 bg-white px-4 py-3 text-slate-800 outline-none transition focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100"
                  placeholder="correo@ejemplo.com"
                />
              </label>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="text-sm font-semibold text-slate-700">Telefono</span>
                  <input
                    value={form.phone}
                    onChange={(event) => setForm({ ...form, phone: event.target.value })}
                    className="mt-1 w-full rounded-xl border border-indigo-100 bg-white px-4 py-3 text-slate-800 outline-none transition focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100"
                    placeholder="WhatsApp o telefono"
                  />
                </label>

                <label className="block">
                  <span className="text-sm font-semibold text-slate-700">Pais</span>
                  <input
                    value={form.country}
                    onChange={(event) => setForm({ ...form, country: event.target.value })}
                    className="mt-1 w-full rounded-xl border border-indigo-100 bg-white px-4 py-3 text-slate-800 outline-none transition focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100"
                    placeholder="Pais"
                  />
                </label>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-slate-900 px-5 py-3 text-sm font-bold text-white transition hover:bg-slate-800 disabled:opacity-60"
              >
                {submitting ? 'Guardando...' : user ? 'Confirmar mi participacion' : 'Registrarme al evento'}
              </button>

              {message && (
                <div className={`rounded-xl px-4 py-3 text-sm ${message.type === 'success' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-600'}`}>
                  <p>{message.text}</p>
                  {message.type === 'success' && event.url && (
                    <a
                      href={event.url}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-3 inline-flex rounded-full bg-emerald-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-emerald-700"
                    >
                      {event.cta || 'Entrar al evento'}
                    </a>
                  )}
                </div>
              )}
            </form>
          </div>
        </section>
      </div>
    </div>
  )
}

export default EventPage
