import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'

function FullPageSpinner() {
  return (
    <div role="status" className="flex min-h-screen items-center justify-center">
      <span className="h-8 w-8 animate-spin rounded-full border-4 border-brand-200 border-t-brand-600" aria-hidden="true" />
      <span className="sr-only">Loading…</span>
    </div>
  )
}

/**
 * Sends signed-out visitors to /login (remembering where they wanted to go).
 * The API checks the login cookie on every request too — this only controls what's shown.
 */
export function ProtectedRoute() {
  const { isAuthenticated, status } = useAuth()
  const location = useLocation()
  if (status === 'loading') return <FullPageSpinner />
  if (!isAuthenticated) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  return <Outlet />
}

/** Keeps signed-in users away from login/sign-up pages */
export function PublicOnlyRoute() {
  const { isAuthenticated, status } = useAuth()
  const location = useLocation()
  if (status === 'loading') return <FullPageSpinner />
  // After signing in, go back to the page the user originally asked for
  if (isAuthenticated) return <Navigate to={location.state?.from || '/dashboard'} replace />
  return <Outlet />
}
