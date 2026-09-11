const { onCall, onRequest, HttpsError } = require('firebase-functions/v2/https')
const admin = require('firebase-admin')
const {
  RESEND_API_KEY,
  EMAIL_TEST_MODE,
  STRIPE_SECRET_KEY,
  verifyAdmin,
  calcPremiumExpiry,
  sendEmail,
} = require('./helpers')
const { manualEnrollEmail } = require('./emails')
const { validateAllowed, ALLOWED_DURATIONS } = require('./paymentValidation')
const { updateUserFromStripeSubscription } = require('./subscriptionAccess')

const db = admin.firestore()
const COMMUNITY_EMAIL_TARGETS = [
  'all',
  'course',
  'premium_active',
  'premium_expired',
  'premium_all',
  'subscription_active',
  'payment_pending',
  'canceling_subscription',
  'any_access',
  'no_access',
]

const COMMUNITY_EMAIL_TEMPLATES = [
  'general',
  'course_invitation',
  'session_invitation',
  'activity_invitation',
  'premium_invitation',
  'reminder',
]

const PLAN_EXPECTATIONS = {
  monthly: { interval: 'month', intervalCount: 1, label: 'mensual' },
  '6m': { interval: 'month', intervalCount: 6, label: 'semestral' },
  '1y': { interval: 'year', intervalCount: 1, label: 'anual' },
}

const assertCourseExists = async (courseId) => {
  if (!courseId || typeof courseId !== 'string' || !courseId.trim()) {
    throw new HttpsError('invalid-argument', 'Curso requerido')
  }

  const courseSnap = await db.doc('courses/' + courseId.trim()).get()
  if (!courseSnap.exists) {
    throw new HttpsError('not-found', 'Curso no encontrado')
  }
}

const isPremiumActive = (user) => user.premiumExpiry?.toMillis?.() > Date.now()
const hasHadPremium = (user) => !!user.premiumExpiry
const hasCourses = (user) => Array.isArray(user.enrolledCourses) && user.enrolledCourses.length > 0
const hasManagedStripeSubscription = (user) => {
  if (user?.subscription?.provider !== 'stripe') return false
  if (!['active', 'past_due', 'canceling'].includes(user.subscription.status)) return false
  
  // Si la fecha ya venció, no proteger
  const expiry = user.premiumExpiry?.toMillis?.() || 
    (user.premiumExpiry ? new Date(user.premiumExpiry).getTime() : null)
  
  if (expiry && expiry < Date.now()) return false
  
  return true
}
const hasSubscriptionStatus = (user, status) => user?.subscription?.status === status

const filterUsersByCommunityTarget = (users, target) => {
  if (target === 'premium_active') return users.filter(isPremiumActive)
  if (target === 'premium_expired') return users.filter(u => hasHadPremium(u) && !isPremiumActive(u))
  if (target === 'premium_all') return users.filter(hasHadPremium)
  if (target === 'subscription_active') return users.filter(u => hasSubscriptionStatus(u, 'active'))
  if (target === 'payment_pending') return users.filter(u => hasSubscriptionStatus(u, 'past_due'))
  if (target === 'canceling_subscription') return users.filter(u => hasSubscriptionStatus(u, 'canceling'))
  if (target === 'any_access') return users.filter(u => hasCourses(u) || isPremiumActive(u))
  if (target === 'no_access') return users.filter(u => !hasCourses(u) && !isPremiumActive(u))
  return users
}

const normalizeHttpsUrl = (value, fieldName) => {
  const url = typeof value === 'string' ? value.trim() : ''
  if (!url) return ''
  if (!/^https:\/\/.+/i.test(url)) {
    throw new HttpsError('invalid-argument', `${fieldName} debe iniciar con https://`)
  }
  return url
}

const buildCommunityEmailOptions = async ({ template, templateData = {}, courseId }) => {
  const data = templateData && typeof templateData === 'object' ? templateData : {}
  const options = {
    eyebrow: 'Mensaje de la comunidad',
    buttonUrl: 'https://alianzacristalina.com',
    buttonText: 'Entrar al espacio',
    detailItems: [],
  }

  if (template === 'course_invitation') {
    const selectedCourseId = typeof data.courseId === 'string' && data.courseId.trim()
      ? data.courseId.trim()
      : courseId
    await assertCourseExists(selectedCourseId)
    const courseSnap = await db.doc('courses/' + selectedCourseId).get()
    const course = courseSnap.data() || {}
    options.eyebrow = 'Invitacion a curso'
    options.imageUrl = normalizeHttpsUrl(course.imagen_url || data.imageUrl, 'Imagen')
    options.buttonUrl = `https://alianzacristalina.com/course/${selectedCourseId}`
    options.buttonText = 'Ver curso'
    if (course.descripcion) {
      options.detailItems.push({ label: 'Curso', value: course.titulo || 'Curso' })
    }
    return options
  }

  if (template === 'premium_invitation') {
    options.eyebrow = 'Acceso total'
    options.buttonUrl = 'https://alianzacristalina.com/checkout?type=premium'
    options.buttonText = 'Ver acceso total'
    options.imageUrl = normalizeHttpsUrl(data.imageUrl, 'Imagen')
    return options
  }

  if (['session_invitation', 'activity_invitation', 'reminder'].includes(template)) {
    options.eyebrow = template === 'reminder'
      ? 'Recordatorio'
      : template === 'session_invitation'
        ? 'Invitación a sesión'
        : 'Invitacion a actividad'
    options.imageUrl = normalizeHttpsUrl(data.imageUrl, 'Imagen')
    options.buttonUrl = normalizeHttpsUrl(data.buttonUrl, 'Enlace del botón') || options.buttonUrl
    options.buttonText = data.buttonText || (template === 'reminder' ? 'Ver detalles' : 'Unirme')
    if (data.date) options.detailItems.push({ label: 'Fecha', value: data.date })
    if (data.time) options.detailItems.push({ label: 'Hora', value: data.time })
    if (data.modality) options.detailItems.push({ label: 'Modalidad', value: data.modality })
    return options
  }

  options.imageUrl = normalizeHttpsUrl(data.imageUrl, 'Imagen')
  options.buttonUrl = normalizeHttpsUrl(data.buttonUrl, 'Enlace del botón') || options.buttonUrl
  options.buttonText = data.buttonText || options.buttonText
  return options
}

exports.validateStripePrice = onCall(
  { secrets: [STRIPE_SECRET_KEY] },
  async (request) => {
    await verifyAdmin(request)

    const priceId = typeof request.data?.priceId === 'string'
      ? request.data.priceId.trim()
      : ''
    const planKey = typeof request.data?.planKey === 'string'
      ? request.data.planKey.trim()
      : ''
    const expected = PLAN_EXPECTATIONS[planKey]

    if (!expected) {
      throw new HttpsError('invalid-argument', 'Plan no valido')
    }
    if (!priceId || !priceId.startsWith('price_') || priceId.includes('/')) {
      throw new HttpsError('invalid-argument', 'Stripe Price ID no valido')
    }

    let price
    try {
      const stripe = require('stripe')(STRIPE_SECRET_KEY.value())
      price = await stripe.prices.retrieve(priceId)
    } catch (error) {
      console.warn('No se pudo validar Price ID en Stripe:', error.message)
      throw new HttpsError('not-found', 'Este Price ID no existe en Stripe o no es accesible')
    }

    if (!price.active) {
      throw new HttpsError('failed-precondition', 'Este precio no esta activo en Stripe')
    }
    if (!price.recurring) {
      throw new HttpsError('failed-precondition', 'Este precio no es recurrente')
    }
    if (price.recurring.interval !== expected.interval ||
        Number(price.recurring.interval_count || 1) !== expected.intervalCount) {
      throw new HttpsError(
        'failed-precondition',
        `Este Price ID no corresponde al plan ${expected.label}`
      )
    }
    if (!Number.isFinite(price.unit_amount) || price.unit_amount <= 0) {
      throw new HttpsError('failed-precondition', 'Este precio no tiene monto valido')
    }

    const displayPrice = price.unit_amount / 100
    const displayCurrency = String(price.currency || '').toUpperCase()

    return {
      ok: true,
      priceId: price.id,
      displayPrice,
      displayCurrency,
      interval: price.recurring.interval,
      intervalCount: Number(price.recurring.interval_count || 1),
      message: `Precio validado: ${displayPrice.toLocaleString('es-MX')} ${displayCurrency} - ${expected.label}`,
    }
  }
)

exports.enrollStudentManually = onCall(
  { secrets: [RESEND_API_KEY, EMAIL_TEST_MODE] },
  async (request) => {
    await verifyAdmin(request)

    const { email, type, courseId, duration } = request.data
    let dur = null
    if (!email) throw new HttpsError('invalid-argument', 'Email requerido')
    if (!['course', 'premium'].includes(type)) throw new HttpsError('invalid-argument', 'Tipo invalido')
    if (type === 'course') await assertCourseExists(courseId)
    if (type === 'premium') {
      const durationValidation = validateAllowed(duration, ALLOWED_DURATIONS, 'duration')
      if (!durationValidation.ok) throw new HttpsError('invalid-argument', durationValidation.error)
      dur = durationValidation.value
    }

    let authUser
    let isNewUser = false
    try {
      authUser = await admin.auth().getUserByEmail(email)
    } catch {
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
        phone: '',
        profileCompleted: false,
        role: 'student',
        accessType: type === 'premium' ? 'all' : 'limited',
        enrolledCourses: type === 'course' && courseId ? [courseId] : [],
        premiumExpiry: type === 'premium'
          ? admin.firestore.Timestamp.fromDate(calcPremiumExpiry(dur))
          : null,
        subscriptionStatus: 'manual',
        enrolledManually: true,
        enrolledByAdmin: request.auth.uid,
        notifications: { welcomeEmailSent: true },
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

    if (passwordLink) {
      await sendEmail(RESEND_API_KEY.value(), EMAIL_TEST_MODE.value(), {
        to: email,
        subject: 'Tu acceso a Arcturus Melquizedec está listo',
        html: manualEnrollEmail(passwordLink, isNewUser),
      })
    }

    return { success: true, uid: authUser.uid, email, type }
  }
)

exports.revokeStudentAccess = onCall(async (request) => {
  await verifyAdmin(request)

  const { uid } = request.data
  if (!uid) throw new HttpsError('invalid-argument', 'UID requerido')

  const userRef = db.doc('users/' + uid)
  const userSnap = await userRef.get()
  if (!userSnap.exists) throw new HttpsError('not-found', 'Usuario no encontrado')

  const student = userSnap.data()
  if (hasManagedStripeSubscription(student)) {
    throw new HttpsError(
      'failed-precondition',
      'Primero cancela la renovación Stripe. El alumno conserva acceso hasta lo pagado.'
    )
  }

  await userRef.update({
    accessType: 'limited',
    premiumExpiry: null,
    enrolledCourses: [],
    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
  })

  return { success: true, uid, revokedAll: true }
})

exports.updateStudentProfile = onCall(async (request) => {
  await verifyAdmin(request)

  const uid = typeof request.data?.uid === 'string' ? request.data.uid.trim() : ''
  const name = typeof request.data?.name === 'string' ? request.data.name.trim() : ''
  const phone = typeof request.data?.phone === 'string' ? request.data.phone.trim() : ''

  if (!uid) throw new HttpsError('invalid-argument', 'UID requerido')
  if (!name) throw new HttpsError('invalid-argument', 'Nombre requerido')
  if (phone && !/^[0-9+\s()-]{7,20}$/.test(phone)) {
    throw new HttpsError('invalid-argument', 'Telefono no valido')
  }

  const userRef = db.doc('users/' + uid)
  const userSnap = await userRef.get()
  if (!userSnap.exists) throw new HttpsError('not-found', 'Usuario no encontrado')

  const student = userSnap.data()
  if (student.role === 'admin') {
    throw new HttpsError('permission-denied', 'No se editan administradores desde alumnos')
  }

  await userRef.update({
    name,
    phone,
    profileCompleted: Boolean(name && phone),
    profileCompletedAt: name && phone
      ? admin.firestore.FieldValue.serverTimestamp()
      : null,
    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
  })

  return { success: true, uid, name, phone }
})

exports.cancelStudentSubscription = onCall(
  { secrets: [STRIPE_SECRET_KEY] },
  async (request) => {
    await verifyAdmin(request)

    const uid = typeof request.data?.uid === 'string' ? request.data.uid.trim() : ''
    if (!uid) throw new HttpsError('invalid-argument', 'UID requerido')

    const userRef = db.doc('users/' + uid)
    const userSnap = await userRef.get()
    if (!userSnap.exists) throw new HttpsError('not-found', 'Usuario no encontrado')

    const student = userSnap.data()
    if (student.role === 'admin') {
      throw new HttpsError('permission-denied', 'No se gestionan administradores desde alumnos')
    }

    const subscription = student.subscription || {}
    if (subscription.provider !== 'stripe' || !subscription.id) {
      throw new HttpsError('failed-precondition', 'El alumno no tiene suscripción Stripe activa')
    }

    if (!['active', 'past_due'].includes(subscription.status)) {
      throw new HttpsError('failed-precondition', 'Esta suscripción no requiere cancelar renovación')
    }

    const stripe = require('stripe')(STRIPE_SECRET_KEY.value())
    const updatedSubscription = await stripe.subscriptions.update(subscription.id, {
      cancel_at_period_end: true,
      expand: ['items.data.price'],
    })

    const updateResult = await updateUserFromStripeSubscription({
      db,
      userId: uid,
      subscription: updatedSubscription,
    })

    if (!updateResult.ok) {
      throw new HttpsError('internal', updateResult.error || 'No se pudo actualizar la suscripción')
    }

    return {
      success: true,
      uid,
      subscriptionId: updatedSubscription.id,
      status: updateResult.result.status,
      expiresAt: updateResult.result.expiresAt,
    }
  }
)

exports.deleteUserAccount = onRequest(async (req, res) => {
  const allowedOrigins = [
    'https://espacio-sagrado.web.app',
    'https://alianzacristalina.com',
    'https://www.alianzacristalina.com',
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
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Metodo no permitido' })
    return
  }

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

    const userRef = db.doc('users/' + uid)
    const userSnap = await userRef.get()
    if (userSnap.exists && hasManagedStripeSubscription(userSnap.data())) {
      res.status(409).json({
        error: 'Primero cancela la renovación Stripe. El alumno conserva acceso hasta lo pagado.',
      })
      return
    }

    try { await admin.auth().deleteUser(uid) } catch {
      console.log('Usuario ' + uid + ' no encontrado en Auth, continuando')
    }
    await userRef.delete()

    res.json({ success: true, uid })
  } catch (e) {
    console.error('Error en deleteUserAccount:', e)
    res.status(500).json({ error: e.message })
  }
})

// Envio masivo a la comunidad
exports.sendCommunityEmail = onCall(
  { secrets: [RESEND_API_KEY, EMAIL_TEST_MODE] },
  async (request) => {
    await verifyAdmin(request)

    const {
      subject,
      body,
      target,
      courseId,
      template = 'general',
      templateData = {},
      testOnly = false,
    } = request.data

    if (!subject || !body) {
      throw new HttpsError(
        'invalid-argument',
        'Asunto y mensaje requeridos'
      )
    }

    if (body.length > 10000) {
      throw new HttpsError(
        'invalid-argument',
        'Mensaje demasiado largo'
      )
    }

    if (!COMMUNITY_EMAIL_TARGETS.includes(target)) {
      throw new HttpsError(
        'invalid-argument',
        'Segmento no valido'
      )
    }

    if (!COMMUNITY_EMAIL_TEMPLATES.includes(template)) {
      throw new HttpsError(
        'invalid-argument',
        'Plantilla no valida'
      )
    }

    if (target === 'course') {
      await assertCourseExists(courseId)
    }

    const { communityEmail } = require('./emails')
    const emailOptions = await buildCommunityEmailOptions({ template, templateData, courseId })

    if (testOnly) {
      const adminUser = await admin.auth().getUser(request.auth.uid)
      const testEmail = adminUser.email
      if (!testEmail) throw new HttpsError('failed-precondition', 'Tu usuario admin no tiene correo')

      await sendEmail(
        RESEND_API_KEY.value(),
        EMAIL_TEST_MODE.value(),
        {
          to: testEmail,
          subject: `[Prueba] ${subject}`,
          html: communityEmail(subject, body, emailOptions),
        }
      )

      await db.collection('communityEmailLogs').add({
        adminUid: request.auth.uid,
        target,
        courseId: courseId || null,
        template,
        testOnly: true,
        subject,
        sent: 1,
        failed: 0,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      })

      return {
        success: true,
        sent: 1,
        failed: 0,
        testOnly: true,
      }
    }

    // Obtener destinatarios segun el target
    let usersRef = db.collection('users')
    let snapshot

    if (target === 'course') {

      snapshot = await usersRef
        .where('role', '==', 'student')
        .where('enrolledCourses', 'array-contains', courseId)
        .get()

    } else {

      snapshot = await usersRef
        .where('role', '==', 'student')
        .get()
    }

    const baseUsers = snapshot.docs
      .map(d => d.data())
      .filter(u =>
        u.email &&
        u.email.includes('@') &&
        u.notifications?.communityEmails !== false
      )
    const users = filterUsersByCommunityTarget(baseUsers, target)

    if (users.length === 0) {
      return {
        success: true,
        sent: 0,
        failed: 0,
      }
    }

    const BATCH_SIZE = 10

    let sent = 0
    let failed = 0

    for (let i = 0; i < users.length; i += BATCH_SIZE) {

      const batch = users.slice(i, i + BATCH_SIZE)

      await Promise.allSettled(
        batch.map(async (user) => {

          try {

            await sendEmail(
              RESEND_API_KEY.value(),
              EMAIL_TEST_MODE.value(),
              {
                to: user.email,
                subject,
                html: communityEmail(subject, body, emailOptions),
              }
            )

            sent++

          } catch (error) {

            failed++

            console.error(
              'Error enviando email:',
              user.email,
              error
            )
          }
        })
      )
    }

    // Guardar log
    await db.collection('communityEmailLogs').add({
      adminUid: request.auth.uid,
      target,
      courseId: courseId || null,
      template,
      testOnly: false,
      subject,
      sent,
      failed,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    })

    console.log(`Correos enviados: ${sent}`)
    console.log(`Correos fallidos: ${failed}`)

    return {
      success: true,
      sent,
      failed,
    }
  }
)
exports.sendEventConfirmationEmail = onCall(
  { secrets: [RESEND_API_KEY], invoker: 'public' },
  async (request) => {
    const { name, email, eventTitle } = request.data || {}

    if (!email || !name) {
      throw new HttpsError('invalid-argument', 'Faltan datos para el correo')
    }

    const { Resend } = require('resend')
    const resend = new Resend(RESEND_API_KEY.value())

    const html = `
      <div style="font-family:sans-serif;max-width:560px;margin:0 auto;padding:32px 24px">
        <div style="text-align:center;margin-bottom:24px">
          <p style="font-size:18px;font-weight:700;color:#4338ca;margin:0">Arcturus Melquizedec</p>
          <p style="font-size:12px;color:#94a3b8;margin:4px 0 0">Plataforma de Consciencia</p>
        </div>
        <p style="font-size:11px;font-weight:700;letter-spacing:0.16em;color:#6366f1;text-transform:uppercase">
          Confirmación de registro
        </p>
        <h2 style="font-size:24px;font-weight:700;color:#1e293b;margin:8px 0 16px">
          Tu lugar está reservado ✦
        </h2>
        <p style="color:#475569;line-height:1.7;margin:0">Querido/a ${name},</p>
        <p style="color:#475569;line-height:1.7;margin:16px 0 0">
          Tu registro para <strong>${eventTitle || 'el evento'}</strong> ha sido confirmado.
          Pronto recibirás los detalles del encuentro. Estamos felices de que formes parte de este espacio sagrado.
        </p>
        <p style="color:#475569;line-height:1.7;margin:16px 0 0">
          Con amor y luz,<br/>Arcturus Melquizedec
        </p>
        <p style="margin-top:40px;text-align:center;font-size:12px;color:#cbd5e1;line-height:1.6">
          Si no deseas recibir más comunicaciones, responde este correo con "cancelar suscripción".
        </p>
      </div>
    `

    await resend.emails.send({
      from: 'Arcturus Melquizedec <no-reply@alianzacristalina.com>',
      to: email,
      subject: `Tu registro está confirmado — ${eventTitle || 'Evento'}`,
      html,
    })

    return { ok: true }
  }
)