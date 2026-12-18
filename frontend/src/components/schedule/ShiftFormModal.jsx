import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, Copy, Trash2 } from 'lucide-react'
import { Button, Modal, SelectField, TextField, TextareaField, Checkbox } from '../ui'
import { useData } from '../../context/DataContext'
import { fullName, formatHours, formatCurrency } from '../../utils/format'
import { formatDate, paidHours } from '../../utils/date'
import { isOnLeave, shiftsOverlap } from '../../utils/workforce'

const emptyShift = { employeeId: '', date: '', start: '09:00', end: '17:00', breakMinutes: 30, locationId: '', teamId: '', roleId: '', notes: '', published: false }

/**
 * Create / edit / duplicate a shift.
 * - `shift` with an id  => edit mode
 * - `shift` without id  => create mode (values are used as defaults)
 */
export default function ShiftFormModal({ open, onClose, shift, onSave, onDelete, onDuplicate }) {
  const { employees, locations, teams, roles, shifts, leaveRequests } = useData()
  const isEdit = Boolean(shift?.id)
  const [form, setForm] = useState(emptyShift)
  const [errors, setErrors] = useState({})

  // Reset the form whenever the dialog opens with a different shift
  useEffect(() => {
    if (open) {
      setForm({ ...emptyShift, ...shift, employeeId: shift?.employeeId || '' })
      setErrors({})
    }
  }, [open, shift])

  const set = (field) => (e) => {
    const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value
    setForm((f) => {
      const next = { ...f, [field]: value }
      // Picking an employee pre-fills their usual location, team and role
      if (field === 'employeeId' && value) {
        const emp = employees.find((x) => x.id === value)
        if (emp) Object.assign(next, { locationId: emp.locationId, teamId: emp.teamId, roleId: emp.roleId })
      }
      // Changing location clears a team that belongs to another location
      if (field === 'locationId') {
        const team = teams.find((t) => t.id === next.teamId)
        if (team && team.locationId !== value) next.teamId = ''
      }
      return next
    })
  }

  const teamOptions = teams.filter((t) => !form.locationId || t.locationId === form.locationId)

  // Live warnings (they don't block saving, like a real scheduler)
  const warnings = useMemo(() => {
    const list = []
    if (!form.employeeId || !form.date) return list
    const clash = shifts.find((s) => s.id !== form.id && s.employeeId === form.employeeId && s.date === form.date && shiftsOverlap(s, form))
    if (clash) list.push('This person already has an overlapping shift on this day.')
    if (isOnLeave(form.employeeId, form.date, leaveRequests)) list.push('This person is on approved leave on this date.')
    const emp = employees.find((e) => e.id === form.employeeId)
    if (emp?.status === 'inactive') list.push('This employee is marked inactive.')
    return list
  }, [form, shifts, leaveRequests, employees])

  function validate() {
    const e = {}
    if (!form.date) e.date = 'Pick a date.'
    if (!form.start) e.start = 'Start time is required.'
    if (!form.end) e.end = 'End time is required.'
    if (form.start && form.end && form.start === form.end) e.end = 'End time must differ from start time.'
    if (!form.locationId) e.locationId = 'Choose a location.'
    if (!form.roleId) e.roleId = 'Choose a role.'
    const brk = Number(form.breakMinutes)
    if (Number.isNaN(brk) || brk < 0 || brk > 180) e.breakMinutes = 'Break must be 0–180 minutes.'
    return e
  }

  function handleSubmit(event) {
    event.preventDefault()
    const found = validate()
    setErrors(found)
    if (Object.keys(found).length) return
    onSave({ ...form, employeeId: form.employeeId || null, breakMinutes: Number(form.breakMinutes) })
  }

  const hours = form.start && form.end && form.start !== form.end ? paidHours(form.start, form.end, Number(form.breakMinutes) || 0) : 0
  const rate = employees.find((e) => e.id === form.employeeId)?.hourlyRate ?? roles.find((r) => r.id === form.roleId)?.hourlyRate ?? 0

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={isEdit ? 'Edit shift' : 'New shift'}
      description={form.date ? formatDate(form.date, { weekday: 'long', month: 'long', day: 'numeric' }) : undefined}
      footer={
        <>
          {isEdit && (
            <div className="mr-auto flex gap-2">
              <Button variant="dangerOutline" icon={Trash2} onClick={() => onDelete(form)}>Delete</Button>
              <Button variant="secondary" icon={Copy} onClick={() => onDuplicate(form)}>Duplicate</Button>
            </div>
          )}
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="shift-form">{isEdit ? 'Save changes' : 'Create shift'}</Button>
        </>
      }
    >
      <form id="shift-form" onSubmit={handleSubmit} noValidate className="grid gap-4 sm:grid-cols-2">
        <SelectField
          label="Employee"
          className="sm:col-span-2"
          value={form.employeeId}
          onChange={set('employeeId')}
          placeholder="— Open shift (unassigned) —"
          options={employees.filter((e) => e.status === 'active' || e.id === form.employeeId).map((e) => ({ value: e.id, label: fullName(e) }))}
        />
        <TextField label="Date" type="date" value={form.date} onChange={set('date')} error={errors.date} required />
        <TextField label="Unpaid break (minutes)" type="number" min="0" max="180" step="5" value={form.breakMinutes} onChange={set('breakMinutes')} error={errors.breakMinutes} />
        <TextField label="Start time" type="time" value={form.start} onChange={set('start')} error={errors.start} required />
        <TextField label="End time" type="time" value={form.end} onChange={set('end')} error={errors.end} hint="Earlier than start = overnight shift" required />
        <SelectField label="Location" value={form.locationId} onChange={set('locationId')} placeholder="Select location" options={locations.map((l) => ({ value: l.id, label: l.name }))} error={errors.locationId} required />
        <SelectField label="Team / area" value={form.teamId} onChange={set('teamId')} placeholder="Any team" options={teamOptions.map((t) => ({ value: t.id, label: t.name }))} />
        <SelectField label="Role" value={form.roleId} onChange={set('roleId')} placeholder="Select role" options={roles.map((r) => ({ value: r.id, label: r.name }))} error={errors.roleId} required />
        <div className="flex items-end pb-2">
          <Checkbox label="Published (visible to staff)" checked={form.published} onChange={set('published')} />
        </div>
        <TextareaField label="Notes" className="sm:col-span-2" rows={2} value={form.notes} onChange={set('notes')} placeholder="Optional instructions for this shift" />

        <div className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600 sm:col-span-2">
          Paid hours: <span className="font-semibold text-slate-900">{formatHours(hours)}</span> · Estimated cost:{' '}
          <span className="font-semibold text-slate-900">{formatCurrency(hours * rate)}</span>
        </div>

        {warnings.length > 0 && (
          <div role="alert" className="space-y-1 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900 sm:col-span-2">
            {warnings.map((w) => (
              <p key={w} className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> {w}
              </p>
            ))}
          </div>
        )}
      </form>
    </Modal>
  )
}
