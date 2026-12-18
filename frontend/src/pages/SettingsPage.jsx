import { useState } from 'react'
import { RotateCcw, Save, ShieldAlert } from 'lucide-react'
import { Button, Card, CardHeader, ConfirmDialog, PageHeader, SelectField, Tabs, TextField, Toggle } from '../components/ui'
import PasswordField from '../components/auth/PasswordField'
import { useData } from '../context/DataContext'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { useCurrentUser } from '../hooks/useLookups'
import { ACCESS_LEVELS, DEMO_ACCOUNT, timeZoneOptions } from '../constants'

function ProfileSettings() {
  const { employee } = useCurrentUser()
  const { update } = useData()
  const { session, me, refreshMe, changePassword } = useAuth()
  const toast = useToast()
  const isDemo = Boolean(me?.company.isDemo) && session?.email === DEMO_ACCOUNT.email
  const [saving, setSaving] = useState(false)
  const [profile, setProfile] = useState({ firstName: employee?.firstName || '', lastName: employee?.lastName || '', phone: employee?.phone || '' })
  const [errors, setErrors] = useState({})
  const [pw, setPw] = useState({ current: '', next: '', confirm: '' })
  const [pwErrors, setPwErrors] = useState({})
  const [pwLoading, setPwLoading] = useState(false)

  async function saveProfile(e) {
    e.preventDefault()
    const found = {}
    if (!profile.firstName.trim()) found.firstName = 'First name is required.'
    if (!profile.lastName.trim()) found.lastName = 'Last name is required.'
    setErrors(found)
    if (Object.keys(found).length) return
    setSaving(true)
    try {
      await update('employees', employee.id, { firstName: profile.firstName.trim(), lastName: profile.lastName.trim(), phone: profile.phone })
      await refreshMe() // updates the name in the top bar
      toast('Profile saved')
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setSaving(false)
    }
  }

  async function savePassword(e) {
    e.preventDefault()
    const found = {}
    if (!pw.current) found.current = 'Enter your current password.'
    if (pw.next.length < 8 || !/\d/.test(pw.next)) found.next = 'Use at least 8 characters including a number.'
    if (pw.next !== pw.confirm) found.confirm = 'Passwords don’t match.'
    setPwErrors(found)
    if (Object.keys(found).length) return
    setPwLoading(true)
    try {
      await changePassword(pw.current, pw.next)
      toast('Password updated — other devices have been signed out')
      setPw({ current: '', next: '', confirm: '' })
    } catch (err) {
      setPwErrors({ current: err.message })
    } finally {
      setPwLoading(false)
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader title="Your profile" description="How you appear to your team." />
        <form onSubmit={saveProfile} noValidate className="space-y-4 p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="First name" value={profile.firstName} onChange={(e) => setProfile({ ...profile, firstName: e.target.value })} error={errors.firstName} required />
            <TextField label="Last name" value={profile.lastName} onChange={(e) => setProfile({ ...profile, lastName: e.target.value })} error={errors.lastName} required />
          </div>
          <TextField label="Email" type="email" value={session?.email || ''} disabled hint="Ask an admin to change your email address." />
          <TextField label="Phone" type="tel" value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} />
          <div className="flex justify-end"><Button type="submit" icon={Save} loading={saving}>Save profile</Button></div>
        </form>
      </Card>
      <Card>
        <CardHeader title="Change password" description={isDemo ? 'Disabled for the shared demo account.' : 'Passwords are hashed on the server. Other devices are signed out after a change.'} />
        <form onSubmit={savePassword} noValidate className="space-y-4 p-5">
          <fieldset disabled={isDemo} className="space-y-4">
            <PasswordField label="Current password" autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} error={pwErrors.current} />
            <PasswordField label="New password" autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} error={pwErrors.next} />
            <PasswordField label="Confirm new password" autoComplete="new-password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} error={pwErrors.confirm} />
          </fieldset>
          <div className="flex justify-end"><Button type="submit" loading={pwLoading} disabled={isDemo}>Update password</Button></div>
        </form>
      </Card>
    </div>
  )
}

function OrganizationSettings({ readOnly }) {
  const { settings, updateSettings } = useData()
  const toast = useToast()
  const [org, setOrg] = useState(settings.organization)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const set = (field) => (e) => setOrg({ ...org, [field]: e.target.value })

  async function save(e) {
    e.preventDefault()
    if (!org.name.trim()) return setError('Organization name is required.')
    setError('')
    setSaving(true)
    try {
      const { name, industry, timezone, weekStart, currency } = org
      await updateSettings('organization', { name: name.trim(), industry, timezone, weekStart, currency })
      toast('Organization settings saved')
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card className="max-w-2xl">
      <CardHeader title="Organization" description="Business details used across the app." />
      <form onSubmit={save} noValidate className="space-y-4 p-5">
        <fieldset disabled={readOnly} className="grid gap-4 sm:grid-cols-2">
          <TextField label="Organization name" className="sm:col-span-2" value={org.name} onChange={set('name')} error={error} required />
          <TextField label="Company ID" value={org.code} disabled hint="Your organization’s unique identifier." />
          <SelectField label="Industry" value={org.industry} onChange={set('industry')} options={['Hospitality', 'Retail', 'Healthcare', 'Logistics', 'Other'].map((v) => ({ value: v, label: v }))} />
          <SelectField label="Default time zone" value={org.timezone} onChange={set('timezone')} options={timeZoneOptions(org.timezone)} hint="Used for the time clock, today’s attendance and the dashboard." />
          <SelectField label="Week starts on" value={org.weekStart} onChange={set('weekStart')} options={[{ value: 'Monday', label: 'Monday' }]} hint="Weeks currently always start on Monday." />
          <SelectField label="Currency" value={org.currency} onChange={set('currency')} options={[{ value: 'USD', label: 'USD ($)' }]} />
        </fieldset>
        {readOnly ? <p className="text-sm text-slate-500">Only admins can change organization settings.</p> : <div className="flex justify-end"><Button type="submit" icon={Save} loading={saving}>Save changes</Button></div>}
      </form>
    </Card>
  )
}

const notificationOptions = [
  ['shiftReminders', 'Shift reminders', 'A reminder before each of your shifts starts'],
  ['scheduleChanges', 'Schedule changes', 'When a shift is added, moved or published'],
  ['leaveUpdates', 'Leave updates', 'When leave is requested, approved or declined'],
  ['timesheetApprovals', 'Timesheet approvals', 'When timesheets are approved or need review'],
  ['newsfeedPosts', 'Newsfeed posts', 'New announcements from your team'],
  ['weeklySummary', 'Weekly summary', 'A Monday digest of hours and labor cost'],
]

function NotificationSettings() {
  const { settings, updateSettings } = useData()
  const toast = useToast()
  const update = async (key, value) => {
    try {
      await updateSettings('notifications', { [key]: value })
      toast('Notification preference saved', 'info')
    } catch (err) {
      toast(err.message, 'error')
    }
  }
  return (
    <Card className="max-w-2xl">
      <CardHeader title="Notifications" description="Your personal preferences. Leave decisions are emailed when the server has email configured; other notifications are in-app." />
      <div className="divide-y divide-slate-100">
        {notificationOptions.map(([key, label, description]) => (
          <div key={key} className="px-5 py-4">
            <Toggle label={label} description={description} checked={settings.notifications[key]} onChange={(v) => update(key, v)} />
          </div>
        ))}
      </div>
    </Card>
  )
}

const permissionLabels = [
  ['editSchedule', 'Create & edit shifts'],
  ['approveTimesheets', 'Approve timesheets'],
  ['approveLeave', 'Approve leave'],
  ['managePeople', 'Manage people, locations & teams'],
  ['viewReports', 'View reports'],
  ['manageSettings', 'Manage organization settings'],
]

function PermissionSettings({ readOnly }) {
  const { settings, updateSettings } = useData()
  const toast = useToast()
  const levels = ACCESS_LEVELS

  async function toggle(level, key) {
    // Admins must always keep settings access, otherwise nobody could undo changes
    if (level.value === 'ADMIN' && key === 'manageSettings') return
    const current = settings.permissions[level.value][key]
    try {
      await updateSettings('permissions', { [level.value]: { [key]: !current } })
      toast(`${level.label}: “${permissionLabels.find(([k]) => k === key)[1]}” ${current ? 'removed' : 'granted'}`, 'info')
    } catch (err) {
      toast(err.message, 'error')
    }
  }

  return (
    <Card>
      <CardHeader title="Access levels" description="Control what each access level can do. The server enforces these on every request." />
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-y border-slate-200 bg-slate-50 text-left text-xs uppercase text-slate-500">
            <tr>
              <th className="px-5 py-2 font-medium">Capability</th>
              {levels.map((l) => <th key={l.value} className="px-5 py-2 text-center font-medium">{l.label}</th>)}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {permissionLabels.map(([key, label]) => (
              <tr key={key}>
                <td className="px-5 py-3 text-slate-700">{label}</td>
                {levels.map((level) => {
                  const locked = readOnly || (level.value === 'ADMIN' && key === 'manageSettings')
                  return (
                    <td key={level.value} className="px-5 py-3 text-center">
                      <input
                        type="checkbox"
                        className="h-4 w-4 accent-brand-600 disabled:opacity-50"
                        checked={settings.permissions[level.value][key]}
                        disabled={locked}
                        onChange={() => toggle(level, key)}
                        aria-label={`${level.label} can ${label.toLowerCase()}`}
                      />
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  )
}

function DemoSettings() {
  const { resetDemoData } = useData()
  const toast = useToast()
  const [confirmReset, setConfirmReset] = useState(false)
  const [resetting, setResetting] = useState(false)

  async function reset() {
    setResetting(true)
    try {
      await resetDemoData()
      toast('Demo data reset')
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setResetting(false)
    }
  }

  return (
    <Card className="max-w-2xl">
      <CardHeader title="Demo controls" description="Only available in the seeded demo organization." />
      <div className="space-y-6 p-5">
        <div className="flex flex-col gap-3 rounded-lg border border-red-200 bg-red-50 p-4 sm:flex-row sm:items-center">
          <ShieldAlert className="h-5 w-5 shrink-0 text-red-600" aria-hidden="true" />
          <div className="flex-1">
            <p className="text-sm font-medium text-red-900">Reset demo data</p>
            <p className="text-xs text-red-800">Deletes this organization’s records in the database and recreates the sample shifts, timesheets, people and posts. You stay signed in.</p>
          </div>
          <Button variant="danger" icon={RotateCcw} loading={resetting} onClick={() => setConfirmReset(true)}>Reset</Button>
        </div>
      </div>
      <ConfirmDialog
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        onConfirm={reset}
        title="Reset all demo data?"
        message="All changes made in the demo organization (shifts, timesheets, leave, tasks, posts and settings) will be replaced with fresh sample data."
        confirmLabel="Reset data"
      />
    </Card>
  )
}

export default function SettingsPage() {
  const { can, company, accessLevel } = useCurrentUser()
  const { settings } = useData()
  const [tab, setTab] = useState('profile')
  const readOnly = !can('manageSettings')
  const showDemo = Boolean(company?.isDemo) && accessLevel === 'ADMIN'
  if (!settings) return null

  return (
    <>
      <PageHeader title="Settings" description="Manage your profile, organization and preferences." />
      <Tabs
        className="mb-6"
        label="Settings sections"
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'profile', label: 'Profile' },
          { value: 'organization', label: 'Organization' },
          { value: 'notifications', label: 'Notifications' },
          { value: 'permissions', label: 'Permissions' },
          ...(showDemo ? [{ value: 'demo', label: 'Demo' }] : []),
        ]}
      />
      {tab === 'profile' && <ProfileSettings />}
      {tab === 'organization' && <OrganizationSettings readOnly={readOnly} />}
      {tab === 'notifications' && <NotificationSettings />}
      {tab === 'permissions' && <PermissionSettings readOnly={readOnly} />}
      {tab === 'demo' && showDemo && <DemoSettings />}
    </>
  )
}
