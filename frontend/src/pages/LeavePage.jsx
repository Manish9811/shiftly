import { useMemo, useState } from 'react'
import { CalendarPlus, Check, Palmtree, X, AlertTriangle } from 'lucide-react'
import { Avatar, Button, Card, CardHeader, Checkbox, EmptyState, Modal, PageHeader, RequestBoundary, SelectField, StatusBadge, Tabs, TextField, TextareaField, Badge } from '../components/ui'
import { useData } from '../context/DataContext'
import { useToast } from '../context/ToastContext'
import useLookups, { useCurrentUser } from '../hooks/useLookups'
import useDataRequest from '../hooks/useDataRequest'
import { addDays, businessDaysBetween, formatDate, timeAgo, todayISO } from '../utils/date'

import { leaveBalances, leaveDays } from '../utils/workforce'
import { LEAVE_TYPES } from '../constants'

const leaveTypes = LEAVE_TYPES

function dateRangeLabel(l) {
  return l.startDate === l.endDate ? formatDate(l.startDate) : `${formatDate(l.startDate, { month: 'short', day: 'numeric' })} – ${formatDate(l.endDate)}`
}

/** Balance tiles with a simple progress bar */
function BalanceCards({ balances }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {balances.map((b) => (
        <div key={b.type} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-sm font-medium text-slate-500">{b.type} leave</p>
          {b.entitlement === null ? (
            <>
              <p className="mt-1 text-2xl font-bold text-slate-900">{b.used} <span className="text-sm font-medium text-slate-500">days taken</span></p>
              <p className="mt-2 text-xs text-slate-500">No fixed allowance{b.pending ? ` · ${b.pending} pending` : ''}</p>
            </>
          ) : (
            <>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {b.remaining} <span className="text-sm font-medium text-slate-500">of {b.entitlement} days left</span>
              </p>
              <div className="mt-3 h-2 rounded-full bg-slate-100" role="img" aria-label={`${b.used} of ${b.entitlement} days used`}>
                <div className="h-full rounded-full bg-brand-600" style={{ width: `${Math.min(100, (b.used / b.entitlement) * 100)}%` }} />
              </div>
              <p className="mt-2 text-xs text-slate-500">{b.used} used{b.pending ? ` · ${b.pending} pending approval` : ''}</p>
            </>
          )}
        </div>
      ))}
    </div>
  )
}

function RequestLeaveModal({ open, onClose, balances, onSubmit }) {
  const blank = { type: 'Annual', startDate: '', endDate: '', reason: '' }
  const [form, setForm] = useState(blank)
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const days = businessDaysBetween(form.startDate, form.endDate)
  const balance = balances.find((b) => b.type === form.type)
  const available = balance?.remaining === null ? Infinity : (balance?.remaining ?? 0) - (balance?.pending ?? 0)

  function close() {
    setForm(blank)
    setErrors({})
    onClose()
  }

  async function handleSubmit(e) {
    e.preventDefault()
    const found = {}
    if (!form.startDate) found.startDate = 'Choose a start date.'
    if (!form.endDate) found.endDate = 'Choose an end date.'
    if (form.startDate && form.endDate && form.endDate < form.startDate) found.endDate = 'End date can’t be before the start date.'
    else if (form.startDate && form.endDate && days === 0) found.endDate = 'The selected dates only cover a weekend.'
    if (!form.reason.trim()) found.reason = 'Please add a short reason.'
    if (days > available) found.type = `Not enough ${form.type.toLowerCase()} leave: ${Math.max(0, available)} day(s) available.`
    setErrors(found)
    if (Object.keys(found).length) return
    setSaving(true)
    try {
      await onSubmit({ ...form, reason: form.reason.trim() })
      close()
    } catch (err) {
      // Show the server's reason (e.g. overlapping leave) next to the right field
      setErrors(err.details && typeof err.details === 'object' ? err.details : { type: err.message })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={close}
      title="Request leave"
      description="Your manager will see it in their approvals."
      footer={
        <>
          <Button variant="secondary" onClick={close}>Cancel</Button>
          <Button type="submit" form="leave-form" loading={saving}>Submit request</Button>
        </>
      }
    >
      <form id="leave-form" onSubmit={handleSubmit} noValidate className="grid gap-4 sm:grid-cols-2">
        <SelectField
          label="Leave type"
          className="sm:col-span-2"
          value={form.type}
          onChange={(e) => setForm({ ...form, type: e.target.value })}
          options={leaveTypes.map((t) => {
            const b = balances.find((x) => x.type === t)
            return { value: t, label: !b || b.remaining === null ? t : `${t} (${b.remaining} days left)` }
          })}
          error={errors.type}
        />
        <TextField label="First day" type="date" min={todayISO()} value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value, endDate: form.endDate || e.target.value })} error={errors.startDate} required />
        <TextField label="Last day" type="date" min={form.startDate || todayISO()} value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} error={errors.endDate} required />
        <TextareaField label="Reason" className="sm:col-span-2" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} error={errors.reason} required />
        <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600 sm:col-span-2">
          This request covers <span className="font-semibold text-slate-900">{days}</span> working day{days === 1 ? '' : 's'} (weekends excluded).
        </p>
      </form>
    </Modal>
  )
}

/** Manager decision dialog — shows schedule conflicts before approving */
function ReviewModal({ request, onClose, onDecide }) {
  const { shifts } = useData()
  const lookups = useLookups()
  const [note, setNote] = useState('')
  const [releaseShifts, setReleaseShifts] = useState(true)
  if (!request) return null
  const conflicts = shifts.filter((s) => s.employeeId === request.employeeId && s.date >= request.startDate && s.date <= request.endDate)

  return (
    <Modal
      open
      onClose={onClose}
      title="Review leave request"
      footer={
        <>
          <Button variant="dangerOutline" icon={X} onClick={() => onDecide(request, 'declined', note, [])}>Decline</Button>
          <Button variant="success" icon={Check} onClick={() => onDecide(request, 'approved', note, releaseShifts ? conflicts : [])}>Approve</Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <Avatar name={lookups.employeeName(request.employeeId)} size="md" />
          <div>
            <p className="font-semibold text-slate-900">{lookups.employeeName(request.employeeId)}</p>
            <p className="text-sm text-slate-500">{request.type} leave · {dateRangeLabel(request)} · {leaveDays(request)} day(s)</p>
          </div>
        </div>
        <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700">“{request.reason}”</p>
        {conflicts.length > 0 && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
            <p className="flex items-center gap-2 font-medium"><AlertTriangle className="h-4 w-4" aria-hidden="true" /> {conflicts.length} scheduled shift(s) overlap this leave</p>
            <Checkbox className="mt-2" label="On approval, move these shifts to Open shifts" checked={releaseShifts} onChange={(e) => setReleaseShifts(e.target.checked)} />
          </div>
        )}
        <TextareaField label="Note to employee (optional)" value={note} onChange={(e) => setNote(e.target.value)} rows={2} />
      </div>
    </Modal>
  )
}

function LeaveRow({ request, showEmployee, actions }) {
  const lookups = useLookups()
  return (
    <li className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center">
      {showEmployee && <Avatar name={lookups.employeeName(request.employeeId)} />}
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-slate-900">
          {showEmployee && <>{lookups.employeeName(request.employeeId)} · </>}
          {request.type} leave
        </p>
        <p className="text-sm text-slate-500">{dateRangeLabel(request)} · {leaveDays(request)} day(s) · requested {timeAgo(request.createdAt)}</p>
        <p className="mt-0.5 truncate text-xs text-slate-500">{request.reason}</p>
        {request.managerNote && <p className="mt-0.5 text-xs text-slate-600">Manager note: {request.managerNote}</p>}
      </div>
      <div className="flex items-center gap-2">
        <StatusBadge status={request.status} />
        {actions}
      </div>
    </li>
  )
}

export default function LeavePage() {
  const request = useDataRequest()
  const { leaveRequests, settings, create, action, mergeRecords } = useData()
  const { employee: me, can } = useCurrentUser()
  const lookups = useLookups()
  const toast = useToast()
  const canApprove = can('approveLeave')
  const [tab, setTab] = useState(canApprove ? 'approvals' : 'mine')
  const [showForm, setShowForm] = useState(false)
  const [reviewing, setReviewing] = useState(null)
  const [historyFilter, setHistoryFilter] = useState({ status: '', type: '' })

  const balances = useMemo(() => leaveBalances(me?.id, leaveRequests, settings?.leaveEntitlements), [me, leaveRequests, settings])
  const sortNewest = (a, b) => b.createdAt.localeCompare(a.createdAt)
  const mine = leaveRequests.filter((l) => l.employeeId === me?.id).sort(sortNewest)
  const pendingApprovals = leaveRequests.filter((l) => l.status === 'pending' && l.employeeId !== me?.id).sort(sortNewest)
  const history = leaveRequests
    .filter((l) => (!historyFilter.status || l.status === historyFilter.status) && (!historyFilter.type || l.type === historyFilter.type))
    .sort(sortNewest)
  const today = todayISO()
  const upcoming = leaveRequests
    .filter((l) => l.status === 'approved' && l.endDate >= today && l.startDate <= addDays(today, 30))
    .sort((a, b) => a.startDate.localeCompare(b.startDate))

  // Throws on failure so the form can show the server's message
  async function submitRequest(form) {
    await create('leaveRequests', form)
    toast('Leave request submitted')
    setTab('mine')
  }

  async function cancelRequest(req) {
    try {
      mergeRecords('leaveRequests', await action('post', `/leave/${req.id}/cancel`))
      toast('Request cancelled', 'info')
    } catch (err) {
      toast(err.message, 'error')
    }
  }

  async function decide(req, status, note, shiftsToRelease) {
    try {
      const result = await action('post', `/leave/${req.id}/review`, { status, note: note.trim() || undefined, releaseShifts: status === 'approved' && shiftsToRelease.length > 0 })
      mergeRecords('leaveRequests', result.leave)
      if (result.releasedShifts) {
        // The server moved these shifts to open shifts; mirror that locally
        mergeRecords('shifts', shiftsToRelease.map((s) => ({ ...s, employeeId: null, notes: 'Released due to approved leave' })))
      }
      toast(`Leave ${status}${result.releasedShifts ? ` · ${result.releasedShifts} shift(s) moved to open shifts` : ''}`)
      setReviewing(null)
    } catch (err) {
      toast(err.message, 'error')
    }
  }

  const tabs = [
    { value: 'mine', label: 'My requests', count: mine.length },
    ...(canApprove ? [{ value: 'approvals', label: 'Approvals', count: pendingApprovals.length }, { value: 'history', label: 'Team history' }] : []),
  ]

  return (
    <>
      <PageHeader title="Leave" description="Check balances, request time off and manage approvals." actions={<Button icon={CalendarPlus} onClick={() => setShowForm(true)}>Request leave</Button>} />
      <RequestBoundary request={request}>
        <BalanceCards balances={balances} />

        <div className="mt-6 grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <div className="px-4 pt-2">
              <Tabs tabs={tabs} value={tab} onChange={setTab} label="Leave views" />
            </div>

            {tab === 'mine' &&
              (mine.length === 0 ? (
                <EmptyState icon={Palmtree} title="No leave requests yet" message="When you request time off it will show up here." action={<Button onClick={() => setShowForm(true)}>Request leave</Button>} />
              ) : (
                <ul className="divide-y divide-slate-100">
                  {mine.map((l) => (
                    <LeaveRow key={l.id} request={l} actions={l.status === 'pending' && <Button size="sm" variant="ghost" onClick={() => cancelRequest(l)}>Cancel</Button>} />
                  ))}
                </ul>
              ))}

            {tab === 'approvals' &&
              (pendingApprovals.length === 0 ? (
                <EmptyState icon={Check} title="You’re all caught up" message="There are no leave requests waiting for approval." />
              ) : (
                <ul className="divide-y divide-slate-100">
                  {pendingApprovals.map((l) => (
                    <LeaveRow
                      key={l.id}
                      request={l}
                      showEmployee
                      actions={
                        <>
                          <Button size="sm" variant="success" onClick={() => setReviewing(l)}>Review</Button>
                        </>
                      }
                    />
                  ))}
                </ul>
              ))}

            {tab === 'history' && (
              <>
                <div className="grid grid-cols-2 gap-3 border-b border-slate-100 p-4 sm:max-w-md">
                  <SelectField label="Status" value={historyFilter.status} onChange={(e) => setHistoryFilter({ ...historyFilter, status: e.target.value })} placeholder="All statuses" options={['pending', 'approved', 'declined', 'cancelled'].map((s) => ({ value: s, label: s[0].toUpperCase() + s.slice(1) }))} />
                  <SelectField label="Type" value={historyFilter.type} onChange={(e) => setHistoryFilter({ ...historyFilter, type: e.target.value })} placeholder="All types" options={leaveTypes.map((t) => ({ value: t, label: t }))} />
                </div>
                {history.length === 0 ? (
                  <EmptyState title="No requests match" message="Try changing the filters." />
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {history.map((l) => <LeaveRow key={l.id} request={l} showEmployee />)}
                  </ul>
                )}
              </>
            )}
          </Card>

          <Card>
            <CardHeader title="Who’s away" description="Approved leave in the next 30 days" />
            {upcoming.length === 0 ? (
              <p className="px-5 py-6 text-sm text-slate-500">Nobody is on leave soon.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {upcoming.map((l) => (
                  <li key={l.id} className="flex items-center gap-3 px-5 py-3">
                    <Avatar name={lookups.employeeName(l.employeeId)} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-900">{lookups.employeeName(l.employeeId)}</p>
                      <p className="text-xs text-slate-500">{dateRangeLabel(l)}</p>
                    </div>
                    <Badge tone={l.startDate <= today ? 'purple' : 'blue'}>{l.startDate <= today ? 'Away now' : l.type}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </RequestBoundary>

      <RequestLeaveModal open={showForm} onClose={() => setShowForm(false)} balances={balances} onSubmit={submitRequest} />
      <ReviewModal key={reviewing?.id} request={reviewing} onClose={() => setReviewing(null)} onDecide={decide} />
    </>
  )
}
