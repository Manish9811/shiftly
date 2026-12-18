import { useState } from 'react'
import { Plus, Palmtree } from 'lucide-react'
import ShiftCard from './ShiftCard'
import { Avatar } from '../ui'
import useLookups from '../../hooks/useLookups'
import { formatDayShort, parseISODate, todayISO } from '../../utils/date'
import { classNames, formatCurrency, formatHours, fullName } from '../../utils/format'
import { shiftHours } from '../../utils/workforce'

/** A single droppable day cell for one row (employee or open shifts) */
function DayCell({ date, rowKey, shifts, onLeave, canEdit, onCreate, onEdit, onDropShift, lookups, isToday }) {
  const [dragOver, setDragOver] = useState(false)
  return (
    <td
      className={classNames('h-full border-b border-l border-slate-100 p-1 align-top', isToday && 'bg-brand-50/40', dragOver && 'bg-brand-100')}
      onDragOver={(e) => {
        if (!canEdit) return
        e.preventDefault()
        // Holding Alt / Option while dropping copies instead of moving
        e.dataTransfer.dropEffect = e.altKey ? 'copy' : 'move'
        setDragOver(true)
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault()
        setDragOver(false)
        const shiftId = e.dataTransfer.getData('text/plain')
        if (shiftId) onDropShift(shiftId, rowKey, date, e.altKey)
      }}
    >
      <div className="group flex min-h-[64px] flex-col gap-1">
        {onLeave && (
          <span className="flex items-center gap-1 rounded bg-slate-100 px-1.5 py-1 text-[11px] font-medium text-slate-600">
            <Palmtree className="h-3 w-3" aria-hidden="true" /> On leave
          </span>
        )}
        {shifts.map((shift) => (
          <ShiftCard
            key={shift.id}
            shift={shift}
            team={lookups.team(shift.teamId)}
            roleName={lookups.roleName(shift.roleId)}
            title={lookups.employeeName(shift.employeeId)}
            draggable={canEdit}
            onClick={() => onEdit(shift)}
          />
        ))}
        {canEdit && (
          <button
            onClick={() => onCreate(rowKey, date)}
            className="flex flex-1 items-center justify-center rounded-md border border-dashed border-transparent py-1 text-slate-400 opacity-0 transition hover:border-slate-300 hover:text-brand-600 focus:opacity-100 group-hover:opacity-100"
            aria-label={`Add shift on ${parseISODate(date).toDateString()}`}
          >
            <Plus className="h-4 w-4" />
          </button>
        )}
      </div>
    </td>
  )
}

/**
 * Week grid: rows are employees (grouped), columns are days.
 * groups: [{ key, label, employees: [] }]
 */
export default function WeekView({ days, groups, shifts, openShifts, leaveLookup, canEdit, onCreate, onEdit, onDropShift }) {
  const lookups = useLookups()
  const today = todayISO()
  const shiftsFor = (employeeId, date) => shifts.filter((s) => s.employeeId === employeeId && s.date === date).sort((a, b) => a.start.localeCompare(b.start))
  const cellProps = { canEdit, onCreate, onEdit, onDropShift, lookups }

  // Totals per day for the footer
  const dayTotals = days.map((date) => {
    const list = [...shifts, ...openShifts].filter((s) => s.date === date)
    return {
      hours: list.reduce((sum, s) => sum + shiftHours(s), 0),
      cost: list.reduce((sum, s) => sum + shiftHours(s) * lookups.rateFor(s.employeeId, s.roleId), 0),
    }
  })

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
      {/* table-fixed keeps all 7 day columns equal width; min-width enables scrolling on phones */}
      <table className="w-full min-w-[1000px] table-fixed border-collapse text-sm">
        <caption className="sr-only">Weekly schedule</caption>
        <colgroup>
          <col className="w-32 sm:w-[170px]" />
          {days.map((d) => <col key={d} />)}
        </colgroup>
        <thead>
          <tr>
            <th scope="col" className="sticky left-0 z-10 border-b border-slate-200 bg-slate-50 px-3 py-2 text-left text-xs font-semibold uppercase text-slate-500">
              Staff
            </th>
            {days.map((date) => (
              <th key={date} scope="col" className={classNames('border-b border-l border-slate-200 px-2 py-2 text-center', date === today ? 'bg-brand-50 text-brand-700' : 'bg-slate-50 text-slate-600')}>
                <span className="block text-xs font-semibold uppercase">{formatDayShort(date)}</span>
                <span className="block text-lg font-bold leading-tight">{parseISODate(date).getDate()}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {/* Open (unassigned) shifts row */}
          <tr className="bg-amber-50/40">
            <th scope="row" className="sticky left-0 z-10 border-b border-slate-100 bg-amber-50 px-3 py-2 text-left">
              <span className="block text-sm font-semibold text-amber-900">Open shifts</span>
              <span className="block text-xs font-normal text-amber-800">{openShifts.length} unassigned</span>
            </th>
            {days.map((date) => (
              <DayCell key={date} date={date} rowKey={null} isToday={date === today} shifts={openShifts.filter((s) => s.date === date)} {...cellProps} />
            ))}
          </tr>

          {groups.map((group) => (
            <GroupRows key={group.key} group={group} days={days} today={today} shiftsFor={shiftsFor} leaveLookup={leaveLookup} cellProps={cellProps} />
          ))}
        </tbody>
        <tfoot>
          <tr className="bg-slate-50 text-xs text-slate-600">
            <th scope="row" className="sticky left-0 z-10 bg-slate-50 px-3 py-2 text-left font-semibold">Daily totals</th>
            {dayTotals.map((t, i) => (
              <td key={days[i]} className="border-l border-slate-200 px-2 py-2 text-center">
                <span className="block font-semibold text-slate-800">{formatHours(t.hours)}</span>
                <span className="block">{formatCurrency(t.cost)}</span>
              </td>
            ))}
          </tr>
        </tfoot>
      </table>
    </div>
  )
}

function GroupRows({ group, days, today, shiftsFor, leaveLookup, cellProps }) {
  return (
    <>
      <tr>
        <th colSpan={days.length + 1} scope="colgroup" className="border-b border-slate-200 bg-slate-100/70 px-3 py-1.5 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
          {/* sticky keeps the label visible while scrolling the grid sideways */}
          <span className="sticky left-3">
            {group.label} <span className="font-normal normal-case text-slate-500">· {group.employees.length}</span>
          </span>
        </th>
      </tr>
      {group.employees.map((emp) => {
        const weekHours = days.reduce((sum, d) => sum + shiftsFor(emp.id, d).reduce((s, sh) => s + shiftHours(sh), 0), 0)
        return (
          <tr key={emp.id}>
            <th scope="row" className="sticky left-0 z-10 border-b border-slate-100 bg-white px-3 py-2 text-left font-normal">
              <div className="flex items-center gap-2">
                <Avatar name={fullName(emp)} size="sm" className="hidden sm:inline-flex" />
                <div className="min-w-0">
                  <span className="block truncate text-sm font-medium text-slate-900">{fullName(emp)}</span>
                  <span className="block text-xs text-slate-500">{formatHours(weekHours)} this week</span>
                </div>
              </div>
            </th>
            {days.map((date) => (
              <DayCell key={date} date={date} rowKey={emp.id} isToday={date === today} shifts={shiftsFor(emp.id, date)} onLeave={leaveLookup(emp.id, date)} {...cellProps} />
            ))}
          </tr>
        )
      })}
    </>
  )
}
