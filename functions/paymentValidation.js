const ALLOWED_PROVIDERS = ['stripe', 'mercadopago']
const ALLOWED_TYPES = ['course', 'premium']
const ALLOWED_CURRENCIES = ['mxn', 'usd', 'eur']
const ALLOWED_DURATIONS = ['monthly', '1m', '6m', '1y']

// Stripe prices are minor units (cents). MercadoPago prices are major units.
const PRICE_UNITS = {
  stripe: 'cents',
  mercadopago: 'units',
}

const PREMIUM_PRICES = {
  stripe: {
    '1y': { usd: 9900, mxn: 199000, eur: 9200 },
    '6m': { usd: 5900, mxn: 119000, eur: 5500 },
  },
  mercadopago: {
    '1y': { mxn: 1990, usd: 99, eur: 92 },
    '6m': { mxn: 1190, usd: 59, eur: 55 },
  },
}

const normalizeRequiredString = (value, field) => {
  if (typeof value !== 'string' || !value.trim()) {
    return { ok: false, error: `${field} es requerido` }
  }
  return { ok: true, value: value.trim().toLowerCase() }
}

const validateAllowed = (value, allowed, field) => {
  const normalized = typeof value === 'string' ? value.trim().toLowerCase() : value
  if (!allowed.includes(normalized)) {
    return { ok: false, error: `${field} no valido` }
  }
  return { ok: true, value: normalized }
}

const assertCourseExists = async (courseId, db) => {
  if (typeof courseId !== 'string' || !courseId.trim()) {
    return { ok: false, error: 'courseId requerido' }
  }

  const normalizedCourseId = courseId.trim()
  const snap = await db.collection('courses').doc(normalizedCourseId).get()
  if (!snap.exists) {
    return { ok: false, error: `Curso no encontrado: ${normalizedCourseId}` }
  }

  return {
    ok: true,
    value: normalizedCourseId,
    course: { id: snap.id, ...snap.data() },
  }
}

const validateCheckoutInput = async ({ provider, type, currency, duration, courseId }, db) => {
  const providerRequired = normalizeRequiredString(provider, 'provider')
  if (!providerRequired.ok) return providerRequired
  const providerResult = validateAllowed(providerRequired.value, ALLOWED_PROVIDERS, 'provider')
  if (!providerResult.ok) return providerResult

  const typeRequired = normalizeRequiredString(type, 'type')
  if (!typeRequired.ok) return typeRequired
  const typeResult = validateAllowed(typeRequired.value, ALLOWED_TYPES, 'type')
  if (!typeResult.ok) return typeResult

  const currencyRequired = normalizeRequiredString(currency, 'currency')
  if (!currencyRequired.ok) return currencyRequired
  const currencyResult = validateAllowed(currencyRequired.value, ALLOWED_CURRENCIES, 'currency')
  if (!currencyResult.ok) return currencyResult

  const normProvider = providerResult.value
  const normType = typeResult.value
  const normCurrency = currencyResult.value
  let normDuration = null
  let normCourseId = ''
  let course = null

  if (normType === 'premium') {
    const durationRequired = normalizeRequiredString(duration, 'duration')
    if (!durationRequired.ok) return durationRequired
    const durationResult = validateAllowed(durationRequired.value, ALLOWED_DURATIONS, 'duration')
    if (!durationResult.ok) return durationResult

    normDuration = durationResult.value === '1m' ? 'monthly' : durationResult.value
    if (normProvider !== 'stripe') {
      return {
        ok: false,
        error: 'El acceso total renovable solo esta disponible con Stripe',
      }
    }
  }

  if (normType === 'course') {
    const courseResult = await assertCourseExists(courseId, db)
    if (!courseResult.ok) return courseResult
    normCourseId = courseResult.value
    course = courseResult.course
  }

  return {
    ok: true,
    value: {
      provider: normProvider,
      type: normType,
      currency: normCurrency,
      duration: normDuration,
      courseId: normCourseId,
      course,
    },
  }
}

const validatePaymentMetadata = async ({ type, duration, courseId }, db) => {
  const typeRequired = normalizeRequiredString(type, 'type')
  if (!typeRequired.ok) return typeRequired
  const typeResult = validateAllowed(typeRequired.value, ALLOWED_TYPES, 'type')
  if (!typeResult.ok) return typeResult

  const normType = typeResult.value
  let normDuration = null
  let normCourseId = ''
  let course = null

  if (normType === 'premium') {
    const durationRequired = normalizeRequiredString(duration, 'duration')
    if (!durationRequired.ok) return durationRequired
    const durationResult = validateAllowed(durationRequired.value, ALLOWED_DURATIONS, 'duration')
    if (!durationResult.ok) return durationResult
    normDuration = durationResult.value
  }

  if (normType === 'course') {
    const courseResult = await assertCourseExists(courseId, db)
    if (!courseResult.ok) return courseResult
    normCourseId = courseResult.value
    course = courseResult.course
  }

  return {
    ok: true,
    value: {
      type: normType,
      duration: normDuration,
      courseId: normCourseId,
      course,
    },
  }
}

module.exports = {
  ALLOWED_PROVIDERS,
  ALLOWED_TYPES,
  ALLOWED_CURRENCIES,
  ALLOWED_DURATIONS,
  PREMIUM_PRICES,
  PRICE_UNITS,
  normalizeRequiredString,
  validateAllowed,
  assertCourseExists,
  validateCheckoutInput,
  validatePaymentMetadata,
}
