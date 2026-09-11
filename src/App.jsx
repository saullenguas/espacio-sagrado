import { Routes, Route, Navigate } from "react-router-dom"
import { lazy, Suspense, useEffect } from "react"
import { PrivateRoute } from "./components/PrivateRoute"
import { prefetchCourses } from "./services/courseService"
import ScrollToTop from "./components/ScrollToTop"

const Layout = lazy(() => import("./components/Layout"))
const Login = lazy(() => import("./pages/Login"))
const Register = lazy(() => import("./pages/Register"))
const Dashboard = lazy(() => import("./pages/Dashboard"))
const Course = lazy(() => import("./pages/Course"))
const Module = lazy(() => import("./pages/Module"))
const Lesson = lazy(() => import("./pages/Lesson"))
const CreateCourse = lazy(() => import("./pages/CreateCourse"))
const CreateModule = lazy(() => import("./pages/CreateModule"))
const CreateLesson = lazy(() => import("./pages/CreateLesson"))
const loadSubscribe = () => import("./pages/Subscribe")
const Subscribe = lazy(loadSubscribe)
const Admin = lazy(() => import("./pages/Admin"))
const AdminSettings = lazy(() => import("./pages/AdminSettings"))
const ResetPassword = lazy(() => import("./pages/ResetPassword"))
const Checkout = lazy(() => import("./pages/Checkout"))
const PagoExitoso = lazy(() => import("./pages/PagoExitoso"))
const Profile = lazy(() => import("./pages/Profile"))
const CompleteProfile = lazy(() => import("./pages/CompleteProfile"))
const LandingPage = lazy(() => import("./pages/LandingPage"))
const EventPage = lazy(() => import("./pages/EventPage"))

function App() {
  useEffect(() => {
    const timer = window.setTimeout(() => {
      loadSubscribe()
      prefetchCourses()
    }, 1200)

    return () => window.clearTimeout(timer)
  }, [])

  return (
    <Suspense
      fallback={
        <div className="flex justify-center items-center h-screen bg-slate-50">
          <div className="animate-spin h-12 w-12 border-4 border-indigo-600 border-t-transparent rounded-full"></div>
        </div>
      }
    >
      <ScrollToTop />
      <Routes>
        <Route path="/bienvenida" element={<LandingPage />} />
        <Route element={<Layout />}>
          {/* 🟢 RUTAS PÚBLICAS */}
          <Route path="/login" element={<Login />} />
          <Route path="/registro" element={<Register />} />
          <Route path="/" element={<Dashboard />} />
          <Route path="/evento/:eventId" element={<EventPage />} />
          <Route path="/course/:id" element={<Course />} />
          <Route path="/suscribirse" element={<Subscribe />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route
            path="/completar-perfil"
            element={
              <PrivateRoute>
                <CompleteProfile />
              </PrivateRoute>
            }
          />
          <Route path="/checkout" element={<Checkout />} />
          <Route path="/pago-exitoso" element={<PagoExitoso />} />

          {/* 🔵 RUTAS PROTEGIDAS */}
          <Route
            path="/course/:courseId/module/:moduleId"
            element={
              <PrivateRoute>
                <Module />
              </PrivateRoute>
            }
          />
          <Route
            path="/course/:courseId/lesson/:lessonId"
            element={
              <PrivateRoute>
                <Lesson />
              </PrivateRoute>
            }
          />
          <Route
            path="/perfil"
            element={
              <PrivateRoute>
                <Profile />
              </PrivateRoute>
            }
          />

          {/* 👑 RUTAS DE ADMIN */}
          <Route
            path="/admin"
            element={
              <PrivateRoute requiredRole="admin">
                <Admin />
              </PrivateRoute>
            }
          />
          <Route
            path="/admin/settings"
            element={
              <PrivateRoute requiredRole="admin">
                <AdminSettings />
              </PrivateRoute>
            }
          />
          <Route
            path="/create-course"
            element={
              <PrivateRoute requiredRole="admin">
                <CreateCourse />
              </PrivateRoute>
            }
          />
          <Route
            path="/create-module/:courseId"
            element={
              <PrivateRoute requiredRole="admin">
                <CreateModule />
              </PrivateRoute>
            }
          />
          <Route
            path="/create-lesson/:courseId/:moduleId"
            element={
              <PrivateRoute requiredRole="admin">
                <CreateLesson />
              </PrivateRoute>
            }
          />

          {/* 🔴 CUALQUIER OTRA RUTA */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </Suspense>
  )
}

export default App