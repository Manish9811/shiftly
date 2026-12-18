// ---------------------------------------------------------------------------
// GET /api/reports/summary?from=&to=&locationId= — workforce report (viewReports)
// ---------------------------------------------------------------------------
import { Op } from 'sequelize'
import { Employee, JobRole, LeaveRequest, Location, Shift, Timesheet } from '../models/index.js'
import { badRequest } from '../utils/AppError.js'
import { ok } from '../utils/query.js'
import { serializeEmployee, serializeLeave, serializeShift, serializeTimesheet } from '../utils/serialize.js'
import { businessDaysBetween, dateRange, nowInZone, startOfWeek } from '../utils/time.js'
import { LEAVE_TYPES, minutesLate, round1, round2, shiftHours, timesheetHours } from '../utils/workforce.js'

export async function summary(req, res) {
  const { companyId, company } = req.auth
  const { from, to, locationId } = req.validatedQuery
  if (to < from) throw badRequest('“To” must be on or after “From”.')
  if (dateRange(from, to).length > 366) throw badRequest('Choose a range of one year or less.')
  const { date: today, time: now } = nowInZone(company.timezone)
  const atLocation = locationId ? { locationId } : {}

  const [shiftRows, sheetRows, leaveRows, employeeRows, locationRows, roleRows] = await Promise.all([
    Shift.findAll({ where: { companyId, date: { [Op.between]: [from, to] }, ...atLocation } }),
    // Worked time = finished timesheets that weren't rejected
    Timesheet.findAll({ where: { companyId, date: { [Op.between]: [from, to] }, clockOut: { [Op.ne]: null }, status: { [Op.ne]: 'rejected' }, ...atLocation } }),
    LeaveRequest.findAll({ where: { companyId, status: 'approved', startDate: { [Op.lte]: to }, endDate: { [Op.gte]: from } } }),
    Employee.findAll({ where: { companyId } }),
    Location.findAll({ where: { companyId }, order: [['name', 'ASC']] }),
    JobRole.findAll({ where: { companyId }, order: [['name', 'ASC']] }),
  ])

  const shifts = shiftRows.map(serializeShift)
  const sheets = sheetRows.map(serializeTimesheet)
  const employees = employeeRows.map((e) => serializeEmployee(e, { full: true }))
  const rate = Object.fromEntries(employees.map((e) => [e.id, e.hourlyRate]))
  const hours = (t) => timesheetHours(t, today, now)

  // Linked shifts may sit outside the filtered list, so look them up from the timesheets
  const linkedIds = [...new Set(sheets.map((t) => t.shiftId).filter(Boolean))]
  const linked = linkedIds.length ? (await Shift.findAll({ where: { companyId, id: { [Op.in]: linkedIds } } })).map(serializeShift) : []
  const shiftById = Object.fromEntries([...shifts, ...linked].map((s) => [s.id, s]))

  const scheduledHours = shifts.reduce((s, x) => s + shiftHours(x), 0)
  const workedHours = sheets.reduce((s, t) => s + hours(t), 0)
  const laborCost = sheets.reduce((s, t) => s + hours(t) * (rate[t.employeeId] || 0), 0)
  const withShift = sheets.filter((t) => shiftById[t.shiftId])
  const onTime = withShift.filter((t) => minutesLate(t, shiftById[t.shiftId]) <= 5).length

  // Hours worked per day, or per week for ranges longer than three weeks
  const days = dateRange(from, to)
  const byWeek = days.length > 21
  const buckets = byWeek ? [...new Set(days.map(startOfWeek))] : days
  const hoursSeries = buckets.map((bucket) => ({
    bucket,
    value: round1(sheets.filter((t) => (byWeek ? startOfWeek(t.date) === bucket : t.date === bucket)).reduce((s, t) => s + hours(t), 0)),
  }))

  const costByLocation = locationRows
    .map((l) => ({ id: l.id, label: l.name, value: round2(sheets.filter((t) => t.locationId === l.id).reduce((s, t) => s + hours(t) * (rate[t.employeeId] || 0), 0)) }))
    .filter((d) => !locationId || d.value > 0)
    .sort((a, b) => b.value - a.value)

  const roleHours = roleRows.map((r) => ({ id: r.id, label: r.name, value: round1(shifts.filter((s) => s.roleId === r.id).reduce((sum, s) => sum + shiftHours(s), 0)) })).filter((d) => d.value > 0)
  const hoursByRole = roleHours.length > 7 ? [...roleHours.slice(0, 6), { id: 'other', label: 'Other', value: round1(roleHours.slice(6).reduce((s, d) => s + d.value, 0)) }] : roleHours

  const leave = leaveRows.map((l) => serializeLeave(l)).filter((l) => !locationId || employees.find((e) => e.id === l.employeeId)?.locationId === locationId)
  const clampDays = (l) => businessDaysBetween(l.startDate < from ? from : l.startDate, l.endDate > to ? to : l.endDate)
  const leaveByType = LEAVE_TYPES.map((type) => ({ label: type, value: leave.filter((l) => l.type === type).reduce((s, l) => s + clampDays(l), 0) }))

  const people = employees
    .map((e) => {
      const scheduled = shifts.filter((s) => s.employeeId === e.id).reduce((s, x) => s + shiftHours(x), 0)
      const mine = sheets.filter((t) => t.employeeId === e.id)
      const worked = mine.reduce((s, t) => s + hours(t), 0)
      const late = mine.filter((t) => minutesLate(t, shiftById[t.shiftId]) > 5).length
      return { employeeId: e.id, name: `${e.firstName} ${e.lastName}`, roleId: e.roleId, locationId: e.locationId, scheduled: round2(scheduled), worked: round2(worked), late, cost: round2(worked * (e.hourlyRate || 0)) }
    })
    .filter((p) => p.scheduled > 0 || p.worked > 0)
    .sort((a, b) => b.worked - a.worked)

  ok(res, {
    from,
    to,
    byWeek,
    scheduledHours: round2(scheduledHours),
    workedHours: round2(workedHours),
    laborCost: round2(laborCost),
    punctuality: withShift.length ? Math.round((onTime / withShift.length) * 100) : null,
    leaveDays: leaveByType.reduce((s, d) => s + d.value, 0),
    hoursSeries,
    costByLocation,
    hoursByRole,
    leaveByType,
    people,
  })
}
