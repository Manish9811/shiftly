import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { CheckCircle2 } from 'lucide-react'
import AuthLayout from '../../components/layout/AuthLayout'
import FormAlert from '../../components/auth/FormAlert'
import SetPasswordForm from '../../components/auth/SetPasswordForm'
import { useAuth } from '../../context/AuthContext'

/** Opened from the password reset email: /reset-password?token=... */
export default function ResetPasswordPage() {
  const [params] = useSearchParams()
  const token = params.get('token') || ''
  const { resetPassword } = useAuth()
  const [done, setDone] = useState(false)

  if (done) {
    return (
      <AuthLayout title="Password updated">
        <div role="status" className="flex flex-col items-center rounded-xl border border-emerald-200 bg-emerald-50 p-8 text-center">
          <CheckCircle2 className="h-12 w-12 text-emerald-600" aria-hidden="true" />
          <p className="mt-3 text-sm text-emerald-900">You can now sign in with your new password. Other devices have been signed out.</p>
        </div>
        <Link to="/login" className="mt-6 block text-center text-sm font-semibold text-brand-700 hover:underline">Go to sign in</Link>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout title="Choose a new password" subtitle="Enter a new password for your Shiftly account.">
      {!token ? (
        <FormAlert>This reset link is incomplete. <Link to="/forgot-password" className="font-semibold underline">Request a new one</Link>.</FormAlert>
      ) : (
        <SetPasswordForm
          submitLabel="Update password"
          onSubmit={async (password) => {
            await resetPassword(token, password)
            setDone(true)
          }}
        />
      )}
      <Link to="/login" className="mt-8 block text-center text-sm font-medium text-slate-500 hover:text-slate-700">← Back to sign in</Link>
    </AuthLayout>
  )
}
