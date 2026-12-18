// ---------------------------------------------------------------------------
// Time clock: clock in, breaks, clock out. Times come from the SERVER clock in
// the company's time zone, so they can't be faked from the browser.
// ---------------------------------------------------------------------------
import { Op, UniqueConstraintError } from 'sequelize'
import { sequelize, Location, Shift, Timesheet } from '../models/index.js'
import { badRequest, conflict } from '../utils/AppError.js'
import { assertInCompany, ok } from '../utils/query.js'
import { serializeTimesheet } from '../utils/serialize.js'
import { nowInZone } from '../utils/time.js'
import { logActivity } from '../services/activityService.js'

const historyEntry = (text) => ({ text, at: new Date().toISOString() })

function findOpenSheet(req, transaction) {
  return Timesheet.findOne({ where: { companyId: req.auth.companyId, employeeId: req.auth.employee.id, clockOut: null }, transaction, lock: transaction?.LOCK?.UPDATE })
}

// GET /api/time-clock/status
export async function status(req, res) {
  const sheet = await findOpenSheet(req)
  const onBreak = sheet?.breaks.some((b) => !b.end)
  ok(res, { status: !sheet ? 'out' : onBreak ? 'break' : 'in', timesheet: sheet ? serializeTimesheet(sheet) : null, serverTime: new Date().toISOString() })
}

// POST /api/time-clock/clock-in { locationId }
export async function clockIn(req, res) {
  const { companyId, company, employee: me } = req.auth
  await assertInCompany(Location, req.body.locationId, companyId, 'Location')
  const now = nowInZone(company.timezone)

  // Link to today's shift for this person, if there is one that isn't already linked
  const shifts = await Shift.findAll({ where: { companyId, employeeId: me.id, date: now.date }, order: [['start', 'ASC']] })
  const linked = await Timesheet.findAll({ where: { shiftId: { [Op.in]: shifts.map((s) => s.id) } }, attributes: ['shiftId'] })
  const used = new Set(linked.map((t) => t.shiftId))
  const shift = shifts.find((s) => !used.has(s.id))

  try {
    const sheet = await sequelize.transaction(async (transaction) => {
      const created = await Timesheet.create(
        {
          companyId,
          employeeId: me.id,
          shiftId: shift?.id || null,
          locationId: req.body.locationId,
          date: now.date,
          clockIn: now.time,
          clockInAt: new Date(),
          breaks: [],
          history: [historyEntry('Clocked in via Time Clock')],
        },
        { transaction }
      )
      const location = await Location.findByPk(req.body.locationId, { transaction })
      await logActivity({ companyId, actorId: me.id, type: 'clock', text: `${me.firstName} ${me.lastName} clocked in at ${location.name}` }, transaction)
      return created
    })
    ok(res, { status: 'in', timesheet: serializeTimesheet(sheet) }, undefined, 201)
  } catch (error) {
    // The partial unique index allows only one open timesheet per person
    if (error instanceof UniqueConstraintError) throw conflict('You’re already clocked in.', 'ALREADY_CLOCKED_IN')
    throw error
  }
}

/** Runs a change against the open timesheet inside a row lock (safe with two tabs open) */
async function withOpenSheet(req, change) {
  return sequelize.transaction(async (transaction) => {
    const sheet = await findOpenSheet(req, transaction)
    if (!sheet) throw badRequest('You’re not clocked in.', 'NOT_CLOCKED_IN')
    const now = nowInZone(req.auth.company.timezone)
    await change(sheet, now, transaction)
    return sheet
  })
}

// POST /api/time-clock/break/start
export async function startBreak(req, res) {
  const sheet = await withOpenSheet(req, async (s, now, transaction) => {
    if (s.breaks.some((b) => !b.end)) throw badRequest('You’re already on a break.')
    await s.update({ breaks: [...s.breaks, { start: now.time, end: null, startedAt: new Date().toISOString() }] }, { transaction })
  })
  ok(res, { status: 'break', timesheet: serializeTimesheet(sheet) })
}

// POST /api/time-clock/break/end
export async function endBreak(req, res) {
  const sheet = await withOpenSheet(req, async (s, now, transaction) => {
    if (!s.breaks.some((b) => !b.end)) throw badRequest('You’re not on a break.')
    const breaks = s.breaks.map((b) => (b.end ? b : { ...b, end: now.time, endedAt: new Date().toISOString() }))
    await s.update({ breaks }, { transaction })
  })
  ok(res, { status: 'in', timesheet: serializeTimesheet(sheet) })
}

// POST /api/time-clock/clock-out
export async function clockOut(req, res) {
  const { companyId, employee: me } = req.auth
  const sheet = await withOpenSheet(req, async (s, now, transaction) => {
    const breaks = s.breaks.map((b) => (b.end ? b : { ...b, end: now.time, endedAt: new Date().toISOString() }))
    await s.update({ clockOut: now.time, clockOutAt: new Date(), breaks, history: [...s.history, historyEntry('Clocked out via Time Clock')] }, { transaction })
    await logActivity({ companyId, actorId: me.id, type: 'clock', text: `${me.firstName} ${me.lastName} clocked out` }, transaction)
  })
  ok(res, { status: 'out', timesheet: serializeTimesheet(sheet) })
}
