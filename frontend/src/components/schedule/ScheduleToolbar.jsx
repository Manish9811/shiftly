import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button, SelectField } from '../ui'
import { useData } from '../../context/DataContext'
import { addDays, formatDate, startOfWeek, todayISO } from '../../utils/date'
import { fullName, classNames } from '../../utils/format'

/** Date navigation, view switcher and filters for the schedule */
export default function ScheduleToolbar({ view, setView, anchorDate, setAnchorDate, filters, setFilters, groupBy, setGroupBy }) {
  const { locations, teams, employees } = useData()
  const step = view === 'week' ? 7 : 1
  const monday = startOfWeek(anchorDate)
  const rangeLabel =
    view === 'week'
      ? `${formatDate(monday, { month: 'short', day: 'numeric' })} – ${formatDate(addDays(monday, 6), { month: 'short', day: 'numeric', year: 'numeric' })}`
      : formatDate(anchorDate, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })

  const setFilter = (key) => (e) => {
    const value = e.target.value
    setFilters((f) => {
      const next = { ...f, [key]: value }
      if (key === 'locationId') next.teamId = '' // teams belong to a location
      return next
    })
  }

  const teamOptions = teams.filter((t) => !filters.locationId || t.locationId === filters.locationId)
  const employeeOptions = employees.filter((e) => e.status === 'active' && (!filters.locationId || e.locationId === filters.locationId))

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center rounded-lg border border-slate-300 bg-white shadow-sm">
          <button onClick={() => setAnchorDate(addDays(anchorDate, -step))} className="rounded-l-lg p-2 text-slate-600 hover:bg-slate-50" aria-label={`Previous ${view}`}>
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button onClick={() => setAnchorDate(todayISO())} className="border-x border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50">
            Today
          </button>
          <button onClick={() => setAnchorDate(addDays(anchorDate, step))} className="rounded-r-lg p-2 text-slate-600 hover:bg-slate-50" aria-label={`Next ${view}`}>
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
        <p className="min-w-0 text-sm font-semibold text-slate-800" aria-live="polite">{rangeLabel}</p>
        <label className="sr-only" htmlFor="schedule-date">Jump to date</label>
        <input
          id="schedule-date"
          type="date"
          value={anchorDate}
          onChange={(e) => e.target.value && setAnchorDate(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm shadow-sm"
        />
        <div className="ml-auto flex rounded-lg border border-slate-300 bg-white p-0.5 shadow-sm" role="group" aria-label="Schedule view">
          {['week', 'day'].map((v) => (
            <Button
              key={v}
              size="sm"
              variant="ghost"
              aria-pressed={view === v}
              onClick={() => setView(v)}
              className={classNames('capitalize', view === v && 'bg-brand-50 text-brand-700 hover:bg-brand-50')}
            >
              {v}
            </Button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <SelectField label="Location" value={filters.locationId} onChange={setFilter('locationId')} placeholder="All locations" options={locations.map((l) => ({ value: l.id, label: l.name }))} />
        <SelectField label="Team" value={filters.teamId} onChange={setFilter('teamId')} placeholder="All teams" options={teamOptions.map((t) => ({ value: t.id, label: t.name }))} />
        <SelectField label="Employee" value={filters.employeeId} onChange={setFilter('employeeId')} placeholder="All employees" options={employeeOptions.map((e) => ({ value: e.id, label: fullName(e) }))} />
        <SelectField
          label="Group by"
          value={groupBy}
          onChange={(e) => setGroupBy(e.target.value)}
          options={[
            { value: 'role', label: 'Role' },
            { value: 'location', label: 'Location' },
            { value: 'team', label: 'Team' },
          ]}
        />
      </div>
    </div>
  )
}
