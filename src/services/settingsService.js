import { db } from '../firebase/config'
import { doc, getDoc, setDoc } from 'firebase/firestore'

const SETTINGS_ID = 'global'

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

let settingsCache = null
let settingsCacheTime = null
const CACHE_TTL = 5 * 60 * 1000

export const getSettings = async () => {
  const now = Date.now()
  if (settingsCache && settingsCacheTime && (now - settingsCacheTime) < CACHE_TTL) {
    return settingsCache
  }
  try {
    const docRef = doc(db, 'settings', SETTINGS_ID)
    const docSnap = await getDoc(docRef)
    if (docSnap.exists()) {
      const data = docSnap.data()
      settingsCache = {
        ...defaultSettings,
        ...data,
        premiumPlans: {
          ...defaultSettings.premiumPlans,
          ...(data.premiumPlans || {}),
        },
      }
      settingsCacheTime = now
      return settingsCache
    }
    await setDoc(docRef, defaultSettings)
    settingsCache = defaultSettings
    settingsCacheTime = now
    return defaultSettings
  } catch (error) {
    console.error('Error al obtener settings:', error)
    return settingsCache || defaultSettings
  }
}

export const updateSettings = async (data) => {
  settingsCache = null
  settingsCacheTime = null
  try {
    const docRef = doc(db, 'settings', SETTINGS_ID)
    await setDoc(docRef, data, { merge: true })
    return true
  } catch (error) {
    console.error('Error al actualizar settings:', error)
    throw error
  }
}
