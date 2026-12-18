// ---------------------------------------------------------------------------
// Tasks. Anyone can create tasks. Managers/admins can change any task; other
// staff can edit tasks they created and update the status of tasks assigned to them.
// ---------------------------------------------------------------------------
import { Op } from 'sequelize'
import { sequelize, Employee, Location, Task } from '../models/index.js'
import { forbidden } from '../utils/AppError.js'
import { assertInCompany, findInCompany, ok, paginate, paginationMeta, parseSort } from '../utils/query.js'
import { serializeTask } from '../utils/serialize.js'
import { logActivity } from '../services/activityService.js'

const isManager = (req) => req.auth.accessLevel !== 'EMPLOYEE'

// GET /api/tasks?status=&assigneeId=&priority=&locationId=&mine=&search=
export async function list(req, res) {
  const q = req.validatedQuery
  const where = { companyId: req.auth.companyId }
  if (q.status) where.status = q.status
  if (q.assigneeId) where.assigneeId = q.assigneeId
  if (q.priority) where.priority = q.priority
  if (q.locationId) where.locationId = q.locationId
  if (q.mine) where.assigneeId = req.auth.employee.id
  if (q.search) where[Op.or] = [{ title: { [Op.iLike]: `%${q.search}%` } }, { description: { [Op.iLike]: `%${q.search}%` } }]
  const page = paginate(q, 500)
  const { rows, count } = await Task.findAndCountAll({ where, order: parseSort(q.sort, ['dueDate', 'createdAt', 'priority'], [['dueDate', 'ASC'], ['createdAt', 'DESC']]), limit: page.limit, offset: page.offset })
  ok(res, rows.map(serializeTask), paginationMeta(page, count))
}

async function checkRefs(body, companyId) {
  if (body.assigneeId) await assertInCompany(Employee, body.assigneeId, companyId, 'Assignee')
  if (body.locationId) await assertInCompany(Location, body.locationId, companyId, 'Location')
}

// POST /api/tasks
export async function create(req, res) {
  const { companyId, employee: me } = req.auth
  await checkRefs(req.body, companyId)
  const task = await sequelize.transaction(async (transaction) => {
    const created = await Task.create({ ...req.body, companyId, createdById: me.id, completedAt: req.body.status === 'done' ? new Date() : null }, { transaction })
    if (created.assigneeId) {
      const assignee = await Employee.findByPk(created.assigneeId, { transaction })
      await logActivity({ companyId, actorId: me.id, type: 'task', text: `New task “${created.title}” assigned to ${assignee.firstName} ${assignee.lastName}` }, transaction)
    }
    return created
  })
  ok(res, serializeTask(task), undefined, 201)
}

// PATCH /api/tasks/:id
export async function update(req, res) {
  const { companyId, employee: me } = req.auth
  const task = await findInCompany(Task, req.params.id, companyId, 'Task')
  const isCreator = task.createdById === me.id
  const isAssignee = task.assigneeId === me.id
  const onlyStatus = Object.keys(req.body).every((k) => k === 'status')
  if (!isManager(req) && !isCreator && !(isAssignee && onlyStatus)) {
    throw forbidden(isAssignee ? 'You can only change the status of tasks assigned to you.' : 'You can only edit tasks you created or that are assigned to you.')
  }
  await checkRefs(req.body, companyId)
  const completing = req.body.status === 'done' && task.status !== 'done'
  await sequelize.transaction(async (transaction) => {
    await task.update({ ...req.body, ...(req.body.status && { completedAt: req.body.status === 'done' ? task.completedAt || new Date() : null }) }, { transaction })
    if (completing) await logActivity({ companyId, actorId: me.id, type: 'task', text: `${me.firstName} completed “${task.title}”` }, transaction)
  })
  ok(res, serializeTask(task))
}

// DELETE /api/tasks/:id
export async function remove(req, res) {
  const task = await findInCompany(Task, req.params.id, req.auth.companyId, 'Task')
  if (!isManager(req) && task.createdById !== req.auth.employee.id) throw forbidden('You can only delete tasks you created.')
  await task.destroy()
  ok(res, { id: task.id })
}
