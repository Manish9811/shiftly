// ---------------------------------------------------------------------------
// Authentication & authorization middleware
// ---------------------------------------------------------------------------
// requireAuth      → reads the JWT cookie, loads the user, employee and company
//                    and puts them on req.auth. Rejects anything invalid.
// requirePermission→ checks the company's permission matrix for the user's level
// requireAccessLevel → e.g. requireAccessLevel('ADMIN') for admin-only endpoints
// ---------------------------------------------------------------------------
import { config } from '../config/env.js'
import { Company, Employee, User } from '../models/index.js'
import { verifyAuthToken } from '../services/tokenService.js'
import { forbidden, unauthorized } from '../utils/AppError.js'
import { permissionsFor } from '../utils/permissions.js'

export async function requireAuth(req, res, next) {
  const token = req.cookies?.[config.cookie.name]
  if (!token) throw unauthorized()

  let payload
  try {
    payload = verifyAuthToken(token)
  } catch {
    throw unauthorized('Your session has expired. Please sign in again.', 'SESSION_EXPIRED')
  }

  const user = await User.findByPk(payload.sub, {
    include: [
      { model: Employee, as: 'employee' },
      { model: Company },
    ],
  })
  // Token must match the current user, company and token version (password changes revoke old tokens)
  if (!user || user.companyId !== payload.cid || user.tokenVersion !== payload.tv) {
    throw unauthorized('Your session has expired. Please sign in again.', 'SESSION_EXPIRED')
  }
  if (!user.isVerified) throw forbidden('Please verify your email first.', 'EMAIL_NOT_VERIFIED')
  if (!user.employee || user.employee.status !== 'active') {
    throw forbidden('Your account has been deactivated. Contact your manager.', 'ACCOUNT_DISABLED')
  }

  const permissions = permissionsFor(user.Company, user.employee.accessLevel)
  req.auth = {
    user,
    employee: user.employee,
    company: user.Company,
    companyId: user.companyId,
    accessLevel: user.employee.accessLevel,
    permissions,
    can: (permission) => Boolean(permissions[permission]),
  }
  next()
}

export function requirePermission(permission) {
  return (req, res, next) => {
    if (!req.auth?.can(permission)) throw forbidden()
    next()
  }
}

export function requireAccessLevel(...levels) {
  return (req, res, next) => {
    if (!levels.includes(req.auth?.accessLevel)) throw forbidden()
    next()
  }
}
