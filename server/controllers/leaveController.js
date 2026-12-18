// ---------------------------------------------------------------------------
// Leave requests. Everyone manages their own; approvers review the team's.
// Colleagues' approved leave is visible (for "Who's away") without the reason.
// ---------------------------------------------------------------------------
import { Op } from 'sequelize'
import { sequelize, Employee, LeaveRequest, Shift, User } from '../models/index.js'
import { badRequest, forbidden, notFound } from '../utils/AppError.js'
import { ok, paginate, paginationMeta } from '../utils/query.js'
import { serializeLeave } from '../utils/serialize.js'
import { businessDaysBetween, nowInZone } from '../utils/time.js'
import { DEFAULT_LEAVE_ENTITLEMENTS, leaveBalances, leaveDays } from '../utils/workforce.js'
import { logActivity } from '../services/activityService.js'
import { sendNotification } from '../services/emailService.js'

const entitlementsFor = (company) => ({ ...DEFAULT_LEAVE_ENTITLEMENTS, ...(company.leaveEntitlements || {}) })

// GET /api/leave?status=&type=&employeeId=&from=&to=
export async function list(req, res) {
  const { companyId, employee: me } = req.auth
  const q = req.validatedQuery
  const isApprover = req.auth.can('approveLeave')
  const where = { companyId }
  if (q.status) where.status = q.status
  if (q.type) where.type = q.type
  if (q.employeeId) where.employeeId = q.employeeId
  if (q.from) where.endDate = { [Op.gte]: q.from }
  if (q.to) where.startDate = { [Op.lte]: q.to }
  // Staff see all of their own requests plus colleagues' approved leave
  if (!isApprover) where[Op.and] = [{ [Op.or]: [{ employeeId: me.id }, { status: 'approved' }] }]

  const page = paginate(q, 500)
  const { rows, count } = await LeaveRequest.findAndCountAll({ where, order: [['createdAt', 'DESC'], ['id', 'ASC']], limit: page.limit, offset: page.offset })
  ok(res, rows.map((l) => serializeLeave(l, { redact: !isApprover && l.employeeId !== me.id })), paginationMeta(page, count))
}

// GET /api/leave/balances?employeeId=
export async function balances(req, res) {
  const { companyId, company, employee: me } = req.auth
  const employeeId = req.validatedQuery.employeeId || me.id
  if (employeeId !== me.id && !req.auth.can('approveLeave') && !req.auth.can('managePeople')) throw forbidden()
  const year = nowInZone(company.timezone).date.slice(0, 4)
  const requests = await LeaveRequest.findAll({ where: { companyId, employeeId } })
  ok(res, leaveBalances(employeeId, requests.map((r) => serializeLeave(r)), entitlementsFor(company), year))
}

// POST /api/leave — request leave for yourself
export async function create(req, res) {
  const { companyId, company, employee: me } = req.auth
  const { type, startDate, endDate, reason } = req.body
  if (endDate < startDate) throw badRequest('End date can’t be before the start date.', 'VALIDATION_ERROR', { endDate: 'End date can’t be before the start date.' })
  const days = businessDaysBetween(startDate, endDate)
  if (days === 0) throw badRequest('The selected dates only cover a weekend.', 'VALIDATION_ERROR', { endDate: 'The selected dates only cover a weekend.' })

  const leave = await sequelize.transaction(async (transaction) => {
    const mine = await LeaveRequest.findAll({ where: { companyId, employeeId: me.id, status: { [Op.in]: ['pending', 'approved'] } }, transaction, lock: transaction.LOCK.UPDATE })
    if (mine.some((l) => l.startDate <= endDate && l.endDate >= startDate)) {
      throw badRequest('You already have leave requested for some of these days.', 'OVERLAPPING_LEAVE')
    }
    const entitlement = entitlementsFor(company)[type]
    if (entitlement !== null && entitlement !== undefined) {
      const year = startDate.slice(0, 4)
      const sameType = mine.filter((l) => l.type === type && l.startDate.startsWith(year))
      const taken = sameType.reduce((s, l) => s + leaveDays(l), 0)
      const available = entitlement - taken
      if (days > available) {
        throw badRequest(`Not enough ${type.toLowerCase()} leave: ${Math.max(0, available)} day(s) available.`, 'INSUFFICIENT_BALANCE', { type: `Not enough ${type.toLowerCase()} leave.` })
      }
    }
    const created = await LeaveRequest.create({ companyId, employeeId: me.id, type, startDate, endDate, reason }, { transaction })
    await logActivity({ companyId, actorId: me.id, type: 'leave', text: `${me.firstName} ${me.lastName} requested ${type} leave` }, transaction)
    return created
  })
  ok(res, serializeLeave(leave), undefined, 201)
}

// POST /api/leave/:id/cancel — cancel your own pending request
export async function cancel(req, res) {
  const { companyId, employee: me } = req.auth
  const leave = await LeaveRequest.findOne({ where: { id: req.params.id, companyId } })
  if (!leave || (leave.employeeId !== me.id && !req.auth.can('approveLeave'))) throw notFound('Leave request')
  if (leave.status !== 'pending') throw badRequest('Only pending requests can be cancelled.')
  await leave.update({ status: 'cancelled' })
  ok(res, serializeLeave(leave))
}

// POST /api/leave/:id/review { status: approved|declined, note, releaseShifts }
export async function review(req, res) {
  const { companyId, employee: me, accessLevel } = req.auth
  const { status, note, releaseShifts } = req.body
  const leave = await LeaveRequest.findOne({ where: { id: req.params.id, companyId }, include: [{ model: Employee, as: 'employee', include: [{ model: User, as: 'user' }] }] })
  if (!leave) throw notFound('Leave request')
  if (leave.status !== 'pending') throw badRequest('This request has already been reviewed.')
  if (leave.employeeId === me.id && accessLevel !== 'ADMIN') throw forbidden('You can’t review your own leave request.')

  let released = 0
  await sequelize.transaction(async (transaction) => {
    await leave.update({ status, managerNote: note || null, reviewedById: me.id, reviewedAt: new Date() }, { transaction })
    if (status === 'approved' && releaseShifts) {
      // Move the person's shifts during the leave to open shifts
      ;[released] = await Shift.update(
        { employeeId: null, notes: 'Released due to approved leave' },
        { where: { companyId, employeeId: leave.employeeId, date: { [Op.between]: [leave.startDate, leave.endDate] } }, transaction }
      )
    }
    const who = `${leave.employee.firstName} ${leave.employee.lastName}`
    await logActivity({ companyId, actorId: me.id, type: 'leave', text: `${who}’s ${leave.type} leave was ${status}` }, transaction)
  })

  // Let the employee know by email if they have a login and want leave updates (never blocks the response)
  const user = leave.employee.user
  if (user?.isVerified && user.notificationPrefs?.leaveUpdates !== false) {
    sendNotification({
      to: user.email,
      subject: `Your ${leave.type.toLowerCase()} leave was ${status}`,
      message: `Your ${leave.type} leave from ${leave.startDate} to ${leave.endDate} was ${status} by ${me.firstName} ${me.lastName}.${note ? ` Note: ${note}` : ''}`,
    }).catch(() => {})
  }
  ok(res, { leave: serializeLeave(leave), releasedShifts: released })
}
