const APP_URL = 'https://alianzacristalina.com'
const DOMAIN = 'alianzacristalina.com'

const escapeHtml = (value) => {
  if (value == null) return ''
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
}

const baseLayout = (content) => `
<div style="font-family:Arial,Helvetica,sans-serif;max-width:600px;margin:0 auto;background:#f8f7ff;padding:32px 16px">
  <div style="background:white;border-radius:16px;padding:32px 24px;box-shadow:0 2px 8px rgba(0,0,0,0.06)">
    <div style="text-align:center;margin-bottom:32px">
      <h1 style="color:#4f46e5;font-size:24px;line-height:1.25;margin:0;word-break:normal;overflow-wrap:normal">
        <span style="display:block">Arcturus Melquizedec</span>
      </h1>
      <p style="color:#94a3b8;margin-top:8px;font-size:14px">Plataforma de Consciencia</p>
    </div>
    ${content}
    <hr style="border:none;border-top:1px solid #e2e8f0;margin:24px 0">
    <p style="color:#cbd5e1;font-size:12px;text-align:center;line-height:1.5">
      Arcturus Melquizedec &bull; <a href="${APP_URL}" style="color:#a5b4fc;text-decoration:none">${DOMAIN}</a>
    </p>
  </div>
</div>
`

const ctaButton = (url, text, color = '#4f46e5') => `
<div style="text-align:center;margin:32px 0">
  <a href="${escapeHtml(url)}" style="background:linear-gradient(135deg,${color},#7c3aed);color:white;padding:14px 32px;border-radius:10px;text-decoration:none;display:inline-block;font-weight:600;font-size:16px">
    ${escapeHtml(text)}
  </a>
</div>
`

const expiryNote = `<p style="color:#94a3b8;font-size:13px;text-align:center">Este enlace expira en 24 horas.</p>`

const welcomeEmail = () => baseLayout(`
  <h2 style="color:#1e293b;font-size:22px;margin-bottom:16px">Bienvenido a tu espacio</h2>
  <p style="color:#475569;line-height:1.7;margin-bottom:16px">
    Gracias por unirte a <strong>Arcturus Melquizedec</strong>. Este es un lugar para recordar quién eres, explorar tu consciencia y crecer a tu propio ritmo.
  </p>
  <p style="color:#475569;line-height:1.7;margin-bottom:0">
    Explora los cursos disponibles y deja que tu intuicion te guie.
  </p>
  ${ctaButton(APP_URL, 'Entrar al espacio')}
`)

const courseAccessEmail = (courseTitle) => baseLayout(`
  <h2 style="color:#1e293b;font-size:22px;margin-bottom:16px">Ya tienes acceso a tu curso</h2>
  <p style="color:#475569;line-height:1.7;margin-bottom:16px">
    Tu inscripcion a <strong>${escapeHtml(courseTitle || 'tu curso')}</strong> fue exitosa. Ya puedes comenzar cuando sientas el llamado.
  </p>
  <p style="color:#475569;line-height:1.7;margin-bottom:0">
    Explora los módulos y lecciones a tu propio ritmo.
  </p>
  ${ctaButton(APP_URL, 'Ir a mi curso')}
`)

const premiumAccessEmail = (expiryDate) => baseLayout(`
  <h2 style="color:#1e293b;font-size:22px;margin-bottom:16px">Acceso total activado</h2>
  <p style="color:#475569;line-height:1.7;margin-bottom:16px">
    Ahora tienes acceso a <strong>todos los cursos</strong> presentes y futuros de Arcturus Melquizedec.
  </p>
  <p style="color:#475569;line-height:1.7;margin-bottom:0">
    Tu acceso es valido hasta el <strong>${escapeHtml(expiryDate)}</strong>. Camina sin limites en tu viaje de consciencia.
  </p>
  ${ctaButton(APP_URL, 'Explorar todos los cursos', '#7c3aed')}
`)

const paymentPendingEmail = (graceDate) => baseLayout(`
  <h2 style="color:#1e293b;font-size:22px;margin-bottom:16px">Tu renovación está pendiente</h2>
  <p style="color:#475569;line-height:1.7;margin-bottom:16px">
    Stripe no pudo procesar tu ultimo pago de acceso total. Tu acceso permanece abierto durante unos dias para que puedas actualizar tu metodo de pago con calma.
  </p>
  <p style="color:#475569;line-height:1.7;margin-bottom:0">
    Si el pago no se regulariza, el acceso total se pausara el <strong>${escapeHtml(graceDate)}</strong>.
  </p>
  ${ctaButton(APP_URL + '/perfil', 'Actualizar pago')}
`)

const adminWelcomeEmail = (passwordLink, isNewUser) => baseLayout(`
  <h2 style="color:#1e293b;font-size:22px;margin-bottom:16px">Has sido nombrado Guardian</h2>
  <p style="color:#475569;line-height:1.7;margin-bottom:16px">
    Se te ha asignado el rol de <strong>administrador</strong> en Arcturus Melquizedec. Desde ahora puedes gestionar cursos, alumnos y el contenido de la plataforma.
  </p>
  ${ctaButton(passwordLink, isNewUser ? 'Crear contraseña y entrar' : 'Acceder al panel', '#7c3aed')}
  ${expiryNote}
`)

const manualEnrollEmail = (passwordLink, isNewUser) => baseLayout(`
  <h2 style="color:#1e293b;font-size:22px;margin-bottom:16px">Tu espacio te espera</h2>
  <p style="color:#475569;line-height:1.7;margin-bottom:16px">
    Has sido invitado a formar parte de <strong>Arcturus Melquizedec</strong>, un espacio de consciencia, aprendizaje y expansión interior.
  </p>
  <p style="color:#475569;line-height:1.7;margin-bottom:0">
    Se te ha dado acceso a los cursos. Crea tu contraseña y, al entrar, completa tu nombre y teléfono para cuidar tu perfil de alumno.
  </p>
  ${ctaButton(passwordLink, isNewUser ? 'Crear contraseña y entrar' : 'Entrar al espacio')}
  ${expiryNote}
`)

const communityEmail = (subject, body, options = {}) => {
  const {
    imageUrl,
    eyebrow,
    detailItems = [],
    buttonUrl = APP_URL,
    buttonText = 'Visitar Arcturus Melquizedec',
  } = options

  const safeDetails = detailItems
    .filter(item => item?.label && item?.value)
    .map(item => `
      <tr>
        <td style="padding:8px 0;color:#64748b;font-size:14px;width:88px">${escapeHtml(item.label)}</td>
        <td style="padding:8px 0;color:#334155;font-size:15px;font-weight:600">${escapeHtml(item.value)}</td>
      </tr>
    `)
    .join('')

  return baseLayout(`
    ${imageUrl ? `
      <img src="${escapeHtml(imageUrl)}" alt="" style="width:100%;max-height:260px;object-fit:cover;border-radius:14px;margin-bottom:24px;border:1px solid #e9e5ff">
    ` : ''}
    ${eyebrow ? `
      <p style="color:#7c5cff;font-size:12px;font-weight:700;letter-spacing:0.16em;text-transform:uppercase;margin:0 0 10px">
        ${escapeHtml(eyebrow)}
      </p>
    ` : ''}
    <h2 style="color:#1e293b;font-size:24px;line-height:1.25;margin:0 0 16px">${escapeHtml(subject)}</h2>
    <div style="color:#475569;line-height:1.75;white-space:pre-line;font-size:16px">${escapeHtml(body)}</div>
    ${safeDetails ? `
      <table style="width:100%;margin:24px 0;border-top:1px solid #e2e8f0;border-bottom:1px solid #e2e8f0">
        ${safeDetails}
      </table>
    ` : ''}
    ${ctaButton(buttonUrl, buttonText)}
    <p style="color:#94a3b8;font-size:12px;text-align:center;line-height:1.55;margin-top:24px">
      Si no deseas recibir más comunicaciones de la comunidad, responde este correo con "cancelar suscripción".
    </p>
  `)
}

module.exports = {
  welcomeEmail,
  courseAccessEmail,
  premiumAccessEmail,
  paymentPendingEmail,
  adminWelcomeEmail,
  manualEnrollEmail,
  communityEmail,
}
