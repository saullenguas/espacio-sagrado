import { useState, useEffect } from 'react'
import { useSearchParams, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { createCheckoutSession } from '../services/paymentService'
import { getCourseById } from '../services/courseService'
import { getSettings } from '../services/settingsService'
import { applyPromotion } from '../services/promotionService'

const PLAN_ORDER = ['monthly', '6m', '1y']

const PLAN_COPY = {
  monthly: {
    title: 'Mensual',
    detail: 'Renovacion mensual automatica. Puedes cancelarla desde tu perfil.',
  },
  '6m': {
    title: 'Semestral',
    detail: 'Renovacion automatica cada 6 meses. Ideal para sostener tu proceso.',
  },
  '1y': {
    title: 'Anual',
    detail: 'Renovacion automatica anual. La opcion mas amplia para tu camino.',
  },
}

function Checkout() {
  const [searchParams] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()
  const { user, loading: authLoading } = useAuth()

  const courseId = location.state?.courseId || searchParams.get('courseId')
  const type = location.state?.type || searchParams.get('type') || 'premium'
  const initialPlan = PLAN_ORDER.includes(searchParams.get('plan'))
    ? searchParams.get('plan')
    : PLAN_ORDER.includes(searchParams.get('duration'))
      ? searchParams.get('duration')
      : 'monthly'

  const [selectedProvider, setSelectedProvider] = useState('stripe')
  const [selectedPlan, setSelectedPlan] = useState(initialPlan)
  const [payLoading, setPayLoading] = useState(false)
  const [error, setError] = useState('')
  const [course, setCourse] = useState(null)
  const [settings, setSettings] = useState(null)

  useEffect(() => {
    if (!authLoading && !user) {
      navigate(`/login?redirect=${encodeURIComponent(`/checkout?${searchParams.toString()}`)}`, { replace: true })
    }
  }, [user, authLoading, navigate, searchParams])

  useEffect(() => {
    if (type !== 'premium' && courseId) {
      getCourseById(courseId)
        .then((data) => {
          if (data) setCourse(data)
        })
        .catch((err) => console.error('Error al cargar curso:', err))
    }
  }, [courseId, type])

  useEffect(() => {
    if (type === 'premium') {
      getSettings().then(setSettings).catch(() => {})
      setSelectedProvider('stripe')
    }
  }, [type])

  const premiumPlans = settings?.premiumPlans || {}
  const selectedPremiumPlan = premiumPlans[selectedPlan] || null
  const priceUSD = course?.pricing?.usd || 0
  const priceMXN = course?.pricing?.mxn || 0
  const currency = 'mxn'
  const activePrice = type === 'premium'
    ? Number(selectedPremiumPlan?.displayPrice || 0)
    : priceMXN
  const activeCurrency = type === 'premium'
    ? selectedPremiumPlan?.displayCurrency || 'MXN'
    : 'MXN'
  const displayPrice = `$${Number(activePrice || 0).toLocaleString('es-MX')} ${activeCurrency}`
  const promotion = type === 'premium' ? settings?.premiumPromotion : course?.promotion
  const promoPrice = applyPromotion(activePrice, promotion)
  const payPrice = promoPrice.hasPromotion
    ? `$${promoPrice.finalPrice.toLocaleString('es-MX')} ${activeCurrency}`
    : displayPrice
  const priceReady = type === 'premium'
    ? Boolean(selectedPremiumPlan?.stripePriceId) && Number(activePrice) > 0
    : Boolean(course) && Number(activePrice) > 0

  const handlePay = async () => {
    if (!priceReady) {
      setError('El precio aun se esta cargando. Intenta de nuevo en un momento.')
      return
    }

    setPayLoading(true)
    setError('')
    try {
      const url = await createCheckoutSession({
        provider: type === 'premium' ? 'stripe' : selectedProvider,
        type,
        courseId,
        currency,
        duration: selectedPlan,
        plan: selectedPlan,
        userId: user.uid,
        email: user.email,
      })

      if (url.startsWith('http')) {
        window.location.href = url
      } else {
        navigate(url)
      }
    } catch (err) {
      const message = String(err?.message || '')
      const details = String(err?.details || '')
      const code = String(err?.code || '')
      const combinedError = `${message} ${details} ${code}`.toLowerCase()
      if (combinedError.includes('suscripcion activa') ||
          combinedError.includes('suscripción activa')) {
        setError('Ya tienes una suscripción activa. Puedes cambiar o cancelar tu plan desde tu perfil.')
      } else {
        setError('Error al iniciar el pago. Intenta de nuevo.')
      }
      console.error(err)
    } finally {
      setPayLoading(false)
    }
  }

  if (authLoading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-indigo-50 via-white to-purple-50">
        <div className="animate-spin h-12 w-12 border-4 border-indigo-600 border-t-transparent rounded-full" />
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-indigo-50 via-white to-purple-50 px-4 py-12">
      <div className="bg-white rounded-2xl shadow-xl p-8 max-w-2xl w-full">
        <h1 className="text-2xl font-bold text-slate-800 mb-2">
          {type === 'premium' ? 'Acceso Total' : 'Inscripcion al curso'}
        </h1>
        <p className="text-slate-500 mb-6">
          {type === 'premium'
            ? 'Elige tu ritmo de acceso total. La renovación es automática y puedes cancelarla cuando lo sientas; conservarás tu acceso hasta el final del periodo pagado.'
            : 'Obten acceso completo a este curso.'}
        </p>

        {type === 'premium' && (
          <div className="mb-6 space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              {PLAN_ORDER.map((planKey) => {
                const plan = premiumPlans[planKey] || {}
                const planPrice = Number(plan.displayPrice || 0)
                const planPromo = applyPromotion(planPrice, settings?.premiumPromotion)
                const isSelected = selectedPlan === planKey
                return (
                  <button
                    key={planKey}
                    type="button"
                    onClick={() => setSelectedPlan(planKey)}
                    className={`rounded-2xl border p-4 text-left transition ${
                      isSelected
                        ? 'border-indigo-500 bg-indigo-50 shadow-sm'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <p className="font-semibold text-slate-800">{plan.label || PLAN_COPY[planKey].title}</p>
                    <p className="mt-1 text-xs text-slate-500">{PLAN_COPY[planKey].detail}</p>
                    {planPromo.hasPromotion ? (
                      <div className="mt-3 text-sm">
                        <p className="text-slate-400 line-through">
                          ${planPromo.originalPrice.toLocaleString('es-MX')} {plan.displayCurrency || 'MXN'}
                        </p>
                        <p className="font-semibold text-indigo-700">
                          ${planPromo.finalPrice.toLocaleString('es-MX')} {plan.displayCurrency || 'MXN'}
                        </p>
                        <p className="text-xs text-amber-700">Primer periodo con promoción.</p>
                      </div>
                    ) : (
                      <p className="mt-3 text-sm font-semibold text-indigo-700">
                        ${planPrice.toLocaleString('es-MX')} {plan.displayCurrency || 'MXN'}
                      </p>
                    )}
                  </button>
                )
              })}
            </div>

            <div className="rounded-xl border border-indigo-100 bg-indigo-50/70 p-4 text-sm leading-relaxed text-slate-600">
              <p>
                El pago se procesa de forma segura con Stripe. En la siguiente pantalla, Stripe puede mostrar el monto en tu moneda local si esta disponible para tu pais. Antes de confirmar, siempre veras el precio final.
              </p>
              {promoPrice.hasPromotion && (
                <p className="mt-2 text-amber-700">
                  La promoción aplica al primer periodo. Después, la renovación continúa al precio normal del plan elegido.
                </p>
              )}
            </div>
          </div>
        )}

        <div className="bg-indigo-50 rounded-xl p-4 mb-6">
          <p className="text-sm text-indigo-600 font-medium">Precio</p>
          {!priceReady ? (
            <p className="text-2xl font-bold text-slate-800">Cargando precio...</p>
          ) : promoPrice.hasPromotion ? (
            <>
              <p className="text-sm text-slate-500 line-through">Precio normal: {displayPrice}</p>
              <p className="text-3xl font-bold text-slate-800">Primer periodo: {payPrice}</p>
              <p className="mt-1 text-sm text-amber-700">
                {promoPrice.label || 'Promocion activa'} - {promoPrice.percent}%
              </p>
            </>
          ) : (
            <p className="text-3xl font-bold text-slate-800">{displayPrice}</p>
          )}
          {type !== 'premium' && priceReady && (
            selectedProvider === 'stripe' ? (
              <p className="text-sm text-slate-500">
                Stripe puede mostrar tu moneda local en la siguiente pantalla.
                {priceUSD ? ` Referencia: $${priceUSD} USD.` : ''}
              </p>
            ) : (
              <p className="text-sm text-slate-500">
                MercadoPago procesa este curso en MXN.
                {priceUSD ? ` Referencia: $${priceUSD} USD.` : ''}
              </p>
            )
          )}
        </div>

        {type !== 'premium' && (
          <div className="mb-6">
            <label className="block text-sm font-medium text-slate-700 mb-2">
              Como quieres pagar?
            </label>
            <div className="space-y-2">
              <label className={`payment-choice flex items-start gap-3 p-4 rounded-xl cursor-pointer ${
                selectedProvider === 'stripe'
                  ? 'payment-choice-selected'
                  : ''
              }`}>
                <input
                  type="radio"
                  name="provider"
                  value="stripe"
                  checked={selectedProvider === 'stripe'}
                  onChange={() => setSelectedProvider('stripe')}
                  className="text-indigo-600 focus:ring-indigo-500"
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-slate-800">Stripe</span>
                    <span className="rounded-full bg-indigo-600 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-white">
                      Recomendado
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-slate-600">Tarjeta de credito o debito.</p>
                  <p className="text-xs text-slate-400">
                    Recomendado dentro y fuera de Mexico. Stripe mostrara el monto final antes de confirmar.
                  </p>
                </div>
              </label>
              <label className={`payment-choice flex items-start gap-3 p-4 rounded-xl cursor-pointer ${
                selectedProvider === 'mercadopago'
                  ? 'payment-choice-selected payment-choice-mercadopago'
                  : ''
              }`}>
                <input
                  type="radio"
                  name="provider"
                  value="mercadopago"
                  checked={selectedProvider === 'mercadopago'}
                  onChange={() => setSelectedProvider('mercadopago')}
                  className="text-indigo-600 focus:ring-indigo-500"
                />
                <div className="min-w-0">
                  <span className="font-medium text-slate-800">MercadoPago</span>
                  <p className="mt-1 text-sm text-slate-600">Efectivo, transferencia, SPEI u opciones locales disponibles.</p>
                  <p className="text-xs text-slate-400">
                    Alternativa para Mexico si prefieres metodos locales en MXN.
                  </p>
                </div>
              </label>
            </div>
          </div>
        )}

        {error && (
          <p className="text-red-500 text-sm text-center bg-red-50 py-2 px-4 rounded-lg mb-4">{error}</p>
        )}

        <button
          onClick={handlePay}
          disabled={payLoading || !priceReady}
          className="w-full bg-indigo-600 text-white py-3 rounded-xl font-semibold hover:bg-indigo-700 transition disabled:opacity-50"
        >
          {payLoading
            ? 'Procesando...'
            : priceReady
              ? type === 'premium'
                ? `Continuar con Stripe - ${payPrice}`
                : `Pagar ${payPrice}`
              : 'Cargando precio...'}
        </button>

        <p className="text-xs text-slate-400 text-center mt-4">
          Pago seguro. Tus datos estan protegidos.
        </p>
      </div>
    </div>
  )
}

export default Checkout
