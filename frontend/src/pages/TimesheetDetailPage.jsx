import { useEffect, useState } from 'react'
import api from '../services/api'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Check, Plus, Trash2, X, FileQuestion } from 'lucide-react'
import { Avatar, Button, Card, CardHeader, EmptyState, LoadingState, StatusBadge, TextField, TextareaField, SelectField } from '../components/ui'
import { useData } from '../context/DataContext'
import { useToast } from '../context/ToastContext'
import useLookups, { useCurrentUser } from '../hooks/useLookups'
import { formatDate, formatTime, timeAgo, timeToMinutes } from '../utils/date'
import { formatCurrency, formatHours } from '../utils/format'
import { breakMinutes, minutesLate, shiftHours, timesheetHours } from '../utils/workforce'

function SummaryRow({ label, value, highlight }) {
  return (
    <div className="flex justify-between gap-4 py-2 text-sm">
      <dt className="text-slate-500">{label}</dt>
      <dd className={highlight || 'font-medium text-slate-900'}>{value}</dd>
    </div>
  )
}

export default function TimesheetDetailPage() {
  const { id } = useParams()
  const { timesheets, shifts, locations, update, action, mergeRecords } = useData()
  const lookups = useLookups()
  const { employee: me, can } = useCurrentUser()
  const toast = useToast()
  const [fetched, setFetched] = useState(null)
  const [lookupState, setLookupState] = useState('idle') // 'idle' | 'loading' | 'missing'
  const [saving, setSaving] = useState(false)
  const timesheet = timesheets.find((t) => t.id === id) || fetched

  // Timesheets outside the loaded date window are fetched individually
  useEffect(() => {
    if (timesheets.some((t) => t.id === id)) return
    setLookupState('loading')
    api
      .get(`/timesheets/${id}`)
      .then((res) => { setFetched(res.data); setLookupState('idle') })
      .catch(() => setLookupState('missing'))
  }, [id, timesheets])
  const shift = shifts.find((s) => s.id === timesheet?.shiftId)

  const [form, setForm] = useState(null)
  const [errors, setErrors] = useState({})

  // Copy the timesheet into an editable form whenever it changes
  useEffect(() => {
    if (timesheet) setForm({ clockIn: timesheet.clockIn, clockOut: timesheet.clockOut || '', breaks: timesheet.breaks, notes: timesheet.notes || '', locationId: timesheet.locationId })
  }, [timesheet])

  if (!timesheet && lookupState !== 'missing') return <LoadingState rows={3} />
  if (!timesheet) {
    return (
      <EmptyState
        icon={FileQuestion}
        title="Timesheet not found"
        message="It may have been removed, or you don’t have access to it."
        action={<Link to="/timesheets"><Button variant="secondary">Back to timesheets</Button></Link>}
      />
    )
  }
  if (!form) return null

  const isOwn = timesheet.employeeId === me?.id
  const canApprove = can('approveTimesheets')
  const canEdit = canApprove || (isOwn && timesheet.status !== 'approved')
  const rate = lookups.rateFor(timesheet.employeeId)
  const preview = { ...timesheet, ...form, clockOut: form.clockOut || null }
  const hours = timesheetHours(preview)
  const scheduled = shift ? shiftHours(shift) : 0
  const late = minutesLate(preview, shift)

  const setBreak = (index, field, value) =>
    setForm((f) => ({ ...f, breaks: f.breaks.map((b, i) => (i === index ? { ...b, [field]: value } : b)) }))

  function validate() {
    const e = {}
    if (!form.clockIn) e.clockIn = 'Clock-in time is required.'
    form.breaks.forEach((b, i) => {
      if (!b.start || !b.end) e[`break${i}`] = 'Both break times are required.'
      else if (timeToMinutes(b.end) <= timeToMinutes(b.start)) e[`break${i}`] = 'Break must end after it starts.'
    })
    return e
  }

  async function handleSave(event) {
    event.preventDefault()
    const found = validate()
    setErrors(found)
    if (Object.keys(found).length) return
    setSaving(true)
    try {
      // The server sends edited timesheets back for review and records the change in the history
      const saved = await update('timesheets', timesheet.id, {
        clockIn: form.clockIn,
        clockOut: form.clockOut || null,
        breaks: form.breaks.map((b) => ({ start: b.start, end: b.end || null })),
        notes: form.notes,
        ...(form.locationId && { locationId: form.locationId }),
      })
      setFetched(saved)
      toast('Timesheet saved and sent for approval')
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setSaving(false)
    }
  }

  async function setStatus(status) {
    try {
      const saved = await action('post', `/timesheets/${timesheet.id}/${status === 'approved' ? 'approve' : 'reject'}`)
      mergeRecords('timesheets', saved)
      setFetched(saved)
      toast(`Timesheet ${status}`)
    } catch (err) {
      toast(err.message, 'error')
    }
  }

  return (
    <>
      <Link to="/timesheets" className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-slate-600 hover:text-slate-900">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Timesheets
      </Link>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Avatar name={lookups.employeeName(timesheet.employeeId)} size="md" />
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">{lookups.employeeName(timesheet.employeeId)}</h1>
            <p className="text-sm text-slate-500">{formatDate(timesheet.date, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</p>
          </div>
          <StatusBadge status={timesheet.status} />
        </div>
        {canApprove && timesheet.clockOut && (
          <div className="flex gap-2">
            <Button variant="dangerOutline" icon={X} onClick={() => setStatus('rejected')} disabled={timesheet.status === 'rejected'}>Reject</Button>
            <Button variant="success" icon={Check} onClick={() => setStatus('approved')} disabled={timesheet.status === 'approved'}>Approve</Button>
          </div>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Clock times & breaks" description={canEdit ? 'Edits will reset the status to pending.' : 'This timesheet is locked.'} />
          <form onSubmit={handleSave} noValidate className="space-y-5 p-5">
            <fieldset disabled={!canEdit} className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-3">
                <TextField label="Clock in" type="time" value={form.clockIn} onChange={(e) => setForm({ ...form, clockIn: e.target.value })} error={errors.clockIn} required />
                <TextField label="Clock out" type="time" value={form.clockOut} onChange={(e) => setForm({ ...form, clockOut: e.target.value })} hint="Leave empty if still on shift" />
                <SelectField label="Location" value={form.locationId} onChange={(e) => setForm({ ...form, locationId: e.target.value })} options={locations.map((l) => ({ value: l.id, label: l.name }))} />
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="text-sm font-medium text-slate-700">Breaks</h3>
                  {canEdit && (
                    <Button size="sm" variant="secondary" icon={Plus} onClick={() => setForm({ ...form, breaks: [...form.breaks, { start: '', end: '' }] })}>Add break</Button>
                  )}
                </div>
                {form.breaks.length === 0 && <p className="rounded-lg bg-slate-50 px-3 py-3 text-sm text-slate-500">No breaks recorded.</p>}
                <ul className="space-y-3">
                  {form.breaks.map((b, i) => (
                    <li key={i} className="flex flex-wrap items-start gap-3 rounded-lg border border-slate-200 p-3">
                      <TextField label={`Break ${i + 1} start`} type="time" className="w-36" value={b.start} onChange={(e) => setBreak(i, 'start', e.target.value)} />
                      <TextField label="End" type="time" className="w-36" value={b.end || ''} onChange={(e) => setBreak(i, 'end', e.target.value)} />
                      {canEdit && (
                        <button type="button" onClick={() => setForm({ ...form, breaks: form.breaks.filter((_, x) => x !== i) })} className="mt-7 rounded-lg p-2 text-red-600 hover:bg-red-50" aria-label={`Remove break ${i + 1}`}>
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                      {errors[`break${i}`] && <p className="w-full text-xs font-medium text-red-600">{errors[`break${i}`]}</p>}
                    </li>
                  ))}
                </ul>
              </div>

              <TextareaField label="Notes" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="e.g. Stayed late to cover close" />
            </fieldset>
            {canEdit && (
              <div className="flex justify-end">
                <Button type="submit" loading={saving}>Save timesheet</Button>
              </div>
            )}
          </form>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Summary" />
            <dl className="divide-y divide-slate-100 px-5 py-2">
              <SummaryRow label="Scheduled" value={shift ? `${formatTime(shift.start)} – ${formatTime(shift.end)}` : 'Unscheduled'} />
              <SummaryRow label="Scheduled hours" value={formatHours(scheduled)} />
              <SummaryRow label="Worked hours" value={formatHours(hours)} />
              <SummaryRow label="Variance" value={`${hours - scheduled >= 0 ? '+' : ''}${formatHours(hours - scheduled)}`} highlight={Math.abs(hours - scheduled) > 0.5 ? 'font-semibold text-amber-700' : undefined} />
              <SummaryRow label="Arrival" value={!shift ? '—' : late > 5 ? `${late} min late` : late < 0 ? `${-late} min early` : 'On time'} highlight={late > 5 ? 'font-semibold text-red-600' : undefined} />
              <SummaryRow label="Total breaks" value={`${breakMinutes(preview)} min`} />
              <SummaryRow label="Pay rate" value={`${formatCurrency(rate)}/hr`} />
              <SummaryRow label="Gross pay" value={formatCurrency(hours * rate)} />
            </dl>
          </Card>
          <Card>
            <CardHeader title="History" />
            <ul className="space-y-3 p-5 text-sm">
              {(timesheet.history || []).length === 0 && <li className="text-slate-500">No changes recorded yet.</li>}
              {[...(timesheet.history || [])].reverse().map((h, i) => (
                <li key={i}>
                  <p className="text-slate-700">{h.text}</p>
                  <p className="text-xs text-slate-400">{timeAgo(h.at)}</p>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </>
  )
}
