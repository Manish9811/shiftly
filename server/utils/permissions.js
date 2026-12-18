// ---------------------------------------------------------------------------
// Access levels and the permission matrix
// ---------------------------------------------------------------------------
// Each employee has an access level (ADMIN, MANAGER or EMPLOYEE). Each company
// stores a matrix saying which capabilities each level has; admins can change
// it in Settings → Permissions. Every protected endpoint checks this matrix.
// ---------------------------------------------------------------------------
export const ACCESS_LEVELS = ['ADMIN', 'MANAGER', 'EMPLOYEE']

export const PERMISSION_KEYS = ['editSchedule', 'approveTimesheets', 'approveLeave', 'managePeople', 'viewReports', 'manageSettings']

export const DEFAULT_PERMISSIONS = {
  ADMIN: { editSchedule: true, approveTimesheets: true, approveLeave: true, managePeople: true, viewReports: true, manageSettings: true },
  MANAGER: { editSchedule: true, approveTimesheets: true, approveLeave: true, managePeople: true, viewReports: true, manageSettings: false },
  EMPLOYEE: { editSchedule: false, approveTimesheets: false, approveLeave: false, managePeople: false, viewReports: false, manageSettings: false },
}

/** Fill any gaps with defaults and make sure admins can never lock themselves out */
export function normalizePermissions(stored = {}) {
  const result = {}
  for (const level of ACCESS_LEVELS) {
    result[level] = {}
    for (const key of PERMISSION_KEYS) {
      const value = stored[level]?.[key]
      result[level][key] = typeof value === 'boolean' ? value : DEFAULT_PERMISSIONS[level][key]
    }
  }
  result.ADMIN.manageSettings = true
  return result
}

export function permissionsFor(company, accessLevel) {
  return normalizePermissions(company.permissions)[accessLevel] || DEFAULT_PERMISSIONS.EMPLOYEE
}
