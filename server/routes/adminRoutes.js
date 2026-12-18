// /api/notifications, /api/settings, /api/companies, /api/dashboard, /api/reports, /api/demo
import { Router } from 'express'
import { z } from 'zod'
import * as notifications from '../controllers/notificationController.js'
import * as settings from '../controllers/settingsController.js'
import * as companies from '../controllers/companyController.js'
import * as dashboard from '../controllers/dashboardController.js'
import * as reports from '../controllers/reportController.js'
import * as demo from '../controllers/demoController.js'
import { requireAccessLevel, requirePermission } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'
import { isoDate, text, uuid } from '../utils/schemas.js'
import { ACCESS_LEVELS, PERMISSION_KEYS } from '../utils/permissions.js'
import { isValidTimeZone } from '../utils/time.js'

const manageSettings = requirePermission('manageSettings')

const organizationBody = z
  .object({
    name: text(120).min(1, 'Organization name is required.'),
    industry: z.enum(['Hospitality', 'Retail', 'Healthcare', 'Logistics', 'Other']),
    timezone: z.string().max(64).refine(isValidTimeZone, 'must be a valid time zone'),
    weekStart: z.enum(['Monday']),
    currency: z.enum(['USD']),
  })
  .partial()

const levelPermissions = z.object(Object.fromEntries(PERMISSION_KEYS.map((k) => [k, z.boolean().optional()])))
const permissionsBody = z.object(Object.fromEntries(ACCESS_LEVELS.map((l) => [l, levelPermissions.optional()])))
const entitlement = z.union([z.number().int().min(0).max(365), z.null()]).optional()
const notificationBody = z.object(Object.fromEntries(Object.keys(settings.DEFAULT_NOTIFICATION_PREFS).map((k) => [k, z.boolean().optional()])))

export const notificationRouter = Router()
notificationRouter.get('/', validate({ query: z.object({ limit: z.coerce.number().int().min(1).max(100).optional() }) }), notifications.list)
notificationRouter.post('/read-all', notifications.markAllRead)

export const settingsRouter = Router()
settingsRouter.get('/', settings.get)
settingsRouter.patch('/organization', manageSettings, validate({ body: organizationBody }), settings.updateOrganization)
settingsRouter.patch('/permissions', manageSettings, validate({ body: permissionsBody }), settings.updatePermissions)
settingsRouter.patch('/leave-entitlements', manageSettings, validate({ body: z.object({ Annual: entitlement, Sick: entitlement, Personal: entitlement, Unpaid: entitlement }) }), settings.updateLeaveEntitlements)
settingsRouter.patch('/notifications', validate({ body: notificationBody }), settings.updateNotifications)

export const companyRouter = Router()
companyRouter.get('/current', companies.current)
companyRouter.patch('/current', manageSettings, validate({ body: organizationBody }), settings.updateOrganization)

export const dashboardRouter = Router()
dashboardRouter.get('/', dashboard.summary)

export const reportRouter = Router()
reportRouter.get('/summary', requirePermission('viewReports'), validate({ query: z.object({ from: isoDate, to: isoDate, locationId: uuid.optional() }) }), reports.summary)

export const demoRouter = Router()
demoRouter.post('/reset', requireAccessLevel('ADMIN'), demo.reset)
