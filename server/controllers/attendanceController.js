// Live attendance: today's scheduled shifts compared with clock-ins
import { Shift, Timesheet } from '../models/index.js'
import { ok } from '../utils/query.js'
import { serializeShift, serializeTimesheet } from '../utils/serialize.js'
import { nowInZone } from '../utils/time.js'
import { attendanceStatus, timesheetForShift } from '../utils/workforce.js'

// GET /api/attendance/today?locationId=
export async function today(req, res) {
  const { companyId, company } = req.auth
  const now = nowInZone(company.timezone)
  const where = { companyId, date: now.date }
  if (req.validatedQuery.locationId) where.locationId = req.validatedQuery.locationId

  const [shifts, timesheets] = await Promise.all([
    Shift.findAll({ where, order: [['start', 'ASC']] }),
    Timesheet.findAll({ where: { companyId, date: now.date } }),
  ])
  const sheets = timesheets.map(serializeTimesheet)
  const rows = shifts
    .filter((s) => s.employeeId)
    .map((s) => {
      const shift = serializeShift(s)
      const timesheet = timesheetForShift(shift, sheets) || null
      return { shift, timesheet, status: attendanceStatus(shift, timesheet, now.time) }
    })
  const counts = rows.reduce((acc, r) => ({ ...acc, [r.status]: (acc[r.status] || 0) + 1 }), {})
  ok(res, { date: now.date, time: now.time, rows, counts })
}
