import { memo, useEffect, useRef, useState } from 'react'
import { getVideoEmbedUrl } from '../services/videoEmbed'

const VideoPlayer = ({ url, title = 'Video de la lección' }) => {
  const [isLoading, setIsLoading] = useState(true)
  const [hasError, setHasError] = useState(false)
  const [isVisible, setIsVisible] = useState(false)
  const [isMobile, setIsMobile] = useState(false)
  const containerRef = useRef(null)

  const embedUrl = url ? getVideoEmbedUrl(url) : null
  const isDrive = embedUrl?.includes('drive.google.com') ?? false

  useEffect(() => {
    const mql = window.matchMedia('(max-width: 640px)')
    setIsMobile(mql.matches)
    const handler = (e) => setIsMobile(e.matches)
    mql.addEventListener('change', handler)
    return () => mql.removeEventListener('change', handler)
  }, [])

  useEffect(() => {
    if (!embedUrl) return undefined

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true)
          observer.disconnect()
        }
      },
      { rootMargin: '200px' }
    )

    if (containerRef.current) {
      observer.observe(containerRef.current)
    }

    return () => observer.disconnect()
  }, [embedUrl])

  if (!embedUrl) {
    return (
      <div className="rounded-2xl border border-amber-100 bg-amber-50/70 p-6 text-center">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-white text-2xl shadow-sm">
          ✨
        </div>
        <p className="font-medium text-amber-800">Video no disponible por ahora.</p>
        <p className="mt-1 text-sm text-amber-700/80">
          Revisa que la URL del video sea valida.
        </p>
      </div>
    )
  }

  const driveOffsetTop = isMobile ? -22 : -44
  const driveOffsetHeight = isMobile ? 28 : 54

  return (
    <div
      ref={containerRef}
      className={`relative w-full overflow-hidden rounded-2xl border border-indigo-100 bg-gradient-to-br from-indigo-950 via-slate-900 to-purple-950 shadow-[0_18px_45px_rgba(79,70,229,0.18)] ${isDrive ? 'drive-player' : ''}`}
      style={{ paddingBottom: '56.25%', height: 0 }}
    >
      {!isVisible && (
        <div className="absolute inset-0 flex items-center justify-center p-6">
          <div className="text-center text-white">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-white/12 text-3xl ring-1 ring-white/20">
              ▶
            </div>
            <p className="text-sm font-medium tracking-wide text-indigo-100">
              El video estara listo cuando llegues a este momento.
            </p>
            <p className="mt-2 text-xs text-indigo-200/70">
              Respira y avanza a tu propio ritmo.
            </p>
          </div>
        </div>
      )}

      {isVisible && (
        <iframe
          src={embedUrl}
          title={title}
          className="absolute left-0 w-full border-0"
          style={{
            top: isDrive ? `${driveOffsetTop}px` : '0',
            height: isDrive ? `calc(100% + ${driveOffsetHeight}px)` : '100%',
          }}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          loading="lazy"
          referrerPolicy="strict-origin-when-cross-origin"
          onLoad={() => setIsLoading(false)}
          onError={() => setHasError(true)}
        />
      )}

      {isVisible && isLoading && !hasError && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-950/35 backdrop-blur-sm">
          <div className="h-9 w-9 animate-spin rounded-full border-4 border-white/70 border-t-transparent" />
        </div>
      )}

      {hasError && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-50 p-6">
          <div className="text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-2xl">
              !
            </div>
            <p className="font-medium text-slate-700">No pudimos abrir este video.</p>
            <p className="mt-1 text-sm text-slate-500">
              Revisa la URL o intenta de nuevo mas tarde.
            </p>
          </div>
        </div>
      )}
    </div>
  )
}

export default memo(VideoPlayer)