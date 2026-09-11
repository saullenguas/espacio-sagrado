import { getFunctions, httpsCallable } from 'firebase/functions'

const functions = getFunctions(undefined, 'us-central1')

const IS_DEV = import.meta.env.DEV === true
const PAYMENT_MODE = (IS_DEV && import.meta.env.VITE_PAYMENT_MODE === 'simulation')
  ? 'simulation'
  : 'production'

export const PRICES = {
  course: { mxn: 300, usd: 15, eur: 14 },
  premium: {
    '1y': { mxn: 1990, usd: 99, eur: 92 },
    '6m': { mxn: 1190, usd: 59, eur: 55 },
  },
}

export const createCheckoutSession = async ({
  provider,
  type,
  courseId = null,
  currency = 'mxn',
  duration = '1y',
  plan = null,
  userId,
  email,
   promoCode = null,
}) => {
  if (PAYMENT_MODE === 'simulation') {
    const metadata = JSON.stringify({ type, courseId, currency, duration: plan || duration, provider, userId, email })
    const params = new URLSearchParams({ simulated: 'true', metadata })
    if (courseId) params.set('courseId', courseId)
    return `/pago-exitoso?${params.toString()}`
  }

  const fn = httpsCallable(functions, 'createCheckoutSession')
  const result = await fn({ provider, type, courseId, currency, duration: plan || duration, promoCode })
  return result.data.url
}

export const verifyAndGrantAccess = async (sessionId, provider) => {
  const fn = httpsCallable(functions, 'verifyAndGrantAccess')
  const result = await fn({ sessionId, provider })
  return result.data
}

export const suggestProvider = () => 'stripe'

export const createBillingPortalSession = async () => {
  const fn = httpsCallable(functions, 'createBillingPortalSession')
  const result = await fn()
  return result.data.url
}
