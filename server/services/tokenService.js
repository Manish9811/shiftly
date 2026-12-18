// ---------------------------------------------------------------------------
// Login tokens, auth cookies and one-time secrets (OTP codes, reset links)
// ---------------------------------------------------------------------------
import crypto from 'node:crypto'
import jwt from 'jsonwebtoken'
import { config } from '../config/env.js'

// ---- JWT stored in an HTTP-only cookie (JavaScript in the browser can't read it)
export function signAuthToken(user) {
  return jwt.sign({ sub: user.id, cid: user.companyId, tv: user.tokenVersion }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn,
    algorithm: 'HS256',
  })
}

export function verifyAuthToken(token) {
  return jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] })
}

function cookieOptions() {
  return {
    httpOnly: true,
    secure: config.cookie.secure,
    sameSite: config.cookie.sameSite,
    domain: config.cookie.domain,
    path: '/',
  }
}

export function setAuthCookie(res, user) {
  const token = signAuthToken(user)
  const decoded = jwt.decode(token)
  res.cookie(config.cookie.name, token, {
    ...cookieOptions(),
    maxAge: (decoded.exp - decoded.iat) * 1000,
  })
}

export function clearAuthCookie(res) {
  res.clearCookie(config.cookie.name, cookieOptions())
}

// ---- One-time secrets. Only a keyed hash is stored, never the code/token itself.
export function hashSecret(value) {
  return crypto.createHmac('sha256', config.jwtSecret).update(String(value)).digest('hex')
}

export function secretsMatch(value, storedHash) {
  if (!storedHash) return false
  const a = Buffer.from(hashSecret(value), 'hex')
  const b = Buffer.from(storedHash, 'hex')
  return a.length === b.length && crypto.timingSafeEqual(a, b)
}

/** Random 6-digit code for email verification */
export function generateOtp() {
  return String(crypto.randomInt(0, 1_000_000)).padStart(6, '0')
}

/** Random URL-safe token for password reset / invitation links */
export function generateLinkToken() {
  return crypto.randomBytes(32).toString('base64url')
}

/** Public company identifier, e.g. "SHF-7K3P9Q" (no look-alike characters) */
export function generateCompanyCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let code = ''
  for (let i = 0; i < 6; i++) code += alphabet[crypto.randomInt(0, alphabet.length)]
  return `SHF-${code}`
}
