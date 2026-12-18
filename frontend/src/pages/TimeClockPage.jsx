import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Coffee, LogIn, LogOut, MapPin, Play, CalendarClock } from 'lucide-react'
import { Button, Card, CardHeader, PageHeader, SelectField, StatusBadge, MockNotice, EmptyState, Badge } from '../components/ui'
import { useData } from '../context/DataContext'
import { useToast } from '../context/ToastContext'
import useLookups, { useCurrentUser } from '../hooks/useLookups'
import useNow from '../hooks/useNow'
import { durationMinutes, formatDate, formatDuration, formatTime, parseISODate, todayISO } from '../utils/date'
import { classNames, formatHours } from '../utils/format'
import { timesheetHours } from '../utils/workforce'

const statusStyles = {
  out: { label: 'Clocked out', dot: 'bg-slate-400', ring: 'ring-slate-200', text: 'text-slate-700' },
  in: { label: 'Clocked in', dot: 'bg-emerald-500', ring: 'ring-emerald-200', text: 'text-emerald-700' },
  break: { label: 'On break', dot: 'bg-amber-500', ring: 'ring-amber-200', text: 'text-amber-700' },
}

/** Builds a readable timeline (clock in, breaks, clock out) from a timesheet */
function timelineFor(timesheet) {
  if (!timesheet) return []
  const events = [{ label: 'Clocked in', time: timesheet.clockIn, icon: LogIn }]
  timesheet.breaks.forEach((b) => {
    events.push({ label: 'Break started', time: b.start, icon: Coffee })
    if (b.end) events.push({ label: 'Break ended', time: b.end, icon: Play })
  })
  if (timesheet.clockOut) events.push({ label: 'Clocked out', time: timesheet.clockOut, icon: LogOut })
  return events
}

/** Milliseconds spent on breaks; the open break counts up to `now` */
function breakMsFor(sheet, now) {
  return (sheet?.breaks || []).reduce((sum, b) => {
    if (b.startedAt && !b.end) return sum + Math.max(0, now - new Date(b.startedAt)) // break in progress
    if (b.startedAt && b.endedAt) return sum + (new Date(b.endedAt) - new Date(b.startedAt))
    return sum + (b.end ? durationMinutes(b.start, b.end) * 60000 : 0)
  }, 0)
}

/** When the clock-in happened, as a Date (older timesheets only have 'HH:MM') */
function clockInDate(sheet) {
  if (sheet.clockInAt) return new Date(sheet.clockInAt)
  const [h, m] = sheet.clockIn.split(':').map(Number)
  const d = parseISODate(sheet.date)
  d.setHours(h, m, 0, 0)
  return d
}

export default function TimeClockPage() {
  const now = useNow(1000)
  const { shifts, timesheets, locations, action, mergeRecords } = useData()
  const { employee } = useCurrentUser()
  const lookups = useLookups()
  const toast = useToast()
  const today = todayISO()
  const [busy, setBusy] = useState(false)

  // The open timesheet (no clock-out yet) IS the clock state — it lives in the database
  const activeSheet = timesheets.find((t) => t.employeeId === employee?.id && !t.clockOut) || null
  const onBreak = Boolean(activeSheet?.breaks.some((b) => !b.end))
  const state = { status: !activeSheet ? 'out' : onBreak ? 'break' : 'in', timesheetId: activeSheet?.id }
  const todayShift = shifts.find((s) => s.employeeId === employee?.id && s.date === today)
  const [locationId, setLocationId] = useState(todayShift?.locationId || employee?.locationId || '')

  // Running timer: time since clock-in minus breaks
  const breakMs = activeSheet ? breakMsFor(activeSheet, now) : 0
  const workedMs = activeSheet ? Math.max(0, now - clockInDate(activeSheet) - breakMs) : 0

  const myRecent = useMemo(
    () => timesheets.filter((t) => t.employeeId === employee?.id && t.id !== state.timesheetId).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5),
    [timesheets, employee, state.timesheetId]
  )
  const todaysSheet = activeSheet || timesheets.find((t) => t.employeeId === employee?.id && t.date === today)

  if (!employee) return <EmptyState title="No employee profile" message="Your account isn’t linked to an employee record yet." />

  /** Every clock action goes to the server, which records the time from its own clock */
  async function clockAction(path, body, message, type = 'success') {
    setBusy(true)
    try {
      const result = await action('post', `/time-clock/${path}`, body)
      mergeRecords('timesheets', result.timesheet)
      toast(typeof message === 'function' ? message(result.timesheet) : message, type)
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  const clockIn = () => clockAction('clock-in', { locationId }, (t) => `Clocked in at ${formatTime(t.clockIn)}`)
  const startBreak = () => clockAction('break/start', undefined, 'Break started', 'info')
  const endBreak = () => clockAction('break/end', undefined, 'Welcome back! Break ended', 'info')
  const clockOut = () => clockAction('clock-out', undefined, (t) => `Clocked out at ${formatTime(t.clockOut)} — timesheet sent for approval`)

  const style = statusStyles[state.status]

  return (
    <>
      <PageHeader title="Time Clock" description="Clock in and out of your shift and track breaks." />
      <MockNotice>times are recorded from the server’s clock in your organization’s time zone. There’s no GPS check, photo capture or kiosk hardware.</MockNotice>

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <div className="flex flex-col items-center px-6 py-10 text-center">
            <span className={classNames('inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-sm font-semibold ring-2', style.ring, style.text)} role="status" aria-live="polite">
              <span className={classNames('h-2.5 w-2.5 rounded-full', style.dot, state.status !== 'out' && 'animate-pulse')} aria-hidden="true" />
              {style.label}
            </span>
            <p className="mt-6 text-5xl font-bold tabular-nums tracking-tight text-slate-900 sm:text-6xl" aria-label="Current time">
              {now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', second: '2-digit' })}
            </p>
            <p className="mt-1 text-sm text-slate-500">{now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</p>

            {state.status !== 'out' && (
              <div className="mt-6 grid w-full max-w-sm grid-cols-2 gap-3">
                <div className="rounded-lg bg-slate-50 p-3">
                  <p className="text-xs text-slate-500">Worked</p>
                  <p className="text-xl font-semibold tabular-nums text-slate-900">{formatDuration(workedMs)}</p>
                </div>
                <div className="rounded-lg bg-slate-50 p-3">
                  <p className="text-xs text-slate-500">On break</p>
                  <p className="text-xl font-semibold tabular-nums text-slate-900">{formatDuration(breakMs)}</p>
                </div>
              </div>
            )}

            {state.status === 'out' && (
              <div className="mt-6 w-full max-w-xs text-left">
                <SelectField label="Clock in at" value={locationId} onChange={(e) => setLocationId(e.target.value)} options={locations.map((l) => ({ value: l.id, label: l.name }))} />
              </div>
            )}

            <div className="mt-6 flex w-full max-w-sm flex-col gap-3 sm:flex-row">
              {state.status === 'out' && (
                <Button size="lg" variant="success" icon={LogIn} className="flex-1" onClick={clockIn} disabled={!locationId || busy}>Clock in</Button>
              )}
              {state.status === 'in' && (
                <>
                  <Button size="lg" variant="secondary" icon={Coffee} className="flex-1" onClick={startBreak} disabled={busy}>Start break</Button>
                  <Button size="lg" variant="danger" icon={LogOut} className="flex-1" onClick={clockOut} disabled={busy}>Clock out</Button>
                </>
              )}
              {state.status === 'break' && (
                <>
                  <Button size="lg" icon={Play} className="flex-1" onClick={endBreak} disabled={busy}>End break</Button>
                  <Button size="lg" variant="danger" icon={LogOut} className="flex-1" onClick={clockOut} disabled={busy}>Clock out</Button>
                </>
              )}
            </div>
            {activeSheet && (
              <p className="mt-4 flex items-center gap-1 text-xs text-slate-500">
                <MapPin className="h-3.5 w-3.5" aria-hidden="true" /> {lookups.locationName(activeSheet.locationId)}
              </p>
            )}
          </div>
        </Card>

        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader title="Today’s shift" />
            <div className="p-5">
              {todayShift ? (
                <div className="flex items-start gap-3">
                  <span className="rounded-lg bg-brand-50 p-2 text-brand-600"><CalendarClock className="h-5 w-5" aria-hidden="true" /></span>
                  <div>
                    <p className="font-semibold text-slate-900">{formatTime(todayShift.start)} – {formatTime(todayShift.end)}</p>
                    <p className="text-sm text-slate-500">{lookups.roleName(todayShift.roleId)} · {lookups.locationName(todayShift.locationId)}</p>
                    <p className="text-xs text-slate-500">{todayShift.breakMinutes} min unpaid break</p>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-slate-500">You’re not scheduled today. You can still clock in for unscheduled work.</p>
              )}
            </div>
          </Card>

          <Card>
            <CardHeader title="Today’s activity" />
            <div className="p-5">
              {timelineFor(todaysSheet).length === 0 ? (
                <p className="text-sm text-slate-500">No clock events yet today.</p>
              ) : (
                <ol className="relative space-y-4 border-l border-slate-200 pl-5">
                  {timelineFor(todaysSheet).map((event, i) => (
                    <li key={i} className="relative">
                      <span className="absolute -left-[29px] flex h-4 w-4 items-center justify-center rounded-full bg-white ring-2 ring-brand-500" aria-hidden="true" />
                      <p className="text-sm font-medium text-slate-800">{event.label}</p>
                      <p className="text-xs text-slate-500">{formatTime(event.time)}</p>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </Card>

          <Card>
            <CardHeader title="My recent timesheets" action={<Link to="/timesheets" className="text-sm font-medium text-brand-700 hover:underline">View all</Link>} />
            <ul className="divide-y divide-slate-100">
              {myRecent.length === 0 && <li className="px-5 py-4 text-sm text-slate-500">No timesheets yet.</li>}
              {myRecent.map((t) => (
                <li key={t.id}>
                  <Link to={`/timesheets/${t.id}`} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-slate-50">
                    <div>
                      <p className="text-sm font-medium text-slate-800">{formatDate(t.date, { weekday: 'short', month: 'short', day: 'numeric' })}</p>
                      <p className="text-xs text-slate-500">{formatTime(t.clockIn)} – {t.clockOut ? formatTime(t.clockOut) : 'in progress'}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge>{formatHours(timesheetHours(t))}</Badge>
                      <StatusBadge status={t.status} />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </>
  )
}
