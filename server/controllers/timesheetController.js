// ---------------------------------------------------------------------------
// Timesheets (worked time). Approvers see everyone; other staff see their own.
// ---------------------------------------------------------------------------
import { Op } from 'sequelize'
import { sequelize, Employee, Location, Shift, Timesheet } from '../models/index.js'
import { badRequest, forbidden, notFound } from '../utils/AppError.js'
import { assertInCompany, ok, paginate, paginationMeta, parseSort } from '../utils/query.js'
import { serializeTimesheet } from '../utils/serialize.js'
import { timeToMinutes } from '../utils/time.js'
import { logActivity } from '../services/activityService.js'

const historyEntry = (text) => ({ text, at: new Date().toISOString() })
const fmtDate = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })

/** Load a timesheet the current user is allowed to see, or 404 */
async function findVisible(req, id, options = {}) {
  const where = { id, companyId: req.auth.companyId }
  if (!req.auth.can('approveTimesheets')) where.employeeId = req.auth.employee.id
  const timesheet = await Timesheet.findOne({ where, ...options })
  if (!timesheet) throw notFound('Timesheet')
  return timesheet
}

function validateBreaks(breaks = []) {
  breaks.forEach((b, i) => {
    if (b.end && timeToMinutes(b.end) <= timeToMinutes(b.start)) throw badRequest(`Break ${i + 1} must end after it starts.`)
  })
}

// GET /api/timesheets?from=&to=&status=&locationId=&employeeId=&page=&limit=
export async function list(req, res) {
  const q = req.validatedQuery
  const where = { companyId: req.auth.companyId }
  if (q.from || q.to) where.date = { ...(q.from && { [Op.gte]: q.from }), ...(q.to && { [Op.lte]: q.to }) }
  if (q.status) where.status = q.status
  if (q.locationId) where.locationId = q.locationId
  if (q.employeeId) where.employeeId = q.employeeId
  if (q.open) where.clockOut = null
  if (!req.auth.can('approveTimesheets')) where.employeeId = req.auth.employee.id

  const page = paginate(q, 500)
  const { rows, count } = await Timesheet.findAndCountAll({
    where,
    order: parseSort(q.sort, ['date', 'clockIn', 'createdAt'], [['date', 'DESC'], ['clockIn', 'ASC'], ['id', 'ASC']]),
    limit: page.limit,
    offset: page.offset,
  })
  ok(res, rows.map(serializeTimesheet), paginationMeta(page, count))
}

export async function getOne(req, res) {
  ok(res, serializeTimesheet(await findVisible(req, req.params.id)))
}

// POST /api/timesheets — manual entry by an approver
export async function create(req, res) {
  const { companyId, employee: me } = req.auth
  const body = req.body
  await assertInCompany(Employee, body.employeeId, companyId, 'Employee')
  await assertInCompany(Location, body.locationId, companyId, 'Location')
  await assertInCompany(Shift, body.shiftId, companyId, 'Shift')
  validateBreaks(body.breaks)
  const timesheet = await Timesheet.create({ ...body, companyId, history: [historyEntry(`Created manually by ${me.firstName}`)] })
  ok(res, serializeTimesheet(timesheet), undefined, 201)
}

// PATCH /api/timesheets/:id — edits send the timesheet back to "pending"
export async function update(req, res) {
  const { companyId, employee: me } = req.auth
  const timesheet = await findVisible(req, req.params.id)
  const isApprover = req.auth.can('approveTimesheets')
  if (!isApprover && timesheet.status === 'approved') throw forbidden('This timesheet is approved and locked.')

  const { clockIn, clockOut, breaks, notes, locationId } = req.body
  if (locationId) await assertInCompany(Location, locationId, companyId, 'Location')
  if (breaks) validateBreaks(breaks)

  await timesheet.update({
    ...(clockIn !== undefined && { clockIn }),
    ...(clockOut !== undefined && { clockOut: clockOut || null }),
    ...(breaks !== undefined && { breaks: breaks.map((b) => ({ start: b.start, end: b.end || null })) }),
    ...(notes !== undefined && { notes }),
    ...(locationId !== undefined && { locationId }),
    status: 'pending',
    history: [...timesheet.history, historyEntry(`Edited by ${me.firstName}`)],
  })
  ok(res, serializeTimesheet(timesheet))
}

/** Shared by single and bulk approve/reject */
async function applyStatus(timesheets, status, req, transaction) {
  const me = req.auth.employee
  const label = status === 'approved' ? 'Approved' : 'Rejected'
  for (const t of timesheets) {
    await t.update({ status, reviewedById: me.id, reviewedAt: new Date(), history: [...t.history, historyEntry(`${label} by ${me.firstName}`)] }, { transaction })
  }
}

function assertCanReview(req, timesheet) {
  if (!timesheet.clockOut) throw badRequest('This timesheet is still in progress.')
  if (timesheet.employeeId === req.auth.employee.id && req.auth.accessLevel !== 'ADMIN') {
    throw forbidden('You can’t approve or reject your own timesheet.')
  }
}

// POST /api/timesheets/:id/approve | /reject
export function setStatus(status) {
  return async (req, res) => {
    const { companyId, employee: me } = req.auth
    const timesheet = await findVisible(req, req.params.id, { include: [{ model: Employee, as: 'employee' }] })
    assertCanReview(req, timesheet)
    await sequelize.transaction(async (transaction) => {
      await applyStatus([timesheet], status, req, transaction)
      await logActivity({ companyId, actorId: me.id, type: 'timesheet', text: `Timesheet for ${timesheet.employee.firstName} ${timesheet.employee.lastName} (${fmtDate(timesheet.date)}) ${status}` }, transaction)
    })
    ok(res, serializeTimesheet(timesheet))
  }
}

// POST /api/timesheets/bulk-status { ids, status }
export async function bulkStatus(req, res) {
  const { companyId, employee: me } = req.auth
  const { ids, status } = req.body
  const timesheets = await Timesheet.findAll({ where: { companyId, id: { [Op.in]: ids }, status: 'pending', clockOut: { [Op.ne]: null } } })
  const allowed = timesheets.filter((t) => t.employeeId !== me.id || req.auth.accessLevel === 'ADMIN')
  await sequelize.transaction(async (transaction) => {
    await applyStatus(allowed, status, req, transaction)
    if (allowed.length) {
      await logActivity({ companyId, actorId: me.id, type: 'timesheet', text: `${allowed.length} timesheet${allowed.length === 1 ? '' : 's'} ${status}` }, transaction)
    }
  })
  ok(res, { updated: allowed.length, skipped: ids.length - allowed.length, timesheets: allowed.map(serializeTimesheet) })
}

// DELETE /api/timesheets/:id (approvers)
export async function remove(req, res) {
  const timesheet = await findVisible(req, req.params.id)
  await timesheet.destroy()
  ok(res, { id: timesheet.id })
}
