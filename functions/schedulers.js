const { onSchedule } = require('firebase-functions/v2/scheduler')
const admin = require('firebase-admin')
const { RESEND_API_KEY, EMAIL_TEST_MODE, sendEmail } = require('./helpers')
const { paymentPendingEmail } = require('./emails')

const db = admin.firestore()
const DAY_MS = 24 * 60 * 60 * 1000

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

exports.revokeExpiredPremium = onSchedule('every 24 hours', async () => {
  const now = admin.firestore.Timestamp.now()

  const snapshot = await db.collection('users')
    .where('accessType', '==', 'all')
    .where('premiumExpiry', '<', now)
    .get()

  const toRevoke = snapshot.docs.filter(d => d.data().role !== 'admin')

  const batch = db.batch()
  toRevoke.forEach(doc => {
    const user = doc.data()
    batch.update(doc.ref, {
      accessType: 'limited',
      subscription: user.subscription?.status === 'past_due'
        ? {
          ...user.subscription,
          status: 'grace_expired',
          graceExpiredAt: admin.firestore.FieldValue.serverTimestamp(),
        }
        : user.subscription || null,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    })
  })
  await batch.commit()

  console.log('Revocados ' + toRevoke.length + ' accesos premium vencidos')
})

exports.remindPendingPayments = onSchedule(
  { schedule: 'every 24 hours', secrets: [RESEND_API_KEY, EMAIL_TEST_MODE] },
  async () => {
    const nowMs = Date.now()
    const snapshot = await db.collection('users')
      .where('subscription.status', '==', 'past_due')
      .limit(500)
      .get()

    const reminders = []

    snapshot.docs.forEach(doc => {
      const user = doc.data()
      const graceUntil = user.subscription?.graceUntil
      const graceMs = graceUntil?.toMillis?.() || 0
      const email = user.email
      if (!email || graceMs <= nowMs) return

      const daysLeft = Math.ceil((graceMs - nowMs) / DAY_MS)
      const lastReminderMs = user.subscription?.lastPaymentReminderAt?.toMillis?.() || 0
      const canRemindAgain = !lastReminderMs || nowMs - lastReminderMs >= 3 * DAY_MS
      if (daysLeft > 5 || !canRemindAgain) return

      const graceDate = graceUntil.toDate().toLocaleDateString('es-MX', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })

      reminders.push(
        sendEmail(RESEND_API_KEY.value(), EMAIL_TEST_MODE.value(), {
          to: email,
          subject: 'Recordatorio de renovación pendiente',
          html: paymentPendingEmail(graceDate),
        }).then(() => doc.ref.set({
          subscription: {
            lastPaymentReminderAt: admin.firestore.FieldValue.serverTimestamp(),
          },
        }, { merge: true }))
      )
    })

    await Promise.all(reminders)
    console.log('Recordatorios de pago pendiente enviados: ' + reminders.length)
  }
)
