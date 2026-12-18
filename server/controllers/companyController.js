// The signed-in user's company. Users can only ever see their own company.
import { Employee, Location } from '../models/index.js'
import { ok } from '../utils/query.js'
import { serializeCompany } from '../utils/serialize.js'

// GET /api/companies/current
export async function current(req, res) {
  const { company } = req.auth
  const [activeEmployees, locations] = await Promise.all([
    Employee.count({ where: { companyId: company.id, status: 'active' } }),
    Location.count({ where: { companyId: company.id } }),
  ])
  ok(res, { ...serializeCompany(company), activeEmployees, locations, createdAt: company.createdAt })
}
