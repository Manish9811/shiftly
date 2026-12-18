import { Plus, Palmtree } from 'lucide-react'
import { Avatar } from '../ui'
import useLookups from '../../hooks/useLookups'
import { durationMinutes, formatTime, timeToMinutes } from '../../utils/date'
import { classNames, fullName } from '../../utils/format'
import { teamColorClasses } from '../../utils/workforce'

// Timeline spans 5 AM to 1 AM next day so late-night shifts fit
const START_HOUR = 5
const END_HOUR = 25
const TOTAL_MINUTES = (END_HOUR - START_HOUR) * 60
const hourMarks = Array.from({ length: (END_HOUR - START_HOUR) / 2 + 1 }, (_, i) => START_HOUR + i * 2)

/** Converts a shift into left/width percentages on the timeline */
function barPosition(shift) {
  let startMin = timeToMinutes(shift.start) - START_HOUR * 60
  if (startMin < 0) startMin += 24 * 60 // e.g. a 1 AM start belongs to the far right
  const length = durationMinutes(shift.start, shift.end)
  const left = Math.max(0, Math.min(100, (startMin / TOTAL_MINUTES) * 100))
  const width = Math.max(2, Math.min(100 - left, (length / TOTAL_MINUTES) * 100))
  return { left: `${left}%`, width: `${width}%` }
}

function TimelineRow({ label, sublabel, avatar, shifts, onLeave, lookups, canEdit, onEdit, onCreate }) {
  return (
    <div className="flex border-b border-slate-100">
      <div className="sticky left-0 z-10 flex w-48 shrink-0 items-center gap-2 bg-white px-3 py-2">
        {avatar}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-slate-900">{label}</p>
          {sublabel && <p className="truncate text-xs text-slate-500">{sublabel}</p>}
        </div>
        {canEdit && (
          <button onClick={onCreate} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-brand-600" aria-label={`Add shift for ${label}`}>
            <Plus className="h-4 w-4" />
          </button>
        )}
      </div>
      <div className="relative h-14 min-w-[720px] flex-1 border-l border-slate-100">
        {hourMarks.map((h) => (
          <div key={h} className="absolute inset-y-0 border-l border-slate-100" style={{ left: `${((h - START_HOUR) / (END_HOUR - START_HOUR)) * 100}%` }} aria-hidden="true" />
        ))}
        {onLeave && (
          <span className="absolute inset-y-2 left-2 flex items-center gap-1 rounded bg-slate-100 px-2 text-xs text-slate-600">
            <Palmtree className="h-3 w-3" aria-hidden="true" /> On approved leave
          </span>
        )}
        {shifts.map((shift) => {
          const colors = teamColorClasses[lookups.team(shift.teamId)?.color] || teamColorClasses.slate
          return (
            <button
              key={shift.id}
              onClick={() => onEdit(shift)}
              style={barPosition(shift)}
              className={classNames('absolute inset-y-2 overflow-hidden rounded-md border border-l-4 px-2 text-left text-xs shadow-sm hover:shadow', colors, !shift.published && 'border-dashed')}
              aria-label={`${label}: ${formatTime(shift.start)} to ${formatTime(shift.end)}, ${lookups.roleName(shift.roleId)}. Edit shift`}
            >
              <span className="block truncate font-semibold">{formatTime(shift.start)} – {formatTime(shift.end)}</span>
              <span className="block truncate opacity-80">{lookups.roleName(shift.roleId)}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

/** Day view: horizontal timeline per employee */
export default function DayView({ date, groups, shifts, openShifts, leaveLookup, canEdit, onEdit, onCreate }) {
  const lookups = useLookups()
  const rowProps = { lookups, canEdit, onEdit }

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="min-w-[900px]">
        {/* Hour labels */}
        <div className="flex border-b border-slate-200 bg-slate-50">
          <div className="sticky left-0 z-10 w-48 shrink-0 bg-slate-50 px-3 py-2 text-xs font-semibold uppercase text-slate-500">Staff</div>
          <div className="relative h-8 flex-1">
            {hourMarks.map((h) => (
              <span key={h} className="absolute top-2 -translate-x-1/2 whitespace-nowrap text-[11px] text-slate-500 first:translate-x-0 last:-translate-x-full" style={{ left: `${((h - START_HOUR) / (END_HOUR - START_HOUR)) * 100}%` }}>
                {formatTime(`${String(h % 24).padStart(2, '0')}:00`)}
              </span>
            ))}
          </div>
        </div>

        <TimelineRow label="Open shifts" sublabel={`${openShifts.length} unassigned`} shifts={openShifts} onCreate={() => onCreate(null, date)} {...rowProps} />

        {groups.map((group) => (
          <div key={group.key}>
            <p className="border-b border-slate-200 bg-slate-100/70 px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-slate-600">{group.label}</p>
            {group.employees.map((emp) => (
              <TimelineRow
                key={emp.id}
                label={fullName(emp)}
                sublabel={lookups.roleName(emp.roleId)}
                avatar={<Avatar name={fullName(emp)} size="xs" />}
                shifts={shifts.filter((s) => s.employeeId === emp.id)}
                onLeave={leaveLookup(emp.id, date)}
                onCreate={() => onCreate(emp.id, date)}
                {...rowProps}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}
