// ---------------------------------------------------------------------------
// Email delivery with Nodemailer
// ---------------------------------------------------------------------------
// When EMAIL_* variables are empty the app keeps running, but every attempt to
// send returns { sent: false, error } so the API can say so honestly. Nothing
// ever claims an email was delivered when it wasn't.
// ---------------------------------------------------------------------------
import nodemailer from 'nodemailer'
import { config, primaryClientUrl } from '../config/env.js'
import { logger } from '../utils/logger.js'

export const EMAIL_NOT_CONFIGURED =
  'Email delivery isn’t configured on the server yet (EMAIL_HOST, EMAIL_PORT, EMAIL_USER, EMAIL_PASSWORD and EMAIL_FROM are empty).'

export function isEmailConfigured() {
  const { host, port, user, password, from } = config.email
  return Boolean(host && port && user && password && from)
}

let transporter = null
function getTransporter() {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: config.email.host,
      port: config.email.port,
      secure: config.email.port === 465, // 465 = implicit TLS; 587 upgrades with STARTTLS
      auth: { user: config.email.user, pass: config.email.password },
    })
  }
  return transporter
}

/**
 * Send an email. Returns { sent: true } or { sent: false, error }.
 * `devSecret` (a code or link) is printed to the server console ONLY in
 * development when email isn't configured, so you can finish flows locally.
 */
async function send({ to, subject, text, html, devSecret }) {
  if (!isEmailConfigured()) {
    if (!config.isProduction && devSecret) {
      logger.warn({ to, subject, devSecret }, 'Email not configured — development only: use this value instead of the email')
    }
    return { sent: false, error: EMAIL_NOT_CONFIGURED }
  }
  try {
    await getTransporter().sendMail({ from: config.email.from, to, subject, text, html })
    return { sent: true }
  } catch (error) {
    logger.error({ err: error, to, subject }, 'Email delivery failed')
    return { sent: false, error: 'We couldn’t send the email. Please try again in a moment.' }
  }
}

const layout = (title, body) => `
  <div style="font-family:system-ui,-apple-system,Segoe UI,sans-serif;max-width:480px;margin:auto;padding:24px;color:#0f172a">
    <h2 style="color:#1d4ed8;margin:0 0 16px">Shiftly</h2>
    <h3 style="margin:0 0 12px">${title}</h3>
    ${body}
    <p style="color:#64748b;font-size:12px;margin-top:32px">If you didn’t expect this email you can ignore it.</p>
  </div>`

const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

export function sendVerificationCode({ to, name, code }) {
  return send({
    to,
    subject: `Your Shiftly verification code: ${code}`,
    text: `Hi ${name},\n\nYour Shiftly verification code is ${code}. It expires in 10 minutes.`,
    html: layout('Verify your email', `<p>Hi ${escapeHtml(name)},</p><p>Your verification code is:</p><p style="font-size:28px;font-weight:700;letter-spacing:6px">${code}</p><p>It expires in 10 minutes.</p>`),
    devSecret: `verification code ${code}`,
  })
}

export function sendPasswordReset({ to, name, token }) {
  const link = `${primaryClientUrl}/reset-password?token=${encodeURIComponent(token)}`
  return send({
    to,
    subject: 'Reset your Shiftly password',
    text: `Hi ${name},\n\nReset your password using this link (valid for 1 hour):\n${link}`,
    html: layout('Reset your password', `<p>Hi ${escapeHtml(name)},</p><p><a href="${link}" style="display:inline-block;background:#2563eb;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none">Choose a new password</a></p><p>This link is valid for 1 hour.</p>`),
    devSecret: link,
  })
}

export function sendInvitation({ to, name, companyName, inviterName, token }) {
  const link = `${primaryClientUrl}/accept-invite?token=${encodeURIComponent(token)}`
  return send({
    to,
    subject: `${inviterName} invited you to ${companyName} on Shiftly`,
    text: `Hi ${name},\n\n${inviterName} invited you to join ${companyName} on Shiftly. Set your password here (valid for 7 days):\n${link}`,
    html: layout(`Join ${escapeHtml(companyName)}`, `<p>Hi ${escapeHtml(name)},</p><p>${escapeHtml(inviterName)} invited you to see your shifts, clock in and request leave on Shiftly.</p><p><a href="${link}" style="display:inline-block;background:#2563eb;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none">Accept invitation</a></p><p>This link is valid for 7 days.</p>`),
    devSecret: link,
  })
}

/** General notification (e.g. leave approved). Failures are logged, never thrown. */
export function sendNotification({ to, subject, message }) {
  return send({ to, subject, text: message, html: layout(escapeHtml(subject), `<p>${escapeHtml(message)}</p>`) })
}
