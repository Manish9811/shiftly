import { useMemo, useState } from 'react'
import { Clock, DollarSign, Download, Palmtree, Timer, UserCheck, Lock } from 'lucide-react'
import { Button, Card, CardHeader, EmptyState, PageHeader, RequestBoundary, SelectField, StatCard, TextField } from '../components/ui'
import BarChart from '../components/charts/BarChart'
import HorizontalBars from '../components/charts/HorizontalBars'
import DonutChart from '../components/charts/DonutChart'
import ChartCard from '../components/charts/ChartCard'
import { useData } from '../context/DataContext'
import useLookups, { useCurrentUser } from '../hooks/useLookups'
import useApi from '../hooks/useApi'
import { addDays, formatDate, startOfWeek, todayISO } from '../utils/date'
import { downloadCSV, formatCurrency, formatHours } from '../utils/format'

/** Turns a preset name into a { from, to } date range */
function presetRange(preset) {
  const today = todayISO()
  const monday = startOfWeek(today)
  switch (preset) {
    case 'last_week': return { from: addDays(monday, -7), to: addDays(monday, -1) }
    case 'last_14': return { from: addDays(today, -13), to: today }
    case 'month': return { from: today.slice(0, 8) + '01', to: today }
    case 'this_week':
    default: return { from: monday, to: addDays(monday, 6) }
  }
}

const presets = [
  { value: 'this_week', label: 'This week' },
  { value: 'last_week', label: 'Last week' },
  { value: 'last_14', label: 'Last 14 days' },
  { value: 'month', label: 'Month to date' },
  { value: 'custom', label: 'Custom range' },
]

export default function ReportsPage() {
  const { locations } = useData()
  const lookups = useLookups()
  const { can } = useCurrentUser()
  const [preset, setPreset] = useState('last_week')
  const [custom, setCustom] = useState(presetRange('last_week'))
  const [locationId, setLocationId] = useState('')

  const range = preset === 'custom' ? custom : presetRange(preset)
  const rangeValid = range.from && range.to && range.from <= range.to

  // The server aggregates shifts, timesheets and leave for the range (GET /api/reports/summary)
  const request = useApi(can('viewReports') && rangeValid ? '/reports/summary' : null, { from: range.from, to: range.to, ...(locationId && { locationId }) })
  const report = useMemo(() => {
    if (!rangeValid || !request.data) return null
    const data = request.data
    const days = data.hoursSeries.length
    const hoursSeries = data.hoursSeries.map(({ bucket, value }) => ({
      label: data.byWeek ? `Week of ${formatDate(bucket, { month: 'short', day: 'numeric' })}` : formatDate(bucket, { weekday: 'short', month: 'short', day: 'numeric' }),
      shortLabel: data.byWeek ? formatDate(bucket, { month: 'numeric', day: 'numeric' }) : days > 7 ? formatDate(bucket, { day: 'numeric' }) : formatDate(bucket, { weekday: 'short' }),
      value,
    }))
    return { ...data, hoursSeries }
  }, [rangeValid, request.data])

  if (!can('viewReports')) {
    return <EmptyState icon={Lock} title="Reports are restricted" message="Your access level doesn’t include reporting. Ask an admin to update permissions in Settings." />
  }

  function exportCSV() {
    downloadCSV(`workforce-report-${range.from}-to-${range.to}.csv`, [
      ['Employee', 'Role', 'Location', 'Scheduled hours', 'Worked hours', 'Variance', 'Late arrivals', 'Gross pay (USD)'],
      ...report.people.map((p) => [p.name, lookups.roleName(p.roleId), lookups.locationName(p.locationId), p.scheduled.toFixed(1), p.worked.toFixed(1), (p.worked - p.scheduled).toFixed(1), p.late, p.cost.toFixed(2)]),
    ])
  }

  return (
    <>
      <PageHeader
        title="Reports"
        description="Workforce summaries from schedules, timesheets and leave."
        actions={<Button variant="secondary" icon={Download} onClick={exportCSV} disabled={!report || report.people.length === 0}>Export CSV</Button>}
      />

      {/* Filters live in one row above the charts */}
      <Card className="mb-6">
        <div className="flex flex-wrap items-end gap-3 p-4">
          <SelectField label="Date range" className="w-44" value={preset} onChange={(e) => { setPreset(e.target.value); if (e.target.value === 'custom') setCustom(range) }} options={presets} />
          {preset === 'custom' && (
            <>
              <TextField label="From" type="date" value={custom.from} onChange={(e) => setCustom({ ...custom, from: e.target.value })} />
              <TextField label="To" type="date" value={custom.to} onChange={(e) => setCustom({ ...custom, to: e.target.value })} error={!rangeValid ? '“To” must be on or after “From”.' : undefined} />
            </>
          )}
          <SelectField label="Location" className="w-48" value={locationId} onChange={(e) => setLocationId(e.target.value)} placeholder="All locations" options={locations.map((l) => ({ value: l.id, label: l.name }))} />
          {rangeValid && <p className="pb-2 text-sm text-slate-500">{formatDate(range.from)} – {formatDate(range.to)}</p>}
        </div>
      </Card>

      <RequestBoundary request={rangeValid ? request : {}}>
        {!rangeValid ? (
          <Card><EmptyState title="Choose a valid date range" message="Pick a start date that is before the end date." /></Card>
        ) : !report ? (
          <Card><EmptyState title="No report data" /></Card>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
              <StatCard label="Scheduled hours" value={formatHours(report.scheduledHours)} icon={Clock} />
              <StatCard label="Worked hours" value={formatHours(report.workedHours)} detail={`${report.workedHours >= report.scheduledHours ? '+' : ''}${formatHours(report.workedHours - report.scheduledHours)} vs schedule`} icon={Timer} accent="violet" />
              <StatCard label="Labor cost" value={formatCurrency(report.laborCost)} detail="From completed timesheets" icon={DollarSign} accent="rose" />
              <StatCard label="On-time arrivals" value={report.punctuality === null ? '—' : `${report.punctuality}%`} detail="Within 5 min of shift start" icon={UserCheck} accent="green" />
              <StatCard label="Leave taken" value={`${report.leaveDays} ${report.leaveDays === 1 ? 'day' : 'days'}`} detail="Approved, working days" icon={Palmtree} accent="amber" />
            </div>

            <div className="mt-6 grid gap-6 lg:grid-cols-2">
              <ChartCard title="Hours worked" description={report.hoursSeries.length > 21 ? 'Per week' : 'Per day'} tableRows={report.hoursSeries.map((d) => [d.label, formatHours(d.value)])} tableHeaders={['Period', 'Hours']} className="lg:col-span-2">
                {report.workedHours === 0 ? <p className="py-10 text-center text-sm text-slate-500">No completed timesheets in this range yet.</p> : <BarChart data={report.hoursSeries} formatValue={(v) => `${v}h`} ariaLabel="Hours worked per period" />}
              </ChartCard>
              <ChartCard title="Labor cost by location" tableRows={report.costByLocation.map((d) => [d.label, formatCurrency(d.value)])} tableHeaders={['Location', 'Cost']}>
                <HorizontalBars data={report.costByLocation} formatValue={formatCurrency} />
              </ChartCard>
              <ChartCard title="Scheduled hours by role" tableRows={report.hoursByRole.map((d) => [d.label, formatHours(d.value)])} tableHeaders={['Role', 'Hours']}>
                {report.hoursByRole.length === 0 ? <p className="py-10 text-center text-sm text-slate-500">No shifts in this range.</p> : <DonutChart data={report.hoursByRole} formatValue={(v) => `${Math.round(v)}h`} centerLabel="Scheduled" />}
              </ChartCard>
              <ChartCard title="Leave by type" description="Approved working days in range" tableRows={report.leaveByType.map((d) => [d.label, `${d.value} days`])} tableHeaders={['Type', 'Days']}>
                <HorizontalBars data={report.leaveByType} formatValue={(v) => `${v} d`} />
              </ChartCard>
              <Card>
                <CardHeader title="Attendance summary" />
                <dl className="grid grid-cols-2 gap-4 p-5 text-sm">
                  <div><dt className="text-slate-500">People worked</dt><dd className="text-xl font-semibold text-slate-900">{report.people.filter((p) => p.worked > 0).length}</dd></div>
                  <div><dt className="text-slate-500">Late arrivals</dt><dd className="text-xl font-semibold text-slate-900">{report.people.reduce((s, p) => s + p.late, 0)}</dd></div>
                  <div><dt className="text-slate-500">Avg. hours / person</dt><dd className="text-xl font-semibold text-slate-900">{formatHours(report.people.length ? report.workedHours / Math.max(1, report.people.filter((p) => p.worked > 0).length) : 0)}</dd></div>
                  <div><dt className="text-slate-500">Avg. cost / hour</dt><dd className="text-xl font-semibold text-slate-900">{formatCurrency(report.workedHours ? report.laborCost / report.workedHours : 0)}</dd></div>
                </dl>
              </Card>
            </div>

            <Card className="mt-6">
              <CardHeader title="Employee summary" description="Sorted by hours worked" />
              {report.people.length === 0 ? (
                <EmptyState title="No activity in this range" />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="border-b border-slate-200 bg-slate-50 text-left text-xs uppercase text-slate-500">
                      <tr>
                        <th className="px-4 py-2 font-medium">Employee</th>
                        <th className="px-4 py-2 text-right font-medium">Scheduled</th>
                        <th className="px-4 py-2 text-right font-medium">Worked</th>
                        <th className="px-4 py-2 text-right font-medium">Variance</th>
                        <th className="px-4 py-2 text-right font-medium">Late</th>
                        <th className="px-4 py-2 text-right font-medium">Gross pay</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {report.people.map((p) => {
                        const variance = p.worked - p.scheduled
                        return (
                          <tr key={p.employeeId}>
                            <td className="px-4 py-2.5">
                              <span className="font-medium text-slate-900">{p.name}</span>
                              <span className="block text-xs text-slate-500">{lookups.roleName(p.roleId)}</span>
                            </td>
                            <td className="px-4 py-2.5 text-right tabular-nums">{formatHours(p.scheduled)}</td>
                            <td className="px-4 py-2.5 text-right tabular-nums">{formatHours(p.worked)}</td>
                            <td className={`px-4 py-2.5 text-right tabular-nums ${Math.abs(variance) > 2 ? 'font-semibold text-amber-700' : 'text-slate-600'}`}>{variance >= 0 ? '+' : ''}{formatHours(variance)}</td>
                            <td className="px-4 py-2.5 text-right tabular-nums">{p.late}</td>
                            <td className="px-4 py-2.5 text-right tabular-nums">{formatCurrency(p.cost)}</td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          </>
        )}
      </RequestBoundary>
    </>
  )
}
