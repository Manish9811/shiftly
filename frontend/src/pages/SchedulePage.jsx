import { useEffect, useMemo, useState } from 'react'
import { CopyPlus, Plus, Send, Users } from 'lucide-react'
import { Button, ConfirmDialog, EmptyState, PageHeader, RequestBoundary } from '../components/ui'
import ScheduleToolbar from '../components/schedule/ScheduleToolbar'
import WeekView from '../components/schedule/WeekView'
import DayView from '../components/schedule/DayView'
import ShiftFormModal from '../components/schedule/ShiftFormModal'
import { useData } from '../context/DataContext'
import { useToast } from '../context/ToastContext'
import useLookups, { useCurrentUser } from '../hooks/useLookups'
import useDataRequest from '../hooks/useDataRequest'
import usePersistentState from '../hooks/usePersistentState'
import { addDays, formatDate, startOfWeek, todayISO, weekDays } from '../utils/date'
import { formatCurrency, formatHours, fullName } from '../utils/format'
import { isOnLeave, shiftHours } from '../utils/workforce'

const emptyFilters = { locationId: '', teamId: '', employeeId: '' }

/** Only the fields the API accepts for a shift */
function toPayload(shift) {
  const { employeeId, locationId, teamId, roleId, date, start, end, breakMinutes, notes, published } = shift
  return { employeeId: employeeId || null, locationId, teamId: teamId || null, roleId: roleId || null, date, start, end, breakMinutes: Number(breakMinutes) || 0, notes: notes || '', published: Boolean(published) }
}

export default function SchedulePage() {
  const request = useDataRequest()
  const { shifts, employees, leaveRequests, create, update, remove, action, mergeRecords, ensureRange } = useData()
  const lookups = useLookups()
  const { can } = useCurrentUser()
  const toast = useToast()
  const canEdit = can('editSchedule')

  // View preferences are remembered between visits
  const [view, setView] = usePersistentState('shiftly:schedule:view', 'week')
  const [groupBy, setGroupBy] = usePersistentState('shiftly:schedule:groupBy', 'role')
  const [filters, setFilters] = useState(emptyFilters)
  const [anchorDate, setAnchorDate] = useState(todayISO())
  const [editing, setEditing] = useState(null) // shift being created/edited, or null
  const [toDelete, setToDelete] = useState(null)

  const days = view === 'week' ? weekDays(startOfWeek(anchorDate)) : [anchorDate]
  const rangeStart = days[0]
  const rangeEnd = days[days.length - 1]

  // Load shifts for weeks outside the initially loaded window (incl. last week for "Copy last week")
  useEffect(() => {
    ensureRange(addDays(rangeStart, -7), rangeEnd).catch((err) => toast(err.message, 'error'))
  }, [rangeStart, rangeEnd, ensureRange, toast])

  // ---- Apply filters to shifts in the visible date range
  const visibleShifts = useMemo(
    () =>
      shifts.filter(
        (s) =>
          s.date >= rangeStart &&
          s.date <= rangeEnd &&
          (!filters.locationId || s.locationId === filters.locationId) &&
          (!filters.teamId || s.teamId === filters.teamId)
      ),
    [shifts, rangeStart, rangeEnd, filters.locationId, filters.teamId]
  )
  const assignedShifts = visibleShifts.filter((s) => s.employeeId && (!filters.employeeId || s.employeeId === filters.employeeId))
  const openShifts = filters.employeeId ? [] : visibleShifts.filter((s) => !s.employeeId)

  // ---- Which employees get a row, and how they're grouped
  const groups = useMemo(() => {
    const withShift = new Set(assignedShifts.map((s) => s.employeeId))
    const rows = employees.filter((e) => {
      if (filters.employeeId) return e.id === filters.employeeId
      if (e.status !== 'active' && !withShift.has(e.id)) return false
      // Show people who belong to the filtered location/team, or who have a shift there
      const matchesLocation = !filters.locationId || e.locationId === filters.locationId
      const matchesTeam = !filters.teamId || e.teamId === filters.teamId
      return (matchesLocation && matchesTeam) || withShift.has(e.id)
    })
    const keyOf = { role: (e) => e.roleId, location: (e) => e.locationId, team: (e) => e.teamId }[groupBy]
    const labelOf = { role: lookups.roleName, location: lookups.locationName, team: lookups.teamName }[groupBy]
    const map = new Map()
    rows.forEach((e) => {
      const key = keyOf(e)
      if (!map.has(key)) map.set(key, { key, label: labelOf(key), employees: [] })
      map.get(key).employees.push(e)
    })
    return [...map.values()]
      .map((g) => ({ ...g, employees: g.employees.sort((a, b) => fullName(a).localeCompare(fullName(b))) }))
      .sort((a, b) => a.label.localeCompare(b.label))
  }, [employees, assignedShifts, filters, groupBy, lookups])

  const leaveLookup = (employeeId, date) => isOnLeave(employeeId, date, leaveRequests)
  const allVisible = [...assignedShifts, ...openShifts]
  const drafts = allVisible.filter((s) => !s.published)
  const totalHours = allVisible.reduce((sum, s) => sum + shiftHours(s), 0)
  const totalCost = allVisible.reduce((sum, s) => sum + shiftHours(s) * lookups.rateFor(s.employeeId, s.roleId), 0)

  // ---- Actions
  function openCreate(employeeId = null, date = anchorDate) {
    const emp = employees.find((e) => e.id === employeeId)
    setEditing({
      employeeId,
      date,
      start: '09:00',
      end: '17:00',
      breakMinutes: 30,
      locationId: emp?.locationId || filters.locationId || '',
      teamId: emp?.teamId || filters.teamId || '',
      roleId: emp?.roleId || '',
      notes: '',
      published: false,
    })
  }

  async function handleSave(shift) {
    try {
      if (shift.id) {
        await update('shifts', shift.id, toPayload(shift))
        toast('Shift updated')
      } else {
        await create('shifts', toPayload(shift))
        toast(shift.employeeId ? 'Shift created' : 'Open shift created')
      }
      setEditing(null)
    } catch (err) {
      toast(err.message, 'error') // keep the dialog open so nothing is lost
    }
  }

  function handleDuplicate(shift) {
    // Re-open the form as a new shift pre-filled with the same details
    // eslint-disable-next-line no-unused-vars
    const { id, ...copy } = shift
    setEditing({ ...copy, published: false })
    toast('Duplicated — adjust the date or person, then save.', 'info')
  }

  async function handleDelete() {
    try {
      await remove('shifts', toDelete.id)
      toast('Shift deleted')
    } catch (err) {
      toast(err.message, 'error')
    }
  }

  async function handleDrop(shiftId, employeeId, date, copy) {
    const shift = shifts.find((s) => s.id === shiftId)
    if (!shift || (shift.employeeId === employeeId && shift.date === date && !copy)) return
    const emp = employees.find((e) => e.id === employeeId)
    const changes = { employeeId, date, ...(emp ? { roleId: emp.roleId } : {}) }
    try {
      if (copy) {
        await create('shifts', toPayload({ ...shift, ...changes, published: false }))
        toast('Shift copied')
      } else {
        await update('shifts', shiftId, changes)
        toast(`Shift moved to ${emp ? fullName(emp) : 'open shifts'} · ${formatDate(date, { weekday: 'short', day: 'numeric', month: 'short' })}`)
      }
    } catch (err) {
      toast(err.message, 'error')
    }
  }

  async function publishAll() {
    try {
      const result = await action('post', '/shifts/publish', { ids: drafts.map((s) => s.id) })
      mergeRecords('shifts', result.shifts)
      toast(`${result.published} shift${result.published === 1 ? '' : 's'} published — staff can now see them`)
    } catch (err) {
      toast(err.message, 'error')
    }
  }

  /** Copies last week's shifts into this week as drafts (the server skips ones that already exist) */
  async function copyPreviousWeek() {
    try {
      const created = await action('post', '/shifts/copy-week', {
        fromWeekStart: addDays(rangeStart, -7),
        toWeekStart: rangeStart,
        locationId: filters.locationId || null,
        teamId: filters.teamId || null,
      })
      mergeRecords('shifts', created)
      toast(created.length ? `${created.length} shifts copied from last week as drafts` : 'Nothing to copy — this week already has those shifts', created.length ? 'success' : 'info')
    } catch (err) {
      toast(err.message, 'error')
    }
  }

  const hasFilters = filters.locationId || filters.teamId || filters.employeeId

  return (
    <>
      <PageHeader
        title="Schedule"
        description="Plan shifts, fill open shifts and publish rosters. Drag a shift to move it (hold Alt/Option to copy)."
        actions={
          canEdit && (
            <>
              {view === 'week' && <Button variant="secondary" icon={CopyPlus} onClick={copyPreviousWeek}>Copy last week</Button>}
              <Button variant="secondary" icon={Send} onClick={publishAll} disabled={drafts.length === 0}>
                Publish{drafts.length ? ` (${drafts.length})` : ''}
              </Button>
              <Button icon={Plus} onClick={() => openCreate(null, view === 'day' ? anchorDate : rangeStart < todayISO() && rangeEnd >= todayISO() ? todayISO() : rangeStart)}>
                Add shift
              </Button>
            </>
          )
        }
      />

      <ScheduleToolbar view={view} setView={setView} anchorDate={anchorDate} setAnchorDate={setAnchorDate} filters={filters} setFilters={setFilters} groupBy={groupBy} setGroupBy={setGroupBy} />

      <div className="my-4 flex flex-wrap gap-x-6 gap-y-1 text-sm text-slate-600">
        <span><span className="font-semibold text-slate-900">{allVisible.length}</span> shifts</span>
        <span><span className="font-semibold text-slate-900">{formatHours(totalHours)}</span> scheduled</span>
        <span><span className="font-semibold text-slate-900">{formatCurrency(totalCost)}</span> est. labor cost</span>
        <span><span className="font-semibold text-slate-900">{openShifts.length}</span> open</span>
        {drafts.length > 0 && <span className="text-amber-700"><span className="font-semibold">{drafts.length}</span> unpublished drafts (hidden from staff)</span>}
        {!canEdit && <span className="text-slate-500">Read-only: your access level can’t edit the schedule.</span>}
      </div>

      <RequestBoundary request={request}>
        {groups.length === 0 && openShifts.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white">
            <EmptyState
              icon={Users}
              title="No staff match these filters"
              message="Try a different location, team or employee."
              action={hasFilters && <Button variant="secondary" onClick={() => setFilters(emptyFilters)}>Clear filters</Button>}
            />
          </div>
        ) : view === 'week' ? (
          <WeekView days={days} groups={groups} shifts={assignedShifts} openShifts={openShifts} leaveLookup={leaveLookup} canEdit={canEdit} onCreate={openCreate} onEdit={setEditing} onDropShift={handleDrop} />
        ) : (
          <DayView date={anchorDate} groups={groups} shifts={assignedShifts} openShifts={openShifts} leaveLookup={leaveLookup} canEdit={canEdit} onCreate={openCreate} onEdit={setEditing} />
        )}
      </RequestBoundary>

      <ShiftFormModal
        open={Boolean(editing) && canEdit}
        shift={editing}
        onClose={() => setEditing(null)}
        onSave={handleSave}
        onDelete={(shift) => {
          // Close the edit dialog first so only one dialog is open at a time
          setEditing(null)
          setToDelete(shift)
        }}
        onDuplicate={handleDuplicate}
      />
      <ConfirmDialog
        open={Boolean(toDelete)}
        onClose={() => setToDelete(null)}
        onConfirm={handleDelete}
        title="Delete shift?"
        message={toDelete ? `This removes the ${toDelete.start}–${toDelete.end} shift on ${formatDate(toDelete.date)} for ${lookups.employeeName(toDelete.employeeId)}.` : ''}
      />
    </>
  )
}
