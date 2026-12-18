// ---------------------------------------------------------------------------
// GET /api/dashboard — every number on the dashboard, calculated from the database
// ---------------------------------------------------------------------------
import { Op } from 'sequelize'
import { Activity, Employee, JobRole, LeaveRequest, Shift, Task, Timesheet } from '../models/index.js'
import { ok } from '../utils/query.js'
import { serializeActivity, serializeLeave, serializeShift, serializeTimesheet } from '../utils/serialize.js'
import { addDays, nowInZone, startOfWeek, timeToMinutes } from '../utils/time.js'
import { attendanceStatus, isOnLeave, round2, shiftHours, timesheetForShift } from '../utils/workforce.js'

export async function summary(req, res) {
  const { companyId, company } = req.auth
  const { date: today, time: now } = nowInZone(company.timezone)
  const monday = startOfWeek(today)
  const sunday = addDays(monday, 6)
  const canSchedule = req.auth.can('editSchedule')
  const shiftScope = { companyId, ...(!canSchedule && { published: true }) }

  const [weekShifts, futureShifts, todaySheets, leave, pendingTimesheetCount, overdueTasks, employees, roles, activity] = await Promise.all([
    Shift.findAll({ where: { ...shiftScope, date: { [Op.between]: [monday, sunday] } } }),
    Shift.findAll({ where: { ...shiftScope, date: { [Op.gte]: today } }, order: [['date', 'ASC'], ['start', 'ASC']] }),
    Timesheet.findAll({ where: { companyId, date: today } }),
    LeaveRequest.findAll({ where: { companyId, status: { [Op.in]: ['pending', 'approved'] }, endDate: { [Op.gte]: addDays(today, -1) } } }),
    Timesheet.count({ where: { companyId, status: 'pending', clockOut: { [Op.ne]: null } } }),
    Task.count({ where: { companyId, status: { [Op.ne]: 'done' }, dueDate: { [Op.lt]: today } } }),
    Employee.findAll({ where: { companyId }, attributes: ['id', 'hourlyRate'] }),
    JobRole.findAll({ where: { companyId }, attributes: ['id', 'hourlyRate'] }),
    Activity.findAll({ where: { companyId }, order: [['createdAt', 'DESC']], limit: 10 }),
  ])

  const rate = Object.fromEntries(employees.map((e) => [e.id, Number(e.hourlyRate)]))
  const roleRate = Object.fromEntries(roles.map((r) => [r.id, Number(r.hourlyRate)]))
  const rateFor = (s) => rate[s.employeeId] ?? roleRate[s.roleId] ?? 0

  const week = weekShifts.map(serializeShift)
  const future = futureShifts.map(serializeShift)
  const sheets = todaySheets.map(serializeTimesheet)
  const leaveRequests = leave.map((l) => serializeLeave(l))

  const todayShifts = week.filter((s) => s.date === today && s.employeeId)
  const statuses = todayShifts.map((s) => attendanceStatus(s, timesheetForShift(s, sheets), now))
  const started = statuses.filter((s) => s !== 'upcoming').length
  const present = statuses.filter((s) => ['working', 'on_break', 'completed'].includes(s)).length
  const lateCount = statuses.filter((s) => s === 'late').length
  const onSiteNow = statuses.filter((s) => s === 'working' || s === 'on_break').length

  const weekHours = week.reduce((sum, s) => sum + shiftHours(s), 0)
  const canSeeCost = req.auth.can('viewReports')
  const weekCost = week.reduce((sum, s) => sum + shiftHours(s) * rateFor(s), 0)
  const todayCost = todayShifts.reduce((sum, s) => sum + shiftHours(s) * rateFor(s), 0)

  const pendingLeave = leaveRequests.filter((l) => l.status === 'pending').length
  const openShifts = future.filter((s) => !s.employeeId).length
  const unpublished = canSchedule ? future.filter((s) => !s.published).length : 0
  const leaveConflicts = future.filter((s) => s.employeeId && isOnLeave(s.employeeId, s.date, leaveRequests)).length
  const upcoming = future.filter((s) => s.employeeId && (s.date > today || timeToMinutes(s.start) >= timeToMinutes(now))).slice(0, 6)
  const dailyHours = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(monday, i)
    return { date, hours: Math.round(week.filter((s) => s.date === date).reduce((sum, s) => sum + shiftHours(s), 0) * 10) / 10 }
  })

  const plural = (n, one, many) => (n === 1 ? one : many)
  const alerts = []
  if (lateCount) alerts.push({ tone: 'red', text: `${lateCount} ${plural(lateCount, 'person hasn’t', 'people haven’t')} clocked in for today's shift`, to: '/timesheets' })
  if (openShifts) alerts.push({ tone: 'yellow', text: `${openShifts} open shift${plural(openShifts, '', 's')} need${plural(openShifts, 's', '')} cover`, to: '/schedule' })
  if (leaveConflicts) alerts.push({ tone: 'red', text: `${leaveConflicts} shift${plural(leaveConflicts, ' is', 's are')} assigned to someone on approved leave`, to: '/schedule' })
  if (pendingTimesheetCount && req.auth.can('approveTimesheets')) alerts.push({ tone: 'blue', text: `${pendingTimesheetCount} timesheet${plural(pendingTimesheetCount, '', 's')} waiting for approval`, to: '/timesheets' })
  if (unpublished) alerts.push({ tone: 'yellow', text: `${unpublished} draft shift${plural(unpublished, '', 's')} not yet published`, to: '/schedule' })
  if (overdueTasks) alerts.push({ tone: 'red', text: `${overdueTasks} task${plural(overdueTasks, ' is', 's are')} overdue`, to: '/tasks' })

  ok(res, {
    today,
    now,
    staffToday: new Set(todayShifts.map((s) => s.employeeId)).size,
    todayShiftCount: todayShifts.length,
    onSiteNow,
    started,
    present,
    lateCount,
    weekHours: Math.round(weekHours * 10) / 10,
    weekCost: canSeeCost ? round2(weekCost) : null,
    todayCost: canSeeCost ? round2(todayCost) : null,
    pendingLeave,
    pendingTimesheets: req.auth.can('approveTimesheets') ? pendingTimesheetCount : null,
    upcoming,
    dailyHours,
    alerts,
    activity: activity.map(serializeActivity),
  })
}
