// ---------------------------------------------------------------------------
// Sequelize connection to PostgreSQL (Neon)
// ---------------------------------------------------------------------------
import { Sequelize } from 'sequelize'
// Import the driver explicitly: Sequelize normally loads it with a dynamic require(),
// which bundlers like Vercel's can't see, causing "Please install pg package manually".
import pg from 'pg'
import { config } from './env.js'
import { logger } from '../utils/logger.js'

export const sequelize = new Sequelize(config.databaseUrl, {
  dialect: 'postgres',
  dialectModule: pg,
  // Log SQL only when explicitly asked for (DEBUG_SQL=true)
  logging: process.env.DEBUG_SQL === 'true' ? (sql) => logger.debug(sql) : false,
  dialectOptions: config.dbSsl
    ? { ssl: { require: true, rejectUnauthorized: true } }
    : {},
  // A small pool works well with Neon's connection limits (use the pooled URL in production)
  // Serverless (Vercel) runs many small instances, so each one keeps fewer connections
  pool: { max: process.env.VERCEL ? 3 : 10, min: 0, acquire: 30000, idle: 10000 },
  define: {
    underscored: true, // camelCase in JavaScript, snake_case columns in the database
    timestamps: true,
  },
})

/** Quick connectivity check used on startup and by /api/health */
export async function checkDatabase() {
  await sequelize.authenticate()
}
