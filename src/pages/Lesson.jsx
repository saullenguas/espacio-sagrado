import { useEffect, useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { useSession } from '../hooks/useSession'
import { getModulesByCourse, getLessonsByModule } from '../services/moduleService'
import { getCourseById } from '../services/courseService'
import { doc, updateDoc } from 'firebase/firestore'
import { db } from '../firebase/config'
import VideoPlayer from '../components/VideoPlayer'
import { sanitizeLessonContent } from '../services/contentSanitizer'
import { createLessonReflection } from '../services/reflectionService'

const getLessonMaterials = (lesson) => {
  const materials = Array.isArray(lesson.materials)
    ? lesson.materials
      .map((material) => ({
        title: typeof material?.title === 'string' ? material.title.trim() : '',
        url: typeof material?.url === 'string' ? material.url.trim() : '',
      }))
      .filter((material) => /^https:\/\/.+/i.test(material.url))
    : []

  if (materials.length > 0) return materials

  const materialUrl = typeof lesson.materialUrl === 'string' ? lesson.materialUrl.trim() : ''
  if (!/^https:\/\/.+/i.test(materialUrl)) return []

  return [{
    title: lesson.materialTitle?.trim() || 'Descargar material de la lección',
    url: materialUrl,
  }]
}

function Lesson() {
  const { courseId, lessonId } = useParams()
  const navigate = useNavigate()
  const { user, canAccessCourse, loading: sessionLoading } = useSession()

  const [lesson, setLesson] = useState(null)
  const [moduleLessons, setModuleLessons] = useState([])
  const [courseModules, setCourseModules] = useState([])
  const [currentModuleId, setCurrentModuleId] = useState('')
  const [loadingData, setLoadingData] = useState(true)
  const [step, setStep] = useState(0)
  const [reflectionText, setReflectionText] = useState('')
  const [reflectionStatus, setReflectionStatus] = useState(null)
  const [sendingReflection, setSendingReflection] = useState(false)

  useEffect(() => {
    if (sessionLoading) return

    const loadData = async () => {
      try {
        await getCourseById(courseId)
        const modulesData = await getModulesByCourse(courseId)

        const modulesWithLessons = await Promise.all(
          modulesData.map(async (mod) => {
            const lessons = await getLessonsByModule(courseId, mod.id)
            return {
              ...mod,
              lessons: lessons.sort((a, b) => (a.order || 0) - (b.order || 0)),
            }
          })
        )

        setCourseModules(modulesWithLessons)

        let foundLesson = null
        let foundModuleId = null

        for (const mod of modulesWithLessons) {
          const match = mod.lessons.find((l) => l.id === lessonId)
          if (match) {
            foundLesson = match
            foundModuleId = mod.id
            setModuleLessons(mod.lessons)
            break
          }
        }

        setLesson(foundLesson)
        setCurrentModuleId(foundModuleId || '')

        if (foundLesson && user?.uid) {
          try {
            await updateDoc(doc(db, 'users', user.uid), {
              lastCourseId: courseId,
              lastModuleId: foundModuleId,
              lastLessonId: lessonId,
              lastLessonTitle: foundLesson.titulo || foundLesson.title || '',
            })
          } catch (e) {
            console.warn('No se pudo guardar el progreso:', e.message)
          }
        }
      } catch (error) {
        console.error('Error cargando lección:', error)
      } finally {
        setLoadingData(false)
      }
    }

    loadData()
  }, [courseId, lessonId, sessionLoading, user?.uid])

  const hasAccess = user && canAccessCourse(courseId)

  if (sessionLoading || loadingData) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin h-12 w-12 border-4 border-indigo-600 border-t-transparent rounded-full" />
      </div>
    )
  }

  if (!lesson) {
    return (
      <div className="text-center mt-16 p-6">
        <p className="text-slate-500 text-lg">Leccion no encontrada.</p>
        <Link to={`/course/${courseId}`} className="mt-4 inline-block text-indigo-600 hover:underline font-medium">
          Volver al curso
        </Link>
      </div>
    )
  }

  if (!hasAccess) {
    return (
      <div className="sacred-page min-h-screen bg-gradient-to-b from-indigo-50 via-white to-purple-50 p-6">
        <div className="max-w-4xl mx-auto text-center">
          <Link to={`/course/${courseId}`} className="text-indigo-600 hover:underline mb-4 inline-block">
            Volver al curso
          </Link>
          <div className="sacred-card rounded-2xl shadow-sm border border-slate-200 p-8 mt-8">
            <div className="text-indigo-500 text-sm font-medium mb-3">Leccion del curso</div>
            <h1 className="text-2xl sm:text-4xl font-bold text-slate-800 leading-tight break-words">{lesson.titulo || lesson.title}</h1>
            <p className="text-slate-500 mt-4 italic leading-relaxed">
              Esta lección pertenece a este curso. Puedes adquirir el curso individual; el camino completo queda como una opción libre si quieres recorrer todo el espacio.
            </p>
            <div className="flex gap-4 justify-center mt-6 flex-wrap">
              <button
                className="bg-indigo-600 text-white px-6 py-2 rounded-lg font-semibold hover:bg-indigo-700 transition"
                onClick={() => navigate(`/checkout?type=course&courseId=${courseId}`)}
              >
                Adquirir este curso
              </button>
              <button
                className="bg-white text-purple-600 border border-purple-200 px-5 py-2 rounded-lg text-sm font-medium hover:bg-purple-50 transition"
                onClick={() => navigate('/checkout?type=premium')}
              >
                Ver camino completo
              </button>
            </div>
            {!user && (
              <div className="mt-6 text-sm text-slate-400">
                Ya tienes cuenta?{' '}
                <Link to="/login" className="text-indigo-600 hover:underline">Inicia sesión</Link>
              </div>
            )}
          </div>
        </div>
      </div>
    )
  }

  const currentIndex = moduleLessons.findIndex((l) => l.id === lessonId)
  const nextLesson = moduleLessons[currentIndex + 1]
  const prevLesson = moduleLessons[currentIndex - 1]
  const lessonMaterials = getLessonMaterials(lesson)
  const hasMaterial = lessonMaterials.length > 0

  const handleReflectionSubmit = async (event) => {
    event.preventDefault()
    const text = reflectionText.trim()
    if (!text) {
      setReflectionStatus({ type: 'error', text: 'Escribe tu reflexión antes de enviarla.' })
      return
    }

    setSendingReflection(true)
    setReflectionStatus(null)
    try {
      await createLessonReflection({
        courseId,
        moduleId: currentModuleId,
        lessonId,
        user,
        text,
      })
      setReflectionText('')
      setReflectionStatus({
        type: 'success',
        text: 'Gracias. Tu reflexión fue recibida y queda en resguardo del espacio.',
      })
    } catch (error) {
      console.error('Error enviando reflexión:', error)
      setReflectionStatus({
        type: 'error',
        text: 'No se pudo enviar tu reflexión. Intenta nuevamente.',
      })
    } finally {
      setSendingReflection(false)
    }
  }

  return (
    <div className="sacred-page min-h-screen bg-gradient-to-b from-indigo-50 via-white to-purple-50">
      <div className="flex flex-col md:flex-row">
        <aside className="w-full md:w-72 bg-slate-950 text-slate-200 p-6 border-r border-slate-800">
          <h3 className="text-lg font-semibold text-white mb-1">Tu camino</h3>
          <p className="text-xs text-slate-400 mb-4">
            Sigue tu propio ritmo. Puedes elegir cualquier lección libremente.
          </p>
          {courseModules.map((mod) => (
            <div key={mod.id} className="mb-6">
              <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2 break-words">
                {mod.titulo || 'Modulo'}
              </h4>
              {mod.lessons?.map((l) => {
                const isCurrent = l.id === lessonId
                return (
                  <Link
                    key={l.id}
                    to={`/course/${courseId}/lesson/${l.id}`}
                    className={`block px-3 py-2 rounded-lg text-sm transition mb-1 break-words ${
                      isCurrent
                        ? 'bg-indigo-600 text-white font-medium'
                        : 'text-slate-400 hover:text-white hover:bg-slate-800'
                    }`}
                  >
                    {l.titulo || l.title}
                  </Link>
                )
              })}
            </div>
          ))}
        </aside>

        <main className="flex-1 p-6 max-w-4xl">
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <button
              onClick={() => navigate(-1)}
              className="text-indigo-600 hover:text-indigo-800 transition flex items-center gap-1 text-sm"
            >
              Volver
            </button>
            <Link
              to={`/course/${courseId}`}
              className="inline-flex items-center justify-center rounded-full border border-indigo-100 bg-white/80 px-4 py-2 text-sm font-medium text-indigo-700 shadow-sm transition hover:border-indigo-200 hover:bg-indigo-50"
            >
              Ver recorrido del curso
            </Link>
          </div>

          <div className="sacred-card rounded-3xl shadow-[0_20px_60px_rgba(99,102,241,0.10)] border border-white p-5 sm:p-8 overflow-hidden">
            <p className="text-sm font-medium text-indigo-500 mb-2">Respira. Toma este momento a tu ritmo.</p>
            <h1 className="text-3xl sm:text-5xl font-bold text-slate-800 leading-tight break-words max-w-full">{lesson.titulo || lesson.title}</h1>

            <div className="mt-5 flex gap-2 flex-wrap text-xs text-slate-400">
              {['Intencion', 'Contenido', 'Reflexion', 'Integracion'].map((label, i) => (
                <button
                  key={i}
                  onClick={() => setStep(i)}
                  className={`px-3 py-1 rounded-full border transition ${
                    step === i
                      ? 'bg-indigo-100 text-indigo-700 border-indigo-200 font-medium'
                      : 'border-slate-200 hover:bg-slate-50 hover:text-slate-600'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {step === 0 && lesson.intention && (
              <div className="mt-6 bg-indigo-50/80 rounded-2xl p-6 border border-indigo-100">
                <h3 className="text-lg font-semibold text-indigo-800">Intencion</h3>
                <p className="text-indigo-700 mt-2 text-lg leading-relaxed">{lesson.intention}</p>
                <button
                  className="mt-4 bg-indigo-600 text-white px-6 py-2 rounded-lg hover:bg-indigo-700 transition"
                  onClick={() => setStep(1)}
                >
                  Ir al contenido
                </button>
              </div>
            )}

            {step === 0 && !lesson.intention && (
              <div className="mt-6 text-center text-slate-400 py-8">
                <p>Esta lección no tiene intención definida.</p>
                <button className="mt-4 text-indigo-600 hover:underline" onClick={() => setStep(1)}>
                  Ir al contenido
                </button>
              </div>
            )}

            {step === 1 && (
              <div className="mt-6 space-y-6">
                {lesson.videoUrl && (
                  <VideoPlayer url={lesson.videoUrl} title={lesson.titulo || 'Video de la lección'} />
                )}
                {lesson.content ? (
                  <div
                    className="prose prose-indigo max-w-none"
                    dangerouslySetInnerHTML={{
                      __html: sanitizeLessonContent(lesson.content),
                    }}
                  />
                ) : (
                  <p className="text-slate-400 text-center py-8">Esta lección no tiene contenido escrito.</p>
                )}
                {hasMaterial && (
                  <div className="rounded-2xl border border-indigo-100 bg-indigo-50/70 p-5">
                    <p className="text-sm font-medium text-indigo-800">Material de apoyo</p>
                    <p className="text-sm text-indigo-600 mt-1">
                      Puedes descargar este recurso y volver a el cuando sientas el llamado.
                    </p>
                    <div className="mt-4 flex flex-wrap gap-3">
                      {lessonMaterials.map((material, index) => (
                        <a
                          key={`${material.url}-${index}`}
                          href={material.url}
                          download
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
                        >
                          {material.title || `Descargar material ${index + 1}`}
                        </a>
                      ))}
                    </div>
                  </div>
                )}
                <div className="flex gap-3 flex-wrap">
                  <button
                    className="bg-slate-100 text-slate-700 px-4 py-2 rounded-lg hover:bg-slate-200 transition text-sm"
                    onClick={() => setStep(0)}
                  >
                    Intencion
                  </button>
                  <button
                    className="bg-indigo-600 text-white px-6 py-2 rounded-lg hover:bg-indigo-700 transition"
                    onClick={() => setStep(2)}
                  >
                    Ir a la reflexión
                  </button>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="mt-6 bg-purple-50/80 rounded-2xl p-6 border border-purple-100 space-y-6">
                {lesson.reflection && (
                  <>
                    <h3 className="text-lg font-semibold text-purple-800">Reflexion</h3>
                    <p className="text-purple-700">{lesson.reflection}</p>
                  </>
                )}
                {lesson.exercise && (
                  <>
                    <h3 className="text-lg font-semibold text-purple-800">Practica</h3>
                    <p className="text-purple-700">{lesson.exercise}</p>
                  </>
                )}
                {!lesson.reflection && !lesson.exercise && (
                  <p className="text-purple-400 text-center py-4">Esta lección no tiene reflexión ni práctica definida.</p>
                )}
                <form onSubmit={handleReflectionSubmit} className="rounded-2xl border border-white/80 bg-white/85 p-5 shadow-sm">
                  <h3 className="text-lg font-semibold text-slate-800">Comparte lo que recibiste</h3>
                  <p className="mt-1 text-sm leading-relaxed text-slate-500">
                    Nos encantará recibir tu valiosa reflexión. La compartes con los administradores del espacio y,
                    si en algun momento sentimos que puede inspirar a la comunidad, podremos mostrarla de forma
                    cuidada en la página del curso.
                  </p>
                  <textarea
                    value={reflectionText}
                    onChange={(e) => setReflectionText(e.target.value.slice(0, 1200))}
                    rows={4}
                    maxLength={1200}
                    placeholder="Escribe aquí tu sentir, comprensión o integración de esta lección..."
                    className="mt-4 w-full rounded-2xl border border-purple-100 bg-white px-4 py-3 text-slate-700 outline-none transition focus:border-purple-300 focus:ring-2 focus:ring-purple-100"
                  />
                  <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <span className="text-xs text-slate-400">{reflectionText.length}/1200</span>
                    <button
                      type="submit"
                      disabled={sendingReflection}
                      className="inline-flex justify-center rounded-xl bg-purple-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-purple-700 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {sendingReflection ? 'Enviando...' : 'Enviar reflexión'}
                    </button>
                  </div>
                  {reflectionStatus && (
                    <div className={`mt-4 rounded-xl border px-4 py-3 text-sm ${
                      reflectionStatus.type === 'success'
                        ? 'border-green-200 bg-green-50 text-green-700'
                        : 'border-red-200 bg-red-50 text-red-600'
                    }`}>
                      {reflectionStatus.text}
                    </div>
                  )}
                </form>
                <div className="flex gap-3 flex-wrap">
                  <button
                    className="bg-slate-100 text-slate-700 px-4 py-2 rounded-lg hover:bg-slate-200 transition text-sm"
                    onClick={() => setStep(1)}
                  >
                    Contenido
                  </button>
                  <button
                    className="bg-purple-600 text-white px-6 py-2 rounded-lg hover:bg-purple-700 transition"
                    onClick={() => setStep(3)}
                  >
                    Cerrar lección
                  </button>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="mt-6 bg-green-50/80 rounded-2xl p-6 border border-green-100 text-center">
                <h3 className="text-lg font-semibold text-green-800">Integracion</h3>
                <p className="text-green-600 mt-2">
                  Has recorrido esta lección. Tu consciencia la integra a su propio ritmo.
                  Puedes repetirla cuantas veces sientas el llamado, o continuar cuando estes listo.
                </p>
                <div className="flex gap-4 justify-center mt-6 flex-wrap">
                  <button
                    className="bg-slate-200 text-slate-700 px-4 py-2 rounded-lg hover:bg-slate-300 transition"
                    onClick={() => setStep(0)}
                  >
                    Repetir esta lección
                  </button>
                  <button
                    className="bg-white text-indigo-700 border border-indigo-100 px-4 py-2 rounded-lg hover:bg-indigo-50 transition"
                    onClick={() => navigate(`/course/${courseId}`)}
                  >
                    Ver recorrido del curso
                  </button>
                  {prevLesson && (
                    <button
                      className="bg-slate-100 text-slate-600 px-4 py-2 rounded-lg hover:bg-slate-200 transition"
                      onClick={() => navigate(`/course/${courseId}/lesson/${prevLesson.id}`)}
                    >
                      Leccion anterior
                    </button>
                  )}
                  {nextLesson ? (
                    <button
                      className="bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 transition"
                      onClick={() => navigate(`/course/${courseId}/lesson/${nextLesson.id}`)}
                    >
                      Siguiente lección
                    </button>
                  ) : (
                    <button
                      className="bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 transition"
                      onClick={() => navigate(`/course/${courseId}`)}
                    >
                      Finalizar módulo
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  )
}

export default Lesson
