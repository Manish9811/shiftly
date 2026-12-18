// ---------------------------------------------------------------------------
// Authentication: register (creates a company), verify email, login, logout,
// current user, password reset, invitations and password change.
// ---------------------------------------------------------------------------
import bcrypt from 'bcrypt'
import { UniqueConstraintError } from 'sequelize'
import { sequelize, Company, Employee, User } from '../models/index.js'
import { config } from '../config/env.js'
import { AppError, badRequest, conflict, forbidden } from '../utils/AppError.js'
import { ok } from '../utils/query.js'
import { DEFAULT_PERMISSIONS, normalizePermissions } from '../utils/permissions.js'
import { DEFAULT_LEAVE_ENTITLEMENTS } from '../utils/workforce.js'
import { isValidTimeZone } from '../utils/time.js'
import { serializeCompany, serializeEmployee } from '../utils/serialize.js'
import { clearAuthCookie, generateCompanyCode, generateLinkToken, generateOtp, hashSecret, secretsMatch, setAuthCookie } from '../services/tokenService.js'
import { EMAIL_NOT_CONFIGURED, isEmailConfigured, sendPasswordReset, sendVerificationCode } from '../services/emailService.js'
import { logActivity } from '../services/activityService.js'

const BCRYPT_ROUNDS = 12
const OTP_TTL_MS = 10 * 60 * 1000
const OTP_RESEND_COOLDOWN_MS = 30 * 1000
const OTP_MAX_ATTEMPTS = 5
const RESET_TTL_MS = 60 * 60 * 1000
// Used so a login for an unknown email takes as long as a real one (no account probing by timing)
const DUMMY_HASH = bcrypt.hashSync('timing-safe-dummy-password', 10)

const devEmailHint = 'In development the code/link is printed in the server console.'

/** Everything the frontend needs about the signed-in user */
export function buildMePayload(user, employee, company) {
  const permissions = normalizePermissions(company.permissions)
  return {
    user: { id: user.id, email: user.email, isVerified: user.isVerified },
    employee: serializeEmployee(employee, { full: true }),
    company: serializeCompany(company),
    accessLevel: employee.accessLevel,
    permissions: permissions[employee.accessLevel],
  }
}

async function loadUserWithEverything(where, scope = 'defaultScope') {
  return User.scope(scope).findOne({ where, include: [{ model: Employee, as: 'employee' }, { model: Company }] })
}

/** Creates a fresh OTP on the user (inside the given transaction) and returns the plain code */
async function issueOtp(user, transaction) {
  const code = generateOtp()
  await user.update({ otpHash: hashSecret(code), otpExpiresAt: new Date(Date.now() + OTP_TTL_MS), otpAttempts: 0, otpLastSentAt: new Date() }, { transaction })
  return code
}

// POST /api/auth/register — admin sign-up. Creates the company, the user and their employee record.
export async function register(req, res) {
  const { name, email, password, companyName, timezone } = req.body
  const [firstName, ...rest] = name.trim().split(/\s+/)

  const existing = await User.findOne({ where: { email } })
  if (existing) {
    if (!existing.isVerified) {
      throw conflict('An account with this email is waiting for verification. Enter the code we emailed or request a new one.', 'UNVERIFIED_EXISTS')
    }
    throw conflict('An account with this email already exists. Try signing in instead.', 'EMAIL_TAKEN')
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS)
  let user
  let code
  try {
    // All-or-nothing: a company is never left without its admin (and vice versa)
    await sequelize.transaction(async (transaction) => {
      let company
      for (let attempt = 0; attempt < 5 && !company; attempt++) {
        try {
          company = await Company.create(
            {
              code: generateCompanyCode(),
              name: companyName,
              timezone: timezone && isValidTimeZone(timezone) ? timezone : 'UTC',
              permissions: DEFAULT_PERMISSIONS,
              leaveEntitlements: DEFAULT_LEAVE_ENTITLEMENTS,
            },
            { transaction }
          )
        } catch (error) {
          // Retry only on the (very unlikely) company-code collision
          if (!(error instanceof UniqueConstraintError) || !error.fields?.code) throw error
        }
      }
      user = await User.create({ companyId: company.id, email, passwordHash }, { transaction })
      await Employee.create(
        { companyId: company.id, userId: user.id, firstName, lastName: rest.join(' '), email, accessLevel: 'ADMIN', employmentType: 'Full-time', startDate: new Date().toISOString().slice(0, 10) },
        { transaction }
      )
      code = await issueOtp(user, transaction)
    })
  } catch (error) {
    // Two sign-ups with the same email at the same moment: the unique index rejects the second one
    if (error instanceof UniqueConstraintError) throw conflict('An account with this email already exists. Try signing in instead.', 'EMAIL_TAKEN')
    throw error
  }

  const delivery = await sendVerificationCode({ to: email, name: firstName, code })
  ok(res, { email, emailSent: delivery.sent, emailMessage: delivery.sent ? null : `${delivery.error} ${emailHint()}` }, undefined, 201)
}

const emailHint = () => (config.isProduction ? 'Ask the site administrator to configure email.' : devEmailHint)

// POST /api/auth/verify-email — check the 6-digit code, then sign the user in
export async function verifyEmail(req, res) {
  const { email, code } = req.body
  const user = await loadUserWithEverything({ email }, 'withSecrets')
  const invalid = () => badRequest('That code is incorrect. Check the code and try again.', 'INVALID_CODE')

  if (!user) throw invalid()
  if (user.isVerified) throw badRequest('This email is already verified. Please sign in.', 'ALREADY_VERIFIED')
  if (!user.otpHash || !user.otpExpiresAt || user.otpExpiresAt < new Date()) {
    throw badRequest('This code has expired. Request a new one.', 'CODE_EXPIRED')
  }
  if (user.otpAttempts >= OTP_MAX_ATTEMPTS) {
    throw badRequest('Too many incorrect attempts. Request a new code.', 'TOO_MANY_ATTEMPTS')
  }
  if (!secretsMatch(code, user.otpHash)) {
    await user.increment('otpAttempts')
    throw invalid()
  }

  await user.update({ isVerified: true, emailVerifiedAt: new Date(), otpHash: null, otpExpiresAt: null, otpAttempts: 0, lastLoginAt: new Date() })
  await logActivity({ companyId: user.companyId, actorId: user.employee.id, type: 'people', text: `${user.employee.firstName} ${user.employee.lastName} joined Shiftly`.trim() })
  setAuthCookie(res, user)
  ok(res, buildMePayload(user, user.employee, user.Company))
}

// POST /api/auth/resend-otp — new code (30 s cooldown). Same answer whether or not the email exists.
export async function resendOtp(req, res) {
  if (!isEmailConfigured() && config.isProduction) {
    throw new AppError(503, EMAIL_NOT_CONFIGURED, 'EMAIL_NOT_CONFIGURED')
  }
  const { email } = req.body
  const user = await User.findOne({ where: { email }, include: [{ model: Employee, as: 'employee' }] })
  if (!user || user.isVerified) return ok(res, { emailSent: isEmailConfigured(), emailMessage: isEmailConfigured() ? null : `${EMAIL_NOT_CONFIGURED} ${emailHint()}` })

  if (user.otpLastSentAt && Date.now() - user.otpLastSentAt.getTime() < OTP_RESEND_COOLDOWN_MS) {
    throw new AppError(429, 'Please wait 30 seconds before requesting another code.', 'COOLDOWN')
  }
  const code = await issueOtp(user)
  const delivery = await sendVerificationCode({ to: user.email, name: user.employee?.firstName || 'there', code })
  ok(res, { emailSent: delivery.sent, emailMessage: delivery.sent ? null : `${delivery.error} ${emailHint()}` })
}

// POST /api/auth/login
export async function login(req, res) {
  const { email, password } = req.body
  const user = await loadUserWithEverything({ email }, 'withSecrets')
  const passwordOk = await bcrypt.compare(password, user?.passwordHash || DUMMY_HASH)
  if (!user || !user.passwordHash || !passwordOk) {
    throw new AppError(401, 'Incorrect email or password. Please try again.', 'INVALID_CREDENTIALS')
  }
  if (!user.isVerified) throw forbidden('Please verify your email before signing in.', 'EMAIL_NOT_VERIFIED')
  if (!user.employee || user.employee.status !== 'active') throw forbidden('Your account has been deactivated. Contact your manager.', 'ACCOUNT_DISABLED')

  await user.update({ lastLoginAt: new Date() })
  setAuthCookie(res, user)
  ok(res, buildMePayload(user, user.employee, user.Company))
}

// POST /api/auth/logout
export function logout(req, res) {
  clearAuthCookie(res)
  ok(res, { loggedOut: true })
}

// GET /api/auth/me — restores the session after a page refresh
export function me(req, res) {
  const { user, employee, company } = req.auth
  ok(res, buildMePayload(user, employee, company))
}

// POST /api/auth/forgot-password — always the same answer so emails can't be probed
export async function forgotPassword(req, res) {
  if (!isEmailConfigured() && config.isProduction) {
    throw new AppError(503, `${EMAIL_NOT_CONFIGURED} Password reset emails can’t be sent.`, 'EMAIL_NOT_CONFIGURED')
  }
  const { email } = req.body
  const user = await User.findOne({ where: { email }, include: [{ model: Employee, as: 'employee' }] })
  let delivery = { sent: isEmailConfigured(), error: EMAIL_NOT_CONFIGURED }
  if (user) {
    const token = generateLinkToken()
    await user.update({ resetTokenHash: hashSecret(token), resetTokenExpiresAt: new Date(Date.now() + RESET_TTL_MS) })
    delivery = await sendPasswordReset({ to: user.email, name: user.employee?.firstName || 'there', token })
  }
  ok(res, {
    emailSent: delivery.sent,
    emailMessage: delivery.sent ? null : `${delivery.error} ${emailHint()}`,
  })
}

// POST /api/auth/reset-password — set a new password using the emailed token
export async function resetPassword(req, res) {
  const { token, password } = req.body
  const user = await User.scope('withSecrets').findOne({ where: { resetTokenHash: hashSecret(token) } })
  if (!user || !user.resetTokenExpiresAt || user.resetTokenExpiresAt < new Date()) {
    throw badRequest('This reset link is invalid or has expired. Request a new one.', 'INVALID_TOKEN')
  }
  await user.update({
    passwordHash: await bcrypt.hash(password, BCRYPT_ROUNDS),
    resetTokenHash: null,
    resetTokenExpiresAt: null,
    // The link proved they own the inbox, so the email counts as verified
    isVerified: true,
    emailVerifiedAt: user.emailVerifiedAt || new Date(),
    tokenVersion: user.tokenVersion + 1, // signs out every other session
  })
  clearAuthCookie(res)
  ok(res, { reset: true })
}

// POST /api/auth/accept-invite — invited employee chooses a password and is signed in
export async function acceptInvite(req, res) {
  const { token, password } = req.body
  const user = await User.scope('withSecrets').findOne({
    where: { inviteTokenHash: hashSecret(token) },
    include: [{ model: Employee, as: 'employee' }, { model: Company }],
  })
  if (!user || !user.inviteExpiresAt || user.inviteExpiresAt < new Date()) {
    throw badRequest('This invitation is invalid or has expired. Ask your manager to send a new one.', 'INVALID_TOKEN')
  }
  if (!user.employee || user.employee.status !== 'active') throw forbidden('This account has been deactivated.', 'ACCOUNT_DISABLED')
  await user.update({
    passwordHash: await bcrypt.hash(password, BCRYPT_ROUNDS),
    inviteTokenHash: null,
    inviteExpiresAt: null,
    isVerified: true,
    emailVerifiedAt: new Date(),
    lastLoginAt: new Date(),
    tokenVersion: user.tokenVersion + 1,
  })
  await logActivity({ companyId: user.companyId, actorId: user.employee.id, type: 'people', text: `${user.employee.firstName} ${user.employee.lastName} accepted their invitation` })
  setAuthCookie(res, user)
  ok(res, buildMePayload(user, user.employee, user.Company))
}

// POST /api/auth/change-password (signed in)
export async function changePassword(req, res) {
  const { currentPassword, newPassword } = req.body
  const user = await User.scope('withSecrets').findByPk(req.auth.user.id)
  if (req.auth.company.isDemo && user.email === 'demo@shiftly.app') {
    throw forbidden('The shared demo account’s password can’t be changed.', 'DEMO_ACCOUNT')
  }
  if (!user.passwordHash || !(await bcrypt.compare(currentPassword, user.passwordHash))) {
    throw badRequest('Your current password is incorrect.', 'INVALID_PASSWORD', { currentPassword: 'Your current password is incorrect.' })
  }
  await user.update({ passwordHash: await bcrypt.hash(newPassword, BCRYPT_ROUNDS), tokenVersion: user.tokenVersion + 1 })
  setAuthCookie(res, user) // keep this session, revoke the others
  ok(res, { changed: true })
}
