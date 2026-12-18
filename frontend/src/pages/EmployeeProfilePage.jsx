import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Briefcase, Calendar, DollarSign, Mail, MapPin, Pencil, Phone, ShieldCheck, UserX, UserCheck, HeartPulse, Users, Send } from 'lucide-react'
import { Avatar, Badge, Button, Card, CardHeader, ConfirmDialog, EmptyState, StatusBadge, Tabs } from '../components/ui'
import EmployeeFormModal from '../components/people/EmployeeFormModal'
import { useData } from '../context/DataContext'
import { useToast } from '../context/ToastContext'
import useLookups, { useCurrentUser } from '../hooks/useLookups'
import { formatDate, formatTime, todayISO } from '../utils/date'
import { formatCurrency, formatHours, fullName } from '../utils/format'
import { leaveBalances, leaveDays, shiftHours, timesheetHours } from '../utils/workforce'
import { accessLabel } from '../constants'

function DetailItem({ icon: Icon, label, children }) {
  return (
    <div className="flex items-start gap-3">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
      <div className="min-w-0">
        <dt className="text-xs text-slate-500">{label}</dt>
        <dd className="break-words text-sm font-medium text-slate-900">{children || '—'}</dd>
      </div>
    </div>
  )
}

export default function EmployeeProfilePage() {
  const { id } = useParams()
  const { employees, shifts, timesheets, leaveRequests, settings, update, action, mergeRecords } = useData()
  const lookups = useLookups()
  const { employee: me, can } = useCurrentUser()
  const toast = useToast()
  const [tab, setTab] = useState('overview')
  const [editing, setEditing] = useState(false)
  const [confirmStatus, setConfirmStatus] = useState(false)
  const [inviting, setInviting] = useState(false)
  const employee = employees.find((e) => e.id === id)

  if (!employee) {
    return <EmptyState icon={Users} title="Employee not found" message="This person may have been removed." action={<Link to="/people"><Button variant="secondary">Back to people</Button></Link>} />
  }

  const isMe = employee.id === me?.id
  const canManage = can('managePeople')
  const today = todayISO()
  const upcomingShifts = shifts.filter((s) => s.employeeId === id && s.date >= today).sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start)).slice(0, 10)
  const recentSheets = timesheets.filter((t) => t.employeeId === id).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 10)
  const myLeave = leaveRequests.filter((l) => l.employeeId === id).sort((a, b) => b.startDate.localeCompare(a.startDate))
  const balances = leaveBalances(id, leaveRequests, settings?.leaveEntitlements)

  // Throws on failure so the form can show the server's message
  async function handleSave(data) {
    await update('employees', id, data)
    toast('Profile updated')
    setEditing(false)
  }

  async function toggleStatus() {
    const status = employee.status === 'active' ? 'inactive' : 'active'
    try {
      await update('employees', id, { status })
      toast(`${fullName(employee)} is now ${status}`)
    } catch (err) {
      toast(err.message, 'error')
    }
  }

  async function sendInvite() {
    setInviting(true)
    try {
      const result = await action('post', `/employees/${id}/invite`)
      mergeRecords('employees', result.employee)
      if (result.emailSent) toast(`Invitation emailed to ${employee.email}`)
      else toast(result.emailMessage, 'info')
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setInviting(false)
    }
  }

  return (
    <>
      <Link to="/people" className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-slate-600 hover:text-slate-900">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> People
      </Link>

      <Card className="mb-6">
        <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
          <Avatar name={fullName(employee)} size="xl" />
          <div className="flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">{fullName(employee)}</h1>
              <StatusBadge status={employee.status} />
              {isMe && <Badge tone="blue">You</Badge>}
            </div>
            <p className="text-sm text-slate-500">{lookups.roleName(employee.roleId)} · {lookups.locationName(employee.locationId)} · {employee.employmentType}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {canManage && !isMe && employee.status === 'active' && (
              <Button variant="secondary" icon={Send} loading={inviting} onClick={sendInvite}>{employee.hasLogin ? 'Resend invite' : 'Invite'}</Button>
            )}
            {(canManage || isMe) && <Button variant="secondary" icon={Pencil} onClick={() => setEditing(true)}>Edit</Button>}
            {canManage && !isMe && (
              <Button variant={employee.status === 'active' ? 'dangerOutline' : 'success'} icon={employee.status === 'active' ? UserX : UserCheck} onClick={() => setConfirmStatus(true)}>
                {employee.status === 'active' ? 'Deactivate' : 'Reactivate'}
              </Button>
            )}
          </div>
        </div>
        <div className="px-5">
          <Tabs
            label="Profile sections"
            value={tab}
            onChange={setTab}
            tabs={[
              { value: 'overview', label: 'Overview' },
              { value: 'shifts', label: 'Upcoming shifts', count: upcomingShifts.length },
              { value: 'timesheets', label: 'Timesheets' },
              { value: 'leave', label: 'Leave' },
            ]}
          />
        </div>
      </Card>

      {tab === 'overview' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader title="Contact details" />
            <dl className="grid gap-5 p-5 sm:grid-cols-2">
              <DetailItem icon={Mail} label="Email"><a href={`mailto:${employee.email}`} className="hover:text-brand-700">{employee.email}</a></DetailItem>
              <DetailItem icon={Phone} label="Phone">{employee.phone && <a href={`tel:${employee.phone}`} className="hover:text-brand-700">{employee.phone}</a>}</DetailItem>
              <DetailItem icon={HeartPulse} label="Emergency contact">{employee.emergencyContact}</DetailItem>
            </dl>
          </Card>
          <Card>
            <CardHeader title="Employment" />
            <dl className="grid gap-5 p-5 sm:grid-cols-2">
              <DetailItem icon={Briefcase} label="Role">{lookups.roleName(employee.roleId)}</DetailItem>
              <DetailItem icon={MapPin} label="Location · Team">{lookups.locationName(employee.locationId)} · {lookups.teamName(employee.teamId)}</DetailItem>
              <DetailItem icon={ShieldCheck} label="Access level">{accessLabel(employee.accessLevel)}</DetailItem>
              <DetailItem icon={Calendar} label="Start date">{formatDate(employee.startDate)}</DetailItem>
              {(canManage || isMe) && employee.hourlyRate !== undefined && <DetailItem icon={DollarSign} label="Pay rate">{formatCurrency(employee.hourlyRate)}/hr</DetailItem>}
            </dl>
          </Card>
        </div>
      )}

      {tab === 'shifts' && (
        <Card>
          {upcomingShifts.length === 0 ? (
            <EmptyState icon={Calendar} title="No upcoming shifts" message="Shifts assigned on the schedule will appear here." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {upcomingShifts.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-3 px-5 py-3">
                  <div>
                    <p className="text-sm font-medium text-slate-900">{formatDate(s.date, { weekday: 'long', month: 'short', day: 'numeric' })}</p>
                    <p className="text-xs text-slate-500">{lookups.roleName(s.roleId)} · {lookups.locationName(s.locationId)}</p>
                  </div>
                  <div className="text-right text-sm">
                    <p className="font-medium text-slate-900">{formatTime(s.start)} – {formatTime(s.end)}</p>
                    <p className="text-xs text-slate-500">{formatHours(shiftHours(s))}{!s.published && ' · draft'}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {tab === 'timesheets' && (
        <Card>
          {recentSheets.length === 0 ? (
            <EmptyState title="No timesheets yet" />
          ) : (
            <ul className="divide-y divide-slate-100">
              {recentSheets.map((t) => (
                <li key={t.id}>
                  <Link to={`/timesheets/${t.id}`} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-slate-50">
                    <div>
                      <p className="text-sm font-medium text-slate-900">{formatDate(t.date, { weekday: 'short', month: 'short', day: 'numeric' })}</p>
                      <p className="text-xs text-slate-500">{formatTime(t.clockIn)} – {t.clockOut ? formatTime(t.clockOut) : 'in progress'}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium tabular-nums">{formatHours(timesheetHours(t))}</span>
                      <StatusBadge status={t.status} />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {tab === 'leave' && (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card>
            <CardHeader title="Balances" />
            <ul className="space-y-3 p-5">
              {balances.map((b) => (
                <li key={b.type} className="flex justify-between text-sm">
                  <span className="text-slate-600">{b.type}</span>
                  <span className="font-medium text-slate-900">{b.remaining === null ? `${b.used} taken` : `${b.remaining} / ${b.entitlement} days`}</span>
                </li>
              ))}
            </ul>
          </Card>
          <Card className="lg:col-span-2">
            <CardHeader title="Leave history" />
            {myLeave.length === 0 ? (
              <EmptyState title="No leave requests" />
            ) : (
              <ul className="divide-y divide-slate-100">
                {myLeave.map((l) => (
                  <li key={l.id} className="flex items-center justify-between gap-3 px-5 py-3">
                    <div>
                      <p className="text-sm font-medium text-slate-900">{l.type} · {leaveDays(l)} day(s)</p>
                      <p className="text-xs text-slate-500">{formatDate(l.startDate)} – {formatDate(l.endDate)}</p>
                    </div>
                    <StatusBadge status={l.status} />
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}

      <EmployeeFormModal open={editing} onClose={() => setEditing(false)} employee={employee} onSave={handleSave} limited={!canManage} />
      <ConfirmDialog
        open={confirmStatus}
        onClose={() => setConfirmStatus(false)}
        onConfirm={toggleStatus}
        title={employee.status === 'active' ? 'Deactivate employee?' : 'Reactivate employee?'}
        message={employee.status === 'active' ? `${fullName(employee)} will be hidden from scheduling. Their history is kept.` : `${fullName(employee)} will be available for scheduling again.`}
        confirmLabel={employee.status === 'active' ? 'Deactivate' : 'Reactivate'}
        variant={employee.status === 'active' ? 'danger' : 'success'}
      />
    </>
  )
}
