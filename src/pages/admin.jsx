import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { db } from '../firebase/config'
import { collection, getDocs, limit, orderBy, query } from 'firebase/firestore'
import { getAuth } from 'firebase/auth'
import { useAuth } from '../hooks/useAuth'
import { getAllCoursesWithModules, deleteModule, deleteLesson } from '../services/moduleService'
import { deleteCourse } from '../services/courseService'
import {
  enrollStudentManually,
  revokeStudentAccess,
  deleteStudentAccount,
  updateStudentProfile,
  cancelStudentSubscription,
} from '../services/adminService'
import {
  getAllLessonReflections,
  updateLessonReflectionModeration,
} from '../services/reflectionService'
import {
  createAnnouncement,
  deleteAnnouncement,
  getAllAnnouncements,
  updateAnnouncement,
} from '../services/announcementService'
import { getEventRegistrationCounts } from '../services/eventRegistrationService'
import { getFunctions, httpsCallable } from 'firebase/functions'

const IS_DEV = import.meta.env.DEV === true
const PAYMENT_MODE = (IS_DEV && import.meta.env.VITE_PAYMENT_MODE === 'simulation')
  ? 'simulation'
  : 'production'

const MESSAGE_TEMPLATES = [
  {
    id: 'general',
    title: 'Mensaje general',
    description: 'Avisos, novedades o comunicacion libre para la comunidad.',
    defaultButton: 'Entrar al espacio',
    defaultSubject: 'Mensaje para la comunidad',
    defaultBody: 'Querida comunidad,\n\nTe compartimos este mensaje desde el espacio para acompañarte en tu camino.\n\nCon amor,\nArcturus Melquizedec',
  },
  {
    id: 'course_invitation',
    title: 'Invitacion a curso',
    description: 'Usa imagen, título y botón del curso de forma automática.',
    defaultButton: 'Ver curso',
    defaultSubject: 'Una nueva puerta de aprendizaje esta disponible',
    defaultBody: 'Querida comunidad,\n\nTe invitamos a sentir este curso y reconocer si resuena con tu camino de consciencia.\n\nPuedes entrar a conocerlo con calma y elegir desde tu propio ritmo.',
  },
  {
    id: 'session_invitation',
    title: 'Invitación a sesión',
    description: 'Fecha, hora, modalidad y enlace para un encuentro en vivo.',
    defaultButton: 'Unirme a la sesión',
    defaultSubject: 'Invitación a una sesión especial',
    defaultBody: 'Querida comunidad,\n\nTe invitamos a este encuentro para compartir presencia, claridad y apertura interior.\n\nSera un espacio cuidado para recibir, integrar y caminar juntos.',
  },
  {
    id: 'activity_invitation',
    title: 'Invitacion a actividad',
    description: 'Practicas, circulos, meditaciones o actividades especiales.',
    defaultButton: 'Ver actividad',
    defaultSubject: 'Actividad especial para la comunidad',
    defaultBody: 'Querida comunidad,\n\nHemos preparado una actividad para acompañar tu proceso con suavidad, presencia y consciencia.\n\nSi resuena contigo, será un gusto recibirte.',
  },
  {
    id: 'premium_invitation',
    title: 'Acceso total',
    description: 'Invita a recorrer todos los cursos presentes y futuros.',
    defaultButton: 'Ver acceso total',
    defaultSubject: 'Recorrer el Espacio Sagrado',
    defaultBody: 'Querida comunidad,\n\nEl camino completo esta disponible para quienes sienten abrirse a todos los cursos del espacio.\n\nPuedes elegir tu ritmo y caminar con calma, luz y consciencia.',
  },
  {
    id: 'reminder',
    title: 'Recordatorio',
    description: 'Un aviso breve para una sesión o actividad cercana.',
    defaultButton: 'Ver detalles',
    defaultSubject: 'Recordatorio amoroso',
    defaultBody: 'Querida comunidad,\n\nTe recordamos este encuentro o actividad cercana.\n\nSi lo sientes, te esperamos con el corazon abierto.',
  },
]

const getWhatsAppPhone = (phone) => {
  const digits = String(phone || '').replace(/\D/g, '')
  if (!digits) return ''
  if (digits.length === 10) return `52${digits}`
  return digits
}

const getWhatsAppLink = (phone) => {
  const whatsappPhone = getWhatsAppPhone(phone)
  return whatsappPhone ? `https://wa.me/${whatsappPhone}` : ''
}

function Admin() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const functions = getFunctions(undefined, 'us-central1')

  const [users, setUsers] = useState([])
  const [loadingUsers, setLoadingUsers] = useState(true)
  const [courses, setCourses] = useState([])
  const [loadingCourses, setLoadingCourses] = useState(true)
  const [deleteConfirm, setDeleteConfirm] = useState(null)
  const [deleteError, setDeleteError] = useState(null)

  const [enrollForm, setEnrollForm] = useState({ email: '', type: 'course', courseId: '', duration: '1y' })
  const [enrolling, setEnrolling] = useState(false)
  const [enrollMessage, setEnrollMessage] = useState(null)

  const [newAdminEmail, setNewAdminEmail] = useState('')
  const [addingAdmin, setAddingAdmin] = useState(false)
  const [adminMessage, setAdminMessage] = useState(null)

  const [messageSubject, setMessageSubject] = useState('')
  const [messageBody, setMessageBody] = useState('')
  const [messageTarget, setMessageTarget] = useState('all')
  const [messageTemplate, setMessageTemplate] = useState('general')
  const [messageTemplateCourseId, setMessageTemplateCourseId] = useState('')
  const [messageImageUrl, setMessageImageUrl] = useState('')
  const [messageDate, setMessageDate] = useState('')
  const [messageTime, setMessageTime] = useState('')
  const [messageModality, setMessageModality] = useState('')
  const [messageButtonUrl, setMessageButtonUrl] = useState('')
  const [messageButtonText, setMessageButtonText] = useState('')

  const [messageCourseId, setMessageCourseId] = useState('')
  const [sendingMessage, setSendingMessage] = useState(false)
  const [messageResult, setMessageResult] = useState(null)
  const [showUsers, setShowUsers] = useState(false)
  const [showEnroll, setShowEnroll] = useState(false)
  const [actionLoading, setActionLoading] = useState(null)
  const [editingStudent, setEditingStudent] = useState(null)
  const [studentForm, setStudentForm] = useState({ name: '', phone: '' })
  const [studentSort, setStudentSort] = useState('newest')
  const [reflections, setReflections] = useState([])
  const [loadingReflections, setLoadingReflections] = useState(true)
  const [showReflections, setShowReflections] = useState(false)
  const [emailLogs, setEmailLogs] = useState([])
  const [loadingEmailLogs, setLoadingEmailLogs] = useState(true)
  const [showEmailLogs, setShowEmailLogs] = useState(false)
  const [announcements, setAnnouncements] = useState([])
  const [registrationCounts, setRegistrationCounts] = useState({})
  const [loadingAnnouncements, setLoadingAnnouncements] = useState(true)
  const [showAnnouncements, setShowAnnouncements] = useState(false)
  const [announcementMessage, setAnnouncementMessage] = useState(null)
  const [editingAnnouncementId, setEditingAnnouncementId] = useState(null)
  const [announcementForm, setAnnouncementForm] = useState({
    eyebrow: 'Invitacion evento',
    title: '',
    summary: '',
    details: '',
    imageUrl: '',
    url: '',
    cta: 'Ver informacion',
    active: true,
    priority: 1,
    eventPage: true,
  })

  const selectedTemplate = MESSAGE_TEMPLATES.find(item => item.id === messageTemplate) || MESSAGE_TEMPLATES[0]
  const showImageField = ['general', 'session_invitation', 'activity_invitation', 'premium_invitation', 'reminder'].includes(messageTemplate)
  const showEventFields = ['session_invitation', 'activity_invitation', 'reminder'].includes(messageTemplate)
  const showCustomButtonFields = ['general', 'session_invitation', 'activity_invitation', 'reminder'].includes(messageTemplate)

  const loadUsers = async () => {
    try {
      const snapshot = await getDocs(collection(db, 'users'))
      const data = snapshot.docs.map(d => ({
        rawPremiumExpiry: d.data().premiumExpiry || null,
        uid: d.id,
        email: d.data().email || 'Sin email',
        name: d.data().name || '',
        phone: d.data().phone || '',
        role: d.data().role || 'student',
        accessType: d.data().accessType || 'limited',
        enrolledCourses: d.data().enrolledCourses || [],
        subscription: d.data().subscription || null,
        premiumExpiry: d.data().premiumExpiry?.toDate?.()?.toLocaleDateString('es-MX') || null,
        enrolledManually: d.data().enrolledManually || false,
        createdAtMs: d.data().createdAt?.toDate?.()?.getTime?.() || 0,
        createdAt: d.data().createdAt?.toDate?.()?.toLocaleDateString('es-MX') || 'Desconocido',
      }))
      setUsers(data)
    } catch (error) {
      console.error('Error cargando usuarios:', error)
    } finally {
      setLoadingUsers(false)
    }
  }

  useEffect(() => { loadUsers() }, [])

  const loadReflections = async () => {
    try {
      const data = await getAllLessonReflections()
      setReflections(data)
    } catch (error) {
      console.error('Error cargando reflexiones:', error)
    } finally {
      setLoadingReflections(false)
    }
  }

  useEffect(() => { loadReflections() }, [])

  const loadEmailLogs = async () => {
    try {
      const q = query(
        collection(db, 'communityEmailLogs'),
        orderBy('createdAt', 'desc'),
        limit(12)
      )
      const snapshot = await getDocs(q)
      setEmailLogs(snapshot.docs.map(d => ({ id: d.id, ...d.data() })))
    } catch (error) {
      console.error('Error cargando historial de correos:', error)
    } finally {
      setLoadingEmailLogs(false)
    }
  }

  useEffect(() => { loadEmailLogs() }, [])

  const resetAnnouncementForm = () => {
    setEditingAnnouncementId(null)
    setAnnouncementForm({
      eyebrow: 'Invitacion evento',
      title: '',
      summary: '',
      details: '',
      imageUrl: '',
      url: '',
      cta: 'Ver informacion',
      active: true,
      priority: 1,
      eventPage: true,
    })
  }

  const loadAnnouncements = async () => {
    try {
      const [announcementData, counts] = await Promise.all([
        getAllAnnouncements(),
        getEventRegistrationCounts(),
      ])
      setAnnouncements(announcementData)
      setRegistrationCounts(counts)
    } catch (error) {
      console.error('Error cargando anuncios y eventos:', error)
    } finally {
      setLoadingAnnouncements(false)
    }
  }

  useEffect(() => { loadAnnouncements() }, [])

  const handleAnnouncementSubmit = async (event) => {
    event.preventDefault()
    setAnnouncementMessage(null)
    try {
      if (editingAnnouncementId) {
        await updateAnnouncement(editingAnnouncementId, announcementForm)
        setAnnouncementMessage({ type: 'success', text: 'Evento actualizado correctamente.' })
      } else {
        await createAnnouncement(announcementForm)
        setAnnouncementMessage({ type: 'success', text: 'Evento creado correctamente.' })
      }
      resetAnnouncementForm()
      await loadAnnouncements()
    } catch (error) {
      console.error('Error guardando evento:', error)
      setAnnouncementMessage({ type: 'error', text: error.message || 'No se pudo guardar el evento.' })
    }
  }

  const startEditAnnouncement = (announcement) => {
    setEditingAnnouncementId(announcement.id)
    setAnnouncementForm({
      eyebrow: announcement.eyebrow || 'Invitacion evento',
      title: announcement.title || '',
      summary: announcement.summary || '',
      details: announcement.details || '',
      imageUrl: announcement.imageUrl || '',
      url: announcement.url || '',
      cta: announcement.cta || 'Ver informacion',
      active: announcement.active !== false,
      priority: announcement.priority || 1,
      eventPage: announcement.eventPage !== false,
    })
    setShowAnnouncements(true)
  }

  const handleAnnouncementDelete = async (announcement) => {
    if (!window.confirm(`Eliminar el evento "${announcement.title}"?`)) return
    try {
      await deleteAnnouncement(announcement.id)
      await loadAnnouncements()
      if (editingAnnouncementId === announcement.id) resetAnnouncementForm()
    } catch (error) {
      console.error('Error eliminando evento:', error)
      setAnnouncementMessage({ type: 'error', text: 'No se pudo eliminar el evento.' })
    }
  }

  useEffect(() => {
    const load = async () => {
      try {
        const data = await getAllCoursesWithModules()
        setCourses(data)
      } catch (error) {
        console.error('Error cargando cursos:', error)
      } finally {
        setLoadingCourses(false)
      }
    }
    load()
  }, [])

  const handleDelete = async (type, id, courseId, moduleId) => {
  if (deleteConfirm !== id) { setDeleteConfirm(id); return }
  setDeleteError(null)
  try {
    if (type === 'course') {
      await deleteCourse(id)
      setCourses(prev => prev.filter(c => c.id !== id))
    } else if (type === 'module') {
      await deleteModule(courseId, id)
      setCourses(prev => prev.map(c =>
        c.id === courseId
          ? { ...c, modules: c.modules.filter(m => m.id !== id) }
          : c
      ))
    } else if (type === 'lesson') {
      await deleteLesson(courseId, moduleId, id)
      setCourses(prev => prev.map(c =>
        c.id === courseId
          ? {
              ...c,
              modules: c.modules.map(m =>
                m.id === moduleId
                  ? { ...m, lessons: m.lessons.filter(l => l.id !== id) }
                  : m
              )
            }
          : c
      ))
    }
    setDeleteConfirm(null)
  } catch (error) {
    console.error('Error eliminando:', error)
    setDeleteError('No se pudo eliminar. Intenta de nuevo.')
    setDeleteConfirm(null)
  }
}

  const handleEnrollManually = async (e) => {
    e.preventDefault()
    setEnrolling(true)
    setEnrollMessage(null)
    try {
      const result = await enrollStudentManually({
        email: enrollForm.email,
        type: enrollForm.type,
        courseId: enrollForm.type === 'course' ? enrollForm.courseId : null,
        duration: enrollForm.duration,
      })
      setEnrollMessage({ type: 'success', text: `Listo: ${result.email} dado de alta correctamente.` })
      setEnrollForm({ email: '', type: 'course', courseId: '', duration: '1y' })
      await loadUsers()
    } catch (error) {
      console.error('Error en alta manual:', error)
      setEnrollMessage({ type: 'error', text: error.message || 'Error al dar de alta.' })
    } finally {
      setEnrolling(false)
    }
  }

const handleRevokeAccess = async (uid, email) => {
  if (!window.confirm(`¿Revocar el acceso de ${email}?\n\nSu cuenta permanece activa pero sin acceso a cursos.`)) return
  setActionLoading(uid + '_revoke')
  try {
    await revokeStudentAccess(uid)
    await new Promise(r => setTimeout(r, 1000))
    await loadUsers()
  } catch (error) {
    console.error('Error revocando acceso:', error)
    alert('Error al revocar el acceso.')
  } finally {
    setActionLoading(null)
  }
}

const handleDeleteUser = async (uid, email) => {
  const student = users.find(u => u.uid === uid)

  if (student?.rawPremiumExpiry) {
    const expiry = student.rawPremiumExpiry?.toDate ? student.rawPremiumExpiry.toDate() : new Date(student.rawPremiumExpiry)
    const now = new Date()
    if (expiry > now) {
      const expiryFormatted = expiry.toLocaleDateString('es-MX', {
        year: 'numeric', month: 'long', day: 'numeric'
      })
      alert(`Este alumno tiene acceso activo hasta el ${expiryFormatted}.\n\nPrimero revoca su acceso o usa "Revocar acceso" antes de eliminar.`)
      return
    }
  }

  if (!window.confirm(
    `⚠️ ¿Eliminar la cuenta de ${email} permanentemente?\n\nSe borrará de Auth y Firestore.\nEsta acción no se puede deshacer.`
  )) return

  setActionLoading(uid + '_delete')
  try {
    const auth = getAuth()
    const token = await auth.currentUser.getIdToken()
    await deleteStudentAccount(uid, token)
    setUsers(prev => prev.filter(u => u.uid !== uid))
  } catch (error) {
    console.error('Error eliminando usuario:', error)
    alert('Error al eliminar la cuenta: ' + error.message)
  } finally {
    setActionLoading(null)
  }
}

  const handleAddAdmin = async (e) => {
    e.preventDefault()
    setAddingAdmin(true)
    setAdminMessage(null)
    try {
      const fn = httpsCallable(functions, 'setAdminRole')
      await fn({ email: newAdminEmail })
      setAdminMessage({ type: 'success', text: `Listo: ${newAdminEmail} ahora es administrador.` })
      setNewAdminEmail('')
      await loadUsers()
    } catch (error) {
      console.error('Error agregando admin:', error)
      setAdminMessage({ type: 'error', text: error.message || 'Error al agregar administrador.' })
    } finally {
      setAddingAdmin(false)
    }
  }

  const handleCancelSubscription = async (student) => {
    const message = [
      `¿Cancelar renovación de ${student.email}?`,
      '',
      'Esto no quita el acceso hoy.',
      'El alumno conserva lo ya pagado hasta el final del periodo.',
    ].join('\n')

    if (!window.confirm(message)) return

    setActionLoading(student.uid + '_cancel_subscription')
    try {
      await cancelStudentSubscription(student.uid)
      await loadUsers()
    } catch (error) {
      console.error('Error cancelando renovación:', error)
      alert(error.message || 'No se pudo cancelar la renovación.')
    } finally {
      setActionLoading(null)
    }
  }

  const startEditStudent = (student) => {
    setEditingStudent(student.uid)
    setStudentForm({
      name: student.name || '',
      phone: student.phone || '',
    })
  }

  const handleUpdateStudentProfile = async (student) => {
    const name = studentForm.name.trim()
    const phone = studentForm.phone.trim()
    if (!name) {
      alert('El nombre es requerido.')
      return
    }
    if (phone && !/^[0-9+\s()-]{7,20}$/.test(phone)) {
      alert('El teléfono no tiene un formato válido.')
      return
    }

    setActionLoading(student.uid + '_profile')
    try {
      await updateStudentProfile({ uid: student.uid, name, phone })
      setUsers(prev => prev.map(u =>
        u.uid === student.uid ? { ...u, name, phone } : u
      ))
      setEditingStudent(null)
    } catch (error) {
      console.error('Error actualizando alumno:', error)
      alert(error.message || 'No se pudieron guardar los datos.')
    } finally {
      setActionLoading(null)
    }
  }

  const handleModerateReflection = async (reflection, showOnCourse) => {
    setActionLoading(reflection.id + '_reflection')
    try {
      await updateLessonReflectionModeration(reflection.id, {
        status: showOnCourse ? 'approved' : 'pending',
        showOnCourse,
      })
      setReflections(prev => prev.map(item =>
        item.id === reflection.id
          ? { ...item, status: showOnCourse ? 'approved' : 'pending', showOnCourse }
          : item
      ))
    } catch (error) {
      console.error('Error moderando reflexión:', error)
      alert('No se pudo actualizar la reflexión.')
    } finally {
      setActionLoading(null)
    }
  }

  const selectedMessageCourse = courses.find(c => c.id === messageTemplateCourseId)
  const previewImageUrl = messageTemplate === 'course_invitation'
    ? selectedMessageCourse?.imagen_url || messageImageUrl.trim()
    : messageImageUrl.trim()
  const previewButtonText = messageButtonText.trim() || selectedTemplate.defaultButton || 'Entrar al espacio'
  const previewButtonUrl = messageTemplate === 'course_invitation' && messageTemplateCourseId
    ? `${window.location.origin}/course/${messageTemplateCourseId}`
    : messageTemplate === 'premium_invitation'
      ? `${window.location.origin}/checkout?type=premium`
      : messageButtonUrl.trim() || window.location.origin
  const previewDetails = [
    messageTemplate === 'course_invitation' && selectedMessageCourse
      ? { label: 'Curso', value: selectedMessageCourse.titulo || selectedMessageCourse.id }
      : null,
    messageDate ? { label: 'Fecha', value: messageDate } : null,
    messageTime ? { label: 'Hora', value: messageTime } : null,
    messageModality ? { label: 'Modalidad', value: messageModality } : null,
  ].filter(Boolean)

  const formatEmailLogDate = (log) =>
    log.createdAt?.toDate?.()?.toLocaleString('es-MX', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }) || 'Fecha no disponible'

   const buildCommunityTemplateData = () => ({
    courseId: messageTemplate === 'course_invitation' ? messageTemplateCourseId : null,
    imageUrl: messageImageUrl.trim(),
    date: messageDate.trim(),
    time: messageTime.trim(),
    modality: messageModality.trim(),
    buttonUrl: messageButtonUrl.trim(),
    buttonText: messageButtonText.trim(),
  })

   const handleSendCommunityMessage = async ({ testOnly = false } = {}) => {
    if (!messageSubject.trim() || !messageBody.trim()) {
      setMessageResult({
        success: false,
        error: 'Escribe un asunto y un mensaje.',
      })
      return
    }

    if (messageTarget === 'course' && !messageCourseId) {
      setMessageResult({
        success: false,
        error: 'Selecciona un curso.',
      })
      return
    }

    if (messageTemplate === 'course_invitation' && !messageTemplateCourseId) {
      setMessageResult({
        success: false,
        error: 'Selecciona el curso de la plantilla.',
      })
      return
    }

    setSendingMessage(true)
    setMessageResult(null)

    try {
      const fn = httpsCallable(functions, 'sendCommunityEmail')

      const result = await fn({
        subject: messageSubject,
        body: messageBody,
        target: messageTarget,
        template: messageTemplate,
        templateData: buildCommunityTemplateData(),
        testOnly,
        courseId:
          messageTarget === 'course'
            ? messageCourseId
            : null,
      })

      setMessageResult({
        success: true,
        sent: result.data.sent || 0,
        failed: result.data.failed || 0,
        testOnly: result.data.testOnly || false,
      })

      if (!testOnly) {
        setMessageSubject('')
        setMessageBody('')
        setMessageCourseId('')
        setMessageTemplateCourseId('')
        setMessageImageUrl('')
        setMessageDate('')
        setMessageTime('')
        setMessageModality('')
        setMessageButtonUrl('')
        setMessageButtonText('')
      }
      loadEmailLogs()

    } catch (error) {
      console.error('Error enviando mensaje:', error)

      setMessageResult({
        success: false,
        error: error.message || 'Error al enviar mensajes.',
      })

    } finally {
      setSendingMessage(false)
    }
  }


  const getDateValue = (value) => value?.toDate?.() || null

  const getStudentStatus = (u) => {
    const subscription = u.subscription || null
    const subscriptionStatus = subscription?.status || ''
    const expiryDate = getDateValue(u.rawPremiumExpiry)
    const expiryActive = expiryDate && expiryDate > new Date()
    const expiryText = u.premiumExpiry || subscription?.currentPeriodEnd?.toDate?.()?.toLocaleDateString('es-MX') || null
    const graceText = subscription?.graceUntil?.toDate?.()?.toLocaleDateString('es-MX') || null
    const planText = subscription?.planLabel || subscription?.plan || 'Acceso total'

    if (subscriptionStatus === 'past_due') {
      return {
        label: 'Pago pendiente',
        detail: graceText ? `Gracia hasta ${graceText}` : 'Revisar con alumno',
        className: 'bg-red-100 text-red-700 border border-red-200',
      }
    }

    if (subscriptionStatus === 'canceling') {
      return {
        label: 'Cancelando',
        detail: expiryText ? `Acceso hasta ${expiryText}` : 'Acceso hasta fin del periodo',
        className: 'bg-amber-100 text-amber-800 border border-amber-200',
      }
    }

    if (subscriptionStatus === 'active') {
      return {
        label: 'Suscripcion activa',
        detail: `${planText}${expiryText ? ` · hasta ${expiryText}` : ''}`,
        className: 'bg-green-100 text-green-700 border border-green-200',
      }
    }

    if (subscriptionStatus === 'canceled') {
      return {
        label: 'Suscripcion cancelada',
        detail: expiryText ? `Terminó el ${expiryText}` : 'Sin renovación activa',
        className: 'bg-slate-100 text-slate-600 border border-slate-200',
      }
    }

    if (subscriptionStatus === 'grace_expired') {
      return {
        label: 'Gracia vencida',
        detail: 'Pago no regularizado',
        className: 'bg-red-100 text-red-700 border border-red-200',
      }
    }

    if (u.accessType === 'all' && expiryActive) {
      return {
        label: 'Acceso total',
        detail: expiryText ? `Vigente hasta ${expiryText}` : 'Vigente',
        className: 'bg-purple-100 text-purple-700 border border-purple-200',
      }
    }

    if (u.accessType === 'all' && u.rawPremiumExpiry && !expiryActive) {
      return {
        label: 'Premium vencido',
        detail: expiryText ? `Vencio el ${expiryText}` : 'Pendiente de actualizar',
        className: 'bg-slate-100 text-slate-600 border border-slate-200',
      }
    }

    if (u.enrolledCourses.length > 0) {
      return {
        label: 'Curso pagado',
        detail: u.enrolledCourses.map(id => {
          const course = courses.find(c => c.id === id)
          return course?.titulo || course?.title || id
        }).join(', '),
        className: 'bg-indigo-100 text-indigo-700 border border-indigo-200',
      }
    }

    if (u.enrolledManually === true) {
      return {
        label: 'Manual / gratis',
        detail: 'Alta por administrador',
        className: 'bg-slate-100 text-slate-600 border border-slate-200',
      }
    }

    return {
      label: 'Sin acceso',
      detail: 'Sin compra activa',
      className: 'bg-slate-100 text-slate-500 border border-slate-200',
    }
  }

  const handleSelectMessageTemplate = (templateId) => {
    const template = MESSAGE_TEMPLATES.find(item => item.id === templateId)
    setMessageTemplate(templateId)
    setMessageResult(null)
    setMessageSubject(prev => prev || template?.defaultSubject || '')
    setMessageBody(prev => prev || template?.defaultBody || '')
    setMessageButtonText(prev => prev || template?.defaultButton || '')
  }

  const getAccessBadge = (u) => {
    const status = getStudentStatus(u)
    return (
      <div className="min-w-44">
        <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${status.className}`}>
          {status.label}
        </span>
        <p className="mt-1 text-xs leading-snug text-slate-500">{status.detail}</p>
      </div>
    )
  }

  const canCancelSubscription = (u) =>
    u.subscription?.provider === 'stripe' &&
    ['active', 'past_due'].includes(u.subscription?.status)

 const hasProtectedSubscription = (u) => {
  if (!['active', 'past_due', 'canceling'].includes(u.subscription?.status)) return false
  if (u.subscription?.provider !== 'stripe') return false
  
  const expiry = u.rawPremiumExpiry?.toDate ? u.rawPremiumExpiry.toDate() : 
    u.rawPremiumExpiry ? new Date(u.rawPremiumExpiry) : null
  
  if (expiry && expiry < new Date()) return false
  
  return true
}

  const getStatusSortRank = (u) => {
    const label = getStudentStatus(u).label
    const ranks = {
      'Pago pendiente': 1,
      'Suscripcion activa': 2,
      Cancelando: 3,
      'Acceso total': 4,
      'Curso pagado': 5,
      'Manual / gratis': 6,
      'Premium vencido': 7,
      'Suscripcion cancelada': 8,
      'Gracia vencida': 9,
      'Sin acceso': 10,
    }
    return ranks[label] || 99
  }

  const getSortedStudents = () => {
    const students = users.filter(u => u.role !== 'admin')
    return [...students].sort((a, b) => {
      if (studentSort === 'oldest') return (a.createdAtMs || 0) - (b.createdAtMs || 0)
      if (studentSort === 'status') return getStatusSortRank(a) - getStatusSortRank(b)
      if (studentSort === 'name') return (a.name || a.email).localeCompare(b.name || b.email, 'es')
      if (studentSort === 'email') return a.email.localeCompare(b.email, 'es')
      return (b.createdAtMs || 0) - (a.createdAtMs || 0)
    })
  }

  const getReflectionCourseTitle = (courseId) => {
    const course = courses.find(c => c.id === courseId)
    return course?.titulo || courseId || 'Curso'
  }

  const getReflectionLessonTitle = (reflection) => {
    const course = courses.find(c => c.id === reflection.courseId)
    const lesson = course?.modules
      ?.flatMap(mod => mod.lessons || [])
      ?.find(item => item.id === reflection.lessonId)
    return lesson?.titulo || 'Leccion'
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-indigo-50 via-white to-purple-50 p-6">
      <div className="max-w-6xl mx-auto space-y-8">

        {/* Encabezado */}
        <div className="text-center">
          <h1 className="text-3xl font-bold text-slate-800">Panel del Guardián</h1>
          <p className="text-slate-500 mt-2">Bienvenido, {user?.email}. Aquí puedes cuidar este espacio.</p>
          {PAYMENT_MODE === 'simulation' && (
            <div className="mt-4 inline-flex items-center gap-2 bg-amber-100 text-amber-800 px-4 py-2 rounded-full text-sm font-medium border border-amber-200">
              <span>Atención</span>
              <span>Modo simulación de pagos activo</span>
            </div>
          )}
        </div>

        {/* Crear contenido */}
        <section className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8">
          <h2 className="text-xl font-semibold text-slate-700 mb-4">Crear nuevo contenido</h2>
          <div className="grid gap-4 md:grid-cols-4">
            <Link to="/create-course" className="block p-6 bg-gradient-to-br from-indigo-50 to-purple-50 rounded-xl border border-indigo-100 hover:shadow-md transition text-center">
              <span className="text-3xl">Curso</span>
              <h3 className="font-semibold text-slate-800 mt-2">Nuevo Curso</h3>
              <p className="text-sm text-slate-500">Crear un curso completo</p>
            </Link>
            <Link to="/admin" className="block p-6 bg-gradient-to-br from-indigo-50 to-purple-50 rounded-xl border border-indigo-100 hover:shadow-md transition text-center">
              <span className="text-3xl">Módulo</span>
              <h3 className="font-semibold text-slate-800 mt-2">Nuevo Módulo</h3>
              <p className="text-sm text-slate-500">Desde la sección inferior</p>
            </Link>
            <Link to="/admin" className="block p-6 bg-gradient-to-br from-indigo-50 to-purple-50 rounded-xl border border-indigo-100 hover:shadow-md transition text-center">
              <span className="text-3xl">Lección</span>
              <h3 className="font-semibold text-slate-800 mt-2">Nueva Lección</h3>
              <p className="text-sm text-slate-500">Desde la sección inferior</p>
            </Link>
            <Link to="/admin/settings" className="block p-6 bg-gradient-to-br from-indigo-50 to-purple-50 rounded-xl border border-indigo-100 hover:shadow-md transition text-center">
              <span className="text-3xl">Configuración</span>
              <h3 className="font-semibold text-slate-800 mt-2">Configuración</h3>
              <p className="text-sm text-slate-500">Nombre, logo y frase</p>
            </Link>
          </div>
        </section>

        {/* Alta manual */}
        <section className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8">
          <button onClick={() => setShowEnroll(!showEnroll)} className="flex items-center justify-between w-full text-left">
            <h2 className="text-xl font-semibold text-slate-700">Alta manual de alumno</h2>
            <span className="text-slate-400 text-lg">{showEnroll ? 'Cerrar' : 'Abrir'}</span>
          </button>

          {showEnroll && (
            <div className="mt-6">
              <p className="text-sm text-slate-500 mb-5">
                Da de alta a un alumno que se inscribió de manera personal, sin pasar por la plataforma de pagos.
                Si el email no tiene cuenta, se creará automáticamente.
              </p>
              <form onSubmit={handleEnrollManually} className="space-y-4">
                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Email del alumno</label>
                    <input
                      type="email"
                      required
                      value={enrollForm.email}
                      onChange={e => setEnrollForm({ ...enrollForm, email: e.target.value })}
                      placeholder="alumno@ejemplo.com"
                      className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Tipo de acceso</label>
                    <select
                      value={enrollForm.type}
                      onChange={e => setEnrollForm({ ...enrollForm, type: e.target.value })}
                      className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                    >
                      <option value="course">Curso individual</option>
                      <option value="premium">Premium (todos los cursos)</option>
                    </select>
                  </div>
                </div>

                {enrollForm.type === 'course' && (
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Curso</label>
                    <select
                      required
                      value={enrollForm.courseId}
                      onChange={e => setEnrollForm({ ...enrollForm, courseId: e.target.value })}
                      className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                    >
                      <option value="">Selecciona un curso</option>
                      {courses.map(c => (
                        <option key={c.id} value={c.id}>{c.titulo || c.id}</option>
                      ))}
                    </select>
                  </div>
                )}

                {enrollForm.type === 'premium' && (
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Vigencia</label>
                    <select
                      value={enrollForm.duration}
                      onChange={e => setEnrollForm({ ...enrollForm, duration: e.target.value })}
                      className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                    >
                      <option value="1y">1 año</option>
                      <option value="6m">6 meses</option>
                    </select>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={enrolling}
                  className="bg-indigo-600 text-white px-6 py-2 rounded-lg hover:bg-indigo-700 transition disabled:opacity-50 font-medium"
                >
                  {enrolling ? 'Procesando...' : 'Dar de alta'}
                </button>
              </form>

              {enrollMessage && (
                <div className={`mt-4 p-3 rounded-lg text-sm ${enrollMessage.type === 'success' ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-600 border border-red-200'}`}>
                  {enrollMessage.text}
                </div>
              )}
            </div>
          )}
        </section>

        {/* Alumnos registrados */}
        <section className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8">
          <button onClick={() => setShowUsers(!showUsers)} className="flex items-center justify-between w-full text-left">
            <div className="flex items-center gap-3">
              <h2 className="text-xl font-semibold text-slate-700">Alumnos registrados</h2>
              <span className="text-sm bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full">
                {users.filter(u => u.role !== 'admin').length}
              </span>
            </div>
            <span className="text-slate-400 text-sm">{showUsers ? 'Cerrar' : 'Abrir'}</span>
          </button>

          {showUsers && (
            <div className="mt-4">
              {loadingUsers ? (
                <div className="flex justify-center py-8">
                  <div className="animate-spin h-8 w-8 border-4 border-indigo-600 border-t-transparent rounded-full" />
                </div>
              ) : users.filter(u => u.role !== 'admin').length === 0 ? (
                <p className="text-slate-400 text-center py-8">No hay alumnos registrados aun.</p>
              ) : (
                <>
                  <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
                    <label className="text-sm font-medium text-slate-600" htmlFor="student-sort">
                      Ordenar por
                    </label>
                    <select
                      id="student-sort"
                      value={studentSort}
                      onChange={(e) => setStudentSort(e.target.value)}
                      className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700 outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="newest">Mas recientes</option>
                      <option value="oldest">Mas antiguos</option>
                      <option value="status">Estado de pago</option>
                      <option value="name">Nombre</option>
                      <option value="email">Correo</option>
                    </select>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-500">
                          <th className="py-3 px-3 font-medium">Alumno</th>
                          <th className="py-3 px-3 font-medium">Telefono</th>
                          <th className="py-3 px-3 font-medium">Acceso</th>
                          <th className="py-3 px-3 font-medium">Registro</th>
                          <th className="py-3 px-3 font-medium">Origen</th>
                          <th className="py-3 px-3 font-medium">Acciones</th>
                        </tr>
                      </thead>
                      <tbody>
                        {getSortedStudents().map(u => (
                        <tr key={u.uid} className="border-b border-slate-100 hover:bg-slate-50">
                          <td className="py-3 px-3 text-slate-800">
                            {editingStudent === u.uid ? (
                              <div className="space-y-2">
                                <input
                                  type="text"
                                  value={studentForm.name}
                                  onChange={(e) => setStudentForm({ ...studentForm, name: e.target.value })}
                                  className="w-full min-w-40 rounded-lg border border-slate-300 px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-indigo-500"
                                  maxLength={80}
                                  placeholder="Nombre"
                                />
                                <div className="text-xs text-slate-400">{u.email}</div>
                              </div>
                            ) : (
                              <>
                                <div className="font-medium">{u.name || '-'}</div>
                                <div className="text-xs text-slate-400">{u.email}</div>
                              </>
                            )}
                          </td>
                          <td className="py-3 px-3 text-slate-500">
                            {editingStudent === u.uid ? (
                              <input
                                type="tel"
                                value={studentForm.phone}
                                onChange={(e) => setStudentForm({ ...studentForm, phone: e.target.value })}
                                className="w-full min-w-32 rounded-lg border border-slate-300 px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-indigo-500"
                                maxLength={20}
                                placeholder="Telefono"
                              />
                            ) : (
                              getWhatsAppLink(u.phone) ? (
                                <a
                                  href={getWhatsAppLink(u.phone)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="font-medium text-emerald-700 underline decoration-emerald-200 underline-offset-4 transition hover:text-emerald-800 hover:decoration-emerald-500"
                                  title="Enviar mensaje por WhatsApp"
                                >
                                  {u.phone}
                                </a>
                              ) : (
                                '-'
                              )
                            )}
                          </td>
                          <td className="py-3 px-3">{getAccessBadge(u)}</td>
                          <td className="py-3 px-3 text-slate-400 text-xs">{u.createdAt}</td>
                          <td className="py-3 px-3">
                            {u.enrolledManually
                              ? <span className="text-xs bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full">Manual</span>
                              : <span className="text-xs bg-slate-100 text-slate-500 px-2 py-0.5 rounded-full">Plataforma</span>
                            }
                          </td>
                          <td className="py-3 px-3">
                            {editingStudent === u.uid ? (
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleUpdateStudentProfile(u)}
                                  disabled={actionLoading === u.uid + '_profile'}
                                  className="text-xs bg-indigo-600 text-white hover:bg-indigo-700 px-3 py-1 rounded-lg transition disabled:opacity-50"
                                >
                                  {actionLoading === u.uid + '_profile' ? '...' : 'Guardar'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingStudent(null)}
                                  disabled={actionLoading === u.uid + '_profile'}
                                  className="text-xs bg-slate-100 text-slate-600 hover:bg-slate-200 px-3 py-1 rounded-lg transition disabled:opacity-50"
                                >
                                  Cancelar
                                </button>
                              </div>
                            ) : (
                              <div className="flex flex-wrap gap-2">
                                <button
                                  type="button"
                                  onClick={() => startEditStudent(u)}
                                  className="text-xs bg-slate-100 text-slate-700 hover:bg-slate-200 px-3 py-1 rounded-lg transition"
                                >
                                  Editar datos
                                </button>
                                {canCancelSubscription(u) && (
                                  <button
                                    type="button"
                                    onClick={() => handleCancelSubscription(u)}
                                    disabled={actionLoading === u.uid + '_cancel_subscription'}
                                    className="text-xs bg-purple-100 text-purple-700 hover:bg-purple-200 px-3 py-1 rounded-lg transition disabled:opacity-50"
                                  >
                                    {actionLoading === u.uid + '_cancel_subscription' ? '...' : 'Cancelar renovación'}
                                  </button>
                                )}
                                <button
                                  onClick={() => handleRevokeAccess(u.uid, u.email)}
                                  disabled={actionLoading === u.uid + '_revoke' || hasProtectedSubscription(u)}
                                  title={hasProtectedSubscription(u) ? 'Primero cancela la renovación Stripe.' : ''}
                                  className="text-xs bg-amber-100 text-amber-700 hover:bg-amber-200 px-3 py-1 rounded-lg transition disabled:cursor-not-allowed disabled:opacity-45"
                                >
                                  {actionLoading === u.uid + '_revoke' ? '...' : 'Revocar acceso'}
                                </button>
                                <button
                                  onClick={() => handleDeleteUser(u.uid, u.email)}
                                  disabled={actionLoading === u.uid + '_delete' || hasProtectedSubscription(u)}
                                  title={hasProtectedSubscription(u) ? 'Primero cancela la renovación Stripe.' : ''}
                                  className="text-xs bg-red-100 text-red-600 hover:bg-red-200 px-3 py-1 rounded-lg transition disabled:cursor-not-allowed disabled:opacity-45"
                                >
                                  {actionLoading === u.uid + '_delete' ? '...' : 'Eliminar cuenta'}
                                </button>
                                {hasProtectedSubscription(u) && (
                                  <p className="basis-full text-xs leading-snug text-slate-500">
                                    Para proteger al alumno, primero cancela la renovación. Conserva acceso hasta lo pagado.
                                  </p>
                                )}
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          )}
        </section>

        {/* Reflexiones de alumnos */}
        <section className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8">
          <button onClick={() => setShowReflections(!showReflections)} className="flex items-center justify-between w-full text-left">
            <div className="flex items-center gap-3">
              <h2 className="text-xl font-semibold text-slate-700">Reflexiones de alumnos</h2>
              <span className="text-sm bg-purple-100 text-purple-700 px-2 py-0.5 rounded-full">
                {reflections.length}
              </span>
            </div>
            <span className="text-slate-400 text-sm">{showReflections ? 'Cerrar' : 'Abrir'}</span>
          </button>

          {showReflections && (
            <div className="mt-5">
              {loadingReflections ? (
                <div className="flex justify-center py-8">
                  <div className="animate-spin h-8 w-8 border-4 border-indigo-600 border-t-transparent rounded-full" />
                </div>
              ) : reflections.length === 0 ? (
                <p className="text-slate-400 text-center py-8">Aún no hay reflexiones recibidas.</p>
              ) : (
                <div className="space-y-4">
                  {reflections.map(reflection => {
                    const isPublic = reflection.status === 'approved' && reflection.showOnCourse
                    return (
                      <div key={reflection.id} className="rounded-2xl border border-slate-200 bg-slate-50/80 p-5">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                          <div>
                            <p className="text-sm font-semibold text-slate-800">
                              {reflection.userName || 'Alumno'} · {getReflectionCourseTitle(reflection.courseId)}
                            </p>
                            <p className="mt-1 text-xs text-slate-500">
                              {getReflectionLessonTitle(reflection)}
                            </p>
                          </div>
                          <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
                            isPublic
                              ? 'bg-green-100 text-green-700'
                              : 'bg-amber-100 text-amber-700'
                          }`}>
                            {isPublic ? 'Visible en curso' : 'Privada / pendiente'}
                          </span>
                        </div>
                        <p className="mt-4 whitespace-pre-line rounded-xl bg-white p-4 leading-relaxed text-slate-700">
                          {reflection.text}
                        </p>
                        <div className="mt-4 flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={actionLoading === reflection.id + '_reflection'}
                            onClick={() => handleModerateReflection(reflection, true)}
                            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-50"
                          >
                            Mostrar en curso
                          </button>
                          <button
                            type="button"
                            disabled={actionLoading === reflection.id + '_reflection'}
                            onClick={() => handleModerateReflection(reflection, false)}
                            className="rounded-lg bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-200 disabled:opacity-50"
                          >
                            No mostrar
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )}
        </section>

        {/* Anuncios y eventos */}
        <section className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8">
          <button onClick={() => setShowAnnouncements(!showAnnouncements)} className="flex items-center justify-between w-full text-left">
            <div className="flex items-center gap-3">
              <h2 className="text-xl font-semibold text-slate-700">Anuncios y eventos</h2>
              <span className="text-sm bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full">
                {announcements.length}
              </span>
            </div>
            <span className="text-slate-400 text-sm">{showAnnouncements ? 'Cerrar' : 'Abrir'}</span>
          </button>

          {showAnnouncements && (
            <div className="mt-6 grid gap-6 lg:grid-cols-[0.95fr_1.05fr]">
              <form onSubmit={handleAnnouncementSubmit} className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
                <div>
                  <p className="text-sm font-semibold text-slate-700">
                    {editingAnnouncementId ? 'Editar evento' : 'Nuevo evento'}
                  </p>
                  <p className="mt-1 text-sm text-slate-500">
                    Crea invitaciones visibles en la plataforma y una pagina interna para registrar interesados.
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Tipo</label>
                    <input
                      type="text"
                      value={announcementForm.eyebrow}
                      onChange={e => setAnnouncementForm({ ...announcementForm, eyebrow: e.target.value })}
                      placeholder="Invitacion evento"
                      maxLength={50}
                      className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Orden</label>
                    <input
                      type="number"
                      min="1"
                      value={announcementForm.priority}
                      onChange={e => setAnnouncementForm({ ...announcementForm, priority: Number(e.target.value || 1) })}
                      className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Titulo del evento</label>
                  <input
                    type="text"
                    value={announcementForm.title}
                    onChange={e => setAnnouncementForm({ ...announcementForm, title: e.target.value })}
                    placeholder="Conciencia Solar"
                    maxLength={100}
                    required
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Descripcion breve</label>
                  <textarea
                    value={announcementForm.summary}
                    onChange={e => setAnnouncementForm({ ...announcementForm, summary: e.target.value })}
                    rows={3}
                    maxLength={320}
                    required
                    placeholder="Un llamado complementario para profundizar..."
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Detalle para la pagina del evento</label>
                  <textarea
                    value={announcementForm.details}
                    onChange={e => setAnnouncementForm({ ...announcementForm, details: e.target.value })}
                    rows={5}
                    maxLength={900}
                    placeholder="Puedes escribir fecha, hora, modalidad, informacion del encuentro o notas para los participantes. Cada linea se mostrara con orden."
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Imagen opcional por URL</label>
                  <input
                    type="url"
                    value={announcementForm.imageUrl}
                    onChange={e => setAnnouncementForm({ ...announcementForm, imageUrl: e.target.value })}
                    placeholder="https://..."
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                  />
                  <p className="mt-1 text-xs text-slate-400">
                    Si agregas imagen, se mostrara dentro del recuadro del anuncio y en la pagina del evento. Si queda vacio, no aparece nada.
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-[1fr_180px]">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Enlace que se entrega despues del registro</label>
                    <input
                      type="url"
                      value={announcementForm.url}
                      onChange={e => setAnnouncementForm({ ...announcementForm, url: e.target.value })}
                      placeholder="Zoom, ThriveCart, pagina externa o enlace del evento"
                      className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Texto del boton</label>
                    <input
                      type="text"
                      value={announcementForm.cta}
                      onChange={e => setAnnouncementForm({ ...announcementForm, cta: e.target.value })}
                      placeholder="Entrar a Zoom"
                      maxLength={60}
                      className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700">
                    <input
                      type="checkbox"
                      checked={announcementForm.active}
                      onChange={e => setAnnouncementForm({ ...announcementForm, active: e.target.checked })}
                      className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    Mostrar evento activo
                  </label>
                  <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700">
                    <input
                      type="checkbox"
                      checked={announcementForm.eventPage}
                      onChange={e => setAnnouncementForm({ ...announcementForm, eventPage: e.target.checked })}
                      className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    Usar pagina interna con registro
                  </label>
                </div>

                {announcementMessage && (
                  <div className={`rounded-lg border p-3 text-sm ${
                    announcementMessage.type === 'success'
                      ? 'border-green-200 bg-green-50 text-green-700'
                      : 'border-red-200 bg-red-50 text-red-600'
                  }`}>
                    {announcementMessage.text}
                  </div>
                )}

                <div className="flex flex-wrap gap-3">
                  <button type="submit" className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700">
                    {editingAnnouncementId ? 'Guardar cambios' : 'Crear evento'}
                  </button>
                  {editingAnnouncementId && (
                    <button type="button" onClick={resetAnnouncementForm} className="rounded-lg bg-slate-100 px-5 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-200">
                      Cancelar edicion
                    </button>
                  )}
                </div>
              </form>

              <div className="space-y-3">
                {loadingAnnouncements ? (
                  <div className="flex justify-center py-8">
                    <div className="animate-spin h-8 w-8 border-4 border-indigo-600 border-t-transparent rounded-full" />
                  </div>
                ) : announcements.length === 0 ? (
                  <p className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-center text-slate-400">
                    Aun no hay eventos creados.
                  </p>
                ) : (
                  announcements.map(announcement => (
                    <div key={announcement.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div>
                          <p className="text-xs font-bold uppercase tracking-[0.16em] text-amber-600">
                            {announcement.eyebrow || 'Invitacion evento'}
                          </p>
                          <h3 className="mt-1 text-lg font-semibold text-slate-800">{announcement.title}</h3>
                          <p className="mt-2 text-sm leading-relaxed text-slate-500">{announcement.summary}</p>
                          {announcement.imageUrl && (
                            <div className="mt-3 overflow-hidden rounded-xl border border-slate-100 bg-slate-50">
                              <img
                                src={announcement.imageUrl}
                                alt={announcement.title || 'Evento'}
                                className="h-24 w-full object-cover object-center"
                                loading="lazy"
                                onError={(event) => { event.currentTarget.parentElement.style.display = 'none' }}
                              />
                            </div>
                          )}
                          <p className="mt-2 text-xs font-semibold text-slate-500">
                            Registros: {registrationCounts[announcement.id] || 0}
                          </p>
                        </div>
                        <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
                          announcement.active
                            ? 'bg-green-100 text-green-700'
                            : 'bg-slate-100 text-slate-500'
                        }`}>
                          {announcement.active ? 'Activo' : 'Pausado'}
                        </span>
                      </div>
                      <div className="mt-4 flex flex-wrap gap-2">
                        <button type="button" onClick={() => startEditAnnouncement(announcement)} className="rounded-lg bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700 transition hover:bg-amber-100">
                          Editar
                        </button>
                        <Link to={`/evento/${announcement.id}`} className="rounded-lg bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100">
                          Ver pagina
                        </Link>
                        {announcement.url && (
                          <a href={announcement.url} target="_blank" rel="noreferrer" className="rounded-lg bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-600 transition hover:bg-slate-100">
                            Abrir enlace
                          </a>
                        )}
                        <button type="button" onClick={() => handleAnnouncementDelete(announcement)} className="rounded-lg bg-red-50 px-3 py-1 text-xs font-semibold text-red-600 transition hover:bg-red-100">
                          Eliminar
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </section>

        {/* Gestionar contenido */}
        <section className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8">
          <h2 className="text-xl font-semibold text-slate-700 mb-4">Gestionar contenido</h2>

          {deleteError && (
            <div className="mb-4 p-3 bg-red-50 text-red-600 border border-red-200 rounded-lg text-sm">
              {deleteError}
            </div>
          )}

          {loadingCourses ? (
            <div className="flex justify-center py-8">
              <div className="animate-spin h-8 w-8 border-4 border-indigo-600 border-t-transparent rounded-full" />
            </div>
          ) : courses.length === 0 ? (
            <p className="text-slate-400 text-center py-8">No hay cursos creados aún.</p>
          ) : (
            <div className="space-y-4">
              {courses.map(course => (
                <div key={course.id} className="border border-slate-200 rounded-xl overflow-hidden">
                  <div className="flex items-center justify-between bg-slate-50 p-4">
                    <div>
                      <h3 className="font-semibold text-slate-800">{course.titulo || 'Sin título'}</h3>
                      <p className="text-sm text-slate-500">{course.descripcion || 'Sin descripción'}</p>
                    </div>
                    <div className="flex flex-wrap justify-end gap-2">
                      <button onClick={() => navigate(`/create-module/${course.id}`)} className="text-xs bg-indigo-100 text-indigo-700 px-3 py-1 rounded-lg hover:bg-indigo-200 transition">+ Módulo</button>
                      <button onClick={() => navigate(`/create-course?editCourse=${course.id}`)} className="text-xs bg-slate-100 text-slate-700 px-3 py-1 rounded-lg hover:bg-indigo-50 hover:text-indigo-700 transition">Editar</button>
                      <button
                        onClick={() => handleDelete('course', course.id)}
                        className={`text-xs px-3 py-1 rounded-lg transition ${deleteConfirm === course.id ? 'bg-red-600 text-white' : 'bg-transparent text-slate-400 hover:bg-red-50 hover:text-red-600'}`}
                      >
                        {deleteConfirm === course.id ? 'Confirmar eliminación' : 'Eliminar'}
                      </button>
                    </div>
                  </div>

                  {course.modules?.length > 0 && (
                    <div className="pl-8 pr-4 pb-4 space-y-2">
                      {course.modules.map(mod => (
                        <div key={mod.id} className="border border-slate-100 rounded-lg p-3">
                          <div className="flex items-center justify-between">
                            <div>
                              <h4 className="font-medium text-slate-700">{mod.titulo || 'Sin título'}</h4>
                              <p className="text-xs text-slate-400">{mod.descripcion || ''}</p>
                            </div>
                            <div className="flex flex-wrap justify-end gap-2">
                              <button onClick={() => navigate(`/create-lesson/${course.id}/${mod.id}`)} className="text-xs bg-indigo-100 text-indigo-700 px-3 py-1 rounded-lg hover:bg-indigo-200 transition">+ Lección</button>
                              <button onClick={() => navigate(`/create-module/${course.id}?editModule=${mod.id}`)} className="text-xs bg-slate-100 text-slate-700 px-3 py-1 rounded-lg hover:bg-indigo-50 hover:text-indigo-700 transition">Editar</button>
                              <button
                                onClick={() => handleDelete('module', mod.id, course.id)}
                                className={`text-xs px-3 py-1 rounded-lg transition ${deleteConfirm === mod.id ? 'bg-red-600 text-white' : 'bg-transparent text-slate-400 hover:bg-red-50 hover:text-red-600'}`}
                              >
                                {deleteConfirm === mod.id ? 'Confirmar eliminación' : 'Eliminar'}
                              </button>
                            </div>
                          </div>

                          {mod.lessons?.length > 0 && (
                            <div className="pl-6 mt-2 space-y-1">
                              {mod.lessons.map(lesson => (
                                <div key={lesson.id} className="flex items-center justify-between text-sm py-1">
                                  <span className="text-slate-600">{lesson.titulo || 'Sin título'}</span>
                                  <div className="flex flex-wrap justify-end gap-1">
                                    <button onClick={() => navigate(`/create-lesson/${course.id}/${mod.id}?editLesson=${lesson.id}`)} className="text-xs bg-slate-100 text-slate-700 px-2 py-0.5 rounded-lg hover:bg-indigo-50 hover:text-indigo-700 transition">Editar</button>
                                    <button
                                      onClick={() => handleDelete('lesson', lesson.id, course.id, mod.id)}
                                      className={`text-xs px-2 py-0.5 rounded-lg transition ${deleteConfirm === lesson.id ? 'bg-red-600 text-white' : 'bg-transparent text-slate-400 hover:bg-red-50 hover:text-red-600'}`}
                                    >
                                      {deleteConfirm === lesson.id ? 'Confirmar eliminación' : 'Eliminar'}
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                          {(!mod.lessons || mod.lessons.length === 0) && (
                            <p className="text-xs text-slate-400 pl-6 mt-1">Sin lecciones aún</p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                  {(!course.modules || course.modules.length === 0) && (
                    <p className="text-xs text-slate-400 pl-8 pb-4">Sin módulos aún</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Administradores */}
        <section className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8">
          <h2 className="text-xl font-semibold text-slate-700 mb-4">‘ Administradores</h2>
          <form onSubmit={handleAddAdmin} className="flex gap-3 items-end">
            <div className="flex-1">
              <label className="block text-sm font-medium text-slate-700 mb-1">Email del nuevo administrador</label>
              <input
                type="email"
                value={newAdminEmail}
                onChange={e => setNewAdminEmail(e.target.value)}
                placeholder="correo@ejemplo.com"
                required
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={addingAdmin}
              className="bg-purple-600 text-white px-6 py-2 rounded-lg hover:bg-purple-700 transition disabled:opacity-50 font-medium"
            >
              {addingAdmin ? 'Agregando...' : 'Hacer administrador'}
            </button>
          </form>

          {adminMessage && (
            <div className={`mt-4 p-3 rounded-lg text-sm ${adminMessage.type === 'success' ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-600 border border-red-200'}`}>
              {adminMessage.text}
            </div>
          )}

          <div className="mt-6">
            <h3 className="text-sm font-medium text-slate-600 mb-2">Administradores actuales</h3>
            <div className="space-y-2">
              {users.filter(u => u.role === 'admin').map(a => (
                <div key={a.uid} className="flex items-center justify-between bg-purple-50 rounded-lg p-3">
                  <span className="text-sm text-slate-700">{a.email}</span>
                  <span className="text-xs bg-purple-200 text-purple-800 px-2 py-1 rounded-full">Admin</span>
                </div>
              ))}
            </div>
          </div>
        </section>

             {/* Mensajes a la comunidad */}
<section className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8">
  <h2 className="text-xl font-semibold text-slate-700 mb-4">
     Compartir con la comunidad
  </h2>

  <p className="text-sm text-slate-500 mb-6">
    Envía mensajes, invitaciones y novedades directamente a tu comunidad.
  </p>

  <div className="space-y-6">
    <div>
      <label className="block text-sm font-medium text-slate-700 mb-3">
        Elige qué quieres enviar
      </label>
      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {MESSAGE_TEMPLATES.map(template => {
          const active = messageTemplate === template.id
          return (
            <button
              key={template.id}
              type="button"
              onClick={() => handleSelectMessageTemplate(template.id)}
              className={`rounded-2xl border p-4 text-left transition ${
                active
                  ? 'border-indigo-300 bg-indigo-50 shadow-sm'
                  : 'border-slate-200 bg-white hover:border-indigo-200 hover:bg-indigo-50/60'
              }`}
            >
              <span className={`block text-sm font-semibold ${active ? 'text-indigo-700' : 'text-slate-800'}`}>
                {template.title}
              </span>
              <span className="mt-1 block text-xs leading-relaxed text-slate-500">
                {template.description}
              </span>
            </button>
          )
        })}
      </div>
    </div>

    <div className="rounded-2xl border border-indigo-100 bg-indigo-50/60 p-4">
      <p className="text-sm font-semibold text-indigo-800">{selectedTemplate.title}</p>
      <p className="mt-1 text-sm text-indigo-700">{selectedTemplate.description}</p>
    </div>

    <div>
      <label className="block text-sm font-medium text-slate-700 mb-1">
        Destinatarios
      </label>
      <select
        value={messageTarget}
        onChange={e => setMessageTarget(e.target.value)}
        className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
      >
        <option value="all">Todos los alumnos</option>
        <option value="course">Alumnos de un curso especifico</option>
        <option value="premium_active">Premium vigente</option>
        <option value="premium_expired">Premium vencido</option>
        <option value="premium_all">Premium vigente o historico</option>
        <option value="subscription_active">Suscripcion activa</option>
        <option value="payment_pending">Pago pendiente / en gracia</option>
        <option value="canceling_subscription">Cancelando renovación</option>
        <option value="any_access">Alumnos con cualquier acceso</option>
        <option value="no_access">Alumnos sin acceso</option>
      </select>
    </div>

    {messageTarget === 'course' && (
      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1">
          Curso destinatario
        </label>
        <select
          value={messageCourseId}
          onChange={e => setMessageCourseId(e.target.value)}
          className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
        >
          <option value="">Selecciona un curso</option>
          {courses.map(course => (
            <option key={course.id} value={course.id}>
              {course.titulo || course.id}
            </option>
          ))}
        </select>
      </div>
    )}

    {messageTemplate === 'course_invitation' && (
      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1">
          Curso para mostrar en el correo
        </label>
        <select
          value={messageTemplateCourseId}
          onChange={e => setMessageTemplateCourseId(e.target.value)}
          className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
        >
          <option value="">Selecciona un curso</option>
          {courses.map(course => (
            <option key={course.id} value={course.id}>
              {course.titulo || course.id}
            </option>
          ))}
        </select>
        <p className="mt-1 text-xs text-slate-400">
          Se usará su imagen, título y botón hacia la página del curso.
        </p>
      </div>
    )}

    {showImageField && (
      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1">
          Imagen opcional por URL
        </label>
        <input
          type="url"
          value={messageImageUrl}
          onChange={e => setMessageImageUrl(e.target.value)}
          placeholder="https://..."
          className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
        />
        <p className="mt-1 text-xs text-slate-400">
          Si no agregas imagen, el correo se enviará limpio solo con texto y botón.
        </p>
      </div>
    )}

    {showEventFields && (
      <div className="grid gap-4 md:grid-cols-3">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Fecha</label>
          <input
            type="text"
            value={messageDate}
            onChange={e => setMessageDate(e.target.value)}
            placeholder="Ej: 15 de junio"
            className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Hora</label>
          <input
            type="text"
            value={messageTime}
            onChange={e => setMessageTime(e.target.value)}
            placeholder="Ej: 7:00 p.m."
            className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Modalidad</label>
          <input
            type="text"
            value={messageModality}
            onChange={e => setMessageModality(e.target.value)}
            placeholder="Zoom, presencial..."
            className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
          />
        </div>
      </div>
    )}

    {showCustomButtonFields && (
      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Enlace del botón
          </label>
          <input
            type="url"
            value={messageButtonUrl}
            onChange={e => setMessageButtonUrl(e.target.value)}
            placeholder="https://..."
            className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Texto del botón
          </label>
          <input
            type="text"
            value={messageButtonText}
            onChange={e => setMessageButtonText(e.target.value)}
            placeholder={selectedTemplate.defaultButton}
            maxLength={60}
            className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
          />
        </div>
      </div>
    )}

    <div>
      <label className="block text-sm font-medium text-slate-700 mb-1">
        Asunto
      </label>
      <input
        type="text"
        value={messageSubject}
        onChange={e => setMessageSubject(e.target.value)}
        placeholder="Ej: Nueva actividad gratuita..."
        maxLength={120}
        className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
      />
    </div>

    <div>
      <label className="block text-sm font-medium text-slate-700 mb-1">
        Mensaje
      </label>
      <textarea
        value={messageBody}
        onChange={e => setMessageBody(e.target.value)}
        rows={6}
        maxLength={5000}
        placeholder="Escribe aquí el mensaje..."
        className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
      />
    </div>

    <div className="rounded-3xl border border-indigo-100 bg-gradient-to-br from-indigo-50 via-white to-purple-50 p-5">
      <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-indigo-700">Vista previa del correo</p>
          <p className="text-sm text-slate-500">Asi se sentira el mensaje antes de enviarlo.</p>
        </div>
        <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-500">
          {selectedTemplate.title}
        </span>
      </div>

      <div className="mx-auto max-w-xl rounded-2xl border border-white bg-white p-5 shadow-sm">
        <div className="text-center">
          <p className="text-lg font-bold text-indigo-700">Arcturus Melquizedec</p>
          <p className="mt-1 text-xs text-slate-400">Plataforma de Consciencia</p>
        </div>

        {previewImageUrl && (
          <div className="mt-5 overflow-hidden rounded-2xl border border-indigo-50 bg-indigo-50">
            <img
              src={previewImageUrl}
              alt=""
              className="h-48 w-full object-cover"
              onError={(e) => { e.currentTarget.parentElement.style.display = 'none' }}
            />
          </div>
        )}

        <p className="mt-6 text-xs font-bold uppercase tracking-[0.16em] text-indigo-500">
          {selectedTemplate.title}
        </p>
        <h3 className="mt-2 text-2xl font-bold leading-tight text-slate-800">
          {messageSubject || selectedTemplate.defaultSubject || 'Asunto del correo'}
        </h3>
        <p className="mt-4 whitespace-pre-line leading-relaxed text-slate-600">
          {messageBody || selectedTemplate.defaultBody || 'Escribe el mensaje para ver la vista previa.'}
        </p>

        {previewDetails.length > 0 && (
          <div className="mt-5 divide-y divide-slate-100 border-y border-slate-100">
            {previewDetails.map(item => (
              <div key={item.label} className="grid grid-cols-[90px_1fr] gap-3 py-2 text-sm">
                <span className="text-slate-400">{item.label}</span>
                <span className="font-semibold text-slate-700">{item.value}</span>
              </div>
            ))}
          </div>
        )}

        <div className="mt-6 text-center">
          <a
            href={previewButtonUrl}
            onClick={(event) => event.preventDefault()}
            className="inline-flex rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white"
          >
            {previewButtonText}
          </a>
        </div>

        <p className="mt-6 text-center text-xs leading-relaxed text-slate-400">
          Si no deseas recibir más comunicaciones de la comunidad, responde este correo con "cancelar suscripción".
        </p>
      </div>
    </div>

    <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
      <p className="text-sm font-semibold text-slate-700">Resumen antes de enviar</p>
      <div className="mt-2 grid gap-2 text-sm text-slate-500 md:grid-cols-2">
        <p><span className="font-semibold text-slate-700">Plantilla:</span> {selectedTemplate.title}</p>
        <p><span className="font-semibold text-slate-700">Destinatarios:</span> {messageTarget}</p>
        {messageTemplateCourseId && (
          <p><span className="font-semibold text-slate-700">Curso:</span> {courses.find(c => c.id === messageTemplateCourseId)?.titulo || messageTemplateCourseId}</p>
        )}
        {messageDate && <p><span className="font-semibold text-slate-700">Fecha:</span> {messageDate}</p>}
        {messageTime && <p><span className="font-semibold text-slate-700">Hora:</span> {messageTime}</p>}
        {(messageButtonText || selectedTemplate.defaultButton) && (
          <p><span className="font-semibold text-slate-700">Boton:</span> {messageButtonText || selectedTemplate.defaultButton}</p>
        )}
      </div>
    </div>

    <div className="flex items-center gap-4 pt-2">
      <button
        onClick={() => handleSendCommunityMessage({ testOnly: true })}
        disabled={sendingMessage}
        className="bg-white text-indigo-700 border border-indigo-200 px-6 py-2 rounded-lg hover:bg-indigo-50 transition disabled:opacity-50 font-medium"
      >
        Enviar prueba a mi correo
      </button>

      <button
        onClick={() => handleSendCommunityMessage()}
        disabled={sendingMessage}
        className="bg-indigo-600 text-white px-6 py-2 rounded-lg hover:bg-indigo-700 transition disabled:opacity-50 font-medium"
      >
        {sendingMessage ? 'Enviando...' : 'Enviar mensaje'}
      </button>

      {messageResult?.success && (
        <span className="text-sm text-green-600">
          {messageResult.testOnly
            ? 'Prueba enviada a tu correo.'
            : `Enviados: ${messageResult.sent} | Fallidos: ${messageResult.failed}`}
        </span>
      )}

      {messageResult && !messageResult.success && (
        <span className="text-sm text-red-600">
          Atencion: {messageResult.error}
        </span>
      )}
    </div>

    <div className="rounded-2xl border border-slate-200 bg-white p-4">
      <button
        type="button"
        onClick={() => setShowEmailLogs(!showEmailLogs)}
        className="flex w-full items-center justify-between text-left"
      >
        <div>
          <p className="text-sm font-semibold text-slate-700">Historial reciente</p>
          <p className="mt-1 text-sm text-slate-500">Últimos envíos y pruebas de correo.</p>
        </div>
        <span className="text-sm text-slate-400">{showEmailLogs ? 'Cerrar' : 'Abrir'}</span>
      </button>

      {showEmailLogs && (
        <div className="mt-4 space-y-3">
          {loadingEmailLogs ? (
            <p className="text-sm text-slate-400">Cargando historial...</p>
          ) : emailLogs.length === 0 ? (
            <p className="text-sm text-slate-400">Aún no hay envíos registrados.</p>
          ) : (
            emailLogs.map(log => {
              const template = MESSAGE_TEMPLATES.find(item => item.id === log.template)
              return (
                <div key={log.id} className="rounded-xl border border-slate-100 bg-slate-50/80 p-3">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <p className="text-sm font-semibold text-slate-700">{log.subject || 'Sin asunto'}</p>
                      <p className="mt-1 text-xs text-slate-500">
                        {template?.title || log.template || 'Plantilla'} · {log.testOnly ? 'Prueba' : 'Envío real'}
                      </p>
                    </div>
                    <p className="text-xs text-slate-400">{formatEmailLogDate(log)}</p>
                  </div>
                  <p className="mt-2 text-xs text-slate-500">
                    Destinatarios: {log.target || 'N/D'} · Enviados: {log.sent || 0} · Fallidos: {log.failed || 0}
                  </p>
                </div>
              )
            })
          )}
        </div>
      )}
    </div>
  </div>
</section>

      </div>
    </div>
  )
}

export default Admin


