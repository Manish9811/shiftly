import { useState } from 'react'
import { Building2, MapPin, Pencil, Phone, Plus, Trash2, Users, Briefcase, Layers } from 'lucide-react'
import { Badge, Button, Card, ConfirmDialog, EmptyState, PageHeader, RequestBoundary, SimpleFormModal, Tabs } from '../components/ui'
import { useData } from '../context/DataContext'
import { useToast } from '../context/ToastContext'
import useLookups, { useCurrentUser } from '../hooks/useLookups'
import useDataRequest from '../hooks/useDataRequest'
import { formatCurrency } from '../utils/format'
import { teamDotClasses } from '../utils/workforce'
import { timeZoneOptions } from '../constants'

const colorOptions = Object.keys(teamDotClasses).map((c) => ({ value: c, label: c[0].toUpperCase() + c.slice(1) }))

// Form definitions for each record type
const locationFields = [
  { name: 'name', label: 'Location name', required: true },
  { name: 'address', label: 'Address', required: true },
  { name: 'phone', label: 'Phone', type: 'tel' },
  { name: 'timezone', label: 'Time zone', options: timeZoneOptions() },
]
const roleFields = [
  { name: 'name', label: 'Role name', required: true },
  { name: 'hourlyRate', label: 'Default hourly rate (USD)', type: 'number', step: '0.5', required: true },
]

// Defined outside the component so the object identity stays stable between renders
const DEFAULTS = { location: { timezone: Intl.DateTimeFormat().resolvedOptions().timeZone }, team: { color: 'sky' }, role: {} }

function IconButton({ icon: Icon, label, onClick, danger }) {
  return (
    <button onClick={onClick} aria-label={label} className={`rounded-lg p-1.5 ${danger ? 'text-slate-400 hover:bg-red-50 hover:text-red-600' : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700'}`}>
      <Icon className="h-4 w-4" />
    </button>
  )
}

export default function LocationsPage() {
  const request = useDataRequest()
  const { locations, teams, roles, employees, shifts, create, update, remove } = useData()
  const lookups = useLookups()
  const { can } = useCurrentUser()
  const toast = useToast()
  const canManage = can('managePeople')
  const [tab, setTab] = useState('locations')
  const [form, setForm] = useState(null) // { type, record }
  const [toDelete, setToDelete] = useState(null) // { type, record }

  const activeStaff = employees.filter((e) => e.status === 'active')
  const countStaff = (key, id) => activeStaff.filter((e) => e[key] === id).length

  const teamFields = [
    { name: 'name', label: 'Team name', required: true },
    { name: 'locationId', label: 'Location', required: true, placeholder: 'Select location', options: locations.map((l) => ({ value: l.id, label: l.name })) },
    { name: 'color', label: 'Colour on schedule', options: colorOptions },
  ]
  const config = {
    location: { collection: 'locations', fields: locationFields, label: 'location', prefix: 'loc', refKey: 'locationId' },
    team: { collection: 'teams', fields: teamFields, label: 'team', prefix: 't', refKey: 'teamId' },
    role: { collection: 'roles', fields: roleFields, label: 'role', prefix: 'r', refKey: 'roleId' },
  }

  async function handleSave(values) {
    const { collection, label, fields } = config[form.type]
    // Only send the fields the form edits (not id, timestamps…)
    const data = Object.fromEntries(fields.map((f) => [f.name, f.type === 'number' ? Number(values[f.name]) : values[f.name] ?? '']))
    try {
      if (form.record?.id) {
        await update(collection, form.record.id, data)
        toast(`${data.name} updated`)
      } else {
        await create(collection, data)
        toast(`New ${label} “${data.name}” added`)
      }
      setForm(null)
    } catch (err) {
      toast(err.message, 'error')
    }
  }

  async function handleDelete({ type, record }) {
    try {
      await remove(config[type].collection, record.id)
      toast(`${record.name} deleted`)
    } catch (err) {
      toast(err.message, 'error')
    }
  }

  /** Records still used by people or shifts can't be deleted */
  function requestDelete(type, record) {
    const { refKey, label } = config[type]
    const inUse = employees.some((e) => e[refKey] === record.id) || shifts.some((s) => s[refKey] === record.id) || (type === 'location' && teams.some((t) => t.locationId === record.id))
    if (inUse) {
      toast(`Can’t delete this ${label} — it’s still used by people, teams or shifts. Reassign them first.`, 'error')
      return
    }
    setToDelete({ type, record })
  }

  const addButton = {
    locations: <Button icon={Plus} onClick={() => setForm({ type: 'location', record: null })}>Add location</Button>,
    teams: <Button icon={Plus} onClick={() => setForm({ type: 'team', record: null })}>Add team</Button>,
    roles: <Button icon={Plus} onClick={() => setForm({ type: 'role', record: null })}>Add role</Button>,
  }[tab]

  return (
    <>
      <PageHeader title="Locations & teams" description="Organise where people work, the areas they work in, and their roles." actions={canManage && addButton} />
      <Tabs
        className="mb-6"
        label="Organisation structure"
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'locations', label: 'Locations', count: locations.length },
          { value: 'teams', label: 'Teams', count: teams.length },
          { value: 'roles', label: 'Roles', count: roles.length },
        ]}
      />
      <RequestBoundary request={request}>
        {tab === 'locations' && (
          locations.length === 0 ? <Card><EmptyState icon={Building2} title="No locations yet" /></Card> : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {locations.map((loc) => (
                <Card key={loc.id} className="flex flex-col">
                  <div className="flex items-start gap-3 p-5">
                    <span className="rounded-lg bg-brand-50 p-2.5 text-brand-600"><Building2 className="h-5 w-5" aria-hidden="true" /></span>
                    <div className="min-w-0 flex-1">
                      <h2 className="font-semibold text-slate-900">{loc.name}</h2>
                      <p className="mt-1 flex items-start gap-1 text-sm text-slate-500"><MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />{loc.address}</p>
                      {loc.phone && <p className="mt-0.5 flex items-center gap-1 text-sm text-slate-500"><Phone className="h-3.5 w-3.5" aria-hidden="true" />{loc.phone}</p>}
                    </div>
                    {canManage && (
                      <div className="flex">
                        <IconButton icon={Pencil} label={`Edit ${loc.name}`} onClick={() => setForm({ type: 'location', record: loc })} />
                        <IconButton icon={Trash2} label={`Delete ${loc.name}`} danger onClick={() => requestDelete('location', loc)} />
                      </div>
                    )}
                  </div>
                  <div className="mt-auto border-t border-slate-100 px-5 py-3">
                    <p className="mb-2 flex items-center gap-1 text-xs font-medium text-slate-500"><Users className="h-3.5 w-3.5" aria-hidden="true" /> {countStaff('locationId', loc.id)} active staff</p>
                    <div className="flex flex-wrap gap-1.5">
                      {teams.filter((t) => t.locationId === loc.id).map((t) => (
                        <Badge key={t.id}><span className={`h-2 w-2 rounded-full ${teamDotClasses[t.color]}`} aria-hidden="true" />{t.name}</Badge>
                      ))}
                      {teams.every((t) => t.locationId !== loc.id) && <span className="text-xs text-slate-400">No teams yet</span>}
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )
        )}

        {tab === 'teams' && (
          <Card>
            {teams.length === 0 ? <EmptyState icon={Layers} title="No teams yet" /> : (
              <ul className="divide-y divide-slate-100">
                {teams.map((t) => (
                  <li key={t.id} className="flex items-center gap-3 px-5 py-3">
                    <span className={`h-3 w-3 rounded-full ${teamDotClasses[t.color] || 'bg-slate-400'}`} aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-slate-900">{t.name}</p>
                      <p className="text-xs text-slate-500">{lookups.locationName(t.locationId)}</p>
                    </div>
                    <span className="text-sm text-slate-600">{countStaff('teamId', t.id)} staff</span>
                    {canManage && (
                      <div className="flex">
                        <IconButton icon={Pencil} label={`Edit ${t.name}`} onClick={() => setForm({ type: 'team', record: t })} />
                        <IconButton icon={Trash2} label={`Delete ${t.name}`} danger onClick={() => requestDelete('team', t)} />
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        )}

        {tab === 'roles' && (
          <Card>
            {roles.length === 0 ? <EmptyState icon={Briefcase} title="No roles yet" /> : (
              <ul className="divide-y divide-slate-100">
                {roles.map((r) => (
                  <li key={r.id} className="flex items-center gap-3 px-5 py-3">
                    <span className="rounded-lg bg-slate-100 p-2 text-slate-500"><Briefcase className="h-4 w-4" aria-hidden="true" /></span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-slate-900">{r.name}</p>
                      <p className="text-xs text-slate-500">Default rate {formatCurrency(r.hourlyRate)}/hr</p>
                    </div>
                    <span className="text-sm text-slate-600">{countStaff('roleId', r.id)} staff</span>
                    {canManage && (
                      <div className="flex">
                        <IconButton icon={Pencil} label={`Edit ${r.name}`} onClick={() => setForm({ type: 'role', record: r })} />
                        <IconButton icon={Trash2} label={`Delete ${r.name}`} danger onClick={() => requestDelete('role', r)} />
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        )}
      </RequestBoundary>

      {form && (
        <SimpleFormModal
          open
          onClose={() => setForm(null)}
          title={`${form.record ? 'Edit' : 'Add'} ${config[form.type].label}`}
          fields={config[form.type].fields}
          initialValues={form.record || DEFAULTS[form.type]}
          onSave={handleSave}
          submitLabel={form.record ? 'Save changes' : 'Add'}
        />
      )}
      <ConfirmDialog
        open={Boolean(toDelete)}
        onClose={() => setToDelete(null)}
        onConfirm={() => handleDelete(toDelete)}
        title={`Delete ${toDelete ? config[toDelete.type].label : ''}?`}
        message={toDelete ? `“${toDelete.record.name}” will be removed.` : ''}
      />
    </>
  )
}
