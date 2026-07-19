import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getActiveAnnouncements } from '../services/announcementService'

function Announcements({
  title = 'Anuncios del camino',
  subtitle = 'Espacios breves para compartir invitaciones, actividades o enlaces que pueden acompanar tu recorrido.',
  announcements: providedAnnouncements,
  variant = 'light',
}) {
  const [openId, setOpenId] = useState(null)
  const [loadedAnnouncements, setLoadedAnnouncements] = useState([])

  useEffect(() => {
    if (providedAnnouncements) return
    getActiveAnnouncements()
      .then((data) => setLoadedAnnouncements(data || []))
      .catch((error) => {
        console.warn('No se pudieron cargar los anuncios:', error)
      })
  }, [providedAnnouncements])

  const announcements = providedAnnouncements || loadedAnnouncements

  if (!announcements.length) return null

  const isDark = variant === 'dark'

  return (
    <section className={isDark ? 'text-[#f8fbff]' : 'text-[#132238]'}>
      <div
        className={
          isDark
            ? 'rounded-[2rem] border border-[#d7b56d]/18 bg-white/[0.055] p-5 shadow-[0_18px_45px_rgba(0,0,0,0.16)] backdrop-blur sm:p-6'
            : 'rounded-[2rem] border border-[#d7b56d]/22 bg-white/78 p-5 shadow-[0_16px_40px_rgba(6,22,38,0.07)] backdrop-blur sm:p-6'
        }
      >
        <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className={isDark ? 'text-xs font-semibold uppercase tracking-[0.22em] text-[#f0cf84]' : 'text-xs font-bold uppercase tracking-[0.22em] text-[#9a741e]'}>
              Comunidad
            </p>
            <h2 className={isDark ? 'mt-2 text-2xl font-bold text-white' : 'mt-2 text-2xl font-bold text-[#132238]'}>
              {title}
            </h2>
          </div>
          <p className={isDark ? 'max-w-xl text-sm leading-relaxed text-[#dcefff]' : 'max-w-xl text-sm leading-relaxed text-[#40516a]'}>
            {subtitle}
          </p>
        </div>

        <div className="space-y-3">
          {announcements.map((announcement, index) => {
            const isOpen = openId === announcement.id

            return (
              <article
                key={announcement.id}
                className={
                  isDark
                    ? 'overflow-hidden rounded-2xl border border-white/10 bg-[#07131f]/62'
                    : 'overflow-hidden rounded-2xl border border-[#ead8a4] bg-[#fffdf6]'
                }
              >
                {announcement.imageUrl && (
                  <div className={isDark ? 'overflow-hidden border-b border-white/10 bg-white/5' : 'overflow-hidden border-b border-[#ead8a4] bg-white'}>
                    <img
                      src={announcement.imageUrl}
                      alt={announcement.title || 'Evento'}
                      className="aspect-[16/9] w-full object-cover object-center"
                      loading="lazy"
                      onError={(event) => { event.currentTarget.parentElement.style.display = 'none' }}
                    />
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setOpenId(isOpen ? null : announcement.id)}
                  className="flex w-full items-center justify-between gap-4 px-4 py-4 text-left sm:px-5"
                  aria-expanded={isOpen}
                >
                  <span className="flex min-w-0 items-center gap-4">
                    <span className={isDark ? 'flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#f0cf84]/12 text-sm font-bold text-[#f0cf84]' : 'flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#f0cf84]/24 text-sm font-bold text-[#7a5b17]'}>
                      {index + 1}
                    </span>
                    <span className="min-w-0">
                      <span className={isDark ? 'block text-xs font-semibold uppercase tracking-[0.18em] text-[#f0cf84]' : 'block text-xs font-bold uppercase tracking-[0.18em] text-[#9a741e]'}>
                        {announcement.eyebrow}
                      </span>
                      <span className={isDark ? 'mt-1 block text-lg font-bold text-white' : 'mt-1 block text-lg font-bold text-[#132238]'}>
                        {announcement.title}
                      </span>
                    </span>
                  </span>
                  <span className={isDark ? 'shrink-0 rounded-full border border-white/10 px-3 py-1 text-sm text-[#dcefff]' : 'shrink-0 rounded-full border border-[#ead8a4] px-3 py-1 text-sm text-[#40516a]'}>
                    {isOpen ? 'Cerrar' : 'Abrir'}
                  </span>
                </button>

                {isOpen && (
                  <div className={isDark ? 'border-t border-white/10 px-4 pb-5 pt-1 sm:px-5' : 'border-t border-[#ead8a4] px-4 pb-5 pt-1 sm:px-5'}>
                    <p className={isDark ? 'mt-3 leading-relaxed text-[#dcefff]' : 'mt-3 leading-relaxed text-[#40516a]'}>
                      {announcement.summary}
                    </p>
                    {announcement.details && (
                      <p className={isDark ? 'mt-3 text-sm leading-relaxed text-[#b9d9e6]' : 'mt-3 text-sm leading-relaxed text-[#52647a]'}>
                        {announcement.details}
                      </p>
                    )}
                    {announcement.eventPage !== false ? (
                      <Link
                        to={`/evento/${announcement.id}`}
                        className={isDark ? 'mt-5 inline-flex rounded-full bg-[#f0cf84] px-5 py-2.5 text-sm font-bold text-[#07131f] transition hover:brightness-110' : 'mt-5 inline-flex rounded-full bg-[#0f8190] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#0d6f7b]'}
                      >
                        {announcement.cta || 'Ver informacion'}
                      </Link>
                    ) : announcement.url ? (
                      <a
                        href={announcement.url}
                        target="_blank"
                        rel="noreferrer"
                        className={isDark ? 'mt-5 inline-flex rounded-full bg-[#f0cf84] px-5 py-2.5 text-sm font-bold text-[#07131f] transition hover:brightness-110' : 'mt-5 inline-flex rounded-full bg-[#0f8190] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#0d6f7b]'}
                      >
                        {announcement.cta || 'Ver informacion'}
                      </a>
                    ) : null}
                  </div>
                )}
              </article>
            )
          })}
        </div>
      </div>
    </section>
  )
}

export default Announcements
