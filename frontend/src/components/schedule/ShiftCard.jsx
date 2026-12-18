import { formatTime } from '../../utils/date'
import { classNames, formatHours } from '../../utils/format'
import { shiftHours, teamColorClasses } from '../../utils/workforce'

/**
 * One shift block in the schedule grid. It's a real <button> (keyboard
 * accessible) and is draggable with the mouse to move it to another cell.
 */
export default function ShiftCard({ shift, team, roleName, title, onClick, draggable, compact = false }) {
  const colors = teamColorClasses[team?.color] || teamColorClasses.slate

  function handleDragStart(e) {
    e.dataTransfer.setData('text/plain', shift.id)
    e.dataTransfer.effectAllowed = 'copyMove'
  }

  return (
    <button
      type="button"
      onClick={onClick}
      draggable={draggable}
      onDragStart={handleDragStart}
      aria-label={`${title}, ${formatTime(shift.start)} to ${formatTime(shift.end)}, ${roleName}${shift.published ? '' : ', draft'}. Edit shift`}
      className={classNames(
        'block w-full rounded-md border-l-4 border px-2 py-1 text-left text-xs shadow-sm transition hover:shadow',
        colors,
        !shift.published && 'border-dashed opacity-80',
        draggable && 'cursor-grab active:cursor-grabbing'
      )}
    >
      <span className="block truncate font-semibold">
        {formatTime(shift.start)} – {formatTime(shift.end)}
      </span>
      {!compact && (
        <span className="block truncate opacity-80">
          {roleName} · {formatHours(shiftHours(shift))}
        </span>
      )}
      {!shift.published && <span className="mt-0.5 block text-[10px] font-semibold uppercase tracking-wide opacity-70">Draft</span>}
    </button>
  )
}
