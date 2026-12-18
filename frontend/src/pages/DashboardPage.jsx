import { Link } from 'react-router-dom'
import { AlertTriangle, CalendarClock, CalendarDays, Clock, DollarSign, Palmtree, UserCheck, Users, ClipboardCheck, ListChecks, Activity, ChevronRight } from 'lucide-react'
import { Card, CardHeader, PageHeader, StatCard, Badge, Avatar, Button, EmptyState, RequestBoundary } from '../components/ui'
import useLookups, { useCurrentUser } from '../hooks/useLookups'
import useApi from '../hooks/useApi'
import { formatCurrency, formatHours, classNames } from '../utils/format'
import { formatDate, formatTime, timeAgo, formatDayShort } from '../utils/date'

const alertStyles = {
  red: 'border-red-200 bg-red-50 text-red-800',
  yellow: 'border-amber-200 bg-amber-50 text-amber-900',
  blue: 'border-brand-200 bg-brand-50 text-brand-800',
}

function WeekHoursStrip({ dailyHours, today }) {
  const max = Math.max(...dailyHours.map((d) => d.hours), 1)
  return (
    <div className="flex items-end gap-2" role="list" aria-label="Scheduled hours per day this week">
      {dailyHours.map((d) => (
        <div key={d.date} role="listitem" className="flex flex-1 flex-col items-center gap-1" title={`${formatDate(d.date)}: ${formatHours(d.hours)}`}>
          <span className="text-[11px] tabular-nums text-slate-500">{Math.round(d.hours)}</span>
          <div className="flex h-20 w-full items-end">
            <div className={classNames('w-full rounded-t', d.date === today ? 'bg-brand-600' : 'bg-brand-200')} style={{ height: `${(d.hours / max) * 100}%` }} />
          </div>
          <span className={classNames('text-xs', d.date === today ? 'font-semibold text-brand-700' : 'text-slate-500')}>{formatDayShort(d.date)}</span>
          <span className="sr-only">{formatHours(d.hours)}</span>
        </div>
      ))}
    </div>
  )
}

export default function DashboardPage() {
  // Every number here is calculated by the server from the database (GET /api/dashboard)
  const request = useApi('/dashboard')
  const stats = request.data
  const { session, can } = useCurrentUser()
  const lookups = useLookups()
  const firstName = session?.name?.split(' ')[0]
  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'

  return (
    <>
      <PageHeader
        title={`${greeting}, ${firstName}`}
        description="Here’s what’s happening across your locations today."
        actions={
          <>
            <Link to="/time-clock"><Button variant="secondary" icon={Clock}>Time clock</Button></Link>
            <Link to="/schedule"><Button icon={CalendarDays}>Open schedule</Button></Link>
          </>
        }
      />
      <RequestBoundary request={request}>
        {stats && (<>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          <StatCard label="Staff scheduled today" value={stats.staffToday} detail={`${stats.todayShiftCount} shifts · ${stats.onSiteNow} on site now`} icon={Users} />
          <StatCard
            label="Attendance"
            value={stats.started ? `${Math.round((stats.present / stats.started) * 100)}%` : '—'}
            detail={stats.started ? `${stats.present} of ${stats.started} started shifts · ${stats.lateCount} late` : 'No shifts have started yet'}
            icon={UserCheck}
            accent="green"
          />
          <StatCard label="Hours this week" value={formatHours(stats.weekHours)} detail="Scheduled, excluding breaks" icon={CalendarClock} accent="violet" />
          <StatCard label="Pending leave" value={stats.pendingLeave} detail={stats.pendingTimesheets === null ? 'Awaiting manager review' : `${stats.pendingTimesheets} timesheets to approve`} icon={Palmtree} accent="amber" />
          <StatCard label="Labor cost (week)" value={stats.weekCost === null ? '—' : formatCurrency(stats.weekCost)} detail={stats.weekCost === null ? 'Visible to people with report access' : `${formatCurrency(stats.todayCost)} scheduled today`} icon={DollarSign} accent="rose" />
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader title="Upcoming shifts" description="Next shifts across all locations" action={<Link to="/schedule" className="text-sm font-medium text-brand-700 hover:underline">View schedule</Link>} />
            {stats.upcoming.length === 0 ? (
              <EmptyState icon={CalendarDays} title="No upcoming shifts" message="Create shifts on the schedule to see them here." />
            ) : (
              <ul className="divide-y divide-slate-100">
                {stats.upcoming.map((shift) => (
                  <li key={shift.id} className="flex items-center gap-3 px-5 py-3">
                    <Avatar name={lookups.employeeName(shift.employeeId)} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-900">{lookups.employeeName(shift.employeeId)}</p>
                      <p className="truncate text-xs text-slate-500">{lookups.roleName(shift.roleId)} · {lookups.locationName(shift.locationId)}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-medium text-slate-900">{formatTime(shift.start)} – {formatTime(shift.end)}</p>
                      <p className="text-xs text-slate-500">{shift.date === stats.today ? 'Today' : formatDate(shift.date, { weekday: 'short', month: 'short', day: 'numeric' })}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader title="Alerts" description="Things that need attention" />
            <div className="space-y-2 p-4">
              {stats.alerts.length === 0 && <EmptyState icon={AlertTriangle} title="All clear" message="Nothing needs your attention right now." />}
              {stats.alerts.map((alert) => (
                <Link key={alert.text} to={alert.to} className={classNames('flex items-center gap-2 rounded-lg border px-3 py-2.5 text-sm hover:shadow-sm', alertStyles[alert.tone])}>
                  <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="flex-1">{alert.text}</span>
                  <ChevronRight className="h-4 w-4 shrink-0 opacity-60" aria-hidden="true" />
                </Link>
              ))}
            </div>
          </Card>
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-3">
          <Card>
            <CardHeader title="This week" description="Scheduled hours by day" />
            <div className="p-5">
              <WeekHoursStrip dailyHours={stats.dailyHours} today={stats.today} />
            </div>
          </Card>

          <Card>
            <CardHeader title="Quick actions" />
            <div className="grid grid-cols-2 gap-3 p-4">
              {[
                { to: '/schedule', label: 'Add shift', icon: CalendarDays, show: can('editSchedule') },
                { to: '/timesheets', label: 'Approve timesheets', icon: ClipboardCheck, show: can('approveTimesheets') },
                { to: '/leave', label: 'Request leave', icon: Palmtree, show: true },
                { to: '/tasks', label: 'View tasks', icon: ListChecks, show: true },
              ]
                .filter((a) => a.show)
                .map(({ to, label, icon: Icon }) => (
                  <Link key={label} to={to} className="flex flex-col items-center gap-2 rounded-lg border border-slate-200 p-4 text-center text-sm font-medium text-slate-700 hover:border-brand-300 hover:bg-brand-50">
                    <Icon className="h-5 w-5 text-brand-600" aria-hidden="true" />
                    {label}
                  </Link>
                ))}
            </div>
          </Card>

          <Card>
            <CardHeader title="Recent activity" />
            {stats.activity.length === 0 ? (
              <EmptyState icon={Activity} title="No activity yet" />
            ) : (
              <ul className="max-h-72 divide-y divide-slate-100 overflow-y-auto">
                {stats.activity.map((item) => (
                  <li key={item.id} className="px-5 py-3">
                    <p className="text-sm text-slate-700">{item.text}</p>
                    <p className="mt-0.5 flex items-center gap-2 text-xs text-slate-400">
                      <Badge tone="gray" className="capitalize">{item.type}</Badge>
                      {timeAgo(item.createdAt)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
        </>)}
      </RequestBoundary>
    </>
  )
}
