// POST /api/demo/reset — admins of the demo company can restore the sample data
import { sequelize } from '../models/index.js'
import { forbidden } from '../utils/AppError.js'
import { ok } from '../utils/query.js'
import { clearCompanyData, seedCompanyData } from '../services/demoSeedService.js'

export async function reset(req, res) {
  const { company } = req.auth
  if (!company.isDemo) throw forbidden('Only the demo organization can be reset.')
  const result = await sequelize.transaction(async (transaction) => {
    await clearCompanyData(company.id, transaction)
    return seedCompanyData(company, transaction, { password: process.env.SEED_DEMO_PASSWORD || 'demo1234' })
  })
  ok(res, { reset: true, ...result })
}
