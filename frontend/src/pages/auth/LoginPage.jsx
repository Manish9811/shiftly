import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Sparkles } from 'lucide-react'
import AuthLayout from '../../components/layout/AuthLayout'
import PasswordField from '../../components/auth/PasswordField'
import FormAlert from '../../components/auth/FormAlert'
import { Button, TextField } from '../../components/ui'
import { useAuth } from '../../context/AuthContext'
import { DEMO_ACCOUNT, DEMO_ENABLED } from '../../constants'
import { isValidEmail } from '../../utils/format'

function validate({ email, password }) {
  const errors = {}
  if (!email.trim()) errors.email = 'Email is required.'
  else if (!isValidEmail(email)) errors.email = 'Enter a valid email address.'
  if (!password) errors.password = 'Password is required.'
  return errors
}

export default function LoginPage() {
  const { login, loginAsDemo } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const redirectTo = location.state?.from || '/dashboard'

  const [form, setForm] = useState({ email: '', password: '' })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState(null)
  const [loading, setLoading] = useState(false)
  const [demoLoading, setDemoLoading] = useState(false)

  const update = (field) => (e) => setForm({ ...form, [field]: e.target.value })

  async function handleSubmit(e) {
    e.preventDefault()
    const found = validate(form)
    setErrors(found)
    setFormError(null)
    if (Object.keys(found).length) return
    setLoading(true)
    try {
      await login(form.email, form.password)
      navigate(redirectTo, { replace: true })
    } catch (err) {
      setFormError(err)
    } finally {
      setLoading(false)
    }
  }

  async function handleDemo() {
    setDemoLoading(true)
    setFormError(null)
    try {
      await loginAsDemo()
      navigate(redirectTo, { replace: true })
    } catch (err) {
      setFormError(err.status === 401 ? new Error('The demo account isn’t set up on this server. Run `npm run db:seed` in the server folder.') : err)
      setDemoLoading(false)
    }
  }

  return (
    <AuthLayout title="Sign in to Shiftly" subtitle="Welcome back! Enter your details to continue.">
      <FormAlert>
        {formError && (
          <>
            {formError.message}{' '}
            {formError.code === 'EMAIL_NOT_VERIFIED' && (
              <Link to={`/verify-email?email=${encodeURIComponent(form.email.trim().toLowerCase())}`} className="font-semibold underline">
                Verify now
              </Link>
            )}
          </>
        )}
      </FormAlert>

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <TextField label="Email" type="email" autoComplete="email" value={form.email} onChange={update('email')} error={errors.email} required />
        <PasswordField label="Password" autoComplete="current-password" value={form.password} onChange={update('password')} error={errors.password} required />
        <div className="flex justify-end">
          <Link to="/forgot-password" className="text-sm font-medium text-brand-700 hover:underline">Forgot password?</Link>
        </div>
        <Button type="submit" className="w-full" loading={loading}>Sign in</Button>
      </form>

      {DEMO_ENABLED && (
        <>
          <div className="my-6 flex items-center gap-3 text-xs text-slate-400">
            <span className="h-px flex-1 bg-slate-200" /> or <span className="h-px flex-1 bg-slate-200" />
          </div>
          <Button variant="secondary" className="w-full" icon={Sparkles} loading={demoLoading} onClick={handleDemo}>
            Explore with the demo account
          </Button>
          <p className="mt-3 rounded-lg bg-slate-100 px-3 py-2 text-center text-xs text-slate-600">
            Demo login: <span className="font-mono font-semibold">{DEMO_ACCOUNT.email}</span> / <span className="font-mono font-semibold">{DEMO_ACCOUNT.password}</span>
          </p>
        </>
      )}

      <p className="mt-8 text-center text-sm text-slate-600">
        New to Shiftly? <Link to="/signup" className="font-semibold text-brand-700 hover:underline">Create an account</Link>
      </p>
    </AuthLayout>
  )
}
