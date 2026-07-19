import { useEffect, useState } from 'react'
import { updateSettings } from '../services/settingsService'
import { useSettings } from '../context/SettingsContext'
import { useToast } from '../hooks/useToast'
import Toast from '../components/Toast'
import { promotionFromForm, promotionToForm } from '../services/promotionService'
import { validateStripePrice } from '../services/adminService'

const PLAN_ORDER = ['monthly', '6m', '1y']

const PLAN_HELP = {
  monthly: 'Renovacion mensual',
  '6m': 'Renovacion cada 6 meses',
  '1y': 'Renovacion anual',
}

function AdminSettings() {
  const { settings: contextSettings, refreshSettings } = useSettings()
  const [settings, setSettings] = useState(contextSettings)
  const [premiumPromotionForm, setPremiumPromotionForm] = useState(
    promotionToForm(contextSettings.premiumPromotion)
  )
  const [validatingPlan, setValidatingPlan] = useState('')
  const [saving, setSaving] = useState(false)
  const { toast, showToast, clearToast } = useToast()

  useEffect(() => {
    if (saving) return
    setSettings(contextSettings)
    setPremiumPromotionForm(promotionToForm(contextSettings.premiumPromotion))
  }, [contextSettings, saving])

  const handleSave = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      await updateSettings({
        ...settings,
        premiumPromotion: promotionFromForm(premiumPromotionForm),
      })
      await refreshSettings()
      showToast('Configuracion guardada', 'success')
    } catch {
      showToast('Error al guardar', 'error')
    } finally {
      setSaving(false)
    }
  }

  const updatePremiumPlan = (planKey, field, value) => {
    setSettings({
      ...settings,
      premiumPlans: {
        ...(settings.premiumPlans || {}),
        [planKey]: {
          ...(settings.premiumPlans?.[planKey] || {}),
          [field]: value,
        },
      },
    })
  }

  const handleValidatePlan = async (planKey) => {
    const priceId = settings.premiumPlans?.[planKey]?.stripePriceId || ''
    setValidatingPlan(planKey)
    try {
      const validated = await validateStripePrice({ priceId, planKey })
      setSettings((current) => ({
        ...current,
        premiumPlans: {
          ...(current.premiumPlans || {}),
          [planKey]: {
            ...(current.premiumPlans?.[planKey] || {}),
            stripePriceId: validated.priceId,
            displayPrice: validated.displayPrice,
            displayCurrency: validated.displayCurrency,
            interval: validated.interval,
            intervalCount: validated.intervalCount,
            active: true,
            validatedAt: new Date(),
          },
        },
      }))
      showToast(validated.message || 'Precio validado', 'success')
    } catch (error) {
      const message = error?.message || 'No se pudo validar el precio'
      showToast(message, 'error')
    } finally {
      setValidatingPlan('')
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-indigo-50 via-white to-purple-50 p-6">
      <div className="max-w-2xl mx-auto">
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8">
          <h1 className="text-2xl font-bold text-slate-800">Configuracion de la Escuela</h1>
          <p className="text-slate-500 mt-2 mb-6">
            Personaliza el nombre, el logo, la frase principal y la promoción de acceso total.
          </p>

          <Toast message={toast.message} type={toast.type} onClose={clearToast} />

          <form onSubmit={handleSave} className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Nombre de la escuela
              </label>
              <input
                type="text"
                value={settings.schoolName}
                onChange={(e) => setSettings({ ...settings, schoolName: e.target.value })}
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                placeholder="Ej: Arcturus Melquizedec"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                URL del logo
              </label>
              <input
                type="url"
                value={settings.logoUrl}
                onChange={(e) => setSettings({ ...settings, logoUrl: e.target.value })}
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                placeholder="https://ejemplo.com/logo.png"
              />
              {settings.logoUrl && (
                <div className="mt-2 flex items-center gap-3">
                  <img
                    src={settings.logoUrl}
                    alt="vista previa"
                    className="h-12 w-12 object-contain rounded-lg border border-slate-200"
                    onError={(e) => { e.target.style.display = 'none' }}
                  />
                  <span className="text-xs text-slate-400">Vista previa</span>
                </div>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Frase principal
              </label>
              <textarea
                value={settings.heroPhrase}
                onChange={(e) => setSettings({ ...settings, heroPhrase: e.target.value })}
                rows={3}
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                placeholder="Un espacio para recordar quien eres"
              />
            </div>

            <div className="rounded-2xl border border-amber-100 bg-amber-50/50 p-4 space-y-4">
              <div>
                <h2 className="text-lg font-semibold text-slate-800">Promocion de acceso total</h2>
                <p className="text-xs text-slate-500">Opcional. Si falta porcentaje o fechas, no se guardará promoción.</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Texto visible
                </label>
                <input
                  type="text"
                  placeholder="Promocion de acceso total"
                  value={premiumPromotionForm.label}
                  onChange={(e) => setPremiumPromotionForm({ ...premiumPromotionForm, label: e.target.value })}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Descuento %
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="99"
                    step="1"
                    placeholder="20"
                    value={premiumPromotionForm.percent}
                    onChange={(e) => setPremiumPromotionForm({ ...premiumPromotionForm, percent: e.target.value })}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Inicia
                  </label>
                  <input
                    type="datetime-local"
                    value={premiumPromotionForm.startsAt}
                    onChange={(e) => setPremiumPromotionForm({ ...premiumPromotionForm, startsAt: e.target.value })}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Termina
                  </label>
                  <input
                    type="datetime-local"
                    value={premiumPromotionForm.endsAt}
                    onChange={(e) => setPremiumPromotionForm({ ...premiumPromotionForm, endsAt: e.target.value })}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-indigo-100 bg-indigo-50/40 p-4 space-y-4">
              <div>
                <h2 className="text-lg font-semibold text-slate-800">Planes de acceso total</h2>
                <p className="text-xs text-slate-500">
                  Preparación para suscripciones Stripe en modo prueba. Los Price ID se validarán con Stripe antes de activar renovaciones.
                </p>
              </div>

              <div className="space-y-4">
                {PLAN_ORDER.map((planKey) => {
                  const plan = settings.premiumPlans?.[planKey] || {}
                  return (
                    <div key={planKey} className="rounded-xl border border-white bg-white/80 p-4">
                      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <p className="font-semibold text-slate-800">{plan.label}</p>
                          <p className="text-xs text-slate-500">{PLAN_HELP[planKey]}</p>
                        </div>
                        <p className="text-sm font-semibold text-indigo-700">
                          ${Number(plan.displayPrice || 0).toLocaleString('es-MX')} {plan.displayCurrency || 'MXN'}
                        </p>
                      </div>

                      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-[1fr_120px_100px]">
                        <div>
                          <label className="block text-xs font-medium text-slate-600 mb-1">
                            Stripe Price ID
                          </label>
                          <input
                            type="text"
                            placeholder="price_..."
                            value={plan.stripePriceId || ''}
                            onChange={(e) => updatePremiumPlan(planKey, 'stripePriceId', e.target.value.trim())}
                            className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-600 mb-1">
                            Precio visible
                          </label>
                          <input
                            type="number"
                            min="0"
                            step="1"
                            value={plan.displayPrice || ''}
                            onChange={(e) => updatePremiumPlan(planKey, 'displayPrice', Number(e.target.value) || 0)}
                            className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-600 mb-1">
                            Moneda
                          </label>
                          <input
                            type="text"
                            value={plan.displayCurrency || 'MXN'}
                            onChange={(e) => updatePremiumPlan(planKey, 'displayCurrency', e.target.value.trim().toUpperCase())}
                            className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none text-sm"
                          />
                        </div>
                      </div>
                      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                        <p className="text-xs text-slate-400">
                          {plan.validatedAt ? 'Validado con Stripe' : 'Pendiente de validar con Stripe'}
                        </p>
                        <button
                          type="button"
                          onClick={() => handleValidatePlan(planKey)}
                          disabled={validatingPlan === planKey || !plan.stripePriceId}
                          className="rounded-lg border border-indigo-200 bg-white px-4 py-2 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {validatingPlan === planKey ? 'Validando...' : 'Validar precio'}
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="bg-indigo-600 text-white px-6 py-2 rounded-lg hover:bg-indigo-700 transition disabled:opacity-50 font-medium"
            >
              {saving ? 'Guardando...' : 'Guardar configuracion'}
            </button>
          </form>

          <div className="mt-6 text-xs text-slate-400 border-t border-slate-100 pt-4">
            <p>Los cambios se verán reflejados en toda la plataforma después de guardar.</p>
          </div>
        </div>
      </div>
    </div>
  )
}

export default AdminSettings
