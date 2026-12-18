// ---------------------------------------------------------------------------
// Business calculations (hours, breaks, lateness, leave). These mirror the
// frontend helpers so the dashboard and reports match what pages display.
// ---------------------------------------------------------------------------
import { businessDaysBetween, durationMinutes, paidHours, timeToMinutes } from './time.js'

export const LEAVE_TYPES = ['Annual', 'Sick', 'Personal', 'Unpaid']

// Days per year for each leave type (null = no fixed allowance). Stored per company.
export const DEFAULT_LEAVE_ENTITLEMENTS = { Annual: 20, Sick: 10, Personal: 5, Unpaid: null }

export function shiftHours(shift) {
  return paidHours(shift.start, shift.end, shift.breakMinutes)
}

/** Break minutes on a timesheet; an unfinished break counts up to `now` ('HH:MM') */
export function breakMinutes(timesheet, now) {
  return (timesheet.breaks || []).reduce((sum, b) => {
    if (!b.start) return sum
    const end = b.end || now
    return end ? sum + (durationMinutes(b.start, end) % 1440) : sum
  }, 0)
}

/** Paid hours on a timesheet; in-progress timesheets for `today` count up to `now` */
export function timesheetHours(timesheet, today, now) {
  if (!timesheet.clockIn) return 0
  const end = timesheet.clockOut || (timesheet.date === today ? now : timesheet.clockIn)
  const worked = durationMinutes(timesheet.clockIn, end) % 1440
  return Math.max(0, (worked - breakMinutes(timesheet, now)) / 60)
}

export function minutesLate(timesheet, shift) {
  if (!shift || !timesheet?.clockIn) return 0
  return timeToMinutes(timesheet.clockIn) - timeToMinutes(shift.start)
}

/** Timesheet that belongs to a shift: linked by id, otherwise unlinked same person + day */
export function timesheetForShift(shift, timesheets) {
  return (
    timesheets.find((t) => t.shiftId === shift.id) ||
    timesheets.find((t) => !t.shiftId && t.employeeId === shift.employeeId && t.date === shift.date)
  )
}

/** 'working' | 'on_break' | 'completed' | 'late' | 'upcoming' */
export function attendanceStatus(shift, timesheet, now) {
  if (timesheet) {
    if (timesheet.clockOut) return 'completed'
    return (timesheet.breaks || []).some((b) => b.start && !b.end) ? 'on_break' : 'working'
  }
  return timeToMinutes(now) > timeToMinutes(shift.start) + 10 ? 'late' : 'upcoming'
}

export function leaveDays(request) {
  return Math.max(1, businessDaysBetween(request.startDate, request.endDate))
}

/** Used / pending / remaining days per leave type for one employee in a calendar year */
export function leaveBalances(employeeId, leaveRequests, entitlements, year) {
  return LEAVE_TYPES.map((type) => {
    const entitlement = entitlements[type] ?? null
    const mine = leaveRequests.filter((l) => l.employeeId === employeeId && l.type === type && l.startDate.startsWith(String(year)))
    const used = mine.filter((l) => l.status === 'approved').reduce((s, l) => s + leaveDays(l), 0)
    const pending = mine.filter((l) => l.status === 'pending').reduce((s, l) => s + leaveDays(l), 0)
    return { type, entitlement, used, pending, remaining: entitlement === null ? null : entitlement - used }
  })
}

export function isOnLeave(employeeId, date, leaveRequests) {
  return leaveRequests.some((l) => l.employeeId === employeeId && l.status === 'approved' && date >= l.startDate && date <= l.endDate)
}

export const round1 = (n) => Math.round(n * 10) / 10
export const round2 = (n) => Math.round(n * 100) / 100
