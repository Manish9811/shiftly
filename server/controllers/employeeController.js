// ---------------------------------------------------------------------------
// Employees (People page, profiles, invitations)
// ---------------------------------------------------------------------------
import { Op, UniqueConstraintError } from 'sequelize'
import { sequelize, Employee, JobRole, LeaveRequest, Location, Post, Shift, Team, Timesheet, User } from '../models/index.js'
import { AppError, badRequest, conflict, forbidden } from '../utils/AppError.js'
import { assertInCompany, findInCompany, ok, paginate, paginationMeta, parseSort } from '../utils/query.js'
import { serializeEmployee } from '../utils/serialize.js'
import { generateLinkToken, hashSecret } from '../services/tokenService.js'
import { sendInvitation } from '../services/emailService.js'
import { logActivity } from '../services/activityService.js'
import { config } from '../config/env.js'

const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000
const fullName = (e) => `${e.firstName} ${e.lastName}`.trim()
const canSeeFull = (req, employee) => req.auth.can('managePeople') || employee.id === req.auth.employee.id

/** Check that location / team / role ids belong to this company and fit together */
async function checkReferences(body, companyId) {
  await assertInCompany(Location, body.locationId, companyId, 'Location')
  await assertInCompany(JobRole, body.roleId, companyId, 'Role')
  if (body.teamId) {
    const team = await Team.findOne({ where: { id: body.teamId, companyId } })
    if (!team) throw badRequest('Team not found in your organization.', 'INVALID_REFERENCE')
    if (body.locationId && team.locationId !== body.locationId) throw badRequest('That team belongs to a different location.', 'INVALID_REFERENCE')
  }
}

/** API field names → model attribute names */
function toModel(body) {
  const data = { ...body }
  if ('roleId' in data) {
    data.jobRoleId = data.roleId
    delete data.roleId
  }
  return data
}

async function activeAdminCount(companyId, transaction) {
  return Employee.count({ where: { companyId, accessLevel: 'ADMIN', status: 'active' }, transaction })
}

// GET /api/employees?search=&locationId=&roleId=&status=&accessLevel=&page=&limit=&sort=
export async function list(req, res) {
  const q = req.validatedQuery
  const where = { companyId: req.auth.companyId }
  if (q.locationId) where.locationId = q.locationId
  if (q.roleId) where.jobRoleId = q.roleId
  if (q.teamId) where.teamId = q.teamId
  if (q.status) where.status = q.status
  if (q.accessLevel) where.accessLevel = q.accessLevel
  if (q.search) {
    const term = `%${q.search}%`
    where[Op.or] = [
      { firstName: { [Op.iLike]: term } },
      { lastName: { [Op.iLike]: term } },
      { email: { [Op.iLike]: term } },
      { phone: { [Op.iLike]: term } },
      sequelize.where(sequelize.fn('concat', sequelize.col('first_name'), ' ', sequelize.col('last_name')), { [Op.iLike]: term }),
    ]
  }
  const page = paginate(q, 100)
  const { rows, count } = await Employee.findAndCountAll({
    where,
    order: parseSort(q.sort, ['firstName', 'lastName', 'startDate', 'createdAt'], [['firstName', 'ASC'], ['lastName', 'ASC']]),
    limit: page.limit,
    offset: page.offset,
  })
  ok(res, rows.map((e) => serializeEmployee(e, { full: canSeeFull(req, e) })), paginationMeta(page, count))
}

// GET /api/employees/:id
export async function getOne(req, res) {
  const employee = await findInCompany(Employee, req.params.id, req.auth.companyId, 'Employee')
  ok(res, serializeEmployee(employee, { full: canSeeFull(req, employee) }))
}

// POST /api/employees (managePeople)
export async function create(req, res) {
  const { companyId, accessLevel: myLevel, employee: me } = req.auth
  if (req.body.accessLevel === 'ADMIN' && myLevel !== 'ADMIN') throw forbidden('Only admins can create other admins.')
  await checkReferences(req.body, companyId)
  try {
    const employee = await sequelize.transaction(async (transaction) => {
      const created = await Employee.create({ ...toModel(req.body), companyId }, { transaction })
      await logActivity({ companyId, actorId: me.id, type: 'people', text: `${fullName(created)} was added to the team` }, transaction)
      return created
    })
    ok(res, serializeEmployee(employee, { full: true }), undefined, 201)
  } catch (error) {
    if (error instanceof UniqueConstraintError) throw conflict('Another employee already uses this email.', 'EMAIL_TAKEN')
    throw error
  }
}

// PATCH /api/employees/:id — managers edit everything; people can edit a few fields on their own profile
export async function update(req, res) {
  const { companyId, accessLevel: myLevel, employee: me } = req.auth
  const employee = await findInCompany(Employee, req.params.id, companyId, 'Employee')
  const isSelf = employee.id === me.id
  const canManage = req.auth.can('managePeople')

  let changes = req.body
  if (!canManage) {
    if (!isSelf) throw forbidden()
    const { firstName, lastName, phone, emergencyContact } = req.body
    changes = Object.fromEntries(Object.entries({ firstName, lastName, phone, emergencyContact }).filter(([, v]) => v !== undefined))
  }

  // ---- Guard rails for access level and status changes
  const levelChanging = changes.accessLevel && changes.accessLevel !== employee.accessLevel
  if (levelChanging && (changes.accessLevel === 'ADMIN' || employee.accessLevel === 'ADMIN') && myLevel !== 'ADMIN') {
    throw forbidden('Only admins can grant or remove admin access.')
  }
  if (isSelf && levelChanging) throw badRequest('You can’t change your own access level.')
  if (isSelf && changes.status === 'inactive') throw badRequest('You can’t deactivate your own account.')

  await checkReferences({ locationId: changes.locationId ?? employee.locationId, roleId: changes.roleId, teamId: changes.teamId === undefined ? undefined : changes.teamId }, companyId)

  try {
    await sequelize.transaction(async (transaction) => {
      const losingAdmin = employee.accessLevel === 'ADMIN' && employee.status === 'active' && ((levelChanging && changes.accessLevel !== 'ADMIN') || changes.status === 'inactive')
      if (losingAdmin && (await activeAdminCount(companyId, transaction)) <= 1) {
        throw badRequest('Your organization needs at least one active admin.')
      }
      const statusChanging = changes.status && changes.status !== employee.status
      await employee.update(toModel(changes), { transaction })
      // Keep the login email in sync with the employee email
      if (changes.email && employee.userId) {
        await User.update({ email: changes.email }, { where: { id: employee.userId, companyId }, transaction })
      }
      if (statusChanging) {
        await logActivity({ companyId, actorId: me.id, type: 'people', text: `${fullName(employee)} was marked ${employee.status}` }, transaction)
      }
    })
  } catch (error) {
    if (error instanceof UniqueConstraintError) throw conflict('Another account already uses this email.', 'EMAIL_TAKEN')
    throw error
  }
  ok(res, serializeEmployee(employee, { full: canSeeFull(req, employee) }))
}

// DELETE /api/employees/:id — only for people with no history; otherwise deactivate them
export async function remove(req, res) {
  const { companyId, employee: me } = req.auth
  const employee = await findInCompany(Employee, req.params.id, companyId, 'Employee')
  if (employee.id === me.id) throw badRequest('You can’t delete your own account.')
  const where = { employeeId: employee.id }
  const [shifts, timesheets, leave, posts] = await Promise.all([Shift.count({ where }), Timesheet.count({ where }), LeaveRequest.count({ where }), Post.count({ where: { authorId: employee.id } })])
  if (shifts || timesheets || leave || posts) {
    throw conflict('This person has shifts, timesheets or other history. Deactivate them instead so the history is kept.', 'IN_USE')
  }
  await sequelize.transaction(async (transaction) => {
    if (employee.accessLevel === 'ADMIN' && (await activeAdminCount(companyId, transaction)) <= 1) {
      throw badRequest('Your organization needs at least one active admin.')
    }
    const userId = employee.userId
    await employee.destroy({ transaction })
    if (userId) await User.destroy({ where: { id: userId, companyId }, transaction })
    await logActivity({ companyId, actorId: me.id, type: 'people', text: `${fullName(employee)} was removed` }, transaction)
  })
  ok(res, { id: employee.id })
}

// POST /api/employees/:id/invite — create a login and email an invitation link
export async function invite(req, res) {
  const { companyId, company, employee: me } = req.auth
  const employee = await findInCompany(Employee, req.params.id, companyId, 'Employee')
  if (employee.status !== 'active') throw badRequest('Reactivate this person before inviting them.')

  const token = generateLinkToken()
  const inviteFields = { inviteTokenHash: hashSecret(token), inviteExpiresAt: new Date(Date.now() + INVITE_TTL_MS) }
  try {
    await sequelize.transaction(async (transaction) => {
      if (employee.userId) {
        const user = await User.findByPk(employee.userId, { transaction })
        if (user.isVerified) throw conflict(`${fullName(employee)} already has a login.`, 'ALREADY_HAS_LOGIN')
        await user.update({ ...inviteFields, email: employee.email }, { transaction })
      } else {
        const user = await User.create({ companyId, email: employee.email, ...inviteFields }, { transaction })
        await employee.update({ userId: user.id }, { transaction })
      }
      await logActivity({ companyId, actorId: me.id, type: 'people', text: `${fullName(employee)} was invited to Shiftly` }, transaction)
    })
  } catch (error) {
    if (error instanceof UniqueConstraintError) {
      throw conflict('This email already has a Shiftly account in another organization.', 'EMAIL_TAKEN')
    }
    throw error
  }

  const delivery = await sendInvitation({ to: employee.email, name: employee.firstName, companyName: company.name, inviterName: fullName(me), token })
  if (!delivery.sent && config.isProduction) {
    throw new AppError(503, `${delivery.error} The invitation was saved — send it again once email is configured.`, 'EMAIL_NOT_CONFIGURED')
  }
  ok(res, {
    employee: serializeEmployee(employee, { full: true }),
    emailSent: delivery.sent,
    emailMessage: delivery.sent ? null : `${delivery.error} In development the invitation link is printed in the server console.`,
  })
}
