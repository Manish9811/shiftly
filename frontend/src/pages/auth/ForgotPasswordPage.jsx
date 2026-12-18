import { useState } from 'react'
import { Link } from 'react-router-dom'
import { MailCheck } from 'lucide-react'
import AuthLayout from '../../components/layout/AuthLayout'
import FormAlert from '../../components/auth/FormAlert'
import { Button, TextField } from '../../components/ui'
import { useAuth } from '../../context/AuthContext'
import { isValidEmail } from '../../utils/format'

export default function ForgotPasswordPage() {
  const { requestPasswordReset } = useAuth()
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [formError, setFormError] = useState('')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState(null)

  async function handleSubmit(e) {
    e.preventDefault()
    if (!email.trim()) return setError('Email is required.')
    if (!isValidEmail(email)) return setError('Enter a valid email address.')
    setError('')
    setFormError('')
    setLoading(true)
    try {
      setResult(await requestPasswordReset(email.trim()))
    } catch (err) {
      setFormError(err.message)
    } finally {
      setLoading(false)
    }
  }

  if (result) {
    return (
      <AuthLayout title="Check your inbox">
        <div role="status" className="rounded-xl border border-slate-200 bg-white p-6 text-center shadow-sm">
          <MailCheck className="mx-auto h-10 w-10 text-brand-600" aria-hidden="true" />
          <p className="mt-3 text-sm text-slate-700">
            If an account exists for <span className="font-semibold">{email}</span>, we’ve sent a link to reset your password. It’s valid for 1 hour.
          </p>
          {!result.emailSent && result.emailMessage && <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">{result.emailMessage}</p>}
        </div>
        <Link to="/login" className="mt-6 block text-center text-sm font-semibold text-brand-700 hover:underline">← Back to sign in</Link>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout title="Reset your password" subtitle="Enter your email and we’ll send you a reset link.">
      <FormAlert>{formError}</FormAlert>
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <TextField label="Email" type="email" autoComplete="email" value={email} onChange={(e) => { setEmail(e.target.value); setError('') }} error={error} required />
        <Button type="submit" className="w-full" loading={loading}>Send reset link</Button>
      </form>
      <Link to="/login" className="mt-8 block text-center text-sm font-medium text-slate-500 hover:text-slate-700">← Back to sign in</Link>
    </AuthLayout>
  )
}
