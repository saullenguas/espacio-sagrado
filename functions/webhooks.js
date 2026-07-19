const { onRequest } = require('firebase-functions/v2/https')
const admin = require('firebase-admin')
const crypto = require('crypto')
const {
  STRIPE_SECRET_KEY,
  STRIPE_WEBHOOK_SECRET,
  MERCADOPAGO_ACCESS_TOKEN,
  MERCADOPAGO_WEBHOOK_SECRET,
  RESEND_API_KEY,
  EMAIL_TEST_MODE,
  sendEmail,
} = require('./helpers')
const { grantPaidAccess } = require('./paymentAccess')
const {
  findUserIdForSubscription,
  updateUserFromStripeSubscription,
} = require('./subscriptionAccess')
const { paymentPendingEmail } = require('./emails')

const db = admin.firestore()

const claimStripeEvent = async (event) => {
  const eventRef = db.doc('processedEvents/stripe_' + event.id)
  const claim = await db.runTransaction(async (tx) => {
    const snap = await tx.get(eventRef)
    if (snap.exists) return false
    tx.set(eventRef, {
      provider: 'stripe',
      type: event.type,
      status: 'processing',
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    })
    return true
  })
  return { claimed: claim, eventRef }
}

const getInvoiceSubscriptionId = (invoice) => {
  if (typeof invoice?.subscription === 'string') return invoice.subscription
  if (invoice?.subscription?.id) return invoice.subscription.id
  const parentSubscription = invoice?.parent?.subscription_details?.subscription
  if (typeof parentSubscription === 'string') return parentSubscription
  if (parentSubscription?.id) return parentSubscription.id
  return ''
}

exports.stripeWebhook = onRequest(
  { secrets: [STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, RESEND_API_KEY, EMAIL_TEST_MODE] },
  async (req, res) => {
    if (req.method !== 'POST') {
      res.status(405).send('Method not allowed')
      return
    }

    const signature = req.headers['stripe-signature']
    if (!signature) {
      res.status(401).json({ error: 'Firma requerida' })
      return
    }

    const webhookSecret = STRIPE_WEBHOOK_SECRET.value()
    if (!webhookSecret) {
      console.error('STRIPE_WEBHOOK_SECRET no configurado')
      res.status(500).json({ error: 'Error de configuracion' })
      return
    }

    let event
    try {
      const stripe = require('stripe')(STRIPE_SECRET_KEY.value())
      event = stripe.webhooks.constructEvent(req.rawBody, signature, webhookSecret)
    } catch (err) {
      console.warn('Stripe webhook firma invalida:', err.message)
      res.status(401).json({ error: 'Firma invalida' })
      return
    }

    const { claimed, eventRef } = await claimStripeEvent(event)
    if (!claimed) {
      res.status(200).send('ok')
      return
    }

    try {
      const stripe = require('stripe')(STRIPE_SECRET_KEY.value())
      const ignoreEvent = async () => {
        await eventRef.update({
          status: 'ignored',
          processedAt: admin.firestore.FieldValue.serverTimestamp(),
        })
      }

      if (event.type === 'checkout.session.completed') {
        const session = event.data.object
        const userId = session.metadata?.userId
        if (!userId) {
          console.error('Stripe session sin userId:', session.id)
          await ignoreEvent()
          res.status(200).send('ok')
          return
        }

        if (session.mode === 'subscription') {
          const subscriptionId = typeof session.subscription === 'string'
            ? session.subscription
            : session.subscription?.id
          if (!subscriptionId) {
            console.error('Stripe subscription checkout sin subscription:', session.id)
            await ignoreEvent()
            res.status(200).send('ok')
            return
          }
          const subscription = await stripe.subscriptions.retrieve(subscriptionId, {
            expand: ['items.data.price'],
          })
          const grant = await updateUserFromStripeSubscription({ db, userId, subscription })
          if (!grant.ok) {
            console.warn('No se pudo registrar suscripción Stripe:', grant.error)
            await eventRef.delete().catch(() => {})
            res.status(400).json({ error: grant.error })
            return
          }
          await eventRef.update({
            status: 'processed',
            processedAt: admin.firestore.FieldValue.serverTimestamp(),
          })
          console.log('Suscripcion Stripe registrada:', { userId, subscriptionId })
          res.status(200).send('ok')
          return
        }

        if (session.payment_status !== 'paid') {
          await ignoreEvent()
          res.status(200).send('ok')
          return
        }

        const paymentId = `stripe_checkout_${session.id}`
        const grant = await grantPaidAccess({
          paymentId,
          userId,
          metadata: session.metadata || {},
          db,
        })

        if (!grant.ok) {
          console.warn('No se pudo otorgar acceso via Stripe webhook:', {
            paymentId,
            error: grant.error,
          })
          await eventRef.delete().catch(() => {})
          res.status(grant.status || 400).json({ error: grant.error })
          return
        }

        await eventRef.update({
          status: 'processed',
          processedAt: admin.firestore.FieldValue.serverTimestamp(),
        })
        console.log('Acceso otorgado via Stripe webhook:', { userId, paymentId })
        res.status(200).send('ok')
        return
      }

      if (event.type === 'invoice.paid' || event.type === 'invoice.payment_failed') {
        const invoice = event.data.object
        const subscriptionId = getInvoiceSubscriptionId(invoice)
        if (!subscriptionId) {
          await ignoreEvent()
          res.status(200).send('ok')
          return
        }
        const subscription = await stripe.subscriptions.retrieve(subscriptionId, {
          expand: ['items.data.price'],
        })
        const userId = await findUserIdForSubscription({ db, subscription })
        if (!userId) {
          console.warn('No se encontró usuario para suscripción:', subscriptionId)
          await ignoreEvent()
          res.status(200).send('ok')
          return
        }
        const updateResult = await updateUserFromStripeSubscription({ db, userId, subscription })
        if (event.type === 'invoice.payment_failed' && updateResult.ok) {
          const userSnap = await db.doc('users/' + userId).get()
          const user = userSnap.exists ? userSnap.data() : {}
          const graceDate = updateResult.result.graceUntil
            ? new Date(updateResult.result.graceUntil).toLocaleDateString('es-MX', {
              year: 'numeric',
              month: 'long',
              day: 'numeric',
            })
            : 'los proximos dias'

          if (user.email && user.subscription?.lastPaymentReminderEventId !== event.id) {
            await sendEmail(RESEND_API_KEY.value(), EMAIL_TEST_MODE.value(), {
              to: user.email,
              subject: 'Tu renovación está pendiente',
              html: paymentPendingEmail(graceDate),
            })
            await db.doc('users/' + userId).set({
              subscription: {
                lastPaymentReminderEventId: event.id,
                lastPaymentReminderAt: admin.firestore.FieldValue.serverTimestamp(),
              },
            }, { merge: true })
          }
        }
        await eventRef.update({
          status: 'processed',
          processedAt: admin.firestore.FieldValue.serverTimestamp(),
        })
        res.status(200).send('ok')
        return
      }

      if (event.type === 'customer.subscription.created' ||
          event.type === 'customer.subscription.updated' ||
          event.type === 'customer.subscription.deleted') {
        const subscription = event.data.object
        const userId = await findUserIdForSubscription({ db, subscription })
        if (!userId) {
          console.warn('No se encontró usuario para suscripción:', subscription.id)
          await ignoreEvent()
          res.status(200).send('ok')
          return
        }
        await updateUserFromStripeSubscription({
          db,
          userId,
          subscription,
          deleted: event.type === 'customer.subscription.deleted',
        })
        await eventRef.update({
          status: 'processed',
          processedAt: admin.firestore.FieldValue.serverTimestamp(),
        })
        res.status(200).send('ok')
        return
      }

      await ignoreEvent()
      res.status(200).send('ok')
    } catch (error) {
      console.error('Error procesando Stripe webhook:', error)
      await eventRef.delete().catch(() => {})
      res.status(500).json({ error: 'Error procesando webhook' })
    }
  }
)

exports.mercadopagoWebhook = onRequest(
  { secrets: [MERCADOPAGO_ACCESS_TOKEN, MERCADOPAGO_WEBHOOK_SECRET, RESEND_API_KEY, EMAIL_TEST_MODE] },
  async (req, res) => {
    res.set('Access-Control-Allow-Origin', '*')
    if (req.method === 'OPTIONS') { res.status(204).send(''); return }

    try {
      const signature = req.headers['x-signature']
      const requestId = req.headers['x-request-id']

      if (!signature || !requestId) {
        res.status(401).json({ error: 'Firma requerida' })
        return
      }

      const { type, data } = req.body

      if (type !== 'payment') { res.status(200).send('ok'); return }

      const rawPaymentId = req.query['data.id'] ?? data?.id
      const mpPaymentId = rawPaymentId != null ? String(rawPaymentId) : ''
      if (!mpPaymentId) { res.status(400).json({ error: 'Payment ID requerido' }); return }

      const ts = signature.split(',')
        .find(s => s.trim().startsWith('ts='))
        ?.split('=')[1]
        ?.trim()
      const receivedSignature = signature.split(',')
        .find(s => s.trim().startsWith('v1='))
        ?.split('=')[1]
        ?.trim()

      if (!ts || !receivedSignature) {
        res.status(401).json({ error: 'Firma incompleta' })
        return
      }

      const tsNumber = Number(ts)
      const tsMs = tsNumber > 1e12 ? tsNumber : tsNumber * 1000
      if (!Number.isFinite(tsNumber) || Math.abs(Date.now() - tsMs) > 5 * 60 * 1000) {
        res.status(401).json({ error: 'Timestamp fuera de rango' })
        return
      }

      const secret = MERCADOPAGO_WEBHOOK_SECRET.value()
      if (!secret) {
        console.error('MERCADOPAGO_WEBHOOK_SECRET no configurado')
        res.status(500).json({ error: 'Error de configuracion' })
        return
      }

      const HEX_SIGNATURE_REGEX = /^[0-9a-f]{64}$/i
      if (!HEX_SIGNATURE_REGEX.test(receivedSignature)) {
        res.status(401).json({ error: 'Firma invalida' })
        return
      }

      const manifest = `id:${mpPaymentId};request-id:${requestId};ts:${ts};`
      const expectedSignature = crypto
        .createHmac('sha256', secret)
        .update(manifest)
        .digest('hex')

      let valid = false
      try {
        valid = crypto.timingSafeEqual(
          Buffer.from(expectedSignature, 'hex'),
          Buffer.from(receivedSignature, 'hex')
        )
      } catch {
        valid = false
      }

      if (!valid) {
        console.warn('MP webhook firma invalida', { requestId, paymentId: mpPaymentId, ts })
        res.status(401).json({ error: 'Firma invalida' })
        return
      }

      const { MercadoPagoConfig, Payment } = require('mercadopago')
      const mp = new MercadoPagoConfig({ accessToken: MERCADOPAGO_ACCESS_TOKEN.value() })
      const payment = await new Payment(mp).get({ id: mpPaymentId })

      if (payment.status !== 'approved') { res.status(200).send('ok'); return }

      const userId = payment.metadata?.userId || payment.metadata?.user_id
      if (!userId) {
        console.error('Metadata incompleto en pago:', mpPaymentId)
        res.status(200).send('ok')
        return
      }

      const paymentId = `mp_${mpPaymentId}`
      const grant = await grantPaidAccess({
        paymentId,
        userId,
        metadata: {
          type: payment.metadata?.type,
          courseId: payment.metadata?.courseId || payment.metadata?.course_id || '',
          duration: payment.metadata?.duration,
        },
        db,
      })

      if (!grant.ok) {
        console.warn('No se pudo otorgar acceso via MercadoPago webhook:', {
          paymentId,
          error: grant.error,
        })
        res.status(grant.status || 400).json({ error: grant.error })
        return
      }

      console.log('Acceso otorgado via MercadoPago webhook:', { userId, paymentId })
      res.status(200).send('ok')
    } catch (e) {
      console.error('Error en webhook MercadoPago:', e)
      res.status(500).json({ error: e.message })
    }
  }
)
