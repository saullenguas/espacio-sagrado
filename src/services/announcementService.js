import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore'
import { db } from '../firebase/config'

const announcementsRef = collection(db, 'announcements')

const cleanText = (value, max = 500) => String(value || '').trim().slice(0, max)
const cleanUrl = (value) => cleanText(value, 700)

const normalizeAnnouncement = (docSnap) => ({
  id: docSnap.id,
  ...docSnap.data(),
})

const sortAnnouncements = (items) =>
  [...items].sort((a, b) => {
    const priorityDiff = Number(a.priority || 0) - Number(b.priority || 0)
    if (priorityDiff !== 0) return priorityDiff
    return (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0)
  })

const normalizePayload = (data) => {
  const title = cleanText(data.title, 100)
  const summary = cleanText(data.summary, 320)

  if (!title) throw new Error('Escribe el titulo del evento.')
  if (!summary) throw new Error('Escribe una descripcion breve.')

  return {
    eyebrow: cleanText(data.eyebrow, 50) || 'Invitacion evento',
    title,
    summary,
    details: cleanText(data.details, 900),
    imageUrl: cleanUrl(data.imageUrl),
    url: cleanUrl(data.url),
    cta: cleanText(data.cta, 60) || 'Ver informacion',
    active: data.active !== false,
    priority: Number(data.priority || 1),
    eventPage: data.eventPage !== false,
  }
}

export const getActiveAnnouncements = async () => {
  const q = query(
    announcementsRef,
    where('active', '==', true),
    limit(12)
  )
  const snapshot = await getDocs(q)
  return sortAnnouncements(snapshot.docs.map(normalizeAnnouncement))
}

export const getAllAnnouncements = async () => {
  const snapshot = await getDocs(announcementsRef)
  return sortAnnouncements(snapshot.docs.map(normalizeAnnouncement))
}

export const createAnnouncement = async (data) => (
  addDoc(announcementsRef, {
    ...normalizePayload(data),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })
)

export const updateAnnouncement = async (announcementId, data) => {
  await updateDoc(doc(db, 'announcements', announcementId), {
    ...normalizePayload(data),
    updatedAt: serverTimestamp(),
  })
}

export const deleteAnnouncement = async (announcementId) => {
  await deleteDoc(doc(db, 'announcements', announcementId))
}
