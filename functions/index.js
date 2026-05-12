const { onCall, onRequest, HttpsError } = require('firebase-functions/v2/https')
const { onDocumentCreated } = require('firebase-functions/v2/firestore')
const { onSchedule } = require('firebase-functions/v2/scheduler')
const { defineSecret } = require('firebase-functions/params')
const admin = require('firebase-admin')
admin.initializeApp()

const db = admin.firestore()
const RESEND_API_KEY = defineSecret('RESEND_API_KEY')
const STRIPE_SECRET_KEY = defineSecret('STRIPE_SECRET_KEY')
const MERCADOPAGO_ACCESS_TOKEN = defineSecret('MERCADOPAGO_ACCESS_TOKEN')
const MERCADOPAGO_WEBHOOK_SECRET = defineSecret('MERCADOPAGO_WEBHOOK_SECRET')
const EMAIL_TEST_MODE = defineSecret('EMAIL_TEST_MODE')

// ─────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────

const verifyAdmin = async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Debes iniciar sesión')
  }
  if (request.auth.token.role !== 'admin') {
    throw new HttpsError('permission-denied', 'Solo administradores')
  }
}

const calcPremiumExpiry = (duration) => {
  const date = new Date()
  if (duration === '6m') date.setMonth(date.getMonth() + 6)
  else date.setFullYear(date.getFullYear() + 1)
  return date
}

const sendEmail = async (apiKey, { to, subject, html }) => {
  const { Resend } = require('resend')
  const resend = new Resend(apiKey)
  const TEST_MODE = EMAIL_TEST_MODE.value() === 'true'
  const recipient = TEST_MODE ? 'tierraevolucion@gmail.com' : to
  try {
    await resend.emails.send({
      from: 'Espacio Sagrado <hola@alianzacristalina.com>',
      to: recipient,
      subject,
      html,
    })
    console.log('Correo enviado a ' + recipient)
  } catch (e) {
    console.error('Error Resend:', e.message)
  }
}

// ─────────────────────────────────────────────
// 1. AUTO-ASIGNAR CLAIM AL CREAR DOCUMENTO
// ─────────────────────────────────────────────

exports.assignStudentRole = onDocumentCreated(
  { document: 'users/{uid}', secrets: [RESEND_API_KEY, EMAIL_TEST_MODE] },
  async (event) => {
    const uid = event.params.uid
    const data = event.data && event.data.data()
    if (!data) return

    if (data.role === 'student') {
      try {
        await admin.auth().setCustomUserClaims(uid, { role: 'student' })
        console.log('Claim student asignado a uid: ' + uid)
      } catch (e) {
        console.warn('No se pudo asignar claim a ' + uid + ': ' + e.message)
      }

      if (data.email) {
        await sendEmail(RESEND_API_KEY.value(), {
          to: data.email,
          subject: 'Bienvenido a Espacio Sagrado',
          html: `
<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;background:#f8f7ff;padding:40px 20px">

  <div style="background:white;border-radius:20px;padding:40px;box-shadow:0 4px 20px rgba(0,0,0,0.06)">

    <div style="text-align:center;margin-bottom:32px">
      <h1 style="color:#4f46e5;font-size:30px;margin:0">
        🕊️ Alianza Cristalina
      </h1>

      <p style="color:#94a3b8;margin-top:10px;font-size:14px;letter-spacing:0.5px">
        Espacio Sagrado de Consciencia
      </p>
    </div>

    <h2 style="color:#1e293b;font-size:24px;margin-bottom:22px;text-align:center">
      Bienvenido a tu espacio 🌿
    </h2>

    <p style="color:#475569;line-height:1.8;margin-bottom:18px;font-size:16px">
      Hola ${displayName || 'hermosa alma'} ✨
    </p>

    <p style="color:#475569;line-height:1.8;margin-bottom:18px;font-size:16px">
      Gracias por unirte a <strong>Espacio Sagrado</strong>, un lugar creado para recordar quién eres, expandir tu consciencia y acompañarte en tu camino interior.
    </p>

    <p style="color:#475569;line-height:1.8;margin-bottom:18px;font-size:16px">
      Dentro de este espacio encontrarás cursos, activaciones y experiencias diseñadas con intención, presencia y amor.
    </p>

    <p style="color:#475569;line-height:1.8;margin-bottom:32px;font-size:16px">
      Explora cada contenido a tu propio ritmo y permite que tu intuición te guíe ✨
    </p>

    <div style="text-align:center;margin-bottom:36px">
      <a 
        href="https://espacio-sagrado.web.app"
        style="
          background:linear-gradient(135deg,#4f46e5,#7c3aed);
          color:white;
          padding:15px 34px;
          border-radius:12px;
          text-decoration:none;
          display:inline-block;
          font-weight:600;
          font-size:16px;
          box-shadow:0 6px 18px rgba(124,58,237,0.25);
        "
      >
        🌱 Entrar al espacio
      </a>
    </div>

    <hr style="border:none;border-top:1px solid #e2e8f0;margin:28px 0">

    <div style="text-align:center">
      <p style="color:#64748b;font-size:14px;margin-bottom:8px">
        Gracias por formar parte de esta comunidad de expansión y consciencia 💜
      </p>

      <p style="color:#cbd5e1;font-size:12px">
        Espacio Sagrado · Arcturus Melquizedec
      </p>

      <p style="margin-top:12px">
        <a 
          href="https://espacio-sagrado.web.app"
          style="color:#a5b4fc;text-decoration:none;font-size:12px"
        >
          espacio-sagrado.web.app
        </a>
      </p>
    </div>

  </div>
</div>
`,
        })
      }
    }
  }
)

// ─────────────────────────────────────────────
// 2. ASIGNAR ROL ADMIN
// ─────────────────────────────────────────────

exports.setAdminRole = onCall(
  { secrets: [RESEND_API_KEY, EMAIL_TEST_MODE] },
  async (request) => {
    await verifyAdmin(request)

    const { email } = request.data
    if (!email) throw new HttpsError('invalid-argument', 'El email es requerido')

    let authUser
    let isNewUser = false
    try {
      authUser = await admin.auth().getUserByEmail(email)
    } catch (e) {
      authUser = await admin.auth().createUser({ email })
      isNewUser = true
      await db.doc('users/' + authUser.uid).set({
        email,
        name: '',
        role: 'admin',
        accessType: 'all',
        enrolledCourses: [],
        premiumExpiry: null,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      })
    }

    await admin.auth().setCustomUserClaims(authUser.uid, { role: 'admin' })
    await db.doc('users/' + authUser.uid).set({ role: 'admin', accessType: 'all' }, { merge: true })

    let passwordLink = null
    try {
      passwordLink = await admin.auth().generatePasswordResetLink(email)
    } catch (e) {
      console.warn('No se pudo generar link para ' + email + ': ' + e.message)
    }

    if (passwordLink) {
      await sendEmail(RESEND_API_KEY.value(), {
        to: email,
        subject: 'Eres administrador de Espacio Sagrado',
        html: `
<div style="font-family:sans-serif;max-width:600px;margin:0 auto;background:#f8f7ff;padding:40px 20px">
  <div style="background:white;border-radius:16px;padding:40px;box-shadow:0 2px 8px rgba(0,0,0,0.06)">
    <div style="text-align:center;margin-bottom:32px">
      <h1 style="color:#7c3aed;font-size:28px;margin:0">👑 Alianza Cristalina</h1>
      <p style="color:#94a3b8;margin-top:8px;font-size:14px">Espacio Sagrado de Consciencia</p>
    </div>
    <h2 style="color:#1e293b;font-size:22px;margin-bottom:16px">Has sido nombrado Guardián ✨</h2>
    <p style="color:#475569;line-height:1.7;margin-bottom:16px">
      Se te ha asignado el rol de <strong>administrador</strong> en Espacio Sagrado. Desde ahora puedes gestionar cursos, alumnos y el contenido de la plataforma.
    </p>
    <div style="text-align:center;margin-bottom:32px">
      <a href="${passwordLink}" style="background:linear-gradient(135deg,#7c3aed,#4f46e5);color:white;padding:14px 32px;border-radius:10px;text-decoration:none;display:inline-block;font-weight:600;font-size:16px">
        ${isNewUser ? '🌱 Crear contraseña y entrar' : '👑 Acceder al panel'}
      </a>
    </div>
    <p style="color:#94a3b8;font-size:13px;text-align:center;margin-bottom:8px">
      Este enlace expira en 24 horas.
    </p>
    <hr style="border:none;border-top:1px solid #e2e8f0;margin:24px 0">
    <p style="color:#cbd5e1;font-size:12px;text-align:center">
      Espacio Sagrado • <a href="https://espacio-sagrado.web.app" style="color:#a5b4fc;text-decoration:none">alianzacristalina.com</a>
    </p>
  </div>
</div>
`,
      })
    }

    console.log('Rol admin asignado a ' + email)
    return { success: true, email, uid: authUser.uid }
  }
)

// ─────────────────────────────────────────────
// 3. PAGOS — CREAR SESIÓN DE CHECKOUT
// ─────────────────────────────────────────────

exports.createCheckoutSession = onCall(
  { secrets: [STRIPE_SECRET_KEY, MERCADOPAGO_ACCESS_TOKEN] },
  async (request) => {
    if (!request.auth) throw new HttpsError('unauthenticated', 'Debes iniciar sesión')

    const { provider, type, courseId, currency, duration } = request.data
    const curr = currency || 'mxn'
    const dur = duration || '1y'
    const userId = request.auth.uid
    const email = request.auth.token.email

    if (!['stripe', 'mercadopago'].includes(provider))
      throw new HttpsError('invalid-argument', 'Proveedor no válido')
    if (!['course', 'premium'].includes(type))
      throw new HttpsError('invalid-argument', 'Tipo no válido')
    if (type === 'course' && !courseId)
      throw new HttpsError('invalid-argument', 'courseId requerido')

    const appUrl = process.env.APP_URL || 'https://espacio-sagrado.web.app'

    try {
      if (provider === 'stripe') {
        const stripe = require('stripe')(STRIPE_SECRET_KEY.value())
        const STRIPE_PRICES = {
          course: { usd: 1500, mxn: 30000, eur: 1400 },
          premium: {
            '1y': { usd: 9900, mxn: 199000, eur: 9200 },
            '6m': { usd: 5900, mxn: 119000, eur: 5500 },
          },
        }
        const unitAmount = type === 'premium'
          ? STRIPE_PRICES.premium[dur][curr]
          : STRIPE_PRICES.course[curr]

        const session = await stripe.checkout.sessions.create({
          payment_method_types: ['card'],
          mode: 'payment',
          customer_email: email,
          line_items: [{
            price_data: {
              currency: curr,
              unit_amount: unitAmount,
              product_data: { name: 'Espacio Sagrado' },
            },
            quantity: 1,
          }],
          metadata: { userId, type, courseId: courseId || '', duration: dur },
          success_url: appUrl + '/pago-exitoso?session_id={CHECKOUT_SESSION_ID}&provider=stripe',
          cancel_url: appUrl + '/suscribirse',
        })
        return { url: session.url }
      }

      if (provider === 'mercadopago') {
        const { MercadoPagoConfig, Preference } = require('mercadopago')
        const mp = new MercadoPagoConfig({ accessToken: MERCADOPAGO_ACCESS_TOKEN.value() })
        const MP_PRICES = {
          course: { mxn: 300, usd: 15, eur: 14 },
          premium: {
            '1y': { mxn: 1990, usd: 99, eur: 92 },
            '6m': { mxn: 1190, usd: 59, eur: 55 },
          },
        }
        const unitPrice = type === 'premium'
          ? MP_PRICES.premium[dur][curr]
          : MP_PRICES.course[curr]

        const preference = new Preference(mp)
        const response = await preference.create({
          body: {
            items: [{
              title: 'Espacio Sagrado',
              unit_price: unitPrice,
              quantity: 1,
              currency_id: curr.toUpperCase(),
            }],
            payer: { email },
            metadata: { userId, type, courseId: courseId || '', duration: dur },
            back_urls: {
              success: appUrl + '/pago-exitoso?provider=mercadopago',
              failure: appUrl + '/suscribirse',
              pending: appUrl + '/suscribirse',
            },
            auto_return: 'approved',
            external_reference: userId + '_' + type + '_' + (courseId || 'premium') + '_' + Date.now(),
          },
        })
        return { url: response.init_point }
      }

      throw new HttpsError('internal', 'Proveedor no implementado')
    } catch (error) {
      console.error('Error creando sesión de checkout:', error)
      throw new HttpsError('internal', error.message || 'Error al crear la sesión')
    }
  }
)

// ─────────────────────────────────────────────
// 4. VERIFICAR Y APLICAR ACCESO
// ─────────────────────────────────────────────

exports.verifyAndGrantAccess = onCall(
  { secrets: [STRIPE_SECRET_KEY, MERCADOPAGO_ACCESS_TOKEN] },
  async (request) => {
    if (!request.auth) throw new HttpsError('unauthenticated', 'Debes iniciar sesión')

    const { sessionId, provider } = request.data
    const userId = request.auth.uid
    let metadata = {}

    const processedRef = db.doc(`processedPayments/${sessionId}`)
    const alreadyProcessed = await processedRef.get()
    if (alreadyProcessed.exists) {
      return alreadyProcessed.data().result
    }

    try {
      if (provider === 'stripe') {
        const stripe = require('stripe')(STRIPE_SECRET_KEY.value())
        const session = await stripe.checkout.sessions.retrieve(sessionId)
        if (session.payment_status !== 'paid')
          throw new HttpsError('failed-precondition', 'Pago no completado')
        if (session.metadata.userId !== userId)
          throw new HttpsError('permission-denied', 'Sesión no corresponde a tu usuario')
        metadata = session.metadata
      }

      if (provider === 'mercadopago') {
        const { MercadoPagoConfig, Payment } = require('mercadopago')
        const mp = new MercadoPagoConfig({ accessToken: MERCADOPAGO_ACCESS_TOKEN.value() })
        const payment = await new Payment(mp).get({ id: sessionId })

        if (payment.status !== 'approved')
          throw new HttpsError('failed-precondition', 'Pago no aprobado')

        const paymentUserId = payment.metadata?.userId || payment.metadata?.user_id
        if (!paymentUserId || paymentUserId !== userId)
          throw new HttpsError('permission-denied', 'Pago no corresponde a tu usuario')

        metadata = {
          type: payment.metadata?.type,
          courseId: payment.metadata?.courseId || payment.metadata?.course_id || '',
          duration: payment.metadata?.duration || '1y',
          userId: paymentUserId,
        }
      }
    } catch (e) {
      if (e instanceof HttpsError) throw e
      console.error('Error verificando pago:', e)
      throw new HttpsError('internal', 'Error al verificar el pago')
    }

    const type = metadata.type
    const courseId = metadata.courseId
    const duration = metadata.duration || '1y'
    const userRef = db.doc('users/' + userId)

    let result

    if (type === 'course' && courseId) {
      await userRef.update({
        enrolledCourses: admin.firestore.FieldValue.arrayUnion(courseId),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      })
      result = { success: true, type: 'course', courseId }
    } else if (type === 'premium') {
      const expiry = calcPremiumExpiry(duration)
      await userRef.update({
        accessType: 'all',
        premiumExpiry: admin.firestore.Timestamp.fromDate(expiry),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      })
      result = { success: true, type: 'premium', expiresAt: expiry.toISOString() }
    } else {
      throw new HttpsError('invalid-argument', 'Tipo de pago no reconocido')
    }

    await processedRef.set({
      result,
      userId,
      processedAt: admin.firestore.FieldValue.serverTimestamp(),
    })

    return result
  }
)

// ─────────────────────────────────────────────
// 5. ALTA MANUAL DE ALUMNO
// ─────────────────────────────────────────────

exports.enrollStudentManually = onCall(
  { secrets: [RESEND_API_KEY, EMAIL_TEST_MODE] },
  async (request) => {
    await verifyAdmin(request)

    const { email, type, courseId, duration } = request.data
    const dur = duration || '1y'
    if (!email) throw new HttpsError('invalid-argument', 'Email requerido')
    if (!['course', 'premium'].includes(type)) throw new HttpsError('invalid-argument', 'Tipo inválido')
    if (type === 'course' && !courseId) throw new HttpsError('invalid-argument', 'courseId requerido')

    let authUser
    let isNewUser = false
    try {
      authUser = await admin.auth().getUserByEmail(email)
    } catch (e) {
      authUser = await admin.auth().createUser({ email })
      await admin.auth().setCustomUserClaims(authUser.uid, { role: 'student' })
      isNewUser = true
    }

    const userRef = db.doc('users/' + authUser.uid)
    const userSnap = await userRef.get()

    if (!userSnap.exists) {
      await userRef.set({
        email,
        name: '',
        role: 'student',
        accessType: type === 'premium' ? 'all' : 'limited',
        enrolledCourses: type === 'course' && courseId ? [courseId] : [],
        premiumExpiry: type === 'premium'
          ? admin.firestore.Timestamp.fromDate(calcPremiumExpiry(dur))
          : null,
        subscriptionStatus: 'manual',
        enrolledManually: true,
        enrolledByAdmin: request.auth.uid,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      })
    } else {
      const update = { updatedAt: admin.firestore.FieldValue.serverTimestamp() }
      if (type === 'course' && courseId) {
        update.enrolledCourses = admin.firestore.FieldValue.arrayUnion(courseId)
      }
      if (type === 'premium') {
        update.accessType = 'all'
        update.premiumExpiry = admin.firestore.Timestamp.fromDate(calcPremiumExpiry(dur))
      }
      await userRef.update(update)
    }

    let passwordLink = null
try {
  passwordLink = await admin.auth().generatePasswordResetLink(email)
} catch (e) {
  console.warn('No se pudo generar link: ' + e.message)
}

const displayName =
  userSnap.exists && userSnap.data().name
    ? userSnap.data().name
    : 'hermosa alma'

if (passwordLink) {
  await sendEmail(RESEND_API_KEY.value(), {
    to: email,
    subject: 'Tu acceso a Espacio Sagrado está listo',
    html: `
<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;background:#f8f7ff;padding:40px 20px">
  
  <div style="background:white;border-radius:20px;padding:40px;box-shadow:0 4px 20px rgba(0,0,0,0.06)">
    
    <div style="text-align:center;margin-bottom:32px">
      <h1 style="color:#4f46e5;font-size:30px;margin:0">
        🕊️ Alianza Cristalina
      </h1>

      <p style="color:#94a3b8;margin-top:10px;font-size:14px;letter-spacing:0.5px">
        Espacio Sagrado de Consciencia
      </p>
    </div>

    <h2 style="color:#1e293b;font-size:24px;margin-bottom:20px;text-align:center">
      ${
        isNewUser
          ? 'Bienvenido a este espacio de consciencia 💜'
          : 'Tu acceso ha sido actualizado ✨'
      }
    </h2>

    <p style="color:#475569;line-height:1.8;margin-bottom:18px;font-size:16px">
      Hola ${displayName || 'hermosa alma'} 💜
    </p>

    <p style="color:#475569;line-height:1.8;margin-bottom:18px;font-size:16px">
      Nos alegra profundamente darte la bienvenida a <strong>Espacio Sagrado · Arcturus Melquizedec</strong>, un espacio creado para acompañarte en tu proceso de expansión, consciencia y transformación interior.
    </p>

    <p style="color:#475569;line-height:1.8;margin-bottom:18px;font-size:16px">
      Tu acceso ha sido activado correctamente y ya puedes explorar los cursos, activaciones y experiencias disponibles dentro de la plataforma.
    </p>

    <p style="color:#475569;line-height:1.8;margin-bottom:32px;font-size:16px">
      Cada contenido fue creado con intención, amor y consciencia para acompañarte en este camino ✨
    </p>

    <div style="text-align:center;margin-bottom:32px">
      <a 
        href="${passwordLink}" 
        style="
          background:linear-gradient(135deg,#4f46e5,#7c3aed);
          color:white;
          padding:15px 34px;
          border-radius:12px;
          text-decoration:none;
          display:inline-block;
          font-weight:600;
          font-size:16px;
          box-shadow:0 6px 18px rgba(124,58,237,0.25);
        "
      >
        ${
          isNewUser
            ? '🌱 Crear contraseña y entrar'
            : '🌿 Entrar al espacio'
        }
      </a>
    </div>

    <div style="background:#f8fafc;border-radius:12px;padding:16px;margin-bottom:28px">
      <p style="color:#64748b;font-size:13px;line-height:1.6;margin:0">
        Si el botón no funciona, puedes copiar y pegar este enlace en tu navegador:
      </p>

      <p style="margin-top:10px;word-break:break-all">
        <a 
          href="${passwordLink}" 
          style="color:#6366f1;font-size:13px;text-decoration:none"
        >
          ${passwordLink}
        </a>
      </p>
    </div>

    <p style="color:#94a3b8;font-size:13px;text-align:center;margin-bottom:10px">
      Este enlace expira en 24 horas.
    </p>

    <hr style="border:none;border-top:1px solid #e2e8f0;margin:28px 0">

    <div style="text-align:center">
      <p style="color:#64748b;font-size:14px;margin-bottom:8px">
        Gracias por formar parte de esta comunidad de expansión y consciencia 💜
      </p>

      <p style="color:#cbd5e1;font-size:12px">
        Espacio Sagrado · Arcturus Melquizedec
      </p>

      <p style="margin-top:12px">
        <a 
          href="https://espacio-sagrado.web.app" 
          style="color:#a5b4fc;text-decoration:none;font-size:12px"
        >
          espacio-sagrado.web.app
        </a>
      </p>
    </div>

  </div>
</div>
`,
      })
    }

    return { success: true, uid: authUser.uid, email, type }
  }
)

// ─────────────────────────────────────────────
// 6. REVOCAR ACCESO
// ─────────────────────────────────────────────

exports.revokeStudentAccess = onCall(async (request) => {
  await verifyAdmin(request)

  const { uid, courseId } = request.data
  if (!uid) throw new HttpsError('invalid-argument', 'UID requerido')

  const userRef = db.doc('users/' + uid)
  const userSnap = await userRef.get()
  if (!userSnap.exists) throw new HttpsError('not-found', 'Usuario no encontrado')

  await userRef.update({
    accessType: 'limited',
    premiumExpiry: null,
    enrolledCourses: [],
    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
  })

  return { success: true, uid, revokedAll: true }
})

// ─────────────────────────────────────────────
// 7. ELIMINAR CUENTA COMPLETA
// ─────────────────────────────────────────────

exports.deleteUserAccount = onRequest(async (req, res) => {
  const allowedOrigins = [
    'https://espacio-sagrado.web.app',
    'http://localhost:5173',
    'http://localhost:4173',
  ]
  const origin = req.headers.origin
  if (allowedOrigins.includes(origin)) {
    res.set('Access-Control-Allow-Origin', origin)
  }
  res.set('Access-Control-Allow-Methods', 'POST, OPTIONS')
  res.set('Access-Control-Allow-Headers', 'Content-Type, Authorization')

  if (req.method === 'OPTIONS') { res.status(204).send(''); return }

  try {
    const authHeader = req.headers.authorization
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'No autenticado' }); return
    }

    const decoded = await admin.auth().verifyIdToken(authHeader.split('Bearer ')[1])
    if (decoded.role !== 'admin') {
      res.status(403).json({ error: 'Solo administradores' }); return
    }

    const { uid } = req.body
    if (!uid) { res.status(400).json({ error: 'UID requerido' }); return }

    try { await admin.auth().deleteUser(uid) } catch (e) {
      console.log('Usuario ' + uid + ' no encontrado en Auth, continuando')
    }
    await db.doc('users/' + uid).delete()

    res.json({ success: true, uid })
  } catch (e) {
    console.error('Error en deleteUserAccount:', e)
    res.status(500).json({ error: e.message })
  }
})

// ─────────────────────────────────────────────
// 8. LIMPIAR PAGOS PROCESADOS ANTIGUOS
// ─────────────────────────────────────────────

exports.cleanProcessedPayments = onSchedule('every 24 hours', async () => {
  const thirtyDaysAgo = new Date()
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)

  const snapshot = await db.collection('processedPayments')
    .where('processedAt', '<', admin.firestore.Timestamp.fromDate(thirtyDaysAgo))
    .limit(500)
    .get()

  const batch = db.batch()
  snapshot.docs.forEach(doc => batch.delete(doc.ref))
  await batch.commit()

  console.log('Limpiados ' + snapshot.size + ' pagos procesados antiguos')
})

// ─────────────────────────────────────────────
// 9. REVOCAR PREMIUM VENCIDO
// ─────────────────────────────────────────────

exports.revokeExpiredPremium = onSchedule('every 24 hours', async () => {
  const now = admin.firestore.Timestamp.now()

  const snapshot = await db.collection('users')
    .where('accessType', '==', 'all')
    .where('premiumExpiry', '<', now)
    .get()

  const toRevoke = snapshot.docs.filter(d => d.data().role !== 'admin')

  const batch = db.batch()
  toRevoke.forEach(doc => {
    batch.update(doc.ref, {
      accessType: 'limited',
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    })
  })
  await batch.commit()

  console.log('Revocados ' + toRevoke.length + ' accesos premium vencidos')
})

// ─────────────────────────────────────────────
// 10. WEBHOOK MERCADOPAGO
// ─────────────────────────────────────────────

exports.mercadopagoWebhook = onRequest(
  { secrets: [MERCADOPAGO_ACCESS_TOKEN, MERCADOPAGO_WEBHOOK_SECRET] },
  async (req, res) => {
    res.set('Access-Control-Allow-Origin', '*')
    if (req.method === 'OPTIONS') { res.status(204).send(''); return }

    try {
      const signature = req.headers['x-signature']
      const requestId = req.headers['x-request-id']

      if (signature && requestId) {
        const crypto = require('crypto')
        const { type, data } = req.body
        const manifest = `id:${data?.id};request-id:${requestId};ts:${signature.split(',').find(s => s.startsWith('ts='))?.split('=')[1]};`
        const expectedSignature = crypto
          .createHmac('sha256', MERCADOPAGO_WEBHOOK_SECRET.value())
          .update(manifest)
          .digest('hex')
        const receivedSignature = signature.split(',').find(s => s.startsWith('v1='))?.split('=')[1]

        if (expectedSignature !== receivedSignature) {
          console.warn('Firma de webhook inválida')
          res.status(401).json({ error: 'Firma inválida' })
          return
        }
      }

      const { type, data } = req.body

      if (type !== 'payment') {
        res.status(200).send('ok')
        return
      }

      const paymentId = data?.id
      if (!paymentId) {
        res.status(400).json({ error: 'Payment ID requerido' })
        return
      }

      const processedRef = db.doc(`processedPayments/${paymentId}`)
      const alreadyProcessed = await processedRef.get()
      if (alreadyProcessed.exists) {
        res.status(200).send('ok')
        return
      }

      const { MercadoPagoConfig, Payment } = require('mercadopago')
      const mp = new MercadoPagoConfig({ accessToken: MERCADOPAGO_ACCESS_TOKEN.value() })
      const payment = await new Payment(mp).get({ id: paymentId })

      if (payment.status !== 'approved') {
        res.status(200).send('ok')
        return
      }

      const userId = payment.metadata?.userId || payment.metadata?.user_id
      const type2 = payment.metadata?.type
      const courseId = payment.metadata?.courseId || payment.metadata?.course_id || ''
      const duration = payment.metadata?.duration || '1y'

      if (!userId || !type2) {
        console.error('Metadata incompleto en pago:', paymentId)
        res.status(200).send('ok')
        return
      }

      const userRef = db.doc('users/' + userId)
      let result

      if (type2 === 'course' && courseId) {
        await userRef.update({
          enrolledCourses: admin.firestore.FieldValue.arrayUnion(courseId),
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        })
        result = { success: true, type: 'course', courseId }
      } else if (type2 === 'premium') {
        const expiry = calcPremiumExpiry(duration)
        await userRef.update({
          accessType: 'all',
          premiumExpiry: admin.firestore.Timestamp.fromDate(expiry),
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        })
        result = { success: true, type: 'premium', expiresAt: expiry.toISOString() }
      }

      if (result) {
        await processedRef.set({
          result,
          userId,
          processedAt: admin.firestore.FieldValue.serverTimestamp(),
        })
        console.log('Acceso otorgado via webhook para usuario:', userId)
      }

      res.status(200).send('ok')
    } catch (e) {
      console.error('Error en webhook MercadoPago:', e)
      res.status(500).json({ error: e.message })
    }
  }
)