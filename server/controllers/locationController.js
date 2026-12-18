// Locations: list for everyone, create/update/delete for people with "managePeople"
import { Op } from 'sequelize'
import { Employee, Location, Shift, Team } from '../models/index.js'
import { conflict } from '../utils/AppError.js'
import { findInCompany, ok, parseSort } from '../utils/query.js'
import { serializeLocation } from '../utils/serialize.js'

export async function list(req, res) {
  const { search, sort } = req.validatedQuery
  const where = { companyId: req.auth.companyId }
  if (search) where.name = { [Op.iLike]: `%${search}%` }
  const rows = await Location.findAll({ where, order: parseSort(sort, ['name', 'createdAt'], [['name', 'ASC']]) })
  ok(res, rows.map(serializeLocation))
}

export async function getOne(req, res) {
  const location = await findInCompany(Location, req.params.id, req.auth.companyId, 'Location')
  ok(res, serializeLocation(location))
}

export async function create(req, res) {
  const location = await Location.create({ ...req.body, companyId: req.auth.companyId })
  ok(res, serializeLocation(location), undefined, 201)
}

export async function update(req, res) {
  const location = await findInCompany(Location, req.params.id, req.auth.companyId, 'Location')
  await location.update(req.body)
  ok(res, serializeLocation(location))
}

export async function remove(req, res) {
  const location = await findInCompany(Location, req.params.id, req.auth.companyId, 'Location')
  const where = { locationId: location.id }
  const [teams, people, shifts] = await Promise.all([Team.count({ where }), Employee.count({ where }), Shift.count({ where })])
  if (teams || people || shifts) {
    throw conflict('Can’t delete this location — it’s still used by people, teams or shifts. Reassign them first.', 'IN_USE')
  }
  await location.destroy()
  ok(res, { id: location.id })
}
