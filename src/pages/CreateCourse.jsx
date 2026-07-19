import { useState, useEffect } from "react"
import { useNavigate, useSearchParams } from "react-router-dom"
import { createCourse, getCourseById, updateCourse } from "../services/courseService"
import { promotionFromForm, promotionToForm } from "../services/promotionService"

const emptyPromotionForm = {
  label: "",
  percent: "",
  startsAt: "",
  endsAt: "",
}

const emptyPresentationForm = {
  openingPhrase: "",
  introText: "",
  includesText: "",
  journeyText: "",
  idealForText: "",
  preparationText: "",
  benefitsText: "",
  closingPhrase: "",
}

const PRESENTATION_INTRO_LIMIT = 2000

const normalizePresentation = (presentation) => {
  const clean = Object.fromEntries(
    Object.keys(emptyPresentationForm).map((key) => [key, (presentation?.[key] || "").trim()])
  )

  return Object.values(clean).some(Boolean) ? clean : null
}

function CreateCourse() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()

  const editCourseId = searchParams.get("editCourse")
  const isEditing = Boolean(editCourseId)

  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [imageUrl, setImageUrl] = useState("")
  const [introVideoUrl, setIntroVideoUrl] = useState("")
  const [imagePreviewError, setImagePreviewError] = useState(false)
  const [priceMXN, setPriceMXN] = useState("")
  const [priceUSD, setPriceUSD] = useState("")
  const [promotionForm, setPromotionForm] = useState(emptyPromotionForm)
  const [presentationForm, setPresentationForm] = useState(emptyPresentationForm)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    if (!editCourseId) return

    const loadCourse = async () => {
      try {
        const data = await getCourseById(editCourseId)
        if (data) {
          setTitle(data.titulo || "")
          setDescription(data.Descripción || "")
          setImageUrl(data.imagen_url || "")
          setImagePreviewError(false)
          setIntroVideoUrl(data.introVideoUrl || "")
          setPriceMXN(data.pricing?.mxn || "")
          setPriceUSD(data.pricing?.usd || "")
          setPromotionForm(promotionToForm(data.promotion))
          setPresentationForm({ ...emptyPresentationForm, ...(data.presentation || {}) })
        }
      } catch (err) {
        console.error("Error cargando curso:", err)
        setError("No se pudo cargar el curso.")
      }
    }

    loadCourse()
  }, [editCourseId])

  const handleSubmit = async (e) => {
    e.preventDefault()

    if (!title.trim()) {
      setError("El nombre del curso es obligatorio")
      return
    }

    setSaving(true)
    setError("")

    try {
      const courseData = {
        titulo: title.trim(),
        Descripción: description.trim(),
        imagen_url: imageUrl.trim(),
        introVideoUrl: introVideoUrl.trim(),
        pricing: {
          mxn: Number(priceMXN) || 0,
          usd: Number(priceUSD) || 0,
        },
        promotion: promotionFromForm(promotionForm),
        presentation: normalizePresentation(presentationForm),
      }

      if (isEditing) {
        await updateCourse(editCourseId, courseData)
      } else {
        await createCourse(courseData)
      }

      navigate("/")
    } catch (err) {
      console.error("Error guardando curso:", err)
      setError("Error al guardar el curso. Intenta de nuevo.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-indigo-50 via-white to-purple-50 p-6">
      <div className="max-w-xl mx-auto bg-white rounded-2xl shadow-sm border border-slate-200 p-8">
        <h1 className="text-2xl font-bold text-slate-800 mb-6">
          {isEditing ? "Editar Curso" : "Crear Curso"}
        </h1>

        {error && (
          <div className="bg-red-50 text-red-600 p-3 rounded-lg mb-4 text-sm border border-red-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Nombre del curso *
            </label>
            <input
              type="text"
              placeholder="Ej: Meditación Guiada"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Descripción
            </label>
            <textarea
              placeholder="Descripción del curso..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
              className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              URL de la imagen del curso
            </label>
            <input
              type="url"
              placeholder="https://ejemplo.com/imagen.jpg"
              value={imageUrl}
              onChange={(e) => {
                setImageUrl(e.target.value)
                setImagePreviewError(false)
              }}
              className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
            />
            {imageUrl && !imagePreviewError && (
              <div className="mt-2 flex items-center gap-3">
                <img
                  src={imageUrl}
                  alt="Vista previa"
                  className="h-16 w-16 object-cover rounded-lg border border-slate-200"
                  onError={() => setImagePreviewError(true)}
                  onLoad={() => setImagePreviewError(false)}
                />
                <span className="text-xs text-slate-400">Vista previa</span>
              </div>
            )}
            {imageUrl && imagePreviewError && (
              <p className="mt-2 text-xs text-amber-600">
                No pudimos mostrar la vista previa, pero puedes guardar la URL si es correcta.
              </p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              URL de video introductorio (opcional)
            </label>
            <input
              type="url"
              placeholder="https://youtube.com/... o https://vimeo.com/..."
              value={introVideoUrl}
              onChange={(e) => setIntroVideoUrl(e.target.value)}
              className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
            />
            <p className="text-xs text-slate-400 mt-1">
              Este video puede ser público o no listado; se mostrará como invitación al curso.
            </p>
          </div>

          <section className="rounded-2xl border border-amber-100 bg-gradient-to-br from-amber-50/70 via-white to-orange-50/50 p-5 space-y-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-800">Presentación para nuevos alumnos</h2>
              <p className="mt-1 text-sm text-slate-500">
                Opcional. Esta plantilla ayuda a explicar la esencia del curso para quienes aún no lo conocen.
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Frase de apertura
              </label>
              <input
                type="text"
                placeholder="Una experiencia guiada para recordar quién eres cuando el ruido se detiene."
                value={presentationForm.openingPhrase}
                onChange={(e) => setPresentationForm({ ...presentationForm, openingPhrase: e.target.value })}
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Presentación profunda
              </label>
              <textarea
                placeholder="Describe la esencia del curso, qué acompaña y qué puede abrir en quien lo recorre."
                value={presentationForm.introText}
                maxLength={PRESENTATION_INTRO_LIMIT}
                onChange={(e) => setPresentationForm({ ...presentationForm, introText: e.target.value })}
                rows={5}
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
              />
              <p className="mt-1 text-right text-xs text-slate-400">
                {presentationForm.introText.length} / {PRESENTATION_INTRO_LIMIT} caracteres
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Qué incluye
              </label>
              <textarea
                placeholder={"Acceso a las grabaciones\nBitácora del viaje en PDF\nMantras de integración\nMateriales descargables"}
                value={presentationForm.includesText}
                onChange={(e) => setPresentationForm({ ...presentationForm, includesText: e.target.value })}
                rows={4}
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
              />
              <p className="mt-1 text-xs text-slate-400">Una línea por elemento.</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Recorrido de la experiencia
              </label>
              <textarea
                placeholder={"La Semilla de Luz | El recuerdo de aquello que nunca se perdió\nEsencia Primordial | La voz interior que comienza a despertar"}
                value={presentationForm.journeyText}
                onChange={(e) => setPresentationForm({ ...presentationForm, journeyText: e.target.value })}
                rows={4}
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
              />
              <p className="mt-1 text-xs text-slate-400">Usa el separador | entre título y descripción.</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Esta experiencia es para ti si...
              </label>
              <textarea
                placeholder={"Necesitas regalarte un momento de calma\nSientes que estás atravesando un cambio\nTe atrae el arte como herramienta de autoconocimiento"}
                value={presentationForm.idealForText}
                onChange={(e) => setPresentationForm({ ...presentationForm, idealForText: e.target.value })}
                rows={4}
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
              />
              <p className="mt-1 text-xs text-slate-400">Una línea por punto.</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Cómo prepararte
              </label>
              <textarea
                placeholder="Reserva un espacio tranquilo, prepara agua y permite que la experiencia haga su labor sin exigirte nada."
                value={presentationForm.preparationText}
                onChange={(e) => setPresentationForm({ ...presentationForm, preparationText: e.target.value })}
                rows={3}
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Lo que puedes recibir
              </label>
              <textarea
                placeholder={"Mayor paz interior\nSensación de orden y claridad\nApertura del corazón\nIntegración de lo vivido"}
                value={presentationForm.benefitsText}
                onChange={(e) => setPresentationForm({ ...presentationForm, benefitsText: e.target.value })}
                rows={4}
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
              />
              <p className="mt-1 text-xs text-slate-400">Una línea por elemento.</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Frase de cierre
              </label>
              <textarea
                placeholder="El Origen no es un lugar al que regresar. Es una presencia que espera ser recordada."
                value={presentationForm.closingPhrase}
                onChange={(e) => setPresentationForm({ ...presentationForm, closingPhrase: e.target.value })}
                rows={2}
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
              />
            </div>
          </section>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Precio base MXN
              </label>
              <input
                type="number"
                min="0"
                step="1"
                placeholder="300"
                value={priceMXN}
                onChange={(e) => setPriceMXN(e.target.value)}
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
              />
              <p className="mt-1 text-xs text-slate-400">
                Este es el precio real de cobro para Stripe y MercadoPago.
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Referencia USD
              </label>
              <input
                type="number"
                min="0"
                step="1"
                placeholder="15"
                value={priceUSD}
                onChange={(e) => setPriceUSD(e.target.value)}
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
              />
              <p className="mt-1 text-xs text-slate-400">
                Opcional. Solo se muestra como referencia visual.
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-amber-100 bg-amber-50/50 p-4 space-y-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-800">Promoción del curso</h2>
              <p className="text-xs text-slate-500">Opcional. Si falta porcentaje o fechas, no se guardará promoción.</p>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Texto visible
              </label>
              <input
                type="text"
                placeholder="Promoción de lanzamiento"
                value={promotionForm.label}
                onChange={(e) => setPromotionForm({ ...promotionForm, label: e.target.value })}
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Descuento %
                </label>
                <input
                  type="number"
                  min="1"
                  max="99"
                  step="1"
                  placeholder="30"
                  value={promotionForm.percent}
                  onChange={(e) => setPromotionForm({ ...promotionForm, percent: e.target.value })}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Inicia
                </label>
                <input
                  type="datetime-local"
                  value={promotionForm.startsAt}
                  onChange={(e) => setPromotionForm({ ...promotionForm, startsAt: e.target.value })}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Termina
                </label>
                <input
                  type="datetime-local"
                  value={promotionForm.endsAt}
                  onChange={(e) => setPromotionForm({ ...promotionForm, endsAt: e.target.value })}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                />
              </div>
            </div>
          </div>

          <div className="flex gap-4 pt-4">
            <button
              type="submit"
              disabled={saving}
              className="bg-indigo-600 text-white px-6 py-2 rounded-lg hover:bg-indigo-700 transition disabled:opacity-50 font-medium"
            >
              {saving ? "Guardando..." : isEditing ? "Actualizar Curso" : "Guardar Curso"}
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

export default CreateCourse


