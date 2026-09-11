const { onCall, HttpsError } = require('firebase-functions/v2/https')
const admin = require('firebase-admin')
const {
  STRIPE_SECRET_KEY,
  MERCADOPAGO_ACCESS_TOKEN,
  RESEND_API_KEY,
  EMAIL_TEST_MODE,
} = require('./helpers')
const {
  validateAllowed,
  validateCheckoutInput,
} = require('./paymentValidation')
const { grantPaidAccess } = require('./paymentAccess')
const { applyPromotionToAmount, getActivePromotion } = require('./promotions')
const { updateUserFromStripeSubscription } = require('./subscriptionAccess')

const db = admin.firestore()

const throwInvalid = (validation) => {
  if (!validation.ok) throw new HttpsError('invalid-argument', validation.error)
}

const requireSessionId = (value) => {
  if (typeof value !== 'string' || !value.trim()) {
    throw new HttpsError('invalid-argument', 'sessionId es requerido')
  }
  const sessionId = value.trim()
  if (sessionId.includes('/')) {
    throw new HttpsError('invalid-argument', 'sessionId no valido')
  }
  return sessionId
}

const getCoursePrice = (courseData, currency) => {
  const price = courseData?.pricing?.[currency]
  if (typeof price !== 'number' || !Number.isFinite(price) || price <= 0) {
    throw new HttpsError('invalid-argument', `El curso no tiene precio valido en ${currency}`)
  }
  return price
}

const getSettings = async () => {
  const snap = await db.doc('settings/global').get()
  return snap.exists ? snap.data() : {}
}

const getCheckoutPrice = async ({ provider, type, currency, course }) => {
  if (type === 'premium') {
    throw new HttpsError('internal', 'El acceso total renovable usa Stripe Price ID')
  }

  const baseCoursePrice = getCoursePrice(course, currency)
  const baseAmount = provider === 'stripe'
    ? Math.round(baseCoursePrice * 100)
    : baseCoursePrice

  return applyPromotionToAmount(baseAmount, course?.promotion)
}

const getPremiumPlan = async (planKey) => {
  const settings = await getSettings()
  const plan = settings.premiumPlans?.[planKey]
  if (!plan || !plan.active) {
    throw new HttpsError('failed-precondition', 'Plan de acceso total no disponible')
  }
  if (!plan.stripePriceId || !String(plan.stripePriceId).startsWith('price_')) {
    throw new HttpsError('failed-precondition', 'Plan de acceso total sin Price ID validado')
  }
  return { settings, plan }
}

const assertNoActiveStripeSubscription = async (userId) => {
  const userSnap = await db.doc('users/' + userId).get()
  if (!userSnap.exists) return

  const user = userSnap.data()
  const subscription = user?.subscription || null
  const premiumExpiryMs = user?.premiumExpiry?.toMillis?.() || 0
  const hasFutureAccess = premiumExpiryMs > Date.now()
  const managedStatuses = ['active', 'canceling', 'past_due']

  if (
    subscription?.provider === 'stripe' &&
    subscription?.customerId &&
    managedStatuses.includes(subscription?.status) &&
    hasFutureAccess
  ) {
    throw new HttpsError(
      'failed-precondition',
      'Ya tienes una suscripción activa. Puedes cambiar o cancelar tu plan desde tu perfil.'
    )
  }
}

const createPremiumDiscount = async ({ stripe, settings }) => {
  const promotion = getActivePromotion(settings.premiumPromotion)
  if (!promotion) return []

  const coupon = await stripe.coupons.create({
    percent_off: promotion.percent,
    duration: 'once',
    name: promotion.label || 'Promocion de acceso total',
    metadata: {
      source: 'arcturus_premium_promotion',
      percent: String(promotion.percent),
    },
  })

  return [{ coupon: coupon.id }]
}

exports.createCheckoutSession = onCall(
  { secrets: [STRIPE_SECRET_KEY, MERCADOPAGO_ACCESS_TOKEN] },
  async (request) => {
    if (!request.auth) throw new HttpsError('unauthenticated', 'Debes iniciar sesión')

    const validation = await validateCheckoutInput({
      ...request.data,
      currency: request.data?.currency || 'mxn',
      duration: request.data?.duration,
    }, db)
    throwInvalid(validation)

    const { provider, type, courseId, currency, duration, course } = validation.value
    const userId = request.auth.uid
    const email = request.auth.token.email
    const appUrl = process.env.APP_URL || 'https://alianzacristalina.com'

    try {
    if (type === 'premium') {
        if (provider !== 'stripe') {
          throw new HttpsError('invalid-argument', 'El acceso total renovable solo esta disponible con Stripe')
        }

        const stripe = require('stripe')(STRIPE_SECRET_KEY.value())
        const planKey = duration === '1m' ? 'monthly' : duration
        await assertNoActiveStripeSubscription(userId)
        const { settings, plan } = await getPremiumPlan(planKey)
        const discounts = await createPremiumDiscount({ stripe, settings })

        const session = await stripe.checkout.sessions.create({
          mode: 'subscription',
          customer_email: email,
          line_items: [{
            price: plan.stripePriceId,
            quantity: 1,
          }],
          metadata: { userId, type: 'premium', plan: planKey },
          subscription_data: {
            metadata: { userId, type: 'premium', plan: planKey },
          },
          success_url: appUrl + '/pago-exitoso?session_id={CHECKOUT_SESSION_ID}&provider=stripe',
          cancel_url: appUrl + '/checkout?type=premium',
          ...(discounts.length
            ? { discounts }
            : { allow_promotion_codes: true }
          ),
        })

        return { url: session.url }
      }

     if (provider === 'stripe') {
  const stripe = require('stripe')(STRIPE_SECRET_KEY.value())
  const promoCode = typeof request.data?.promoCode === 'string'
    ? request.data.promoCode.trim()
    : null

  const { finalAmount: unitAmount } = await getCheckoutPrice({ provider, type, currency, course })

  // Resolver promoCodeId si viene un código
  let promoCodeId = null
  if (promoCode) {
    try {
      const promoCodes = await stripe.promotionCodes.list({
        code: promoCode.toUpperCase(),
        active: true,
        limit: 1,
      })
      if (promoCodes.data.length) {
        promoCodeId = promoCodes.data[0].id
      }
    } catch (e) {
      console.warn('No se pudo validar promoCode en checkout:', e.message)
    }
  }

  const session = await stripe.checkout.sessions.create({
    payment_method_types: ['card'],
    mode: 'payment',
    customer_email: email,
    line_items: [{
      price_data: {
        currency,
        unit_amount: unitAmount,
        product_data: {
          name: course?.titulo || 'Espacio Sagrado',
        },
      },
      quantity: 1,
    }],
    metadata: { userId, type, courseId: courseId || '', duration: duration || '' },
    success_url: appUrl + '/pago-exitoso?session_id={CHECKOUT_SESSION_ID}&provider=stripe',
    cancel_url: appUrl + '/suscribirse',
    ...(promoCodeId
      ? { discounts: [{ promotion_code: promoCodeId }] }
      : { allow_promotion_codes: true }
    ),
  })
  return { url: session.url }
}

      if (provider === 'mercadopago') {
        const { MercadoPagoConfig, Preference } = require('mercadopago')
        const mp = new MercadoPagoConfig({ accessToken: MERCADOPAGO_ACCESS_TOKEN.value() })
        const price = await getCheckoutPrice({ provider, type, currency, duration, course })

        const preference = new Preference(mp)
        const response = await preference.create({
          body: {
            items: [{
              title: course?.titulo || 'Arcturus Melquizedec',
              unit_price: price.finalAmount,
              quantity: 1,
              currency_id: currency.toUpperCase(),
            }],
            payer: { email },
            metadata: { userId, type, courseId: courseId || '', duration: duration || '' },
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
      if (error instanceof HttpsError) throw error
      console.error('Error creando sesión de checkout:', error)
      throw new HttpsError('internal', error.message || 'Error al crear la sesión')
    }
  }
)

exports.verifyAndGrantAccess = onCall(
  { secrets: [STRIPE_SECRET_KEY, MERCADOPAGO_ACCESS_TOKEN, RESEND_API_KEY, EMAIL_TEST_MODE] },
  async (request) => {
    if (!request.auth) throw new HttpsError('unauthenticated', 'Debes iniciar sesión')

    const sessionId = requireSessionId(request.data?.sessionId)
    const providerValidation = validateAllowed(request.data?.provider, ['stripe', 'mercadopago'], 'provider')
    throwInvalid(providerValidation)
    const provider = providerValidation.value
    const userId = request.auth.uid
    let metadata = {}
    const paymentId = provider === 'stripe'
      ? `stripe_checkout_${sessionId}`
      : `mp_${sessionId}`

    try {
      if (provider === 'stripe') {
        const stripe = require('stripe')(STRIPE_SECRET_KEY.value())
        const session = await stripe.checkout.sessions.retrieve(sessionId, {
          expand: ['subscription'],
        })
        if (session.mode === 'subscription') {
          if (session.metadata?.userId !== userId) {
            throw new HttpsError('permission-denied', 'Sesion no corresponde a tu usuario')
          }
          const subscription = session.subscription
          if (!subscription?.id) {
            throw new HttpsError('failed-precondition', 'Suscripcion no disponible')
          }
          const subscriptionGrant = await updateUserFromStripeSubscription({
            db,
            userId,
            subscription,
          })
          if (!subscriptionGrant.ok) {
            throw new HttpsError('failed-precondition', subscriptionGrant.error)
          }
          return subscriptionGrant.result
        }

        if (session.payment_status !== 'paid') {
          throw new HttpsError('failed-precondition', 'Pago no completado')
        }
        if (session.metadata.userId !== userId) {
          throw new HttpsError('permission-denied', 'Sesion no corresponde a tu usuario')
        }
        metadata = session.metadata
      }

      if (provider === 'mercadopago') {
        const { MercadoPagoConfig, Payment } = require('mercadopago')
        const mp = new MercadoPagoConfig({ accessToken: MERCADOPAGO_ACCESS_TOKEN.value() })
        const payment = await new Payment(mp).get({ id: sessionId })

        if (payment.status !== 'approved') {
          throw new HttpsError('failed-precondition', 'Pago no aprobado')
        }

        const paymentUserId = payment.metadata?.userId || payment.metadata?.user_id
        if (!paymentUserId || paymentUserId !== userId) {
          throw new HttpsError('permission-denied', 'Pago no corresponde a tu usuario')
        }

        metadata = {
          type: payment.metadata?.type,
          courseId: payment.metadata?.courseId || payment.metadata?.course_id || '',
          duration: payment.metadata?.duration,
          userId: paymentUserId,
        }
      }
    } catch (e) {
      if (e instanceof HttpsError) throw e
      console.error('Error verificando pago:', e)
      throw new HttpsError('internal', 'Error al verificar el pago')
    }

    const grant = await grantPaidAccess({ paymentId, userId, metadata, db })
    if (!grant.ok) {
      throw new HttpsError('failed-precondition', grant.error)
    }

    return grant.result
  }
)

exports.createBillingPortalSession = onCall(
  { secrets: [STRIPE_SECRET_KEY] },
  async (request) => {
    if (!request.auth) throw new HttpsError('unauthenticated', 'Debes iniciar sesión')

    const userRef = db.doc('users/' + request.auth.uid)
    const userSnap = await userRef.get()
    if (!userSnap.exists) throw new HttpsError('not-found', 'Usuario no encontrado')

    const customerId = userSnap.data()?.subscription?.customerId
    if (!customerId || typeof customerId !== 'string') {
      throw new HttpsError('failed-precondition', 'No hay suscripción Stripe para gestionar')
    }

    const appUrl = process.env.APP_URL || 'https://alianzacristalina.com'
    const stripe = require('stripe')(STRIPE_SECRET_KEY.value())
    const session = await stripe.billingPortal.sessions.create({
      customer: customerId,
      return_url: appUrl + '/perfil',
    })

    return { url: session.url }
  }
)
exports.validatePromoCode = onCall(
  { secrets: [STRIPE_SECRET_KEY] },
  async (request) => {
    if (!request.auth) throw new HttpsError('unauthenticated', 'Debes iniciar sesion')

    const promoCode = typeof request.data?.promoCode === 'string'
      ? request.data.promoCode.trim().toUpperCase()
      : ''

    if (!promoCode) throw new HttpsError('invalid-argument', 'Codigo requerido')

    const stripe = require('stripe')(STRIPE_SECRET_KEY.value())

    // Buscar el promotion code en Stripe
    const promoCodes = await stripe.promotionCodes.list({
      code: promoCode,
      active: true,
      limit: 1,
    })

    if (!promoCodes.data.length) {
      throw new HttpsError('not-found', 'Codigo no valido o expirado')
    }

    const promo = promoCodes.data[0]
    const coupon = promo.coupon

    return {
      promoCodeId: promo.id,
      code: promoCode,
      percent_off: coupon.percent_off || null,
      amount_off: coupon.amount_off || null,
      valid: true,
    }
  }
)