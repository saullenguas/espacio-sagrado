import RichTextEditor from '../components/RichTextEditor'
import { useState, useEffect } from 'react'
import { useParams, useNavigate, useSearchParams } from 'react-router-dom'
import { createLesson, getLessonById, getLessonsByModule, updateLesson } from '../services/moduleService'
import { sanitizeLessonContent } from '../services/contentSanitizer'

const emptyMaterial = { title: '', url: '' }

const normalizeMaterialsFromLesson = (lesson) => {
  if (Array.isArray(lesson.materials) && lesson.materials.length > 0) {
    return lesson.materials.map((material) => ({
      title: material?.title || '',
      url: material?.url || '',
    }))
  }

  if (lesson.materialUrl || lesson.materialTitle) {
    return [{
      title: lesson.materialTitle || '',
      url: lesson.materialUrl || '',
    }]
  }

  return [{ ...emptyMaterial }]
}

function CreateLesson() {
  const { courseId, moduleId } = useParams()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const editLessonId = searchParams.get('editLesson')
  const isEditing = !!editLessonId

  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [intention, setIntention] = useState('')
  const [reflection, setReflection] = useState('')
  const [exercise, setExercise] = useState('')
  const [videoUrl, setVideoUrl] = useState('')
  const [materials, setMaterials] = useState([{ ...emptyMaterial }])
  const [order, setOrder] = useState(0)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [loadingData, setLoadingData] = useState(true)

  useEffect(() => {
    const loadLesson = async () => {
      try {
        if (editLessonId) {
        const lesson = await getLessonById(courseId, moduleId, editLessonId)
        if (lesson) {
          setTitle(lesson.titulo || lesson.title || '')
          setContent(lesson.content || '')
          setIntention(lesson.intention || '')
          setReflection(lesson.reflection || '')
          setExercise(lesson.exercise || '')
          setVideoUrl(lesson.videoUrl || '')
          setMaterials(normalizeMaterialsFromLesson(lesson))
          setOrder(lesson.order || 0)
        }
        } else {
          const lessons = await getLessonsByModule(courseId, moduleId)
          const nextOrder = lessons.reduce((maxOrder, lesson) => {
            const lessonOrder = Number(lesson.order || 0)
            return Number.isFinite(lessonOrder) ? Math.max(maxOrder, lessonOrder) : maxOrder
          }, 0) + 1
          setOrder(nextOrder)
        }
      } catch (error) {
        console.error('Error cargando lección:', error)
        setError('Error al cargar la lección.')
      } finally {
        setLoadingData(false)
      }
    }

    loadLesson()
  }, [courseId, moduleId, editLessonId])

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!title.trim()) {
      setError('El titulo es necesario')
      return
    }

    setSaving(true)
    setError('')

    const normalizedMaterials = materials
      .map((material) => ({
        title: material.title.trim(),
        url: material.url.trim(),
      }))
      .filter((material) => material.title || material.url)

    const invalidMaterial = normalizedMaterials.find((material) => material.url && !/^https:\/\/.+/i.test(material.url))

    if (invalidMaterial) {
      setError('La URL del material debe iniciar con https://')
      setSaving(false)
      return
    }

    if (normalizedMaterials.some((material) => !material.url)) {
      setError('Cada material necesita una URL para poder descargarse.')
      setSaving(false)
      return
    }

    const primaryMaterial = normalizedMaterials[0] || { title: '', url: '' }

    const lessonData = {
      titulo: title.trim(),
      content: sanitizeLessonContent(content),
      intention,
      reflection,
      exercise,
      videoUrl: videoUrl.trim(),
      materialUrl: primaryMaterial.url,
      materialTitle: primaryMaterial.title,
      materials: normalizedMaterials,
      order,
    }

    try {
      if (isEditing) {
        await updateLesson(courseId, moduleId, editLessonId, lessonData)
      } else {
        await createLesson(courseId, moduleId, lessonData)
      }

      navigate(`/course/${courseId}/module/${moduleId}`)
    } catch (error) {
      console.error('Error guardando lección:', error)
      setError('Error al guardar la lección. Intenta de nuevo.')
    } finally {
      setSaving(false)
    }
  }

  const updateMaterial = (index, field, value) => {
    setMaterials((currentMaterials) => currentMaterials.map((material, materialIndex) => (
      materialIndex === index ? { ...material, [field]: value } : material
    )))
  }

  const addMaterial = () => {
    setMaterials((currentMaterials) => [...currentMaterials, { ...emptyMaterial }])
  }

  const removeMaterial = (index) => {
    setMaterials((currentMaterials) => {
      if (currentMaterials.length === 1) return [{ ...emptyMaterial }]
      return currentMaterials.filter((_, materialIndex) => materialIndex !== index)
    })
  }

  if (loadingData) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin h-8 w-8 border-4 border-indigo-600 border-t-transparent rounded-full" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-indigo-50 via-white to-purple-50 p-6">
      <div className="max-w-2xl mx-auto bg-white rounded-2xl shadow-sm border border-slate-200 p-8">
        <h1 className="text-2xl font-bold text-slate-800 mb-6">
          {isEditing ? 'Editar lección' : 'Crear lección'}
        </h1>

        {error && (
          <div className="bg-red-50 text-red-600 p-3 rounded-lg mb-4 text-sm border border-red-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Titulo *</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
              placeholder="Título de la lección"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Orden</label>
            <input
              type="number"
              value={order}
              onChange={(e) => setOrder(parseInt(e.target.value, 10) || 0)}
              className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
              placeholder="0"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Intencion</label>
            <textarea
              value={intention}
              onChange={(e) => setIntention(e.target.value)}
              rows={2}
              className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
              placeholder="Intención de la lección"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">URL del video (opcional)</label>
            <input
              type="url"
              value={videoUrl}
              onChange={(e) => setVideoUrl(e.target.value)}
              className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
              placeholder="YouTube, Vimeo, Loom o Google Drive compartido"
            />
            <p className="mt-1 text-xs text-slate-500">
              Para Google Drive, usa un archivo compartido con enlace. Si el video es privado, Drive no permitirá reproducirlo aquí.
            </p>
          </div>

          <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-4 space-y-3">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Materiales descargables (opcional)</label>
              <p className="text-xs text-slate-500">
                Puedes agregar uno o varios archivos. Si no agregas material, el alumno no verá esta sección.
              </p>
            </div>

            {materials.map((material, index) => (
              <div key={index} className="rounded-xl border border-indigo-100 bg-white p-3 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-semibold text-slate-700">Material {index + 1}</p>
                  <button
                    type="button"
                    onClick={() => removeMaterial(index)}
                    className="rounded-lg border border-slate-200 px-3 py-1 text-sm font-medium text-slate-500 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                  >
                    Quitar
                  </button>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">URL del archivo</label>
                  <input
                    type="url"
                    value={material.url}
                    onChange={(e) => updateMaterial(index, 'url', e.target.value)}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none bg-white"
                    placeholder="https://... PDF, imagen o archivo"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Nombre del botón (opcional)</label>
                  <input
                    type="text"
                    value={material.title}
                    onChange={(e) => updateMaterial(index, 'title', e.target.value)}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none bg-white"
                    placeholder="Descargar guía de la lección"
                  />
                </div>
              </div>
            ))}

            <button
              type="button"
              onClick={addMaterial}
              className="rounded-lg border border-indigo-200 bg-white px-4 py-2 text-sm font-semibold text-indigo-600 transition hover:bg-indigo-50"
            >
              Agregar otro material
            </button>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Contenido</label>
            <RichTextEditor content={content} onChange={setContent} />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Ejercicio / Practica</label>
            <textarea
              value={exercise}
              onChange={(e) => setExercise(e.target.value)}
              rows={3}
              className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
              placeholder="Instrucciones para la práctica"
            />
          </div>

          <div className="flex gap-4 pt-4">
            <button
              type="submit"
              disabled={saving}
              className="bg-indigo-600 text-white px-6 py-2 rounded-lg hover:bg-indigo-700 transition disabled:opacity-50 font-medium"
            >
              {saving ? 'Guardando...' : isEditing ? 'Actualizar lección' : 'Guardar lección'}
            </button>
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="bg-slate-200 text-slate-700 px-6 py-2 rounded-lg hover:bg-slate-300 transition font-medium"
            >
              Cancelar
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default CreateLesson
