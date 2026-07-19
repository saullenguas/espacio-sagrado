import {
  addDoc,
  collection,
  getDocs,
  limit,
  query,
  serverTimestamp,
  where,
} from 'firebase/firestore'
import { db } from '../firebase/config'

const registrationsRef = collection(db, 'eventRegistrations')

const cleanText = (value, max = 200) => String(value || '').trim().slice(0, max)
const cleanEmail = (value) => cleanText(value, 180).toLowerCase()
const cleanPhone = (value) => cleanText(value, 40)

export const createEventRegistration = async (eventId, data, currentUser) => {
  const name = cleanText(data.name, 100)
  const email = cleanEmail(data.email || currentUser?.email)
  const phone = cleanPhone(data.phone || currentUser?.phone)
  const country = cleanText(data.country, 80)

  if (!eventId) throw new Error('No encontramos el evento.')
  if (!name) throw new Error('Escribe tu nombre.')
  if (!email || !email.includes('@')) throw new Error('Escribe un correo valido.')

  if (currentUser?.uid) {
    const existingQuery = query(
      registrationsRef,
      where('eventId', '==', eventId),
      where('userId', '==', currentUser.uid),
      limit(1)
    )
    const existing = await getDocs(existingQuery)
    if (!existing.empty) {
      return { alreadyRegistered: true, id: existing.docs[0].id }
    }
  }

  const registration = await addDoc(registrationsRef, {
    eventId,
    userId: currentUser?.uid || null,
    name,
    email,
    phone,
    country,
    source: 'event_page',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })

  return { alreadyRegistered: false, id: registration.id }
}

export const getEventRegistrationCounts = async () => {
  const snapshot = await getDocs(registrationsRef)
  return snapshot.docs.reduce((counts, docSnap) => {
    const eventId = docSnap.data().eventId
    if (!eventId) return counts
    counts[eventId] = (counts[eventId] || 0) + 1
    return counts
  }, {})
}
