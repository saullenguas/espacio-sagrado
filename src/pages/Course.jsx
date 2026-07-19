import { useEffect, useState } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { getCourseById } from '../services/courseService'
import { getModulesByCourse } from '../services/moduleService'
import { useSession } from '../hooks/useSession'
import Breadcrumbs from '../components/Breadcrumbs'
import VideoPlayer from '../components/VideoPlayer'
import { applyPromotion } from '../services/promotionService'
import { getApprovedCourseReflections } from '../services/reflectionService'

const splitLines = (text) => (typeof text === 'string' ? text : '')
  .split('\n')
  .map((line) => line.trim())
  .filter(Boolean)

const splitJourney = (text) => splitLines(text).map((line) => {
  const [title, ...descriptionParts] = line.split('|').map((part) => part.trim())
  return {
    title: title || line,
    description: descriptionParts.join(' | '),
  }
})

const hasPresentationContent = (presentation) => {
  if (!presentation) return false
  return Object.values(presentation).some((value) => typeof value === 'string' && value.trim())
}

function Course() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user, canAccessCourse, loading: sessionLoading } = useSession()
  const [course, setCourse] = useState(null)
  const [modules, setModules] = useState([])
  const [reflections, setReflections] = useState([])
  const [visibleReflections, setVisibleReflections] = useState(4)
  const [loadingData, setLoadingData] = useState(true)

  useEffect(() => {
    if (sessionLoading) return

    const loadCourse = async () => {
      try {
        const courseData = await getCourseById(id)
        setCourse(courseData)
        if (courseData) {
          const modulesData = await getModulesByCourse(id)
          setModules(modulesData)
          const approvedReflections = await getApprovedCourseReflections(id)
          setReflections(approvedReflections)
        }
      } catch (error) {
        console.error('Error al cargar el curso:', error)
      } finally {
        setLoadingData(false)
      }
    }

    loadCourse()
  }, [id, sessionLoading])

  if (sessionLoading || loadingData) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin h-12 w-12 border-4 border-indigo-600 border-t-transparent rounded-full" />
      </div>
    )
  }

  if (!course) {
    return (
      <div className="text-center mt-16 p-6">
        <p className="text-slate-500 text-lg">Este curso no está disponible en este momento.</p>
        <Link to="/" className="mt-4 inline-block text-indigo-600 hover:underline font-medium">Volver al inicio</Link>
      </div>
    )
  }

  const hasAccess = user && canAccessCourse(id)
  const courseTitle = course.titulo || course.title || 'Curso en preparación'
  const courseDescription = course.descripcion || course['Descripción'] || 'Un curso para expandir tu conciencia.'
  const priceMXN = course?.pricing?.mxn
  const promoMXN = applyPromotion(priceMXN, course?.promotion)
  const introVideoUrl = typeof course.introVideoUrl === 'string' ? course.introVideoUrl.trim() : ''
  const presentation = course.presentation || {}
  const presentationIncludes = splitLines(presentation.includesText)
  const presentationJourney = splitJourney(presentation.journeyText)
  const presentationIdealFor = splitLines(presentation.idealForText)
  const presentationBenefits = splitLines(presentation.benefitsText)
  const shouldShowPresentation = hasPresentationContent(presentation)
  const displayedReflections = reflections.slice(0, visibleReflections)
  const hasMoreReflections = visibleReflections < reflections.length

  const buyCourseButton = user ? (
    <button
      className="bg-indigo-600 text-white px-6 py-3 rounded-lg font-semibold hover:bg-indigo-700 transition"
      onClick={() => navigate(`/checkout?type=course&courseId=${id}`)}
    >
      Adquirir este curso
    </button>
  ) : (
    <Link
      to={`/registro?type=course&courseId=${id}`}
      className="bg-indigo-600 text-white px-6 py-3 rounded-lg hover:bg-indigo-700 transition font-medium"
    >
      Adquirir este curso
    </Link>
  )

  const premiumButton = user ? (
    <button
      className="access-total-secondary px-5 py-2.5 rounded-lg text-sm font-medium transition"
      onClick={() => navigate('/checkout?type=premium')}
    >
      Ver camino completo
    </button>
  ) : (
    <Link
      to="/registro?type=premium"
      className="access-total-secondary px-5 py-2.5 rounded-lg transition text-sm font-medium"
    >
      Ver camino completo
    </Link>
  )

  return (
    <div className="sacred-page p-6 max-w-6xl mx-auto">
      <Breadcrumbs />
      <button onClick={() => window.history.back()} className="mb-4 text-sm text-indigo-600 hover:text-indigo-800 transition flex items-center gap-1">
        Volver
      </button>

      <div className="space-y-8">
        <section className="sacred-card overflow-hidden rounded-3xl border border-white bg-white/90 shadow-[0_20px_60px_rgba(99,102,241,0.10)]">
          <div className="grid gap-0 lg:grid-cols-[1.05fr_0.95fr]">
            <div className="order-2 p-6 sm:p-8 lg:order-1 lg:p-10">
              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-indigo-500">
                Curso
              </p>
              <h1 className="mt-3 text-4xl sm:text-5xl font-bold text-slate-800 leading-tight break-words">
                {courseTitle}
              </h1>
              <p className="mt-4 text-lg leading-relaxed text-slate-600">
                {courseDescription}
              </p>

              <div className="mt-6 rounded-2xl border border-indigo-100 bg-indigo-50/70 p-4 text-sm leading-relaxed text-indigo-700">
                {hasAccess
                  ? 'Tu acceso está activo. Puedes recorrer este curso a tu ritmo, entrando y saliendo cuando sientas el llamado.'
                  : 'Explora el recorrido de este curso. Si resuena contigo, puedes adquirirlo; el camino completo queda como una invitación libre para abrir todo el espacio.'}
              </div>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                {hasAccess && modules[0] ? (
                  <Link
                    to={`/course/${id}/module/${modules[0].id}`}
                    className="bg-indigo-600 text-white px-6 py-3 rounded-lg hover:bg-indigo-700 transition font-medium"
                  >
                    Entrar al curso
                  </Link>
                ) : hasAccess ? (
                  <span className="inline-flex px-6 py-3 rounded-lg border border-indigo-100 bg-indigo-50 text-indigo-700 font-medium">
                    Módulos en preparación
                  </span>
                ) : (
                  <>
                    {buyCourseButton}
                    {premiumButton}
                  </>
                )}
              </div>

              {!hasAccess && priceMXN ? (
                <div className="mt-4 text-sm text-slate-500">
                  {promoMXN.hasPromotion ? (
                    <>
                      <p className="line-through">Precio normal: ${promoMXN.originalPrice} MXN</p>
                      <p className="font-semibold text-slate-700">Precio con descuento: ${promoMXN.finalPrice} MXN</p>
                      <p className="text-amber-700">{promoMXN.label || 'Promoción activa'} - {promoMXN.percent}%</p>
                    </>
                  ) : (
                    <p>Acceso a este curso: <span className="font-semibold text-slate-700">${priceMXN} MXN</span></p>
                  )}
                </div>
              ) : null}
            </div>

            <div className="order-1 flex items-start bg-gradient-to-br from-indigo-100 via-white to-purple-100 p-4 lg:order-2 lg:p-6">
              {course.imagen_url ? (
                <img
                  src={course.imagen_url}
                  alt={courseTitle}
                  className="aspect-[4/3] w-full rounded-2xl object-cover object-center shadow-[0_18px_45px_rgba(79,70,229,0.16)]"
                />
              ) : (
                <div className="flex aspect-[4/3] w-full items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-200 to-purple-200 p-8 text-center">
                  <span className="text-xl font-semibold text-indigo-700">{courseTitle}</span>
                </div>
              )}
            </div>
          </div>
        </section>

        {introVideoUrl && (
          <section className="sacred-card rounded-3xl border border-indigo-100 bg-white/90 p-5 sm:p-8 shadow-sm">
            <div className="mb-5">
              <p className="text-sm font-semibold uppercase tracking-[0.16em] text-indigo-500">Video de bienvenida</p>
              <h2 className="mt-2 text-2xl sm:text-3xl font-bold text-slate-800">Una invitación para sentir el curso</h2>
              <p className="mt-2 text-slate-500">
                Mira esta introducción breve antes de decidir tu siguiente paso.
              </p>
            </div>
            <VideoPlayer url={introVideoUrl} title={`Video introductorio de ${courseTitle}`} />
          </section>
        )}


        {shouldShowPresentation && (
          <section className="sacred-card overflow-hidden rounded-3xl border border-amber-100 bg-white/92 shadow-[0_18px_50px_rgba(180,120,40,0.08)]">
            <div className="bg-gradient-to-br from-amber-50/80 via-white to-indigo-50/60 p-5 sm:p-8">
              <p className="text-sm font-semibold uppercase tracking-[0.16em] text-amber-700">
                Sobre esta experiencia
              </p>
              {presentation.openingPhrase && (
                <h2 className="mt-3 text-2xl sm:text-4xl font-bold leading-tight text-slate-800">
                  {presentation.openingPhrase}
                </h2>
              )}
              {presentation.introText && (
                <p className="mt-4 max-w-3xl text-base sm:text-lg leading-relaxed text-slate-600 whitespace-pre-line">
                  {presentation.introText}
                </p>
              )}
            </div>

            <div className="space-y-7 p-5 sm:p-8">
              {presentationIncludes.length > 0 && (
                <div>
                  <h3 className="text-xl font-semibold text-slate-800">Qué incluye</h3>
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    {presentationIncludes.map((item) => (
                      <div key={item} className="rounded-2xl border border-amber-100 bg-amber-50/45 p-4 text-slate-700">
                        {item}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {presentationJourney.length > 0 && (
                <div>
                  <h3 className="text-xl font-semibold text-slate-800">Recorrido de la experiencia</h3>
                  <div className="mt-4 space-y-3">
                    {presentationJourney.map((step, index) => (
                      <div key={`${step.title}-${index}`} className="rounded-2xl border border-slate-200 bg-white p-4">
                        <div className="flex gap-4">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-sm font-semibold text-indigo-700 font-sans tabular-nums tracking-normal">
                            {index + 1}
                          </span>
                          <div>
                            <h4 className="font-semibold text-slate-800">{step.title}</h4>
                            {step.description && (
                              <p className="mt-1 text-slate-500 leading-relaxed">{step.description}</p>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid gap-5 lg:grid-cols-2">
                {presentationIdealFor.length > 0 && (
                  <div className="rounded-2xl border border-indigo-100 bg-indigo-50/45 p-5">
                    <h3 className="text-xl font-semibold text-slate-800">Esta experiencia es para ti si...</h3>
                    <ul className="mt-4 space-y-2 text-slate-700">
                      {presentationIdealFor.map((item) => (
                        <li key={item} className="leading-relaxed">{item}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {presentationBenefits.length > 0 && (
                  <div className="rounded-2xl border border-amber-100 bg-amber-50/45 p-5">
                    <h3 className="text-xl font-semibold text-slate-800">Lo que puedes recibir</h3>
                    <ul className="mt-4 space-y-2 text-slate-700">
                      {presentationBenefits.map((item) => (
                        <li key={item} className="leading-relaxed">{item}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {presentation.preparationText && (
                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                  <h3 className="text-xl font-semibold text-slate-800">Cómo prepararte</h3>
                  <p className="mt-3 leading-relaxed text-slate-600 whitespace-pre-line">
                    {presentation.preparationText}
                  </p>
                </div>
              )}

              {presentation.closingPhrase && (
                <blockquote className="rounded-2xl border border-amber-100 bg-gradient-to-r from-amber-50/70 to-white p-5 text-center text-lg font-medium leading-relaxed text-slate-700">
                  “{presentation.closingPhrase}”
                </blockquote>
              )}
            </div>
          </section>
        )}

        <section id="modulos" className="sacred-card rounded-3xl border border-white bg-white/90 p-5 sm:p-8 shadow-sm">
          <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.16em] text-indigo-500">
                Recorrido
              </p>
              <h2 className="mt-2 text-3xl sm:text-4xl font-semibold text-slate-700 leading-tight">Módulos del curso</h2>
            </div>
            {!hasAccess && (
              <p className="text-sm text-slate-400">
                Las lecciones se abren al adquirir el curso.
              </p>
            )}
          </div>

          {modules.length === 0 ? (
            <p className="text-slate-500 text-center py-8">Este curso está siendo creado. Pronto encontrarás aquí los módulos.</p>
          ) : (
            <div className="space-y-3">
              {modules.map((mod, index) => (
                <div key={mod.id} className="group rounded-2xl border border-slate-200 bg-white p-4 transition-all duration-200 hover:border-indigo-200 hover:shadow-md">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-sm font-semibold text-indigo-700 font-sans tabular-nums tracking-normal">
                        {index + 1}
                      </span>
                      <div className="min-w-0 w-full">
                        <h3 className="text-lg font-semibold text-slate-800 transition-colors group-hover:text-indigo-600 break-words leading-snug">
                          {mod.titulo || 'Módulo sin título'}
                        </h3>
                        {mod.descripcion && <p className="text-sm text-slate-500 mt-0.5 break-words">{mod.descripcion}</p>}
                      </div>
                    </div>
                    {hasAccess ? (
                      <Link to={`/course/${id}/module/${mod.id}`} className="inline-flex w-full shrink-0 items-center justify-center rounded-lg bg-indigo-50 px-4 py-2 text-sm font-medium text-indigo-600 transition hover:bg-indigo-100 hover:text-indigo-800 sm:w-auto">
                        Entrar al módulo
                      </Link>
                    ) : (
                      <span className="inline-flex w-full shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 px-4 py-2 text-sm text-slate-500 sm:w-auto">
                        Disponible al adquirir
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {reflections.length > 0 && (
          <section className="sacred-card rounded-3xl border border-white bg-white/90 p-5 sm:p-8 shadow-sm">
            <div className="mb-6">
              <p className="text-sm font-semibold uppercase tracking-[0.16em] text-indigo-500">
                Voces del camino
              </p>
              <h2 className="mt-2 text-2xl sm:text-3xl font-bold text-slate-800">
                Reflexiones de alumnos
              </h2>
              <p className="mt-2 max-w-2xl text-slate-500">
                Algunas palabras compartidas por alumnos que han recorrido este curso.
              </p>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              {displayedReflections.map((reflection) => (
                <article
                  key={reflection.id}
                  className="rounded-2xl border border-indigo-100 bg-indigo-50/50 p-5"
                >
                  <p className="leading-relaxed text-slate-700">"{reflection.text}"</p>
                  <p className="mt-4 text-sm font-semibold text-indigo-700">
                    {reflection.userName || 'Alumno del espacio'}
                  </p>
                </article>
              ))}
            </div>
            {hasMoreReflections && (
              <div className="mt-6 text-center">
                <button
                  type="button"
                  onClick={() => setVisibleReflections((count) => count + 4)}
                  className="access-total-secondary rounded-xl px-5 py-2.5 text-sm font-semibold transition"
                >
                  Ver más reflexiones
                </button>
              </div>
            )}
          </section>
        )}

        {!hasAccess && (
          <section className="rounded-3xl border border-indigo-100 bg-gradient-to-r from-indigo-50 to-purple-50 p-6 sm:p-8 text-center">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-800">
              Cuando sientas el llamado, este curso está disponible para ti.
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-slate-600">
              Puedes adquirir solo este curso o abrir el camino completo si deseas recorrer todo el espacio.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              {buyCourseButton}
              {premiumButton}
            </div>
            {!user && (
              <div className="mt-4 text-sm text-slate-400">
                ¿Ya tienes cuenta?{' '}
                <Link to="/login" className="text-indigo-600 hover:underline">Inicia sesión</Link>
              </div>
            )}
          </section>
        )}

        <section className="grid gap-4 md:grid-cols-4">
          {[
            'Módulos para avanzar a tu ritmo',
            'Lecciones en navegación libre',
            'Prácticas de reflexión e integración',
            'Materiales descargables cuando la lección los incluya',
          ].map((item, index) => (
            <div key={item} className="sacred-card rounded-2xl border border-indigo-100 bg-white/85 p-5 shadow-sm">
              <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-full bg-indigo-50 text-sm font-semibold text-indigo-700 font-sans tabular-nums tracking-normal">
                {index + 1}
              </div>
              <p className="text-sm font-medium leading-relaxed text-slate-700">{item}</p>
            </div>
          ))}
        </section>

        <div className="text-center pb-4">
          <Link to="/" className="text-indigo-600 hover:text-indigo-800 transition font-medium">Todos los cursos</Link>
        </div>
      </div>
    </div>
  )
}

export default Course
