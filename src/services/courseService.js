import { db } from "../firebase/config";
import {
  collection,
  getDocs,
  doc,
  getDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
  onSnapshot,
} from "firebase/firestore";

const coursesRef = collection(db, "courses");
const COURSES_CACHE_TTL_MS = 5 * 60 * 1000;

let coursesCache = null;
let coursesCacheAt = 0;
let coursesInFlight = null;

export const getCourses = async ({ force = false } = {}) => {
  const now = Date.now();
  const hasFreshCache = coursesCache && now - coursesCacheAt < COURSES_CACHE_TTL_MS;

  if (!force && hasFreshCache) {
    return coursesCache;
  }

  if (!force && coursesInFlight) {
    return coursesInFlight;
  }

  coursesInFlight = getDocs(coursesRef)
    .then((snapshot) => {
      const courses = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));
      coursesCache = courses;
      coursesCacheAt = Date.now();
      return courses;
    })
    .finally(() => {
      coursesInFlight = null;
    });

  return coursesInFlight;
};

export const prefetchCourses = () => {
  getCourses().catch(() => {
    // El prefetch no debe mostrar errores: la pantalla de cursos manejará el fallo real.
  });
};

export const getCourseById = async (id) => {
  const ref = doc(db, "courses", id);
  const snap = await getDoc(ref);
  if (snap.exists()) {
    return { id: snap.id, ...snap.data() };
  }
  return null;
};

export const createCourse = async (data) => {
  const result = await addDoc(coursesRef, {
    ...data,
    createdAt: serverTimestamp(),
  });
  coursesCache = null;
  coursesCacheAt = 0;
  return result;
};

export const updateCourse = async (courseId, data) => {
  const ref = doc(db, "courses", courseId);
  await updateDoc(ref, { ...data, updatedAt: serverTimestamp() });
  coursesCache = null;
  coursesCacheAt = 0;
};

export const deleteCourse = async (courseId) => {
  const ref = doc(db, "courses", courseId);
  await deleteDoc(ref);
  coursesCache = null;
  coursesCacheAt = 0;
};

export const subscribeToCourses = (callback) => {
  return onSnapshot(coursesRef, (snapshot) => {
    const data = snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    }));
    coursesCache = data;
    coursesCacheAt = Date.now();
    callback(data);
  });
};
