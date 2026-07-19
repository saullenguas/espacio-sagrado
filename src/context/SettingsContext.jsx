import { createContext, useContext, useEffect, useState } from 'react'
import { getSettings } from '../services/settingsService'

const defaultSettings = {
  schoolName: 'Arcturus Melquizedec',
  heroPhrase: 'Un espacio para recordar quien eres',
  logoUrl: '',
  premiumPromotion: null,
  premiumPlans: {
    monthly: {
      label: 'Mensual',
      stripePriceId: '',
      displayPrice: 999,
      displayCurrency: 'MXN',
      interval: 'month',
      intervalCount: 1,
      active: true,
    },
    '6m': {
      label: 'Semestral',
      stripePriceId: '',
      displayPrice: 5555,
      displayCurrency: 'MXN',
      interval: 'month',
      intervalCount: 6,
      active: true,
    },
    '1y': {
      label: 'Anual',
      stripePriceId: '',
      displayPrice: 11000,
      displayCurrency: 'MXN',
      interval: 'year',
      intervalCount: 1,
      active: true,
    },
  },
}

const SettingsContext = createContext(defaultSettings)

export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(defaultSettings)

  useEffect(() => {
    getSettings().then(setSettings).catch(() => {})
  }, [])

  const refreshSettings = async () => {
    const data = await getSettings()
    setSettings(data)
  }

  return (
    <SettingsContext.Provider value={{ settings, refreshSettings }}>
      {children}
    </SettingsContext.Provider>
  )
}

export const useSettings = () => useContext(SettingsContext)
