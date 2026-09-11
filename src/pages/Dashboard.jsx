import { useState, useEffect } from "react"
import { Link } from "react-router-dom"
import { useSession } from "../hooks/useSession"
import { useSettings } from "../context/SettingsContext"
import { getCourses } from "../services/courseService"
import arcturusSeal from "../assets/arcturus-seal-login.webp"
import { applyPromotion } from "../services/promotionService"
import Announcements from "../components/Announcements"

function Dashboard() {
  const { user, canAccessCourse, loading: sessionLoading } = useSession()
  const { settings } = useSettings()
  const [courses, setCourses] = useState([])
  const [loadingCourses, setLoadingCourses] = useState(true)
  const [errorCourses, setErrorCourses] = useState(false)

  const lastLessonTitle = user?.lastLessonTitle || null
  const displayName = user?.name || user?.email?.split("@")[0] || "alma en camino"
  const schoolName = (settings.schoolName || 'Arcturus Melquizedec').trim()
  const premiumPromoBase = Number(settings.premiumPlans?.monthly?.displayPrice || 0)
  const premiumPromo = applyPromotion(premiumPromoBase, settings.premiumPromotion)
  const schoolPrefix = 'Espacio Sagrado '
  const titleParts = schoolName.toLowerCase().startsWith(schoolPrefix.toLowerCase())
    ? {
        kicker: schoolName.slice(0, schoolPrefix.trim().length),
        main: schoolName.slice(schoolPrefix.length).trim(),
      }
    : null

  useEffect(() => {
    getCourses()
      .then((data) => {
        setCourses(data || [])
        setErrorCourses(false)
      })
      .catch((err) => {
        console.error("Error cargando cursos:", err)
        setErrorCourses(true)
      })
      .finally(() => setLoadingCourses(false))
  }, [])

  if (sessionLoading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin h-12 w-12 border-4 border-indigo-600 border-t-transparent rounded-full" />
      </div>
    )
  }

  return (
    <div className="sacred-page min-h-screen bg-gradient-to-b from-indigo-50 via-white to-purple-50">
      <div className="max-w-5xl mx-auto p-6 space-y-8">
        <section className="platform-hero text-center">
          <div className="platform-seal">
            <img
              src={settings.logoUrl || arcturusSeal}
              alt={schoolName}
              className="platform-seal-image"
              onError={(e) => { e.currentTarget.src = arcturusSeal }}
            />
          </div>
          <p className="platform-hero-eyebrow">
            {titleParts?.kicker || "Espacio sagrado de conciencia"}
          </p>
          <h1 className="platform-hero-title">
            {titleParts ? titleParts.main : schoolName}
          </h1>
          <p className="platform-hero-phrase">
            {settings.heroPhrase}
          </p>
          {user && (
            <p className="mt-8 text-[#d4af37] text-lg font-semibold">
              Bienvenido de nuevo, {displayName}
            </p>
          )}
        </section>

        {user?.lastLessonId ? (
          <section className="sacred-card rounded-2xl shadow-sm border border-slate-200 p-6">
            <div className="flex items-center gap-3">
              <div>
                <p className="text-slate-600">
                  La última vez tu consciencia se detuvo en{" "}
                  <span className="font-semibold text-indigo-700">
                    {lastLessonTitle || "una lección"}
                  </span>.
                </p>
                <p className="text-sm text-slate-400 mt-1">
                  Cuando sientas el llamado, la puerta está abierta.
                </p>
                <Link
                  to={`/course/${user.lastCourseId}/lesson/${user.lastLessonId}`}
                  className="mt-3 inline-block text-indigo-600 hover:text-indigo-800 font-medium transition"
                >
                  Volver a esa lección
                </Link>
              </div>
            </div>
          </section>
        ) : user ? (
          <section className="sacred-card rounded-2xl shadow-sm border border-slate-200 p-6 text-center">
            <p className="text-slate-500 mt-2">
              Aún no has comenzado. Explora los cursos y deja que tu intuición te guíe.
            </p>
          </section>
        ) : null}

        <section>
          <h2 className="text-2xl font-semibold text-slate-700 mb-4">Cursos disponibles</h2>
          {loadingCourses ? (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((item) => (
                <div key={item} className="rounded-2xl border border-white/40 bg-white/72 p-5 shadow-[0_8px_24px_rgba(120,100,255,0.06)]">
                  <div className="aspect-[4/3] rounded-2xl bg-indigo-50 animate-pulse" />
                  <div className="mt-4 h-5 w-2/3 rounded bg-slate-100 animate-pulse" />
                  <div className="mt-3 h-4 w-full rounded bg-slate-100 animate-pulse" />
                  <div className="mt-2 h-4 w-4/5 rounded bg-slate-100 animate-pulse" />
                  <div className="mt-4 h-10 w-32 rounded-lg bg-indigo-50 animate-pulse" />
                </div>
              ))}
            </div>
          ) : errorCourses ? (
            <div className="rounded-2xl border border-indigo-100 bg-white/80 p-8 text-center shadow-sm">
              <p className="text-slate-600">No pudimos cargar los cursos en este momento.</p>
              <p className="mt-1 text-sm text-slate-400">Intenta recargar la página.</p>
            </div>
          ) : courses.length === 0 ? (
            <div className="rounded-2xl border border-indigo-100 bg-white/80 p-8 text-center shadow-sm">
              <p className="text-slate-600">Los cursos se están preparando.</p>
              <p className="mt-1 text-sm text-slate-400">Vuelve pronto para continuar tu camino.</p>
            </div>
          ) : (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {courses.map((course) => {
                const hasAccess = user && canAccessCourse(course.id)
                const promo = applyPromotion(course?.pricing?.mxn, course?.promotion)
                return (
                  <div
                    key={course.id}
                    className="sacred-card group rounded-2xl border border-white/40 bg-white/72 backdrop-blur-sm p-5 shadow-[0_8px_24px_rgba(120,100,255,0.06)] transition-all duration-500 hover:-translate-y-1 hover:shadow-[0_18px_38px_rgba(120,100,255,0.10)]"
                  >
                    {course.imagen_url && (
                      <div className="mb-4 overflow-hidden rounded-2xl bg-gradient-to-br from-indigo-50 via-white to-purple-50">
                        <img
                          src={course.imagen_url}
                          alt={course.titulo || 'Curso'}
                          className="aspect-[4/3] w-full object-cover object-center transition-transform duration-700 group-hover:scale-[1.015]"
                          loading="lazy"
                          onError={(e) => { e.currentTarget.parentElement.style.display = 'none' }}
                        />
                      </div>
                    )}
                    <h3 className="text-lg font-semibold text-slate-800 break-words">
                      {course.titulo || course.title || 'Curso'}
                    </h3>
                    <p className="text-sm text-slate-500 mt-1 line-clamp-2">
                      {course.descripcion || "Un curso para expandir tu conciencia."}
                    </p>
                    {promo.hasPromotion && (
                      <p className="mt-3 inline-flex rounded-full border border-amber-100 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">
                        {promo.label || 'Promocion activa'} - {promo.percent}%
                      </p>
                    )}
                    <div className="mt-4">
                      <Link
                        to={`/course/${course.id}`}
                        className={`inline-block px-4 py-2 rounded-lg text-sm font-medium transition ${
                          hasAccess
                            ? "bg-indigo-600 text-white hover:bg-indigo-700"
                            : "bg-indigo-50 text-indigo-600 border border-indigo-200 hover:bg-indigo-100"
                        }`}
                      >
                        {hasAccess ? "Entrar" : "Explorar módulos"}
                      </Link>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </section>

        <Announcements
          title="Invitaciones y eventos"
          subtitle="Encuentros, actividades o enlaces que pueden acompanar tu recorrido cuando sientas resonancia."
        />

        <section className="access-total-treasure rounded-2xl p-8 text-center">
          <p className="access-total-eyebrow">Portal de sabiduría viva</p>
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-800">Recorrer el Espacio Sagrado</h2>
          <p className="mt-3 text-slate-600 text-base sm:text-lg max-w-xl mx-auto">
            Una invitación amorosa para abrir tu consciencia y caminar acompañado por la luz de Arcturus Melquizedec.
          </p>
          <p className="mt-2 text-slate-500 text-sm">
            Membresía mensual, semestral o anual. Tú eliges el ritmo que honre tu proceso.
          </p>
            <p className="mt-5 text-amber-700 text-base sm:text-lg font-semibold max-w-2xl mx-auto leading-relaxed">
              Comienza hoy tu camino de transformación y accede inmediatamente a toda la Escuela Arcturus Melquizedec.
            </p>
          {premiumPromo.hasPromotion && (
            <p className="mt-4 inline-flex rounded-full border border-amber-100 bg-amber-50 px-3 py-1 text-sm font-semibold text-amber-700">
              {premiumPromo.label || 'Promocion activa'} - {premiumPromo.percent}%
            </p>
          )}
          <div className="mt-6 mx-auto max-w-lg rounded-2xl border border-amber-100 bg-white/80 p-5 shadow-sm">

           <div className="flex items-center justify-center gap-2 py-2 text-slate-700">
             ✨ <span>Acceso completo a todos los cursos</span>
          </div>

           <div className="flex items-center justify-center gap-2 py-2 text-slate-700">
           🌟 <span>Encuentros y eventos exclusivos</span>
          </div>

           <div className="flex items-center justify-center gap-2 py-2 text-slate-700">
           💎 <span>Biblioteca espiritual en crecimiento</span>
           </div>

           <div className="flex items-center justify-center gap-2 py-2 text-slate-700">
           💛 <span>Comunidad Arcturus Melquizedec</span>
           </div>

        </div>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            {user ? (
              <Link
                to="/checkout?type=premium"
                className="access-total-secondary inline-block px-6 py-2.5 rounded-xl text-sm font-semibold transition"
              >
                ✨ INSCRIBIRME AHORA
              </Link>
            ) : (
              <Link
                to="/registro?type=premium"
                className="access-total-secondary inline-block px-6 py-2.5 rounded-xl text-sm font-semibold transition"
              >
                ✨ INSCRIBIRME AHORA
              </Link>
            )}
            <Link
              to="/bienvenida"
              className="inline-block px-5 py-2.5 text-sm font-semibold text-indigo-600 transition hover:text-indigo-800"
            >
              Conocer más del espacio
            </Link>
          </div>
        </section>

        {user?.role === "admin" && (
          <section className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-xl font-semibold text-slate-700">Panel del Guardián</h2>
                <p className="text-sm text-slate-500 mt-1">
                  Gestiona cursos, módulos, lecciones y alumnos.
                </p>
              </div>
              <Link
                to="/admin"
                className="bg-indigo-600 text-white px-6 py-2 rounded-lg hover:bg-indigo-700 transition font-medium"
              >
                Ir al panel
              </Link>
            </div>
          </section>
        )}

        <section className="pb-10 pt-4 text-center">
          <div className="mx-auto h-px max-w-md bg-gradient-to-r from-transparent via-indigo-200 to-transparent" />
          <p className="sacred-footer-phrase mt-6">
            ARCTURUS MELQUIZEDEC - LUZ - AMOR - TRANSFORMACION
          </p>
        </section>
      </div>
    </div>
  )
}

export default Dashboard
