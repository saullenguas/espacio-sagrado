const admin = require('firebase-admin')

const PLAN_LABELS = {
  monthly: 'Mensual',
  '6m': 'Semestral',
  '1y': 'Anual',
}

const getSettings = async (db) => {
  const snap = await db.doc('settings/global').get()
  return snap.exists ? snap.data() : {}
}

const getPlanByPriceId = (settings, priceId) => {
  const plans = settings.premiumPlans || {}
  return Object.entries(plans).find(([, plan]) => plan?.stripePriceId === priceId) || null
}

const getSubscriptionPriceId = (subscription) => {
  const item = subscription?.items?.data?.[0]
  if (typeof item?.price === 'string') return item.price
  return item?.price?.id || ''
}

const getPeriodEnd = (subscription) => {
  const itemPeriodEnd = subscription?.items?.data?.[0]?.current_period_end
  const periodEndSeconds = subscription?.current_period_end || itemPeriodEnd
  if (!periodEndSeconds || !Number.isFinite(Number(periodEndSeconds))) return null
  return admin.firestore.Timestamp.fromMillis(Number(periodEndSeconds) * 1000)
}

const getGraceUntil = (existingGraceUntil) => {
  const existingMs = existingGraceUntil?.toMillis?.() || 0
  const nowMs = Date.now()
  if (existingMs > nowMs) return existingGraceUntil

  const graceDate = new Date(nowMs)
  graceDate.setDate(graceDate.getDate() + 10)
  return admin.firestore.Timestamp.fromDate(graceDate)
}

const getInternalStatus = (subscription, deleted = false) => {
  if (deleted || subscription?.status === 'canceled') return 'canceled'
  if (subscription?.cancel_at_period_end || subscription?.cancel_at) return 'canceling'
  if (subscription?.status === 'past_due' || subscription?.status === 'unpaid') return 'past_due'
  if (subscription?.status === 'active' || subscription?.status === 'trialing') return 'active'
  return subscription?.status || 'unknown'
}

const findUserIdForSubscription = async ({ db, subscription }) => {
  const metadataUid = subscription?.metadata?.userId
  if (metadataUid) return metadataUid

  const subscriptionId = subscription?.id
  if (subscriptionId) {
    const bySubscription = await db.collection('users')
      .where('subscription.id', '==', subscriptionId)
      .limit(1)
      .get()
    if (!bySubscription.empty) return bySubscription.docs[0].id
  }

  const customerId = typeof subscription?.customer === 'string'
    ? subscription.customer
    : subscription?.customer?.id
  if (customerId) {
    const byCustomer = await db.collection('users')
      .where('subscription.customerId', '==', customerId)
      .limit(1)
      .get()
    if (!byCustomer.empty) return byCustomer.docs[0].id
  }

  return null
}

const updateUserFromStripeSubscription = async ({ db, userId, subscription, deleted = false }) => {
  if (!userId || !subscription?.id) {
    return { ok: false, error: 'Suscripcion sin usuario o ID' }
  }

  const settings = await getSettings(db)
  const priceId = getSubscriptionPriceId(subscription)
  const planEntry = getPlanByPriceId(settings, priceId)
  const planKey = planEntry?.[0] || subscription?.metadata?.plan || 'unknown'
  const plan = planEntry?.[1] || {}
  const currentPeriodEnd = getPeriodEnd(subscription)
  const internalStatus = getInternalStatus(subscription, deleted)
  const now = admin.firestore.Timestamp.now()
  const hasFutureAccess = currentPeriodEnd && currentPeriodEnd.toMillis() > now.toMillis()
  const userRef = db.doc('users/' + userId)
  const userSnap = await userRef.get()
  const existingUser = userSnap.exists ? userSnap.data() : {}
  const graceUntil = internalStatus === 'past_due'
    ? getGraceUntil(existingUser.subscription?.graceUntil)
    : null

  const update = {
    subscription: {
      provider: 'stripe',
      id: subscription.id,
      customerId: typeof subscription.customer === 'string'
        ? subscription.customer
        : subscription.customer?.id || '',
      plan: planKey,
      planLabel: plan.label || PLAN_LABELS[planKey] || planKey,
      priceId,
      status: internalStatus,
      cancelAtPeriodEnd: Boolean(subscription.cancel_at_period_end || subscription.cancel_at),
      cancelAt: subscription.cancel_at
        ? admin.firestore.Timestamp.fromMillis(Number(subscription.cancel_at) * 1000)
        : null,
      currentPeriodEnd: currentPeriodEnd || null,
      graceUntil,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    },
    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
  }

  if (internalStatus === 'past_due' && graceUntil) {
    update.accessType = 'all'
    update.premiumExpiry = graceUntil
  } else if (hasFutureAccess && internalStatus !== 'canceled') {
    update.accessType = 'all'
    update.premiumExpiry = currentPeriodEnd
  } else if (hasFutureAccess && internalStatus === 'canceled') {
    update.premiumExpiry = currentPeriodEnd
  } else if (!hasFutureAccess && internalStatus === 'canceled') {
    update.accessType = 'limited'
  }

  await userRef.set(update, { merge: true })

  return {
    ok: true,
    result: {
      success: true,
      type: 'premium',
      subscriptionId: subscription.id,
      status: internalStatus,
      plan: planKey,
      expiresAt: currentPeriodEnd?.toDate?.().toISOString?.() || null,
      graceUntil: graceUntil?.toDate?.().toISOString?.() || null,
    },
  }
}

module.exports = {
  findUserIdForSubscription,
  updateUserFromStripeSubscription,
}
