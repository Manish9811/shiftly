import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import AuthLayout from '../../components/layout/AuthLayout'
import FormAlert from '../../components/auth/FormAlert'
import SetPasswordForm from '../../components/auth/SetPasswordForm'
import { useAuth } from '../../context/AuthContext'

/** Opened from an invitation email: /accept-invite?token=... */
export default function AcceptInvitePage() {
  const [params] = useSearchParams()
  const token = params.get('token') || ''
  const { acceptInvite, startSession } = useAuth()
  const navigate = useNavigate()

  return (
    <AuthLayout title="Join your team on Shiftly" subtitle="Choose a password to see your shifts, clock in and request leave.">
      {!token ? (
        <FormAlert>This invitation link is incomplete. Ask your manager to send a new one.</FormAlert>
      ) : (
        <SetPasswordForm
          submitLabel="Create my login"
          onSubmit={async (password) => {
            startSession(await acceptInvite(token, password))
            navigate('/dashboard', { replace: true })
          }}
        />
      )}
      <p className="mt-8 text-center text-sm text-slate-600">
        Already set up? <Link to="/login" className="font-semibold text-brand-700 hover:underline">Sign in</Link>
      </p>
    </AuthLayout>
  )
}
