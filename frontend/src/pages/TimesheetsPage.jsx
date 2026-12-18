import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, ChevronLeft, ChevronRight, ClipboardCheck, Eye, X, Search } from 'lucide-react'
import { Avatar, Badge, Button, Card, CardHeader, EmptyState, PageHeader, RequestBoundary, SelectField, StatusBadge, Tabs } from '../components/ui'
import { useData } from '../context/DataContext'
import { useToast } from '../context/ToastContext'
import useLookups, { useCurrentUser } from '../hooks/useLookups'
import useDataRequest from '../hooks/useDataRequest'
import { addDays, formatDate, formatTime, startOfWeek, todayISO } from '../utils/date'
import { classNames, formatCurrency, formatHours } from '../utils/format'
import { attendanceLabels, attendanceStatus, timesheetForShift, breakMinutes, minutesLate, timesheetHours } from '../utils/workforce'

/** Live attendance for today's scheduled shifts */
function TodayAttendance({ locationId }) {
  const { shifts, timesheets } = useData()
  const lookups = useLookups()
  const today = todayISO()
  const rows = shifts
    .filter((s) => s.date === today && s.employeeId && (!locationId || s.locationId === locationId))
    .sort((a, b) => a.start.localeCompare(b.start))
    .map((shift) => {
      const sheet = timesheetForShift(shift, timesheets)
      return { shift, sheet, status: attendanceStatus(shift, sheet) }
    })
  const counts = rows.reduce((acc, r) => ({ ...acc, [r.status]: (acc[r.status] || 0) + 1 }), {})

  return (
    <Card className="mb-6">
      <CardHeader
        title="Today’s attendance"
        description="Compared against scheduled shifts"
        action={
          <div className="flex flex-wrap gap-2">
            {Object.entries(attendanceLabels).map(([key, [tone, label]]) => (
              <Badge key={key} tone={tone}>{label}: {counts[key] || 0}</Badge>
            ))}
          </div>
        }
      />
      {rows.length === 0 ? (
        <p className="px-5 py-6 text-sm text-slate-500">No shifts scheduled today for this filter.</p>
      ) : (
        <ul className="grid gap-px bg-slate-100 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map(({ shift, sheet, status }) => {
            const [tone, label] = attendanceLabels[status]
            return (
              <li key={shift.id} className="flex items-center gap-3 bg-white px-5 py-3">
                <Avatar name={lookups.employeeName(shift.employeeId)} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-slate-900">{lookups.employeeName(shift.employeeId)}</p>
                  <p className="truncate text-xs text-slate-500">
                    {formatTime(shift.start)} – {formatTime(shift.end)}
                    {sheet && ` · in ${formatTime(sheet.clockIn)}`}
                    {sheet?.clockOut && ` · out ${formatTime(sheet.clockOut)}`}
                  </p>
                </div>
                <Badge tone={tone}>{label}</Badge>
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}

export default function TimesheetsPage() {
  const request = useDataRequest()
  const { timesheets, shifts, locations, action, mergeRecords, ensureRange } = useData()
  const lookups = useLookups()
  const { employee: me, can } = useCurrentUser()
  const toast = useToast()
  const canApprove = can('approveTimesheets')

  const [tab, setTab] = useState('pending')
  const [weekStart, setWeekStart] = useState(startOfWeek(todayISO()))
  const [allDates, setAllDates] = useState(false)
  const [locationId, setLocationId] = useState('')
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState(new Set())

  const shiftById = useMemo(() => Object.fromEntries(shifts.map((s) => [s.id, s])), [shifts])
  const weekEnd = addDays(weekStart, 6)

  // Fetch older/newer pay periods (or everything for "All dates") from the API when needed
  useEffect(() => {
    const load = allDates ? ensureRange() : ensureRange(weekStart, weekEnd)
    load.catch((err) => toast(err.message, 'error'))
  }, [allDates, weekStart, weekEnd, ensureRange, toast])

  // Everything except the status tab, so tab counts reflect the other filters
  const baseList = useMemo(() => {
    const q = query.trim().toLowerCase()
    return timesheets
      .filter((t) => canApprove || t.employeeId === me?.id) // employees only see their own
      .filter((t) => allDates || (t.date >= weekStart && t.date <= weekEnd))
      .filter((t) => !locationId || t.locationId === locationId)
      .filter((t) => !q || lookups.employeeName(t.employeeId).toLowerCase().includes(q))
      .sort((a, b) => b.date.localeCompare(a.date) || a.clockIn.localeCompare(b.clockIn))
  }, [timesheets, canApprove, me, allDates, weekStart, weekEnd, locationId, query, lookups])

  const list = baseList.filter((t) => (tab === 'all' ? true : tab === 'active' ? !t.clockOut : t.status === tab && (tab !== 'pending' || t.clockOut)))
  const countFor = (status) => baseList.filter((t) => t.status === status && (status !== 'pending' || t.clockOut)).length

  const selectable = list.filter((t) => t.status === 'pending' && t.clockOut)
  const allSelected = selectable.length > 0 && selectable.every((t) => selected.has(t.id))
  const totals = list.reduce((acc, t) => {
    const h = timesheetHours(t)
    return { hours: acc.hours + h, cost: acc.cost + h * lookups.rateFor(t.employeeId) }
  }, { hours: 0, cost: 0 })

  function toggle(id) {
    setSelected((prev) => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  async function setStatus(ids, status) {
    try {
      const result = await action('post', '/timesheets/bulk-status', { ids, status })
      mergeRecords('timesheets', result.timesheets)
      const n = result.updated
      toast(`${n} timesheet${n === 1 ? '' : 's'} ${status}${result.skipped ? ` · ${result.skipped} skipped (you can’t review your own)` : ''}`, result.skipped ? 'info' : 'success')
      setSelected(new Set())
    } catch (err) {
      toast(err.message, 'error')
    }
  }

  async function approveOne(t, status) {
    try {
      mergeRecords('timesheets', await action('post', `/timesheets/${t.id}/${status === 'approved' ? 'approve' : 'reject'}`))
      toast(`Timesheet ${status}`)
    } catch (err) {
      toast(err.message, 'error')
    }
  }

  return (
    <>
      <PageHeader
        title="Timesheets & attendance"
        description="Review worked hours, breaks and variances, then approve for payroll."
        actions={<Link to="/time-clock"><Button variant="secondary" icon={ClipboardCheck}>Open time clock</Button></Link>}
      />
      <RequestBoundary request={request}>
        {canApprove && <TodayAttendance locationId={locationId} />}

        <Card>
          <div className="space-y-4 p-4">
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <span className="mb-1 block text-sm font-medium text-slate-700">Pay period</span>
                <div className="flex items-center gap-1">
                  <button onClick={() => { setAllDates(false); setWeekStart(addDays(weekStart, -7)) }} className="rounded-lg border border-slate-300 bg-white p-2 hover:bg-slate-50" aria-label="Previous week">
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <span className={classNames('min-w-[150px] text-center text-sm font-medium', allDates && 'text-slate-400')}>
                    {formatDate(weekStart, { month: 'short', day: 'numeric' })} – {formatDate(weekEnd, { month: 'short', day: 'numeric' })}
                  </span>
                  <button onClick={() => { setAllDates(false); setWeekStart(addDays(weekStart, 7)) }} className="rounded-lg border border-slate-300 bg-white p-2 hover:bg-slate-50" aria-label="Next week">
                    <ChevronRight className="h-4 w-4" />
                  </button>
                  <Button size="sm" variant={allDates ? 'primary' : 'secondary'} className="ml-1" aria-pressed={allDates} onClick={() => setAllDates((a) => !a)}>All dates</Button>
                </div>
              </div>
              <SelectField label="Location" className="w-48" value={locationId} onChange={(e) => setLocationId(e.target.value)} placeholder="All locations" options={locations.map((l) => ({ value: l.id, label: l.name }))} />
              {canApprove && (
                <div className="relative min-w-[200px] flex-1">
                  <label htmlFor="ts-search" className="mb-1 block text-sm font-medium text-slate-700">Search</label>
                  <Search className="pointer-events-none absolute bottom-2.5 left-3 h-4 w-4 text-slate-400" aria-hidden="true" />
                  <input id="ts-search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Employee name" className="block w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/40" />
                </div>
              )}
            </div>
            <Tabs
              label="Timesheet status"
              value={tab}
              onChange={(v) => { setTab(v); setSelected(new Set()) }}
              tabs={[
                { value: 'pending', label: 'Pending', count: countFor('pending') },
                { value: 'active', label: 'In progress', count: baseList.filter((t) => !t.clockOut).length },
                { value: 'approved', label: 'Approved', count: countFor('approved') },
                { value: 'rejected', label: 'Rejected', count: countFor('rejected') },
                { value: 'all', label: 'All', count: baseList.length },
              ]}
            />
            <div className="flex flex-wrap items-center gap-3 text-sm text-slate-600">
              <span><span className="font-semibold text-slate-900">{list.length}</span> timesheets</span>
              <span><span className="font-semibold text-slate-900">{formatHours(totals.hours)}</span> worked</span>
              <span><span className="font-semibold text-slate-900">{formatCurrency(totals.cost)}</span> gross pay</span>
              {canApprove && selected.size > 0 && (
                <div className="ml-auto flex gap-2">
                  <Button size="sm" variant="success" icon={Check} onClick={() => setStatus([...selected], 'approved')}>Approve {selected.size}</Button>
                  <Button size="sm" variant="dangerOutline" icon={X} onClick={() => setStatus([...selected], 'rejected')}>Reject</Button>
                </div>
              )}
            </div>
          </div>

          {list.length === 0 ? (
            <EmptyState icon={ClipboardCheck} title="No timesheets here" message="Try another pay period, status or location." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-y border-slate-200 bg-slate-50 text-left text-xs uppercase text-slate-500">
                  <tr>
                    {canApprove && (
                      <th className="w-10 px-4 py-2">
                        <input
                          type="checkbox"
                          aria-label="Select all pending timesheets"
                          className="h-4 w-4 accent-brand-600"
                          checked={allSelected}
                          disabled={selectable.length === 0}
                          onChange={() => setSelected(allSelected ? new Set() : new Set(selectable.map((t) => t.id)))}
                        />
                      </th>
                    )}
                    <th className="px-4 py-2 font-medium">Employee</th>
                    <th className="px-4 py-2 font-medium">Date</th>
                    <th className="hidden px-4 py-2 font-medium md:table-cell">Scheduled</th>
                    <th className="px-4 py-2 font-medium">Actual</th>
                    <th className="hidden px-4 py-2 font-medium sm:table-cell">Breaks</th>
                    <th className="px-4 py-2 font-medium">Hours</th>
                    <th className="px-4 py-2 font-medium">Status</th>
                    <th className="px-4 py-2 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {list.map((t) => {
                    const shift = shiftById[t.shiftId]
                    const late = minutesLate(t, shift)
                    const canSelect = t.status === 'pending' && t.clockOut
                    return (
                      <tr key={t.id} className={classNames('hover:bg-slate-50', selected.has(t.id) && 'bg-brand-50/50')}>
                        {canApprove && (
                          <td className="px-4 py-3">
                            {canSelect && <input type="checkbox" className="h-4 w-4 accent-brand-600" checked={selected.has(t.id)} onChange={() => toggle(t.id)} aria-label={`Select timesheet for ${lookups.employeeName(t.employeeId)} on ${formatDate(t.date)}`} />}
                          </td>
                        )}
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <Avatar name={lookups.employeeName(t.employeeId)} size="xs" />
                            <span className="whitespace-nowrap font-medium text-slate-900">{lookups.employeeName(t.employeeId)}</span>
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-slate-600">{formatDate(t.date, { weekday: 'short', month: 'short', day: 'numeric' })}</td>
                        <td className="hidden whitespace-nowrap px-4 py-3 text-slate-500 md:table-cell">{shift ? `${formatTime(shift.start)} – ${formatTime(shift.end)}` : 'Unscheduled'}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                          {formatTime(t.clockIn)} – {t.clockOut ? formatTime(t.clockOut) : <Badge tone="green">On shift</Badge>}
                          {late > 5 && <span className="ml-1 text-xs font-medium text-red-600">+{late}m late</span>}
                        </td>
                        <td className="hidden px-4 py-3 text-slate-600 sm:table-cell">{breakMinutes(t)}m</td>
                        <td className="px-4 py-3 font-medium tabular-nums text-slate-900">{formatHours(timesheetHours(t))}</td>
                        <td className="px-4 py-3"><StatusBadge status={t.status} /></td>
                        <td className="px-4 py-3">
                          <div className="flex justify-end gap-1">
                            {canApprove && canSelect && (
                              <>
                                <button onClick={() => approveOne(t, 'approved')} className="rounded-lg p-1.5 text-emerald-600 hover:bg-emerald-50" aria-label={`Approve timesheet for ${lookups.employeeName(t.employeeId)}`}>
                                  <Check className="h-4 w-4" />
                                </button>
                                <button onClick={() => approveOne(t, 'rejected')} className="rounded-lg p-1.5 text-red-600 hover:bg-red-50" aria-label={`Reject timesheet for ${lookups.employeeName(t.employeeId)}`}>
                                  <X className="h-4 w-4" />
                                </button>
                              </>
                            )}
                            <Link to={`/timesheets/${t.id}`} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100" aria-label={`View timesheet for ${lookups.employeeName(t.employeeId)} on ${formatDate(t.date)}`}>
                              <Eye className="h-4 w-4" />
                            </Link>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </RequestBoundary>
    </>
  )
}
