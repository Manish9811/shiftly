import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import AppLayout from './components/layout/AppLayout'
import { ProtectedRoute, PublicOnlyRoute } from './components/layout/RouteGuards'
import LoginPage from './pages/auth/LoginPage'
const SignupPage = lazy(() => import('./pages/auth/SignupPage'))
const VerifyEmailPage = lazy(() => import('./pages/auth/VerifyEmailPage'))
const ForgotPasswordPage = lazy(() => import('./pages/auth/ForgotPasswordPage'))
const ResetPasswordPage = lazy(() => import('./pages/auth/ResetPasswordPage'))
const AcceptInvitePage = lazy(() => import('./pages/auth/AcceptInvitePage'))
const DashboardPage = lazy(() => import('./pages/DashboardPage'))
const SchedulePage = lazy(() => import('./pages/SchedulePage'))
const TimeClockPage = lazy(() => import('./pages/TimeClockPage'))
const TimesheetsPage = lazy(() => import('./pages/TimesheetsPage'))
const TimesheetDetailPage = lazy(() => import('./pages/TimesheetDetailPage'))
const LeavePage = lazy(() => import('./pages/LeavePage'))
const TasksPage = lazy(() => import('./pages/TasksPage'))
const NewsfeedPage = lazy(() => import('./pages/NewsfeedPage'))
const PeoplePage = lazy(() => import('./pages/PeoplePage'))
const EmployeeProfilePage = lazy(() => import('./pages/EmployeeProfilePage'))
const LocationsPage = lazy(() => import('./pages/LocationsPage'))
const ReportsPage = lazy(() => import('./pages/ReportsPage'))
const SettingsPage = lazy(() => import('./pages/SettingsPage'))
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'))

function PageLoading() {
  return (
    <div role="status" className="flex min-h-[50vh] items-center justify-center">
      <span className="h-8 w-8 animate-spin rounded-full border-4 border-brand-200 border-t-brand-600" aria-hidden="true" />
      <span className="sr-only">Loading…</span>
    </div>
  )
}

export default function App() {
  return (
    // Pages are downloaded on demand (code splitting) to keep the first load fast
    <Suspense fallback={<PageLoading />}>
    <Routes>
      {/* Auth pages (only for signed-out visitors) */}
      <Route element={<PublicOnlyRoute />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/accept-invite" element={<AcceptInvitePage />} />
      </Route>
      {/* OTP page is reachable right after sign-up, before a session exists */}
      <Route path="/verify-email" element={<VerifyEmailPage />} />

      {/* Main app (signed-in only) */}
      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/schedule" element={<SchedulePage />} />
          <Route path="/time-clock" element={<TimeClockPage />} />
          <Route path="/timesheets" element={<TimesheetsPage />} />
          <Route path="/timesheets/:id" element={<TimesheetDetailPage />} />
          <Route path="/leave" element={<LeavePage />} />
          <Route path="/tasks" element={<TasksPage />} />
          <Route path="/newsfeed" element={<NewsfeedPage />} />
          <Route path="/people" element={<PeoplePage />} />
          <Route path="/people/:id" element={<EmployeeProfilePage />} />
          <Route path="/locations" element={<LocationsPage />} />
          <Route path="/reports" element={<ReportsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>

      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
    </Suspense>
  )
}
