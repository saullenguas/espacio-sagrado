const admin = require('firebase-admin')
const {
  RESEND_API_KEY,
  EMAIL_TEST_MODE,
  calcPremiumExpiry,
  sendEmail,
} = require('./helpers')
const { courseAccessEmail, premiumAccessEmail } = require('./emails')
const { validatePaymentMetadata } = require('./paymentValidation')

const getProviderFromPaymentId = (paymentId) => {
  if (paymentId.startsWith('stripe_checkout_')) return 'stripe'
  if (paymentId.startsWith('mp_')) return 'mercadopago'
  return 'unknown'
}

const grantPaidAccess = async ({ paymentId, userId, metadata, db }) => {
  if (!paymentId || !userId) {
    return { ok: false, status: 400, error: 'paymentId y userId son requeridos' }
  }

  const processedRef = db.doc(`processedPayments/${paymentId}`)
  const claim = await db.runTransaction(async (tx) => {
    const snap = await tx.get(processedRef)
    if (snap.exists) {
      return { claimed: false, existing: snap.data() }
    }

    tx.set(processedRef, {
      status: 'processing',
      userId,
      provider: getProviderFromPaymentId(paymentId),
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    })

    return { claimed: true }
  })

  if (!claim.claimed) {
    const existing = claim.existing || {}
    if (existing.status === 'processed') {
      return { ok: true, result: existing.result, alreadyProcessed: true }
    }
    if (existing.status === 'processing') {
      return {
        ok: true,
        result: { success: true, duplicate: true, processing: true },
        alreadyProcessed: true,
      }
    }
    if (existing.status === 'failed') {
      return {
        ok: false,
        status: 409,
        error: `Pago previamente fallido: ${existing.error || 'error desconocido'}`,
      }
    }
    return { ok: false, status: 409, error: 'Pago ya registrado con estado desconocido' }
  }

  let result

  try {
    const metadataValidation = await validatePaymentMetadata(metadata, db)
    if (!metadataValidation.ok) {
      throw Object.assign(new Error(metadataValidation.error), { status: 400 })
    }

    const { type, courseId, duration, course } = metadataValidation.value
    const userRef = db.doc('users/' + userId)
    const userSnap = await userRef.get()
    if (!userSnap.exists) {
      throw Object.assign(new Error('Usuario no encontrado'), { status: 404 })
    }

    const userEmail = userSnap.data().email || null

    if (type === 'course') {
      await userRef.update({
        enrolledCourses: admin.firestore.FieldValue.arrayUnion(courseId),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      })
      result = { success: true, type: 'course', courseId }

      if (userEmail) {
        await sendEmail(RESEND_API_KEY.value(), EMAIL_TEST_MODE.value(), {
          to: userEmail,
          subject: 'Ya tienes acceso a tu curso',
          html: courseAccessEmail(course?.titulo || null),
        })
      }
    } else if (type === 'premium') {
      const expiry = calcPremiumExpiry(duration)
      await userRef.update({
        accessType: 'all',
        premiumExpiry: admin.firestore.Timestamp.fromDate(expiry),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      })
      result = { success: true, type: 'premium', expiresAt: expiry.toISOString() }

      if (userEmail) {
        const expiryDate = expiry.toLocaleDateString('es-MX', {
          year: 'numeric',
          month: 'long',
          day: 'numeric',
        })
        await sendEmail(RESEND_API_KEY.value(), EMAIL_TEST_MODE.value(), {
          to: userEmail,
          subject: 'Acceso total activado',
          html: premiumAccessEmail(expiryDate),
        })
      }
    } else {
      throw Object.assign(new Error('Tipo de pago no reconocido'), { status: 400 })
    }
  } catch (err) {
    await processedRef.update({
      status: 'failed',
      error: err.message || 'Error desconocido',
      errorCode: err.code || null,
      failedAt: admin.firestore.FieldValue.serverTimestamp(),
    })

    return {
      ok: false,
      status: err.status || 500,
      error: err.message || 'Error al otorgar acceso',
    }
  }

  await processedRef.update({
    status: 'processed',
    result,
    processedAt: admin.firestore.FieldValue.serverTimestamp(),
  })

  return { ok: true, result, alreadyProcessed: false }
}

module.exports = { grantPaidAccess }
