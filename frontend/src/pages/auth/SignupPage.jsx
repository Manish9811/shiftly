import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import AuthLayout from '../../components/layout/AuthLayout'
import PasswordField from '../../components/auth/PasswordField'
import FormAlert from '../../components/auth/FormAlert'
import { Button, TextField } from '../../components/ui'
import { useAuth } from '../../context/AuthContext'
import { isValidEmail, classNames } from '../../utils/format'

// Password rules shown live under the field
const passwordRules = [
  { test: (p) => p.length >= 8, label: 'At least 8 characters' },
  { test: (p) => /[A-Za-z]/.test(p) && /\d/.test(p), label: 'Contains a letter and a number' },
]

function validate(form) {
  const errors = {}
  if (form.name.trim().length < 2) errors.name = 'Please enter your full name.'
  if (form.companyName.trim().length < 2) errors.companyName = 'Please enter your company name.'
  if (!form.email.trim()) errors.email = 'Email is required.'
  else if (!isValidEmail(form.email)) errors.email = 'Enter a valid email address.'
  if (!passwordRules.every((r) => r.test(form.password))) errors.password = 'Password doesn’t meet the requirements below.'
  if (!form.confirm) errors.confirm = 'Please confirm your password.'
  else if (form.confirm !== form.password) errors.confirm = 'Passwords don’t match.'
  return errors
}

export default function SignupPage() {
  const { signup } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ name: '', companyName: '', email: '', password: '', confirm: '' })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [loading, setLoading] = useState(false)

  const update = (field) => (e) => setForm({ ...form, [field]: e.target.value })

  async function handleSubmit(e) {
    e.preventDefault()
    const found = validate(form)
    setErrors(found)
    setFormError('')
    if (Object.keys(found).length) return
    setLoading(true)
    try {
      const result = await signup({
        name: form.name.trim(),
        companyName: form.companyName.trim(),
        email: form.email.trim(),
        password: form.password,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      })
      navigate(`/verify-email?email=${encodeURIComponent(result.email)}`, { state: { emailSent: result.emailSent, emailMessage: result.emailMessage } })
    } catch (err) {
      // An unverified account already exists: send them to the code screen
      if (err.code === 'UNVERIFIED_EXISTS') {
        navigate(`/verify-email?email=${encodeURIComponent(form.email.trim().toLowerCase())}`, { state: { emailMessage: err.message, resendFirst: true } })
        return
      }
      if (err.details) setErrors(err.details)
      setFormError(err.message)
      setLoading(false)
    }
  }

  return (
    <AuthLayout title="Create your account" subtitle="Start scheduling your team in a few clicks.">
      <FormAlert>{formError}</FormAlert>
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <TextField label="Full name" autoComplete="name" value={form.name} onChange={update('name')} error={errors.name} required />
        <TextField label="Company name" autoComplete="organization" value={form.companyName} onChange={update('companyName')} error={errors.companyName} hint="A new organization is created and you become its admin." required />
        <TextField label="Work email" type="email" autoComplete="email" value={form.email} onChange={update('email')} error={errors.email} required />
        <div>
          <PasswordField label="Password" autoComplete="new-password" value={form.password} onChange={update('password')} error={errors.password} required />
          <ul className="mt-2 space-y-1" aria-label="Password requirements">
            {passwordRules.map((rule) => {
              const ok = rule.test(form.password)
              return (
                <li key={rule.label} className={classNames('flex items-center gap-2 text-xs', ok ? 'text-emerald-700' : 'text-slate-500')}>
                  <span aria-hidden="true">{ok ? '✓' : '•'}</span> {rule.label}
                  <span className="sr-only">{ok ? '(met)' : '(not met)'}</span>
                </li>
              )
            })}
          </ul>
        </div>
        <PasswordField label="Confirm password" autoComplete="new-password" value={form.confirm} onChange={update('confirm')} error={errors.confirm} required />
        <Button type="submit" className="w-full" loading={loading}>Create account</Button>
      </form>
      <p className="mt-4 text-center text-xs text-slate-500">
        We’ll email you a 6-digit code to verify your address.
      </p>
      <p className="mt-8 text-center text-sm text-slate-600">
        Already have an account? <Link to="/login" className="font-semibold text-brand-700 hover:underline">Sign in</Link>
      </p>
    </AuthLayout>
  )
}
