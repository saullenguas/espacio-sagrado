import { Link } from "react-router-dom"
import { useEffect, useState } from "react"
import arcturusSeal from "../assets/arcturus-seal-login.webp"
import portalHero from "../assets/landing/portal-hero.webp"
import lightHorizon from "../assets/landing/light-horizon.webp"
import VideoPlayer from "../components/VideoPlayer"
import Announcements from "../components/Announcements"
import { getFeaturedReflections } from "../services/reflectionService"
import { getSettings } from "../services/settingsService"
import { applyPromotion } from "../services/promotionService"

const landingVideoUrl = ""

const pillars = [
  {
    title: "Sabiduria cristica",
    text: "Un llamado a vivir desde el corazon despierto, con presencia, humildad y amor consciente.",
  },
  {
    title: "Frecuencia arcturiana",
    text: "Una invitacion a ordenar la mente, elevar la vibracion y recordar la luz interior con serenidad.",
  },
  {
    title: "Orden Melquizedec",
    text: "Un camino de integración espiritual donde la sabiduría se vuelve servicio, claridad y transformación.",
  },
]

const PLAN_ORDER = ["monthly", "6m", "1y"]
const PLAN_COPY = {
  monthly: { title: "Mensual", detail: "Renovación mensual automática. Puedes cancelarla desde tu perfil." },
  "6m": { title: "Semestral", detail: "Renovación automática cada 6 meses. Ideal para sostener tu proceso." },
  "1y": { title: "Anual", detail: "Renovación automática anual. La opción más amplia para tu camino." },
}

function LandingPage() {
  const [reflections, setReflections] = useState([])
  const [visibleReflections, setVisibleReflections] = useState(3)
  const [settings, setSettings] = useState(null)

  useEffect(() => {
    getFeaturedReflections()
      .then((data) => setReflections(data || []))
      .catch((error) => {
        console.warn("No se pudieron cargar las reflexiones destacadas:", error)
      })
  }, [])

  useEffect(() => {
    getSettings().then(setSettings).catch(() => {})
  }, [])

  const displayedReflections = reflections.slice(0, visibleReflections)
  const hasMoreReflections = visibleReflections < reflections.length
  const premiumPlans = settings?.premiumPlans || {}
  const premiumPromotion = settings?.premiumPromotion

  return (
    <div className="min-h-screen overflow-hidden bg-[#0d0b2b] text-[#f0efff]">
      <header className="fixed inset-x-0 top-0 z-40 border-b border-[#d4af37]/15 bg-[#0d0b2b]/82 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4">
          <Link to="/bienvenida" className="text-sm font-semibold tracking-[0.12em] text-[#d4af37]">
            ARCTURUS MELQUIZEDEC
          </Link>
          <Link
            to="/"
            className="rounded-full border border-[#d4af37]/35 px-4 py-2 text-sm font-semibold text-[#d4af37] transition hover:border-[#d4af37]/70 hover:bg-[#d4af37]/10"
          >
            Entrar al espacio
          </Link>
        </div>
      </header>

      <main>
        <section className="relative flex min-h-screen items-center justify-center px-5 pb-20 pt-28 text-center">
          <img
            src={portalHero}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 h-full w-full object-cover opacity-48"
            loading="eager"
          />
          <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(13,11,43,0.58),rgba(13,11,43,0.68)_54%,rgba(13,11,43,0.94)),radial-gradient(circle_at_50%_26%,rgba(123,47,190,0.24),transparent_34%),radial-gradient(circle_at_80%_74%,rgba(212,175,55,0.16),transparent_28%)]" />
          <div className="absolute inset-x-0 top-32 mx-auto h-px max-w-4xl bg-gradient-to-r from-transparent via-[#d4af37]/30 to-transparent" />

          <div className="relative mx-auto max-w-4xl">
            <div className="mx-auto mb-8 flex h-36 w-36 items-center justify-center rounded-full border border-[#d4af37]/35 bg-white/5 shadow-[0_0_70px_rgba(123,47,190,0.28)] sm:h-40 sm:w-40">
              <img
                src={arcturusSeal}
                alt="Sello Arcturus Melquizedec"
                className="h-28 w-28 rounded-full object-cover sm:h-32 sm:w-32"
                loading="eager"
              />
            </div>

            <p className="mb-5 text-xs font-semibold uppercase tracking-[0.28em] text-[#d4af37]">
              Espacio sagrado de conciencia
            </p>
            <h1 className="mx-auto max-w-4xl text-balance text-4xl font-bold leading-[1.08] tracking-wide sm:text-5xl lg:text-6xl">
              <span className="bg-gradient-to-r from-[#d4af37] via-[#f0efff] to-[#7b2fbe] bg-clip-text text-transparent">
                Arcturus Melquizedec
              </span>
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-lg font-light leading-relaxed text-[#d8d3ff] sm:text-xl">
              Un portal de luz, amor y sabiduría viva para recordar la verdad profunda de tu ser.
            </p>

            <div className="mt-10">
              <Link
                to="/"
                className="inline-flex rounded-full bg-gradient-to-r from-[#d4af37] to-[#7b2fbe] px-8 py-3 text-sm font-bold tracking-wide text-[#0d0b2b] shadow-[0_18px_42px_rgba(212,175,55,0.20)] transition hover:brightness-110"
              >
                Entrar al Espacio Sagrado
              </Link>
            </div>
          </div>
        </section>

        <section className="relative overflow-hidden border-y border-[#d4af37]/10 bg-white/[0.025] px-5 py-20">
          <img
            src={lightHorizon}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 h-full w-full object-cover opacity-30"
            loading="lazy"
          />
          <div className="absolute inset-0 bg-[#0d0b2b]/56" />
          <div className="relative mx-auto max-w-3xl text-center">
            <p className="mb-5 text-xs font-semibold uppercase tracking-[0.24em] text-[#d4af37]">
              El llamado
            </p>
            <p className="text-balance text-2xl font-light leading-relaxed text-[#eeeaff] sm:text-3xl">
              La sabiduría no llega desde afuera como una carga. Despierta desde adentro cuando el alma se siente en paz.
            </p>
          </div>
        </section>

        <section className="px-5 py-20">
          <div className="mx-auto max-w-6xl">
            <div className="mx-auto mb-12 max-w-2xl text-center">
              <p className="mb-4 text-xs font-semibold uppercase tracking-[0.24em] text-[#d4af37]">
                Tres corrientes de luz
              </p>
              <h2 className="text-3xl font-bold tracking-wide text-[#f0efff] sm:text-4xl">
                Amor, claridad y transformacion
              </h2>
            </div>

            <div className="grid gap-5 md:grid-cols-3">
              {pillars.map((pillar) => (
                <article
                  key={pillar.title}
                  className="rounded-3xl border border-[#d4af37]/15 bg-white/[0.045] p-7 shadow-[0_18px_45px_rgba(0,0,0,0.18)] transition hover:border-[#d4af37]/35 hover:bg-white/[0.065]"
                >
                  <div className="mb-6 h-px w-16 bg-gradient-to-r from-[#d4af37] to-transparent" />
                  <h3 className="text-xl font-bold text-white">{pillar.title}</h3>
                  <p className="mt-4 leading-relaxed text-[#c9c2ff]">{pillar.text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="relative overflow-hidden border-y border-[#d4af37]/10 bg-white/[0.025] px-5 py-24">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_18%_18%,rgba(212,175,55,0.12),transparent_28%),radial-gradient(circle_at_82%_42%,rgba(123,47,190,0.18),transparent_34%),rgba(13,11,43,0.62)]" />
          <div className="relative mx-auto max-w-6xl">
            <div className="mx-auto mb-14 max-w-3xl text-center">
              <p className="mb-4 text-xs font-semibold uppercase tracking-[0.24em] text-[#d4af37]">
                El regalo del camino
              </p>
              <h2 className="text-balance text-3xl font-bold leading-tight text-white sm:text-4xl">
                Un espacio para recordar tu luz
              </h2>
              <p className="mx-auto mt-5 max-w-2xl leading-relaxed text-[#c9c2ff]">
                Espacio Sagrado Arcturus Melquizedec nace como un portal de consciencia, amor y sabiduría viva.
              </p>
            </div>

            <div className="grid gap-5 lg:grid-cols-[1.05fr_0.95fr]">
              <article className="rounded-[2rem] border border-[#d4af37]/16 bg-white/[0.055] p-7 shadow-[0_24px_60px_rgba(0,0,0,0.18)] sm:p-8">
                <div className="mb-6 h-px w-20 bg-gradient-to-r from-[#d4af37] to-transparent" />
                <h3 className="text-2xl font-bold text-white">Consciencia, luz y sabiduría interior</h3>
                <div className="mt-5 space-y-4 leading-relaxed text-[#d8d3ff]">
                  <p>
                    Cada curso, práctica y reflexión está creado para acompañarte a recordar quién eres desde un lugar de paz, presencia y apertura interior.
                  </p>
                  <p>
                    Este camino honra la frecuencia arcturiana como una corriente de claridad, sanación, orden energético y expansión de consciencia; y la sabiduría Melquizedec como una guía de integración espiritual, servicio, amor crístico y conexión con dimensiones más elevadas del ser.
                  </p>
                  <p>
                    No se trata solo de aprender informacion. Se trata de permitir que el conocimiento despierte dentro de ti.
                  </p>
                </div>
              </article>

              <article className="rounded-[2rem] border border-[#7b2fbe]/20 bg-[radial-gradient(circle_at_50%_0%,rgba(123,47,190,0.18),transparent_38%),rgba(255,255,255,0.045)] p-7 shadow-[0_24px_60px_rgba(123,47,190,0.12)] sm:p-8">
                <div className="mb-6 h-px w-20 bg-gradient-to-r from-[#7b2fbe] via-[#d4af37] to-transparent" />
                <h3 className="text-2xl font-bold text-white">Un recorrido a tu propio ritmo</h3>
                <div className="mt-5 space-y-4 leading-relaxed text-[#d8d3ff]">
                  <p>
                    Quien entra a este espacio recibe un camino acompañado por frecuencias de luz, amor universal, sabiduría interior y consciencia viva.
                  </p>
                  <p>
                    Puedes avanzar, detenerte, volver, repetir una lección o simplemente recibir desde el silencio.
                  </p>
                  <p className="font-semibold text-[#f0efff]">
                    Este espacio no empuja: sostiene. No impone: acompaña. No busca convencerte: te invita a recordar.
                  </p>
                </div>
              </article>
            </div>
          </div>
        </section>

        <section className="px-5 py-20">
          <div className="mx-auto grid max-w-6xl gap-8 lg:grid-cols-[0.85fr_1.15fr] lg:items-center">
            <div>
              <p className="mb-4 text-xs font-semibold uppercase tracking-[0.24em] text-[#d4af37]">
                Como funciona el espacio
              </p>
              <h2 className="text-balance text-3xl font-bold leading-tight text-white sm:text-4xl">
                Una plataforma clara, amorosa y consciente
              </h2>
            </div>
            <div className="rounded-[2rem] border border-[#d4af37]/14 bg-white/[0.045] p-7 leading-relaxed text-[#d8d3ff] shadow-[0_18px_45px_rgba(0,0,0,0.16)] sm:p-8">
              <p>
                Puedes elegir un curso especifico si sientes llamado por un tema en particular, o abrir el camino completo mediante una membresia mensual, semestral o anual.
              </p>
              <p className="mt-4">
                Cada curso se organiza en módulos y lecciones para avanzar con claridad. Dentro de las lecciones puedes encontrar video, contenido escrito, prácticas de reflexión, integración y materiales descargables cuando estén disponibles.
              </p>
              <p className="mt-4">
                La plataforma esta pensada para ser sencilla, ordenada y serena: entrar, respirar, aprender, recordar e integrar.
              </p>
            </div>
          </div>
        </section>

        <section className="relative overflow-hidden border-y border-[#d4af37]/10 bg-white/[0.025] px-5 py-24">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(212,175,55,0.14),transparent_38%),rgba(13,11,43,0.62)]" />
          <div className="relative mx-auto max-w-6xl">
            <div className="mx-auto mb-4 max-w-2xl text-center">
              <p className="mb-4 text-xs font-semibold uppercase tracking-[0.24em] text-[#d4af37]">
                El camino completo
              </p>
              <h2 className="text-balance text-3xl font-bold leading-tight text-white sm:text-4xl">
                Acceso Total: todo el espacio abierto para ti
              </h2>
              <p className="mx-auto mt-6 max-w-2xl text-lg font-light leading-relaxed text-[#d8d3ff]">
                Elige tu ritmo de acceso total. La renovación es automática y puedes cancelarla cuando lo sientas;
                conservarás tu acceso hasta el final del periodo pagado.
              </p>
            </div>

            <div className="mx-auto mt-6 grid max-w-3xl gap-4 text-left sm:grid-cols-3">
              <div className="rounded-2xl border border-[#d4af37]/15 bg-white/[0.045] p-5">
                <h3 className="text-sm font-bold text-white">Más accesible</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#c9c2ff]">
                  Cuesta menos que adquirir los cursos por separado, con un solo pago recurrente.
                </p>
              </div>
              <div className="rounded-2xl border border-[#d4af37]/15 bg-white/[0.045] p-5">
                <h3 className="text-sm font-bold text-white">Mucho más contenido</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#c9c2ff]">
                  Acceso a todo el camino completo, con mucho más valor que cualquier curso individual.
                </p>
              </div>
              <div className="rounded-2xl border border-[#d4af37]/15 bg-white/[0.045] p-5">
                <h3 className="text-sm font-bold text-white">Libertad total</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#c9c2ff]">
                  Cancela cuando lo sientas. Tu acceso sigue activo hasta el final del periodo ya pagado.
                </p>
              </div>
            </div>

            <div className="mt-14 grid gap-5 md:grid-cols-3">
              {PLAN_ORDER.map((planKey) => {
                const plan = premiumPlans[planKey] || {}
                const planPrice = Number(plan.displayPrice || 0)
                const planPromo = applyPromotion(planPrice, premiumPromotion)
                const copy = PLAN_COPY[planKey]

                return (
                  <article
                    key={planKey}
                    className="rounded-3xl border border-[#d4af37]/15 bg-white/[0.045] p-7 text-center shadow-[0_18px_45px_rgba(0,0,0,0.18)] transition hover:border-[#d4af37]/35 hover:bg-white/[0.065]"
                  >
                    <div className="mx-auto mb-6 h-px w-16 bg-gradient-to-r from-transparent via-[#d4af37] to-transparent" />
                    <h3 className="text-xl font-bold text-white">{plan.label || copy.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#c9c2ff]">{copy.detail}</p>

                    <div className="mt-6">
                      {planPromo.hasPromotion ? (
                        <>
                          <p className="text-sm text-[#c9c2ff]/60 line-through">
                            ${planPromo.originalPrice.toLocaleString("es-MX")} {plan.displayCurrency || "MXN"}
                          </p>
                          <p className="text-3xl font-bold text-[#d4af37]">
                            ${planPromo.finalPrice.toLocaleString("es-MX")} {plan.displayCurrency || "MXN"}
                          </p>
                          <p className="mt-1 text-xs text-[#d4af37]/80">Primer periodo con promoción.</p>
                        </>
                      ) : (
                        <p className="text-3xl font-bold text-[#d4af37]">
                          ${planPrice.toLocaleString("es-MX")} {plan.displayCurrency || "MXN"}
                        </p>
                      )}
                    </div>
                  </article>
                )
              })}
            </div>

            <div className="mt-12 flex flex-wrap items-center justify-center gap-4">
              <Link
                to="/"
                className="inline-flex rounded-full bg-gradient-to-r from-[#d4af37] to-[#7b2fbe] px-8 py-3 text-sm font-bold tracking-wide text-[#0d0b2b] shadow-[0_18px_42px_rgba(212,175,55,0.20)] transition hover:brightness-110"
              >
                Inscríbete ahora
              </Link>
              <Link
                to="/"
                className="inline-flex rounded-full border border-[#d4af37]/35 px-8 py-3 text-sm font-semibold text-[#d4af37] transition hover:border-[#d4af37]/70 hover:bg-[#d4af37]/10"
              >
                Entrar a la plataforma
              </Link>
            </div>
          </div>
        </section>

        <section className="px-5 py-20">
          <div className="mx-auto max-w-6xl">
            <Announcements
              title="Invitaciones del camino"
              subtitle="Eventos y encuentros disponibles para quienes sienten profundizar, abrir una nueva puerta o recibir informacion especial."
              variant="dark"
            />
          </div>
        </section>

        {landingVideoUrl && (
          <section className="relative overflow-hidden border-y border-[#d4af37]/10 bg-white/[0.025] px-5 py-20">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(123,47,190,0.20),transparent_40%),rgba(13,11,43,0.68)]" />
            <div className="relative mx-auto grid max-w-6xl gap-10 lg:grid-cols-[0.95fr_1.05fr] lg:items-center">
              <div>
                <p className="mb-4 text-xs font-semibold uppercase tracking-[0.24em] text-[#d4af37]">
                  Una mirada al espacio
                </p>
                <h2 className="text-balance text-3xl font-bold leading-tight text-white sm:text-4xl">
                  Antes de entrar, permite que la energía del espacio te encuentre.
                </h2>
                <p className="mt-5 max-w-xl leading-relaxed text-[#c9c2ff]">
                  Este video estará disponible cuando deseemos compartir una invitación breve, una bienvenida o una guía suave para quienes llegan por primera vez.
                </p>
              </div>
              <div className="rounded-[1.5rem] border border-[#d4af37]/18 bg-white/[0.045] p-3 shadow-[0_24px_60px_rgba(0,0,0,0.22)]">
                <VideoPlayer url={landingVideoUrl} title="Bienvenida al Espacio Sagrado" />
              </div>
            </div>
          </section>
        )}

        {reflections.length > 0 && (
          <section className="relative overflow-hidden px-5 py-20">
            <img
              src={lightHorizon}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 h-full w-full object-cover opacity-18"
              loading="lazy"
            />
            <div className="absolute inset-0 bg-[#0d0b2b]/78" />
            <div className="relative mx-auto max-w-6xl">
              <div className="mx-auto mb-12 max-w-3xl text-center">
                <p className="mb-4 text-xs font-semibold uppercase tracking-[0.24em] text-[#d4af37]">
                  Voces del camino
                </p>
                <h2 className="text-balance text-3xl font-bold leading-tight text-white sm:text-4xl">
                  Reflexiones nacidas dentro del Espacio Sagrado
                </h2>
                <p className="mx-auto mt-5 max-w-2xl leading-relaxed text-[#c9c2ff]">
                  Las reflexiones compartidas por los alumnos nacen de su experiencia viva dentro del espacio. Algunas pueden mostrarse con amor y respeto para inspirar a quienes llegan por primera vez y acompañar a quienes ya caminan dentro de la plataforma.
                </p>
                <p className="mx-auto mt-4 max-w-2xl leading-relaxed text-[#c9c2ff]">
                  Cada palabra compartida es recibida como una semilla de luz: no para comparar procesos, sino para recordar que cada alma vive su apertura a su propio ritmo.
                </p>
              </div>

              <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                {displayedReflections.map((reflection) => (
                  <article
                    key={reflection.id}
                    className="rounded-3xl border border-[#d4af37]/14 bg-white/[0.055] p-6 shadow-[0_18px_45px_rgba(0,0,0,0.16)]"
                  >
                    <div className="mb-5 h-px w-14 bg-gradient-to-r from-[#d4af37] to-transparent" />
                    <p className="leading-relaxed text-[#eeeaff]">"{reflection.text}"</p>
                    <p className="mt-5 text-sm font-semibold text-[#d4af37]">
                      {reflection.userName || "Alumno del espacio"}
                    </p>
                  </article>
                ))}
              </div>

              {hasMoreReflections && (
                <div className="mt-10 text-center">
                  <button
                    type="button"
                    onClick={() => setVisibleReflections((count) => count + 3)}
                    className="rounded-full border border-[#d4af37]/35 px-6 py-3 text-sm font-semibold text-[#d4af37] transition hover:border-[#d4af37]/70 hover:bg-[#d4af37]/10"
                  >
                    Ver más reflexiones
                  </button>
                </div>
              )}
            </div>
          </section>
        )}

        <section className="px-5 py-20 text-center">
          <div className="mx-auto max-w-3xl rounded-[2rem] border border-[#d4af37]/20 bg-[radial-gradient(circle_at_50%_0%,rgba(212,175,55,0.20),transparent_38%),rgba(255,255,255,0.045)] px-6 py-12 shadow-[0_28px_70px_rgba(123,47,190,0.16)] sm:px-12">
            <p className="mb-4 text-xs font-semibold uppercase tracking-[0.24em] text-[#d4af37]">
              Umbral interior
            </p>
            <h2 className="text-balance text-3xl font-bold leading-tight text-white sm:text-4xl">
              Cuando el corazon reconoce la luz, el camino se abre con suavidad.
            </h2>
            <p className="mx-auto mt-5 max-w-xl leading-relaxed text-[#d8d3ff]">
              Entra sin prisa. Permite que el espacio te reciba, y que la consciencia recuerde.
            </p>
            <div className="mt-8">
              <Link
                to="/"
                className="inline-flex rounded-full bg-[#f0efff] px-8 py-3 text-sm font-bold text-[#0d0b2b] transition hover:bg-white"
              >
                Entrar a la plataforma
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#d4af37]/10 px-5 py-8 text-center">
        <p className="text-xs tracking-[0.18em] text-[#c9c2ff]/55">
          ARCTURUS MELQUIZEDEC - LUZ - AMOR - TRANSFORMACION
        </p>
      </footer>
    </div>
  )
}

export default LandingPage