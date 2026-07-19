const toMillis = (value) => {
  if (!value) return null
  if (typeof value.toMillis === 'function') return value.toMillis()
  if (typeof value.toDate === 'function') return value.toDate().getTime()
  const ms = new Date(value).getTime()
  return Number.isFinite(ms) ? ms : null
}

const getActivePromotion = (promotion, now = Date.now()) => {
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

const applyPromotionToAmount = (amount, promotion, now = Date.now()) => {
  const numericAmount = Number(amount)
  const activePromotion = getActivePromotion(promotion, now)

  if (!Number.isFinite(numericAmount) || numericAmount <= 0 || !activePromotion) {
    return {
      originalAmount: numericAmount,
      finalAmount: numericAmount,
      promotion: null,
    }
  }

  const finalAmount = Math.max(1, Math.round(numericAmount * (100 - activePromotion.percent) / 100))
  return {
    originalAmount: numericAmount,
    finalAmount,
    promotion: activePromotion,
  }
}

module.exports = {
  getActivePromotion,
  applyPromotionToAmount,
}
