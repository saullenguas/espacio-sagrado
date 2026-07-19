const YOUTUBE_ID_PATTERN = /^[a-zA-Z0-9_-]{11}$/

const getYoutubeStart = (parsedUrl) => {
  const rawStart = parsedUrl.searchParams.get('start') || parsedUrl.searchParams.get('t')
  if (!rawStart) return ''

  const secondsMatch = String(rawStart).match(/^(\d+)s?$/)
  if (secondsMatch) return `?start=${secondsMatch[1]}`

  const timeMatch = String(rawStart).match(/(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?/)
  if (!timeMatch) return ''

  const hours = Number(timeMatch[1] || 0)
  const minutes = Number(timeMatch[2] || 0)
  const seconds = Number(timeMatch[3] || 0)
  const totalSeconds = (hours * 3600) + (minutes * 60) + seconds
  return totalSeconds > 0 ? `?start=${totalSeconds}` : ''
}

const getYoutubeEmbedUrl = (parsedUrl) => {
  const host = parsedUrl.hostname.replace(/^www\./, '').replace(/^m\./, '')
  const pathParts = parsedUrl.pathname.split('/').filter(Boolean)
  let videoId = ''

  if (host === 'youtu.be') {
    videoId = pathParts[0] || ''
  }

  if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    if (parsedUrl.pathname === '/watch') {
      videoId = parsedUrl.searchParams.get('v') || ''
    } else if (['embed', 'shorts', 'live'].includes(pathParts[0])) {
      videoId = pathParts[1] || ''
    }
  }

  if (!YOUTUBE_ID_PATTERN.test(videoId)) return null
  return `https://www.youtube.com/embed/${videoId}${getYoutubeStart(parsedUrl)}`
}

const getDriveEmbedUrl = (parsedUrl) => {
  const host = parsedUrl.hostname.replace(/^www\./, '')
  if (host !== 'drive.google.com') return null

  const fileMatch = parsedUrl.pathname.match(/\/file\/d\/([^/]+)/)
  const queryId = parsedUrl.searchParams.get('id')
  const fileId = fileMatch?.[1] || queryId || ''

  if (!/^[a-zA-Z0-9_-]{20,}$/.test(fileId)) return null
  return `https://drive.google.com/file/d/${fileId}/preview`
}

const getVimeoEmbedUrl = (parsedUrl) => {
  const host = parsedUrl.hostname.replace(/^www\./, '')
  if (!host.endsWith('vimeo.com')) return null

  const pathParts = parsedUrl.pathname.split('/').filter(Boolean)
  const videoIndex = pathParts[0] === 'video' ? 1 : 0
  const videoId = pathParts[videoIndex] || ''
  const privacyHash = parsedUrl.searchParams.get('h') || pathParts[videoIndex + 1] || ''

  if (!/^\d+$/.test(videoId)) return null

  const embedUrl = new URL(`https://player.vimeo.com/video/${videoId}`)
  if (/^[a-zA-Z0-9]+$/.test(privacyHash)) {
    embedUrl.searchParams.set('h', privacyHash)
  }
  return embedUrl.toString()
}

export const getVideoEmbedUrl = (url) => {
  if (!url || typeof url !== 'string') return null

  const trimmedUrl = url.trim()
  if (!trimmedUrl) return null

  let parsedUrl
  try {
    parsedUrl = new URL(trimmedUrl)
  } catch {
    return null
  }

  const blockedProtocols = ['javascript:', 'data:', 'vbscript:']
  if (blockedProtocols.includes(parsedUrl.protocol)) return null

  if (!['https:', 'http:'].includes(parsedUrl.protocol)) return null

  const youtubeEmbedUrl = getYoutubeEmbedUrl(parsedUrl)
  if (youtubeEmbedUrl) return youtubeEmbedUrl

  const driveEmbedUrl = getDriveEmbedUrl(parsedUrl)
  if (driveEmbedUrl) return driveEmbedUrl

  const vimeoEmbedUrl = getVimeoEmbedUrl(parsedUrl)
  if (vimeoEmbedUrl) return vimeoEmbedUrl

  // Loom
  const loom = trimmedUrl.match(/loom\.com\/share\/([a-zA-Z0-9_-]+)/)
  if (loom) return `https://www.loom.com/embed/${loom[1]}`

  // Mantener compatibilidad temporal mientras se decide proveedor definitivo.
  return trimmedUrl
}
