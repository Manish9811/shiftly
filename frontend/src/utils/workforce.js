// Business calculations shared by several pages (hours, cost, attendance, leave)
import { businessDaysBetween, durationMinutes, paidHours, timeToMinutes, todayISO, nowTime } from './date'

export function shiftHours(shift) {
  return paidHours(shift.start, shift.end, shift.breakMinutes)
}

/** Total break minutes in a timesheet. An unfinished break counts up to "now". */
export function breakMinutes(timesheet) {
  return (timesheet.breaks || []).reduce((sum, b) => {
    if (!b.start) return sum
    return sum + durationMinutes(b.start, b.end || nowTime()) % 1440
  }, 0)
}

/** Paid hours worked for a timesheet (in-progress timesheets count up to now) */
export function timesheetHours(timesheet) {
  if (!timesheet.clockIn) return 0
  const end = timesheet.clockOut || (timesheet.date === todayISO() ? nowTime() : timesheet.clockIn)
  const worked = durationMinutes(timesheet.clockIn, end) % 1440
  return Math.max(0, (worked - breakMinutes(timesheet)) / 60)
}

/** Minutes late compared to the scheduled start (negative = early) */
export function minutesLate(timesheet, shift) {
  if (!shift || !timesheet?.clockIn) return 0
  return timeToMinutes(timesheet.clockIn) - timeToMinutes(shift.start)
}

/**
 * Finds the timesheet for a scheduled shift: linked by shiftId first, otherwise an
 * unlinked timesheet for the same person and day (e.g. unscheduled clock-ins).
 */
export function timesheetForShift(shift, timesheets) {
  return (
    timesheets.find((t) => t.shiftId === shift.id) ||
    timesheets.find((t) => !t.shiftId && t.employeeId === shift.employeeId && t.date === shift.date)
  )
}

/**
 * Attendance status for a scheduled shift today.
 * Returns one of: 'working' | 'on_break' | 'completed' | 'late' | 'upcoming'
 */
export function attendanceStatus(shift, timesheet, now = nowTime()) {
  if (timesheet) {
    if (timesheet.clockOut) return 'completed'
    const onBreak = (timesheet.breaks || []).some((b) => b.start && !b.end)
    return onBreak ? 'on_break' : 'working'
  }
  // More than 10 minutes past the start time without clocking in
  return timeToMinutes(now) > timeToMinutes(shift.start) + 10 ? 'late' : 'upcoming'
}

export const attendanceLabels = {
  working: ['green', 'Clocked in'],
  on_break: ['yellow', 'On break'],
  completed: ['gray', 'Clocked out'],
  late: ['red', 'Late / not in'],
  upcoming: ['blue', 'Upcoming'],
}

export function leaveDays(request) {
  return Math.max(1, businessDaysBetween(request.startDate, request.endDate))
}

/** Balance per leave type for one employee, for the current year. `entitlements` comes from Settings. */
export function leaveBalances(employeeId, leaveRequests, entitlements = {}) {
  const year = String(new Date().getFullYear())
  return Object.entries(entitlements).map(([type, entitlement]) => {
    const mine = leaveRequests.filter((l) => l.employeeId === employeeId && l.type === type && l.startDate.startsWith(year))
    const used = mine.filter((l) => l.status === 'approved').reduce((s, l) => s + leaveDays(l), 0)
    const pending = mine.filter((l) => l.status === 'pending').reduce((s, l) => s + leaveDays(l), 0)
    return { type, entitlement, used, pending, remaining: entitlement === null ? null : entitlement - used }
  })
}

/** Is this employee on approved leave on the given date? */
export function isOnLeave(employeeId, date, leaveRequests) {
  return leaveRequests.some((l) => l.employeeId === employeeId && l.status === 'approved' && date >= l.startDate && date <= l.endDate)
}

/** Do two shifts on the same day overlap in time? (used for conflict warnings) */
export function shiftsOverlap(a, b) {
  const aStart = timeToMinutes(a.start)
  const bStart = timeToMinutes(b.start)
  const aEnd = aStart + durationMinutes(a.start, a.end)
  const bEnd = bStart + durationMinutes(b.start, b.end)
  return aStart < bEnd && bStart < aEnd
}

// Tailwind classes for team colours (kept as full strings so Tailwind can find them)
export const teamColorClasses = {
  amber: 'bg-amber-50 border-amber-300 text-amber-900',
  rose: 'bg-rose-50 border-rose-300 text-rose-900',
  sky: 'bg-sky-50 border-sky-300 text-sky-900',
  emerald: 'bg-emerald-50 border-emerald-300 text-emerald-900',
  violet: 'bg-violet-50 border-violet-300 text-violet-900',
  indigo: 'bg-indigo-50 border-indigo-300 text-indigo-900',
  teal: 'bg-teal-50 border-teal-300 text-teal-900',
  slate: 'bg-slate-50 border-slate-300 text-slate-800',
}

export const teamDotClasses = {
  amber: 'bg-amber-500', rose: 'bg-rose-500', sky: 'bg-sky-500', emerald: 'bg-emerald-500',
  violet: 'bg-violet-500', indigo: 'bg-indigo-500', teal: 'bg-teal-500', slate: 'bg-slate-500',
}
