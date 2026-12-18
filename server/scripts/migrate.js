// ---------------------------------------------------------------------------
// Database migrations (powered by Umzug + Sequelize)
//   npm run db:migrate          → apply all pending migrations
//   npm run db:migrate:status   → list applied / pending migrations
//   npm run db:migrate:undo     → revert the LAST migration (drops its tables!)
// Applied migrations are recorded in the "SequelizeMeta" table, so running
// `db:migrate` again is always safe — it only runs what hasn't run yet.
// ---------------------------------------------------------------------------
import { Umzug, SequelizeStorage } from 'umzug'
import { fileURLToPath, pathToFileURL } from 'node:url'
import path from 'node:path'
import { sequelize } from '../config/database.js'
import { config } from '../config/env.js'

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'migrations')

export const migrator = new Umzug({
  migrations: {
    glob: ['[0-9]*.js', { cwd: dir }],
    resolve: ({ name, path: file, context }) => ({
      name,
      up: async () => (await import(pathToFileURL(file).href)).up({ context }),
      down: async () => (await import(pathToFileURL(file).href)).down({ context }),
    }),
  },
  context: sequelize.getQueryInterface(),
  storage: new SequelizeStorage({ sequelize }),
  logger: console,
})

async function main() {
  const command = process.argv[2] || 'up'
  try {
    if (command === 'up') {
      const done = await migrator.up()
      console.log(done.length ? `✔ Applied ${done.length} migration(s).` : '✔ Database is already up to date.')
    } else if (command === 'status') {
      const executed = await migrator.executed()
      const pending = await migrator.pending()
      console.log('Applied:', executed.map((m) => m.name))
      console.log('Pending:', pending.map((m) => m.name))
    } else if (command === 'down') {
      if (config.isProduction && !process.argv.includes('--force')) {
        throw new Error('Refusing to undo a migration in production without --force (it drops tables and their data).')
      }
      const undone = await migrator.down()
      console.log(undone.length ? `↩ Reverted ${undone[0].name}` : 'Nothing to revert.')
    } else {
      throw new Error(`Unknown command "${command}". Use up, status or down.`)
    }
  } catch (error) {
    console.error('✖ Migration failed:', error.message)
    process.exitCode = 1
  } finally {
    await sequelize.close()
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main()
