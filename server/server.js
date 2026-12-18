// ---------------------------------------------------------------------------
// Starts the HTTP server after checking the database, and shuts down cleanly
// (finishes in-flight requests, closes DB connections) on Ctrl+C or SIGTERM.
// ---------------------------------------------------------------------------
import { config } from './config/env.js'
import { app } from './app.js'
import { sequelize } from './models/index.js'
import { logger } from './utils/logger.js'
import { isEmailConfigured } from './services/emailService.js'
import { migrator } from './scripts/migrate.js'

async function start() {
  try {
    await sequelize.authenticate()
    logger.info('Database connected')
  } catch (error) {
    logger.fatal({ err: error }, 'Could not connect to the database. Check DATABASE_URL in server/.env')
    process.exit(1)
  }

  const pending = await migrator.pending()
  if (pending.length) {
    logger.warn({ pending: pending.map((m) => m.name) }, 'There are pending migrations — run `npm run db:migrate`')
  }
  if (!isEmailConfigured()) {
    logger.warn('Email is not configured (EMAIL_* variables are empty). Email features will report that they are unavailable.')
  }

  const server = app.listen(config.port, () => {
    logger.info(`Shiftly API listening on http://localhost:${config.port} (${config.env})`)
  })
  server.on('error', async (error) => {
    if (error.code === 'EADDRINUSE') {
      logger.fatal(`Port ${config.port} is already in use by another program. Stop it or set PORT in server/.env.`)
    } else {
      logger.fatal({ err: error }, 'HTTP server error')
    }
    await sequelize.close()
    process.exit(1)
  })

  let closing = false
  async function shutdown(signal) {
    if (closing) return
    closing = true
    logger.info(`${signal} received — shutting down`)
    server.close(async () => {
      await sequelize.close()
      logger.info('Closed cleanly')
      process.exit(0)
    })
    // Force exit if connections hang
    setTimeout(() => process.exit(1), 10000).unref()
  }
  process.on('SIGINT', () => shutdown('SIGINT'))
  process.on('SIGTERM', () => shutdown('SIGTERM'))
}

process.on('unhandledRejection', (reason) => logger.error({ err: reason }, 'Unhandled promise rejection'))

start()
