// ---------------------------------------------------------------------------
// npm run db:seed — creates the demo company (safe to run more than once).
// It never touches other companies. Refuses to run in production unless
// ALLOW_DEMO_SEED=true, because the demo accounts share a known password.
// ---------------------------------------------------------------------------
import { sequelize } from '../models/index.js'
import { config } from '../config/env.js'
import { DEMO_LOGINS, findOrCreateDemoCompany, seedCompanyData } from '../services/demoSeedService.js'

async function main() {
  if (config.isProduction && process.env.ALLOW_DEMO_SEED !== 'true') {
    throw new Error('Refusing to seed demo data in production. Set ALLOW_DEMO_SEED=true if you really want a public demo.')
  }
  const timezone = process.env.SEED_TIMEZONE || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  const password = process.env.SEED_DEMO_PASSWORD || 'demo1234'

  const result = await sequelize.transaction(async (transaction) => {
    const { company, created } = await findOrCreateDemoCompany(transaction, timezone)
    if (!created) return null
    return seedCompanyData(company, transaction, { password })
  })

  if (!result) {
    console.log('✔ Demo company already exists — nothing to do. (Use Settings → Demo → Reset demo data to refresh it.)')
  } else {
    console.log(`✔ Demo company created (${result.employees} people, ${result.shifts} shifts, ${result.timesheets} timesheets).`)
    console.log('  Sign in with:')
    DEMO_LOGINS.forEach((l, i) => console.log(`   ${['Admin   ', 'Manager ', 'Employee'][i]}  ${l.email} / ${password}`))
  }
}

main()
  .catch((error) => {
    console.error('✖ Seeding failed:', error.message)
    process.exitCode = 1
  })
  .finally(() => sequelize.close())
