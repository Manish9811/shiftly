// ---------------------------------------------------------------------------
// Settings: organization details, permission matrix, leave allowances and the
// signed-in user's notification preferences.
// ---------------------------------------------------------------------------
import { ok } from '../utils/query.js'
import { normalizePermissions } from '../utils/permissions.js'
import { DEFAULT_LEAVE_ENTITLEMENTS } from '../utils/workforce.js'
import { serializeCompany } from '../utils/serialize.js'
import { logActivity } from '../services/activityService.js'

export const DEFAULT_NOTIFICATION_PREFS = { shiftReminders: true, scheduleChanges: true, leaveUpdates: true, timesheetApprovals: true, newsfeedPosts: false, weeklySummary: true }

function buildSettings(company, user) {
  return {
    organization: serializeCompany(company),
    permissions: normalizePermissions(company.permissions),
    leaveEntitlements: { ...DEFAULT_LEAVE_ENTITLEMENTS, ...(company.leaveEntitlements || {}) },
    notifications: { ...DEFAULT_NOTIFICATION_PREFS, ...(user.notificationPrefs || {}) },
  }
}

// GET /api/settings
export function get(req, res) {
  ok(res, buildSettings(req.auth.company, req.auth.user))
}

// PATCH /api/settings/organization (manageSettings) — also available as PATCH /api/companies/current
export async function updateOrganization(req, res) {
  const { company, employee: me } = req.auth
  await company.update(req.body)
  await logActivity({ companyId: company.id, actorId: me.id, type: 'settings', text: `${me.firstName} updated organization settings` })
  ok(res, buildSettings(company, req.auth.user))
}

// PATCH /api/settings/permissions (manageSettings) — body: { ADMIN: {...}, MANAGER: {...}, EMPLOYEE: {...} }
export async function updatePermissions(req, res) {
  const { company, employee: me } = req.auth
  const current = normalizePermissions(company.permissions)
  const merged = {}
  for (const level of Object.keys(current)) merged[level] = { ...current[level], ...(req.body[level] || {}) }
  await company.update({ permissions: normalizePermissions(merged) })
  await logActivity({ companyId: company.id, actorId: me.id, type: 'settings', text: `${me.firstName} changed access level permissions` })
  ok(res, buildSettings(company, req.auth.user))
}

// PATCH /api/settings/leave-entitlements (manageSettings)
export async function updateLeaveEntitlements(req, res) {
  const { company } = req.auth
  await company.update({ leaveEntitlements: { ...DEFAULT_LEAVE_ENTITLEMENTS, ...(company.leaveEntitlements || {}), ...req.body } })
  ok(res, buildSettings(company, req.auth.user))
}

// PATCH /api/settings/notifications — your own preferences
export async function updateNotifications(req, res) {
  const { user, company } = req.auth
  await user.update({ notificationPrefs: { ...DEFAULT_NOTIFICATION_PREFS, ...(user.notificationPrefs || {}), ...req.body } })
  ok(res, buildSettings(company, user))
}
