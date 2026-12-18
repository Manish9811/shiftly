// Job roles (e.g. "Barista") with a default hourly rate
import { Employee, JobRole, Shift } from '../models/index.js'
import { conflict } from '../utils/AppError.js'
import { findInCompany, ok } from '../utils/query.js'
import { serializeRole } from '../utils/serialize.js'

export async function list(req, res) {
  const rows = await JobRole.findAll({ where: { companyId: req.auth.companyId }, order: [['name', 'ASC']] })
  ok(res, rows.map(serializeRole))
}

export async function create(req, res) {
  const role = await JobRole.create({ ...req.body, companyId: req.auth.companyId })
  ok(res, serializeRole(role), undefined, 201)
}

export async function update(req, res) {
  const role = await findInCompany(JobRole, req.params.id, req.auth.companyId, 'Role')
  await role.update(req.body)
  ok(res, serializeRole(role))
}

export async function remove(req, res) {
  const role = await findInCompany(JobRole, req.params.id, req.auth.companyId, 'Role')
  const where = { jobRoleId: role.id }
  const [people, shifts] = await Promise.all([Employee.count({ where }), Shift.count({ where })])
  if (people || shifts) throw conflict('Can’t delete this role — it’s still used by people or shifts. Reassign them first.', 'IN_USE')
  await role.destroy()
  ok(res, { id: role.id })
}
