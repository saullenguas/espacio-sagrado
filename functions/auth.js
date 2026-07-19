const { onDocumentCreated } = require('firebase-functions/v2/firestore')
const { onCall, HttpsError } = require('firebase-functions/v2/https')
const admin = require('firebase-admin')
const { RESEND_API_KEY, EMAIL_TEST_MODE, verifyAdmin, sendEmail } = require('./helpers')
const { welcomeEmail, adminWelcomeEmail } = require('./emails')

const db = admin.firestore()

exports.assignStudentRole = onDocumentCreated(
  { document: 'users/{uid}', secrets: [RESEND_API_KEY, EMAIL_TEST_MODE] },
  async (event) => {
    const uid = event.params.uid
    const data = event.data && event.data.data()
    if (!data) return

    if (data.role === 'student') {
      try {
        await admin.auth().setCustomUserClaims(uid, { role: 'student' })
        console.log('Claim student asignado a uid: ' + uid)
      } catch (e) {
        console.warn('No se pudo asignar claim a ' + uid + ': ' + e.message)
      }

      // Solo enviar si no se ha enviado antes
      if (data.email && !data.notifications?.welcomeEmailSent) {
        await sendEmail(RESEND_API_KEY.value(), EMAIL_TEST_MODE.value(), {
          to: data.email,
          subject: 'Bienvenido a Arcturus Melquizedec 🌿',
          html: welcomeEmail(),
        })
        await db.doc('users/' + uid).update({
          'notifications.welcomeEmailSent': true,
        })
      }
    }
  }
)

exports.setAdminRole = onCall(
  { secrets: [RESEND_API_KEY, EMAIL_TEST_MODE] },
  async (request) => {
    await verifyAdmin(request)

    const { email } = request.data
    if (!email) throw new HttpsError('invalid-argument', 'El email es requerido')

    let authUser
    let isNewUser = false
    try {
      authUser = await admin.auth().getUserByEmail(email)
    } catch {
      authUser = await admin.auth().createUser({ email })
      isNewUser = true
      await db.doc('users/' + authUser.uid).set({
        email,
        name: '',
        role: 'admin',
        accessType: 'all',
        enrolledCourses: [],
        premiumExpiry: null,
        notifications: { welcomeEmailSent: true },
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      })
    }

    await admin.auth().setCustomUserClaims(authUser.uid, { role: 'admin' })
    await db.doc('users/' + authUser.uid).set({ role: 'admin', accessType: 'all' }, { merge: true })

    let passwordLink = null
    try {
      passwordLink = await admin.auth().generatePasswordResetLink(email)
    } catch (e) {
      console.warn('No se pudo generar link para ' + email + ': ' + e.message)
    }

    if (passwordLink) {
      await sendEmail(RESEND_API_KEY.value(), EMAIL_TEST_MODE.value(), {
        to: email,
        subject: 'Eres administrador de Arcturus Melquizedec 👑',
        html: adminWelcomeEmail(passwordLink, isNewUser),
      })
    }

    console.log('Rol admin asignado a ' + email)
    return { success: true, email, uid: authUser.uid }
  }
)
