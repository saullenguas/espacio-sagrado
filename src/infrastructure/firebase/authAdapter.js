import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  sendPasswordResetEmail,
  GoogleAuthProvider,
  signInWithPopup,
  updateProfile,
} from 'firebase/auth'
import { auth } from '../../firebase/config'
import { db } from '../../firebase/config'
import { doc, setDoc } from 'firebase/firestore'
import { createUserModel } from '../../domain/userModel'

export const authAdapter = {
  loginWithGoogle: async () => {
    const provider = new GoogleAuthProvider()
    provider.setCustomParameters({ prompt: 'select_account' })

    const cred = await signInWithPopup(auth, provider)
    await cred.user.getIdToken(true)
    const tokenResult = await cred.user.getIdTokenResult()

    return createUserModel({
      uid: cred.user.uid,
      email: cred.user.email,
      name: cred.user.displayName,
      role: tokenResult.claims.role || 'student',
    })
  },

  register: async (email, password, profile = {}) => {
    const name = typeof profile.name === 'string' ? profile.name.trim() : ''
    const phone = typeof profile.phone === 'string' ? profile.phone.trim() : ''
    const cred = await createUserWithEmailAndPassword(auth, email, password)

    if (name) {
      await updateProfile(cred.user, { displayName: name })
    }

    await setDoc(doc(db, 'users', cred.user.uid), {
      email: cred.user.email,
      name,
      phone,
      profileCompleted: Boolean(name && phone),
      profileCompletedAt: name && phone ? new Date() : null,
      role: 'student',
      accessType: 'limited',
      enrolledCourses: [],
      premiumExpiry: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    }, { merge: true })

    return createUserModel({
      uid: cred.user.uid,
      email: cred.user.email,
      name,
      phone,
      role: 'student',
      accessType: 'limited',
    })
  },

  login: async (email, password) => {
    const cred = await signInWithEmailAndPassword(auth, email, password)
    await cred.user.getIdToken(true)
    const tokenResult = await cred.user.getIdTokenResult()
    return createUserModel({
      uid: cred.user.uid,
      email: cred.user.email,
      name: cred.user.displayName,
      role: tokenResult.claims.role || 'student',
    })
  },

  logout: () => signOut(auth),

  onAuthStateChanged: (callback) => {
    return onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        const tokenResult = await firebaseUser.getIdTokenResult()
        callback(createUserModel({
          uid: firebaseUser.uid,
          email: firebaseUser.email,
          name: firebaseUser.displayName,
          role: tokenResult.claims.role || 'student',
        }))
      } else {
        callback(null)
      }
    })
  },

  getCurrentUser: () => {
    const user = auth.currentUser
    if (!user) return null
    return createUserModel({ uid: user.uid, email: user.email, name: user.displayName })
  },

  resetPassword: async (email) => {
    return sendPasswordResetEmail(auth, email)
  },

  refreshToken: async () => {
    const user = auth.currentUser
    if (user) await user.getIdToken(true)
  },
}
