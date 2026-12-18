// /api/shifts, /api/timesheets, /api/time-clock and /api/attendance
import { Router } from 'express'
import { z } from 'zod'
import * as shifts from '../controllers/shiftController.js'
import * as timesheets from '../controllers/timesheetController.js'
import * as clock from '../controllers/timeClockController.js'
import * as attendance from '../controllers/attendanceController.js'
import { requirePermission } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'
import { idParams, isoDate, optionalUuid, text, time, uuid } from '../utils/schemas.js'
import { listQuery } from '../utils/query.js'

const bool = z.enum(['true', 'false']).transform((v) => v === 'true')
const dateRange = { from: isoDate.optional(), to: isoDate.optional() }

// ---- Shifts
const shiftBody = z.object({
  employeeId: optionalUuid,
  locationId: uuid,
  teamId: optionalUuid,
  roleId: optionalUuid,
  date: isoDate,
  start: time,
  end: time,
  breakMinutes: z.coerce.number().int().min(0).max(600),
  notes: text(1000).optional(),
  published: z.boolean().optional(),
})
const shiftList = z.object({ ...listQuery, ...dateRange, locationId: uuid.optional(), teamId: uuid.optional(), employeeId: uuid.optional(), published: bool.optional(), open: bool.optional() })
const editSchedule = requirePermission('editSchedule')

export const shiftRouter = Router()
shiftRouter.get('/', validate({ query: shiftList }), shifts.list)
shiftRouter.post('/publish', editSchedule, validate({ body: z.object({ ids: z.array(uuid).min(1).max(2000) }) }), shifts.publish)
shiftRouter.post('/copy-week', editSchedule, validate({ body: z.object({ fromWeekStart: isoDate, toWeekStart: isoDate, locationId: optionalUuid, teamId: optionalUuid }) }), shifts.copyWeek)
shiftRouter.get('/:id', validate({ params: idParams }), shifts.getOne)
shiftRouter.post('/', editSchedule, validate({ body: shiftBody }), shifts.create)
shiftRouter.patch('/:id', editSchedule, validate({ params: idParams, body: shiftBody.partial() }), shifts.update)
shiftRouter.delete('/:id', editSchedule, validate({ params: idParams }), shifts.remove)

// ---- Timesheets
const breakItem = z.object({ start: time, end: z.union([time, z.literal(''), z.null()]).optional().transform((v) => v || null) })
const timesheetBody = z.object({
  employeeId: uuid,
  shiftId: optionalUuid,
  locationId: optionalUuid,
  date: isoDate,
  clockIn: time,
  clockOut: z.union([time, z.literal(''), z.null()]).optional().transform((v) => v || null),
  breaks: z.array(breakItem).max(10).optional(),
  notes: text(1000).optional(),
})
const timesheetUpdate = z.object({
  clockIn: time.optional(),
  clockOut: z.union([time, z.literal(''), z.null()]).optional(),
  breaks: z.array(breakItem).max(10).optional(),
  notes: text(1000).optional(),
  locationId: uuid.optional(),
})
const timesheetList = z.object({ ...listQuery, ...dateRange, status: z.enum(['pending', 'approved', 'rejected']).optional(), locationId: uuid.optional(), employeeId: uuid.optional(), open: bool.optional() })
const approve = requirePermission('approveTimesheets')

export const timesheetRouter = Router()
timesheetRouter.get('/', validate({ query: timesheetList }), timesheets.list)
timesheetRouter.post('/bulk-status', approve, validate({ body: z.object({ ids: z.array(uuid).min(1).max(1000), status: z.enum(['approved', 'rejected']) }) }), timesheets.bulkStatus)
timesheetRouter.get('/:id', validate({ params: idParams }), timesheets.getOne)
timesheetRouter.post('/', approve, validate({ body: timesheetBody }), timesheets.create)
timesheetRouter.patch('/:id', validate({ params: idParams, body: timesheetUpdate }), timesheets.update)
timesheetRouter.post('/:id/approve', approve, validate({ params: idParams }), timesheets.setStatus('approved'))
timesheetRouter.post('/:id/reject', approve, validate({ params: idParams }), timesheets.setStatus('rejected'))
timesheetRouter.delete('/:id', approve, validate({ params: idParams }), timesheets.remove)

// ---- Time clock (always acts on the signed-in employee)
export const timeClockRouter = Router()
timeClockRouter.get('/status', clock.status)
timeClockRouter.post('/clock-in', validate({ body: z.object({ locationId: uuid }) }), clock.clockIn)
timeClockRouter.post('/break/start', clock.startBreak)
timeClockRouter.post('/break/end', clock.endBreak)
timeClockRouter.post('/clock-out', clock.clockOut)

// ---- Attendance
export const attendanceRouter = Router()
attendanceRouter.get('/today', approve, validate({ query: z.object({ locationId: uuid.optional() }) }), attendance.today)
