// npm run db:check — tests the DATABASE_URL connection and lists existing tables (read-only)
import { sequelize } from '../config/database.js'

try {
  await sequelize.authenticate()
  const [[{ version }]] = await sequelize.query('SELECT version()')
  const tables = (await sequelize.getQueryInterface().showAllTables()).map((t) => (typeof t === 'string' ? t : t.tableName))
  console.log('✔ Connected:', version.split(',')[0])
  console.log(tables.length ? `Tables: ${tables.sort().join(', ')}` : 'No tables yet — run `npm run db:migrate`.')
} catch (error) {
  console.error('✖ Could not connect:', error.message)
  process.exitCode = 1
} finally {
  await sequelize.close()
}
