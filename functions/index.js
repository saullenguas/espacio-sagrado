const admin = require('firebase-admin')
admin.initializeApp()

// Auth
const auth = require('./auth')
exports.assignStudentRole = auth.assignStudentRole
exports.setAdminRole = auth.setAdminRole

// Payments
const payments = require('./payments')
exports.createCheckoutSession = payments.createCheckoutSession
exports.verifyAndGrantAccess = payments.verifyAndGrantAccess
exports.createBillingPortalSession = payments.createBillingPortalSession
exports.validatePromoCode = payments.validatePromoCode

// Admin
const adminFns = require('./admin')
exports.enrollStudentManually = adminFns.enrollStudentManually
exports.revokeStudentAccess = adminFns.revokeStudentAccess
exports.updateStudentProfile = adminFns.updateStudentProfile
exports.cancelStudentSubscription = adminFns.cancelStudentSubscription
exports.sendEventConfirmationEmail = adminFns.sendEventConfirmationEmail
exports.deleteUserAccount = adminFns.deleteUserAccount
exports.sendCommunityEmail = adminFns.sendCommunityEmail
exports.validateStripePrice = adminFns.validateStripePrice

// Webhooks
const webhooks = require('./webhooks')
exports.stripeWebhook = webhooks.stripeWebhook
exports.mercadopagoWebhook = webhooks.mercadopagoWebhook

// Schedulers
const schedulers = require('./schedulers')
exports.cleanProcessedPayments = schedulers.cleanProcessedPayments
exports.revokeExpiredPremium = schedulers.revokeExpiredPremium
exports.remindPendingPayments = schedulers.remindPendingPayments
