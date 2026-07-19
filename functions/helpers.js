const { defineSecret } = require('firebase-functions/params')

const RESEND_API_KEY = defineSecret('RESEND_API_KEY')
const STRIPE_SECRET_KEY = defineSecret('STRIPE_SECRET_KEY')
const STRIPE_WEBHOOK_SECRET = defineSecret('STRIPE_WEBHOOK_SECRET')
const MERCADOPAGO_ACCESS_TOKEN = defineSecret('MERCADOPAGO_ACCESS_TOKEN')
const MERCADOPAGO_WEBHOOK_SECRET = defineSecret('MERCADOPAGO_WEBHOOK_SECRET')
const EMAIL_TEST_MODE = defineSecret('EMAIL_TEST_MODE')

const verifyAdmin = async (request) => {
  const { HttpsError } = require('firebase-functions/v2/https')
  if (!request.auth) throw new HttpsError('unauthenticated', 'Debes iniciar sesión')
  if (request.auth.token.role !== 'admin') throw new HttpsError('permission-denied', 'Solo administradores')
}

const calcPremiumExpiry = (duration) => {
  const date = new Date()
  if (duration === 'monthly' || duration === '1m') date.setMonth(date.getMonth() + 1)
  else if (duration === '6m') date.setMonth(date.getMonth() + 6)
  else if (duration === '1y') date.setFullYear(date.getFullYear() + 1)
  else throw new Error('Duracion premium no valida')
  return date
}

const sendEmail = async (apiKey, testModeValue, { to, subject, html }) => {
  const { Resend } = require('resend')
  const resend = new Resend(apiKey)
  const TEST_MODE = testModeValue === 'true'
  const recipient = TEST_MODE ? 'tierraevolucion@gmail.com' : to
  try {
    await resend.emails.send({
      from: 'Arcturus Melquizedec <hola@alianzacristalina.com>',
      to: recipient,
      subject,
      html,
    })
    console.log('Correo enviado a ' + recipient)
  } catch (e) {
    console.error('Error Resend:', e.message)
  }
}

module.exports = {
  RESEND_API_KEY,
  STRIPE_SECRET_KEY,
  STRIPE_WEBHOOK_SECRET,
  MERCADOPAGO_ACCESS_TOKEN,
  MERCADOPAGO_WEBHOOK_SECRET,
  EMAIL_TEST_MODE,
  verifyAdmin,
  calcPremiumExpiry,
  sendEmail,
}
