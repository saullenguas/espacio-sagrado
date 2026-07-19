import {
  addDoc,
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore'
import { db } from '../firebase/config'

const reflectionsRef = collection(db, 'lessonReflections')

const cleanText = (value) => String(value || '').trim().slice(0, 1200)

export const createLessonReflection = async ({
  courseId,
  moduleId,
  lessonId,
  user,
  text,
}) => {
  const reflectionText = cleanText(text)
  if (!reflectionText) {
    throw new Error('Escribe tu reflexión antes de enviarla.')
  }

  return addDoc(reflectionsRef, {
    courseId,
    moduleId,
    lessonId,
    userId: user.uid,
    userName: user.name || user.email?.split('@')[0] || 'Alumno',
    userEmail: user.email || '',
    text: reflectionText,
    status: 'pending',
    showOnCourse: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })
}

export const getApprovedCourseReflections = async (courseId) => {
  const q = query(
    reflectionsRef,
    where('courseId', '==', courseId),
    where('status', '==', 'approved'),
    where('showOnCourse', '==', true),
    limit(24)
  )
  const snapshot = await getDocs(q)
  return snapshot.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0))
}

export const getFeaturedReflections = async () => {
  const q = query(
    reflectionsRef,
    where('status', '==', 'approved'),
    where('showOnCourse', '==', true),
    limit(24)
  )
  const snapshot = await getDocs(q)
  return snapshot.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0))
}

export const getAllLessonReflections = async () => {
  const q = query(reflectionsRef, orderBy('createdAt', 'desc'), limit(80))
  const snapshot = await getDocs(q)
  return snapshot.docs.map((d) => ({ id: d.id, ...d.data() }))
}

export const updateLessonReflectionModeration = async (reflectionId, data) => {
  const status = data.status === 'approved' ? 'approved' : 'pending'
  await updateDoc(doc(db, 'lessonReflections', reflectionId), {
    status,
    showOnCourse: status === 'approved' && Boolean(data.showOnCourse),
    updatedAt: serverTimestamp(),
  })
}
