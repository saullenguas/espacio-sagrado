import { Link, useLocation } from 'react-router-dom'

const routeNames = {
  '/': 'Inicio',
  '/login': 'Iniciar sesión',
  '/registro': 'Registro',
  '/suscribirse': 'Cursos disponibles',
  '/course': 'Curso',
  '/module': 'Módulo',
  '/lesson': 'Lección',
}

function Breadcrumbs() {
  const location = useLocation()
  const pathnames = location.pathname.split('/').filter((x) => x)

  if (pathnames.length === 0) return null // No mostrar en inicio

  const items = pathnames
    .map((value, index) => {
      const path = `/${pathnames.slice(0, index + 1).join('/')}`
      const segmentName = routeNames[`/${value}`]
      const fullPathName = routeNames[path]
      const looksLikeId = /^[a-zA-Z0-9_-]{12,}$/.test(value)

      if (looksLikeId) return null

      return {
        path,
        name: fullPathName || segmentName || value,
      }
    })
    .filter(Boolean)

  return (
    <nav className="text-sm text-slate-500 mb-4 overflow-hidden">
      <ol className="flex items-center gap-2 overflow-hidden whitespace-nowrap">
        <li>
          <Link to="/" className="hover:text-indigo-600 transition">
            Inicio
          </Link>
        </li>
        {items.map(({ path, name }, index) => {
          const isLast = index === items.length - 1

          return (
            <li key={path} className="flex min-w-0 items-center gap-2">
              <span className="text-slate-300">/</span>
              {isLast ? (
                <span className="truncate text-slate-700 font-medium">{name}</span>
              ) : (
                <Link to={path} className="hover:text-indigo-600 transition truncate">
                  {name}
                </Link>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

export default Breadcrumbs
