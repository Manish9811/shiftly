// ---------------------------------------------------------------------------
// Rate limits and CSRF protection
// ---------------------------------------------------------------------------
import { rateLimit } from 'express-rate-limit'
import { forbidden } from '../utils/AppError.js'

// Limits can be tuned per deployment (e.g. many staff behind one office IP)
const fromEnv = (name, fallback) => {
  const value = Number.parseInt(process.env[name], 10)
  return Number.isFinite(value) && value > 0 ? value : fallback
}

const limitResponse = (message) => ({ success: false, error: { message, code: 'RATE_LIMITED' } })

// Login / sign-up / reset: 20 failed attempts per 15 minutes per IP
// (successful requests don't count, so normal sign-ins never get blocked)
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: fromEnv('RATE_LIMIT_AUTH', 20),
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: limitResponse('Too many attempts. Please wait a few minutes and try again.'),
})

// Sending emails (sign-up, OTP resend, forgot password, invites): 10 per 10 minutes per IP
export const emailLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: fromEnv('RATE_LIMIT_EMAIL', 10),
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: limitResponse('Too many emails requested. Please wait a few minutes.'),
})

// Everything else: generous limit to stop runaway scripts. Requests per minute per IP —
// one page load makes ~12 requests and a whole office can share one IP.
export const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: fromEnv('RATE_LIMIT_API', 1200),
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: limitResponse('Too many requests. Please slow down.'),
})

/**
 * CSRF protection for cookie-based auth: state-changing requests must carry the
 * X-Requested-With header. Browsers won't let another site add custom headers
 * to a cross-origin request unless our CORS policy allows that site.
 */
export function requireAjaxHeader(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next()
  if (req.get('X-Requested-With') !== 'XMLHttpRequest') {
    throw forbidden('Missing X-Requested-With header.', 'CSRF_CHECK_FAILED')
  }
  next()
}
