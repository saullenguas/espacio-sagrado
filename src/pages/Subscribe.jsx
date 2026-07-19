import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { getCourses } from '../services/courseService'
import { useSession } from '../hooks/useSession'
import { useToast } from '../hooks/useToast'
import Toast from '../components/Toast'
import { applyPromotion } from '../services/promotionService'
import { useSettings } from '../context/SettingsContext'

function Subscribe() {
  const { user, canAccessCourse, loading: sessionLoading } = useSession()
  const [courses, setCourses] = useState([])
  const [loadingCourses, setLoadingCourses] = useState(true)
  const navigate = useNavigate()
  const { toast, showToast, clearToast } = useToast()
  const { settings } = useSettings()
  const premiumPromoBase = Number(settings.premiumPlans?.monthly?.displayPrice || 0)
  const premiumPromo = applyPromotion(premiumPromoBase, settings.premiumPromotion)

  useEffect(() => {
    getCourses()
      .then(setCourses)
      .catch(() => showToast('Error al cargar los cursos. Intenta de nuevo.', 'error'))
      .finally(() => setLoadingCourses(false))
  }, [showToast])

  const handleEnroll = (courseId) => {
    if (!user) {
      navigate(`/registro?type=course&courseId=${courseId}`)
      return
    }
    navigate(`/checkout?type=course&courseId=${courseId}`)
  }

  const handlePremium = () => {
    if (!user) {
      navigate('/registro?type=premium')
      return
    }
    navigate('/checkout?type=premium')
  }

  if (sessionLoading || loadingCourses) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin h-10 w-10 border-4 border-indigo-600 border-t-transparent rounded-full" />
      </div>
    )
  }

  return (
    <div className="sacred-page p-6 max-w-6xl mx-auto">
      <Toast message={toast.message} type={toast.type} onClose={clearToast} />

      <h1 className="text-3xl font-bold mb-2">Cursos disponibles</h1>
      <p className="text-slate-600 mb-8">
        Elige el curso que resuene contigo. También puedes abrir el camino completo si sientes recorrer todo el espacio.
      </p>

      {courses.length === 0 && !loadingCourses && (
        <p className="text-slate-400 text-center py-16">
          No hay cursos disponibles en este momento.
        </p>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {courses.map(course => {
          const hasAccess = user && canAccessCourse(course.id)
          const promo = applyPromotion(course?.pricing?.mxn, course?.promotion)
          return (
            <div key={course.id} className="sacred-card group rounded-2xl shadow-md p-5 border border-slate-100">
              {course.imagen_url ? (
                <div className="mb-4 overflow-hidden rounded-2xl bg-gradient-to-br from-indigo-50 via-white to-purple-50">
                  <img
                    src={course.imagen_url}
                    alt={course.titulo || 'Curso'}
                    className="aspect-[4/3] w-full object-cover object-center transition-transform duration-700 group-hover:scale-[1.015]"
                    loading="lazy"
                    onError={(e) => { e.currentTarget.parentElement.style.display = 'none' }}
                  />
                </div>
              ) : (
                <div className="mb-4 flex aspect-[4/3] w-full items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-100 to-purple-100">
                  <span className="text-slate-500 font-medium">Curso</span>
                </div>
              )}

              <h3 className="text-lg font-semibold text-slate-800 break-words">
                {course.titulo || course.title || 'Curso en preparacion'}
              </h3>
              <p className="text-slate-600 text-sm mt-2 line-clamp-2">
                {course.descripcion || 'Un curso para expandir tu conciencia.'}
              </p>
              {promo.hasPromotion && (
                <div className="mt-3 rounded-xl border border-amber-100 bg-amber-50/70 px-3 py-2 text-sm">
                  <p className="font-semibold text-amber-700">{promo.label || 'Promocion activa'} - {promo.percent}%</p>
                  <p className="text-slate-500 line-through">Precio normal: ${promo.originalPrice} MXN</p>
                  <p className="font-semibold text-slate-700">Precio con descuento: ${promo.finalPrice} MXN</p>
                </div>
              )}

              <div className="mt-4 space-y-2">
                {hasAccess ? (
                  <Link
                    to={`/course/${course.id}`}
                    className="block w-full bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition text-center font-medium"
                  >
                    Entrar
                  </Link>
                ) : (
                  <button
                    onClick={() => handleEnroll(course.id)}
                    className="w-full bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 transition font-semibold"
                  >
                    Comprar este curso
                  </button>
                )}
                {!user && (
                  <Link
                    to="/login"
                    className="block text-center text-sm text-indigo-600 hover:underline"
                  >
                    Inicia sesión para comprar
                  </Link>
                )}
              </div>
            </div>
          )
        })}
      </div>

      <div className="access-total-treasure mt-12 text-center rounded-2xl p-8">
        <p className="access-total-eyebrow">Portal de sabiduría viva</p>
        <h2 className="text-2xl font-bold text-slate-800 mb-2">Recorrer el Espacio Sagrado</h2>
        <p className="mx-auto max-w-2xl text-slate-600 mb-2">
          Una invitación para abrir tu consciencia y caminar acompañado por la luz, el amor y la sabiduría de Arcturus Melquizedec.
        </p>
        <p className="text-slate-500 text-sm mb-6">Membresía mensual, semestral o anual. Tú eliges el ritmo que honre tu proceso.</p>
        {premiumPromo.hasPromotion && (
          <p className="mb-6 inline-flex rounded-full border border-amber-100 bg-amber-50 px-3 py-1 text-sm font-semibold text-amber-700">
            {premiumPromo.label || 'Promocion activa'} - {premiumPromo.percent}%
          </p>
        )}
        <div className="flex flex-col items-center justify-center gap-3 sm:flex-row">
          <button
            onClick={handlePremium}
            className="access-total-secondary px-6 py-2.5 rounded-lg text-sm font-semibold transition"
          >
            {user ? 'Elegir membresía' : 'Iniciar inscripción'}
          </button>
          <Link
            to="/bienvenida"
            className="px-5 py-2.5 text-sm font-semibold text-indigo-600 transition hover:text-indigo-800"
          >
            Conocer más del espacio
          </Link>
        </div>
      </div>
    </div>
  )
}

export default Subscribe
