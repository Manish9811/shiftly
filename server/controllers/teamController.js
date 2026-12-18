// Teams (work areas inside a location)
import { Employee, Location, Shift, Team } from '../models/index.js'
import { conflict } from '../utils/AppError.js'
import { assertInCompany, findInCompany, ok } from '../utils/query.js'
import { serializeTeam } from '../utils/serialize.js'

export async function list(req, res) {
  const where = { companyId: req.auth.companyId }
  if (req.validatedQuery.locationId) where.locationId = req.validatedQuery.locationId
  const rows = await Team.findAll({ where, order: [['name', 'ASC']] })
  ok(res, rows.map(serializeTeam))
}

export async function create(req, res) {
  await assertInCompany(Location, req.body.locationId, req.auth.companyId, 'Location')
  const team = await Team.create({ ...req.body, companyId: req.auth.companyId })
  ok(res, serializeTeam(team), undefined, 201)
}

export async function update(req, res) {
  const team = await findInCompany(Team, req.params.id, req.auth.companyId, 'Team')
  if (req.body.locationId) await assertInCompany(Location, req.body.locationId, req.auth.companyId, 'Location')
  await team.update(req.body)
  ok(res, serializeTeam(team))
}

export async function remove(req, res) {
  const team = await findInCompany(Team, req.params.id, req.auth.companyId, 'Team')
  const where = { teamId: team.id }
  const [people, shifts] = await Promise.all([Employee.count({ where }), Shift.count({ where })])
  if (people || shifts) throw conflict('Can’t delete this team — it’s still used by people or shifts. Reassign them first.', 'IN_USE')
  await team.destroy()
  ok(res, { id: team.id })
}
