// ---------------------------------------------------------------------------
// Shifts (Schedule page). Staff without "editSchedule" only see published shifts.
// ---------------------------------------------------------------------------
import { Op } from 'sequelize'
import { sequelize, Employee, JobRole, Location, Shift, Team } from '../models/index.js'
import { badRequest, notFound } from '../utils/AppError.js'
import { findInCompany, ok, paginate, paginationMeta, parseSort } from '../utils/query.js'
import { serializeShift } from '../utils/serialize.js'
import { addDays, durationMinutes } from '../utils/time.js'
import { logActivity } from '../services/activityService.js'

const fmtDate = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })

/** API body → model fields, after checking every referenced id belongs to this company */
async function prepareShift(body, companyId, existing = {}) {
  const merged = { ...existing, ...body }
  if (body.employeeId) {
    const employee = await Employee.findOne({ where: { id: body.employeeId, companyId } })
    if (!employee) throw badRequest('Employee not found in your organization.', 'INVALID_REFERENCE')
    if (employee.status !== 'active') throw badRequest('Inactive employees can’t be scheduled.')
  }
  if (body.locationId && !(await Location.count({ where: { id: body.locationId, companyId } }))) {
    throw badRequest('Location not found in your organization.', 'INVALID_REFERENCE')
  }
  if (body.teamId) {
    const team = await Team.findOne({ where: { id: body.teamId, companyId } })
    if (!team) throw badRequest('Team not found in your organization.', 'INVALID_REFERENCE')
    if (team.locationId !== merged.locationId) throw badRequest('That team belongs to a different location.')
  }
  if (body.roleId && !(await JobRole.count({ where: { id: body.roleId, companyId } }))) {
    throw badRequest('Role not found in your organization.', 'INVALID_REFERENCE')
  }
  if (merged.start && merged.end && merged.breakMinutes >= durationMinutes(merged.start, merged.end)) {
    throw badRequest('The break must be shorter than the shift.')
  }
  const data = { ...body }
  if ('roleId' in data) {
    data.jobRoleId = data.roleId
    delete data.roleId
  }
  return data
}

// GET /api/shifts?from=&to=&locationId=&teamId=&employeeId=&published=&page=&limit=
export async function list(req, res) {
  const q = req.validatedQuery
  const where = { companyId: req.auth.companyId }
  if (q.from || q.to) where.date = { ...(q.from && { [Op.gte]: q.from }), ...(q.to && { [Op.lte]: q.to }) }
  if (q.locationId) where.locationId = q.locationId
  if (q.teamId) where.teamId = q.teamId
  if (q.employeeId) where.employeeId = q.employeeId
  if (q.open) where.employeeId = null
  if (q.published !== undefined) where.published = q.published
  // Draft rosters are only visible to schedulers
  if (!req.auth.can('editSchedule')) where.published = true

  const page = paginate(q, 500)
  const { rows, count } = await Shift.findAndCountAll({
    where,
    order: parseSort(q.sort, ['date', 'start', 'createdAt'], [['date', 'ASC'], ['start', 'ASC'], ['id', 'ASC']]),
    limit: page.limit,
    offset: page.offset,
  })
  ok(res, rows.map(serializeShift), paginationMeta(page, count))
}

export async function getOne(req, res) {
  const shift = await findInCompany(Shift, req.params.id, req.auth.companyId, 'Shift')
  if (!shift.published && !req.auth.can('editSchedule')) throw notFound('Shift')
  ok(res, serializeShift(shift))
}

// POST /api/shifts
export async function create(req, res) {
  const { companyId, employee: me } = req.auth
  const data = await prepareShift(req.body, companyId)
  const shift = await sequelize.transaction(async (transaction) => {
    const created = await Shift.create({ ...data, companyId, createdById: me.id }, { transaction })
    const who = created.employeeId ? await Employee.findByPk(created.employeeId, { transaction }) : null
    await logActivity(
      { companyId, actorId: me.id, type: 'schedule', text: who ? `Shift added for ${who.firstName} ${who.lastName} on ${fmtDate(created.date)}` : `Open shift added on ${fmtDate(created.date)}` },
      transaction
    )
    return created
  })
  ok(res, serializeShift(shift), undefined, 201)
}

// PATCH /api/shifts/:id
export async function update(req, res) {
  const shift = await findInCompany(Shift, req.params.id, req.auth.companyId, 'Shift')
  const current = { ...serializeShift(shift) }
  const data = await prepareShift(req.body, req.auth.companyId, current)
  await shift.update(data)
  ok(res, serializeShift(shift))
}

// DELETE /api/shifts/:id
export async function remove(req, res) {
  const shift = await findInCompany(Shift, req.params.id, req.auth.companyId, 'Shift')
  await shift.destroy()
  ok(res, { id: shift.id })
}

// POST /api/shifts/publish { ids: [...] }
export async function publish(req, res) {
  const { companyId, employee: me } = req.auth
  const ids = req.body.ids
  const result = await sequelize.transaction(async (transaction) => {
    const [count] = await Shift.update({ published: true }, { where: { companyId, id: { [Op.in]: ids }, published: false }, transaction })
    if (count) await logActivity({ companyId, actorId: me.id, type: 'schedule', text: `${me.firstName} ${me.lastName} published ${count} shift${count === 1 ? '' : 's'}` }, transaction)
    return count
  })
  const shifts = await Shift.findAll({ where: { companyId, id: { [Op.in]: ids } } })
  ok(res, { published: result, shifts: shifts.map(serializeShift) })
}

// POST /api/shifts/copy-week { fromWeekStart, toWeekStart, locationId?, teamId? }
// Copies a week's shifts as drafts, skipping ones that already exist in the target week.
export async function copyWeek(req, res) {
  const { companyId, employee: me } = req.auth
  const { fromWeekStart, toWeekStart, locationId, teamId } = req.body
  const offset = Math.round((new Date(toWeekStart) - new Date(fromWeekStart)) / 86400000)
  const filter = { companyId, ...(locationId && { locationId }), ...(teamId && { teamId }) }

  const created = await sequelize.transaction(async (transaction) => {
    const source = await Shift.findAll({ where: { ...filter, date: { [Op.between]: [fromWeekStart, addDays(fromWeekStart, 6)] } }, transaction })
    const target = await Shift.findAll({ where: { companyId, date: { [Op.between]: [toWeekStart, addDays(toWeekStart, 6)] } }, transaction })
    const exists = new Set(target.map((s) => `${s.date}|${s.employeeId}|${String(s.start).slice(0, 5)}`))
    const rows = source
      .map((s) => ({
        companyId,
        employeeId: s.employeeId,
        locationId: s.locationId,
        teamId: s.teamId,
        jobRoleId: s.jobRoleId,
        date: addDays(s.date, offset),
        start: s.start,
        end: s.end,
        breakMinutes: s.breakMinutes,
        notes: s.notes,
        published: false,
        createdById: me.id,
      }))
      .filter((s) => !exists.has(`${s.date}|${s.employeeId}|${String(s.start).slice(0, 5)}`))
    const inserted = rows.length ? await Shift.bulkCreate(rows, { transaction, returning: true }) : []
    if (inserted.length) await logActivity({ companyId, actorId: me.id, type: 'schedule', text: `${inserted.length} shifts copied to the week of ${fmtDate(toWeekStart)}` }, transaction)
    return inserted
  })
  ok(res, created.map(serializeShift), undefined, 201)
}
