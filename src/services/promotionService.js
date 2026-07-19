const toMillis = (value) => {
  if (!value) return null
  if (typeof value.toMillis === 'function') return value.toMillis()
  if (typeof value.toDate === 'function') return value.toDate().getTime()
  const ms = new Date(value).getTime()
  return Number.isFinite(ms) ? ms : null
}

const formatInputDate = (value) => {
  const ms = toMillis(value)
  if (!ms) return ''
  const date = new Date(ms)
  const offset = date.getTimezoneOffset()
  const local = new Date(date.getTime() - offset * 60 * 1000)
  return local.toISOString().slice(0, 16)
}

export const promotionToForm = (promotion) => ({
  label: promotion?.label || '',
  percent: promotion?.percent || '',
  startsAt: formatInputDate(promotion?.startsAt),
  endsAt: formatInputDate(promotion?.endsAt),
})

export const promotionFromForm = (form) => {
  const percent = Number(form.percent)
  if (!Number.isFinite(percent) || percent <= 0 || percent >= 100) return null
  if (!form.startsAt || !form.endsAt) return null

  const startsAt = new Date(form.startsAt)
  const endsAt = new Date(form.endsAt)
  if (!Number.isFinite(startsAt.getTime()) || !Number.isFinite(endsAt.getTime())) return null
  if (startsAt >= endsAt) return null

  return {
    label: form.label.trim(),
    percent,
    startsAt,
    endsAt,
  }
}

export const getActivePromotion = (promotion, now = Date.now()) => {
  if (!promotion || typeof promotion !== 'object') return null
  const percent = Number(promotion.percent)
  const startsAt = toMillis(promotion.startsAt)
  const endsAt = toMillis(promotion.endsAt)

  if (!Number.isFinite(percent) || percent <= 0 || percent >= 100) return null
  if (!startsAt || !endsAt || startsAt >= endsAt) return null
  if (now < startsAt || now > endsAt) return null

  return {
    label: typeof promotion.label === 'string' ? promotion.label.trim() : '',
    percent,
    startsAt,
    endsAt,
  }
}

export const applyPromotion = (price, promotion) => {
  const originalPrice = Number(price)
  const activePromotion = getActivePromotion(promotion)

  if (!Number.isFinite(originalPrice) || originalPrice <= 0 || !activePromotion) {
    return {
      hasPromotion: false,
      originalPrice: originalPrice || 0,
      finalPrice: originalPrice || 0,
      percent: 0,
      label: '',
    }
  }

  return {
    hasPromotion: true,
    originalPrice,
    finalPrice: Math.max(1, Math.round(originalPrice * (100 - activePromotion.percent) / 100)),
    percent: activePromotion.percent,
    label: activePromotion.label,
  }
}
