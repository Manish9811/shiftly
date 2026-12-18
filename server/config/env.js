// ---------------------------------------------------------------------------
// Environment configuration
// ---------------------------------------------------------------------------
// Loads .env once and exposes a plain `config` object to the rest of the app.
// Missing required values stop the server early with a readable message.
// ---------------------------------------------------------------------------
import dotenv from 'dotenv'

dotenv.config({ quiet: true })

const env = process.env.NODE_ENV || 'development'
const isProduction = env === 'production'

function required(name) {
  const value = process.env[name]
  if (!value || value.startsWith('YOUR_')) {
    throw new Error(`Missing environment variable ${name}. Copy server/.env.example to server/.env and set ${name}.`)
  }
  return value
}

function list(value, fallback) {
  return (value || fallback)
    .split(',')
    .map((item) => item.trim().replace(/\/$/, ''))
    .filter(Boolean)
}

const jwtSecret = required('JWT_SECRET')
if (isProduction && jwtSecret.length < 32) {
  throw new Error('JWT_SECRET must be at least 32 characters in production.')
}

const sameSite = (process.env.COOKIE_SAMESITE || (isProduction ? 'none' : 'lax')).toLowerCase()

export const config = {
  env,
  isProduction,
  isTest: env === 'test',
  port: Number(process.env.PORT) || 4000,
  databaseUrl: required('DATABASE_URL'),
  // Neon requires SSL. Only turn it off for a local Postgres (DB_SSL=false).
  dbSsl: process.env.DB_SSL ? process.env.DB_SSL === 'true' : true,
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientUrls: list(process.env.CLIENT_URL, 'http://localhost:5199'),
  // Vercel always runs behind its proxy, so trust it there automatically
  trustProxy: process.env.TRUST_PROXY === 'true' || Boolean(process.env.VERCEL),
  cookie: {
    name: 'shiftly_token',
    sameSite,
    // Browsers only accept SameSite=None cookies over HTTPS
    secure: isProduction || sameSite === 'none',
    domain: process.env.COOKIE_DOMAIN || undefined,
  },
  email: {
    host: process.env.EMAIL_HOST || '',
    port: Number(process.env.EMAIL_PORT) || 0,
    user: process.env.EMAIL_USER || '',
    password: process.env.EMAIL_PASSWORD || '',
    from: process.env.EMAIL_FROM || '',
  },
}

/** First CLIENT_URL — used to build links inside emails */
export const primaryClientUrl = config.clientUrls[0]
