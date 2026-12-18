import { Router } from 'express'
import { z } from 'zod'
import * as auth from '../controllers/authController.js'
import { requireAuth } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'
import { authLimiter, emailLimiter } from '../middleware/security.js'
import { email, password, text } from '../utils/schemas.js'

const router = Router()

const registerSchema = z.object({
  name: text(160).min(2, 'Please enter your full name.'),
  email,
  password,
  companyName: text(120).min(2, 'Please enter your company name.'),
  timezone: z.string().max(64).optional(),
})
const loginSchema = z.object({ email, password: z.string().min(1, 'Password is required.').max(128) })
const verifySchema = z.object({ email, code: z.string().regex(/^\d{6}$/, 'must be 6 digits') })
const emailOnly = z.object({ email })
const tokenAndPassword = z.object({ token: z.string().min(20).max(200), password })
const changePasswordSchema = z.object({ currentPassword: z.string().min(1).max(128), newPassword: password })

router.post('/register', authLimiter, emailLimiter, validate({ body: registerSchema }), auth.register)
router.post('/verify-email', authLimiter, validate({ body: verifySchema }), auth.verifyEmail)
router.post('/resend-otp', emailLimiter, validate({ body: emailOnly }), auth.resendOtp)
router.post('/login', authLimiter, validate({ body: loginSchema }), auth.login)
router.post('/logout', auth.logout)
router.get('/me', requireAuth, auth.me)
router.post('/forgot-password', emailLimiter, validate({ body: emailOnly }), auth.forgotPassword)
router.post('/reset-password', authLimiter, validate({ body: tokenAndPassword }), auth.resetPassword)
router.post('/accept-invite', authLimiter, validate({ body: tokenAndPassword }), auth.acceptInvite)
router.post('/change-password', authLimiter, requireAuth, validate({ body: changePasswordSchema }), auth.changePassword)

export default router
