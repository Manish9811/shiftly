import { useState } from 'react'
import PasswordField from './PasswordField'
import FormAlert from './FormAlert'
import { Button } from '../ui'

/** New password + confirmation, used by the reset-password and accept-invite pages */
export default function SetPasswordForm({ submitLabel, onSubmit }) {
  const [form, setForm] = useState({ password: '', confirm: '' })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    const found = {}
    if (form.password.length < 8 || !/[A-Za-z]/.test(form.password) || !/\d/.test(form.password)) found.password = 'Use at least 8 characters with a letter and a number.'
    if (form.confirm !== form.password) found.confirm = 'Passwords don’t match.'
    setErrors(found)
    setFormError('')
    if (Object.keys(found).length) return
    setLoading(true)
    try {
      await onSubmit(form.password)
    } catch (err) {
      setFormError(err.message)
      setLoading(false)
    }
  }

  return (
    <>
      <FormAlert>{formError}</FormAlert>
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <PasswordField label="New password" autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} error={errors.password} required />
        <PasswordField label="Confirm password" autoComplete="new-password" value={form.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })} error={errors.confirm} required />
        <Button type="submit" className="w-full" loading={loading}>{submitLabel}</Button>
      </form>
    </>
  )
}
