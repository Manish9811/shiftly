// ---------------------------------------------------------------------------
// Authentication state
// ---------------------------------------------------------------------------
// The login token lives in an HTTP-only cookie set by the API, so this context
// never stores it. On load we ask GET /api/auth/me who is signed in; that's how
// the session survives a page refresh.
// ---------------------------------------------------------------------------
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import * as authService from '../services/authService'
import { DEMO_ACCOUNT } from '../constants'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [me, setMe] = useState(null) // { user, employee, company, accessLevel, permissions }
  const [status, setStatus] = useState('loading') // 'loading' | 'ready'

  // Restore the session when the app first loads
  useEffect(() => {
    authService
      .getMe()
      .then(setMe)
      .catch(() => setMe(null))
      .finally(() => setStatus('ready'))
  }, [])

  // Any API call that comes back 401 signs the user out locally
  useEffect(() => {
    const onUnauthorized = () => setMe(null)
    window.addEventListener('shiftly:unauthorized', onUnauthorized)
    return () => window.removeEventListener('shiftly:unauthorized', onUnauthorized)
  }, [])

  const login = useCallback(async (email, password) => {
    setMe(await authService.login(email.trim(), password))
  }, [])

  const loginAsDemo = useCallback(() => login(DEMO_ACCOUNT.email, DEMO_ACCOUNT.password), [login])

  const refreshMe = useCallback(async () => {
    setMe(await authService.getMe())
  }, [])

  const logout = useCallback(async () => {
    try {
      await authService.logout()
    } finally {
      setMe(null)
    }
  }, [])

  const value = useMemo(
    () => ({
      me,
      status,
      isAuthenticated: Boolean(me),
      // Small summary used across the UI
      session: me ? { name: `${me.employee.firstName} ${me.employee.lastName}`.trim(), email: me.user.email, employeeId: me.employee.id } : null,
      login,
      loginAsDemo,
      logout,
      refreshMe,
      /** Signs in with the payload returned by verify-email / accept-invite */
      startSession: setMe,
      signup: authService.register,
      verifyEmail: authService.verifyEmail,
      resendCode: authService.resendOtp,
      requestPasswordReset: authService.forgotPassword,
      resetPassword: authService.resetPassword,
      acceptInvite: authService.acceptInvite,
      changePassword: authService.changePassword,
    }),
    [me, status, login, loginAsDemo, logout, refreshMe]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  return useContext(AuthContext)
}
