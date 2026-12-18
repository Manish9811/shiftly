import { useEffect, useState } from 'react'
import { Button, Modal, SelectField, TextField } from '../ui'
import { useData } from '../../context/DataContext'
import { isValidEmail } from '../../utils/format'
import { todayISO } from '../../utils/date'
import { ACCESS_LEVELS } from '../../constants'
import { useCurrentUser } from '../../hooks/useLookups'
import FormAlert from '../auth/FormAlert'

const blank = { firstName: '', lastName: '', email: '', phone: '', roleId: '', locationId: '', teamId: '', accessLevel: 'EMPLOYEE', employmentType: 'Part-time', hourlyRate: '', startDate: '', emergencyContact: '', status: 'active' }

/** Add or edit an employee. Pass `employee` to edit. */
export default function EmployeeFormModal({ open, onClose, employee, onSave, limited = false }) {
  const { roles, locations, teams, employees } = useData()
  const [form, setForm] = useState(blank)
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const { accessLevel: myLevel } = useCurrentUser()

  useEffect(() => {
    if (open) {
      setForm(employee ? { ...blank, ...employee, teamId: employee.teamId || '', startDate: employee.startDate || '' } : { ...blank, startDate: todayISO() })
      setErrors({})
      setFormError('')
    }
  }, [open, employee])

  const set = (field) => (e) => {
    const value = e.target.value
    setForm((f) => {
      const next = { ...f, [field]: value }
      // Default the pay rate to the role's rate when choosing a role
      if (field === 'roleId' && (!f.hourlyRate || f.hourlyRate === roles.find((r) => r.id === f.roleId)?.hourlyRate)) {
        next.hourlyRate = roles.find((r) => r.id === value)?.hourlyRate ?? ''
      }
      if (field === 'locationId' && teams.find((t) => t.id === f.teamId)?.locationId !== value) next.teamId = ''
      return next
    })
  }

  async function handleSubmit(e) {
    e.preventDefault()
    const found = {}
    if (!form.firstName.trim()) found.firstName = 'First name is required.'
    if (!form.lastName.trim()) found.lastName = 'Last name is required.'
    if (!isValidEmail(form.email)) found.email = 'Enter a valid email.'
    else if (employees.some((x) => x.email.toLowerCase() === form.email.trim().toLowerCase() && x.id !== employee?.id)) found.email = 'Another employee already uses this email.'
    if (!limited) {
      if (!form.roleId) found.roleId = 'Choose a role.'
      if (!form.locationId) found.locationId = 'Choose a location.'
      if (form.hourlyRate === '' || Number(form.hourlyRate) < 0) found.hourlyRate = 'Enter a valid hourly rate.'
    }
    setErrors(found)
    if (Object.keys(found).length) return
    const data = limited
      ? { firstName: form.firstName.trim(), lastName: form.lastName.trim(), phone: form.phone, emergencyContact: form.emergencyContact }
      : {
          firstName: form.firstName.trim(), lastName: form.lastName.trim(), email: form.email.trim(), phone: form.phone, roleId: form.roleId, locationId: form.locationId,
          teamId: form.teamId || null, accessLevel: form.accessLevel, employmentType: form.employmentType, hourlyRate: Number(form.hourlyRate),
          startDate: form.startDate || null, emergencyContact: form.emergencyContact,
        }
    setSaving(true)
    setFormError('')
    try {
      await onSave(data)
    } catch (err) {
      if (err.details && typeof err.details === 'object') setErrors(err.details)
      setFormError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={employee ? 'Edit employee' : 'Add employee'}
      description={employee ? undefined : 'After adding them, use “Invite” on their profile to email a login link.'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="employee-form" loading={saving}>{employee ? 'Save changes' : 'Add employee'}</Button>
        </>
      }
    >
      <FormAlert>{formError}</FormAlert>
      <form id="employee-form" onSubmit={handleSubmit} noValidate className="grid gap-4 sm:grid-cols-2">
        <TextField label="First name" value={form.firstName} onChange={set('firstName')} error={errors.firstName} required />
        <TextField label="Last name" value={form.lastName} onChange={set('lastName')} error={errors.lastName} required />
        <TextField label="Email" type="email" value={form.email} onChange={set('email')} error={errors.email} disabled={limited} required />
        <TextField label="Phone" type="tel" value={form.phone} onChange={set('phone')} />
        {!limited && (
          <>
            <SelectField label="Role" value={form.roleId} onChange={set('roleId')} placeholder="Select role" options={roles.map((r) => ({ value: r.id, label: r.name }))} error={errors.roleId} required />
            <SelectField label="Main location" value={form.locationId} onChange={set('locationId')} placeholder="Select location" options={locations.map((l) => ({ value: l.id, label: l.name }))} error={errors.locationId} required />
            <SelectField label="Team" value={form.teamId} onChange={set('teamId')} placeholder="No team" options={teams.filter((t) => t.locationId === form.locationId).map((t) => ({ value: t.id, label: t.name }))} />
            <SelectField label="Access level" value={form.accessLevel} onChange={set('accessLevel')} options={myLevel === 'ADMIN' ? ACCESS_LEVELS : ACCESS_LEVELS.filter((l) => l.value !== 'ADMIN' || form.accessLevel === 'ADMIN')} />
            <SelectField label="Employment type" value={form.employmentType} onChange={set('employmentType')} options={['Full-time', 'Part-time', 'Casual'].map((v) => ({ value: v, label: v }))} />
            <TextField label="Hourly rate (USD)" type="number" min="0" step="0.5" value={form.hourlyRate} onChange={set('hourlyRate')} error={errors.hourlyRate} required />
            <TextField label="Start date" type="date" value={form.startDate} onChange={set('startDate')} />
          </>
        )}
        <TextField label="Emergency contact" className="sm:col-span-2" value={form.emergencyContact} onChange={set('emergencyContact')} placeholder="Name · phone" />
      </form>
    </Modal>
  )
}
