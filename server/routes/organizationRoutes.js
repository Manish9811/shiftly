// /api/locations, /api/teams and /api/roles
import { Router } from 'express'
import { z } from 'zod'
import * as locations from '../controllers/locationController.js'
import * as teams from '../controllers/teamController.js'
import * as roles from '../controllers/roleController.js'
import { requirePermission } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'
import { idParams, text, uuid } from '../utils/schemas.js'
import { listQuery } from '../utils/query.js'
import { TEAM_COLORS } from '../models/Team.js'
import { isValidTimeZone } from '../utils/time.js'

const manage = requirePermission('managePeople')

const locationBody = z.object({
  name: text(120).min(1, 'Location name is required.'),
  address: text(255).min(1, 'Address is required.'),
  phone: text(40).optional(),
  timezone: z.string().max(64).refine(isValidTimeZone, 'must be a valid time zone').optional(),
})
const teamBody = z.object({
  name: text(120).min(1, 'Team name is required.'),
  locationId: uuid,
  color: z.enum(TEAM_COLORS).optional(),
})
const roleBody = z.object({
  name: text(120).min(1, 'Role name is required.'),
  hourlyRate: z.coerce.number().min(0, 'must be 0 or more').max(10000),
})

export const locationRouter = Router()
locationRouter.get('/', validate({ query: z.object(listQuery) }), locations.list)
locationRouter.get('/:id', validate({ params: idParams }), locations.getOne)
locationRouter.post('/', manage, validate({ body: locationBody }), locations.create)
locationRouter.patch('/:id', manage, validate({ params: idParams, body: locationBody.partial() }), locations.update)
locationRouter.delete('/:id', manage, validate({ params: idParams }), locations.remove)

export const teamRouter = Router()
teamRouter.get('/', validate({ query: z.object({ locationId: uuid.optional() }) }), teams.list)
teamRouter.post('/', manage, validate({ body: teamBody }), teams.create)
teamRouter.patch('/:id', manage, validate({ params: idParams, body: teamBody.partial() }), teams.update)
teamRouter.delete('/:id', manage, validate({ params: idParams }), teams.remove)

export const roleRouter = Router()
roleRouter.get('/', roles.list)
roleRouter.post('/', manage, validate({ body: roleBody }), roles.create)
roleRouter.patch('/:id', manage, validate({ params: idParams, body: roleBody.partial() }), roles.update)
roleRouter.delete('/:id', manage, validate({ params: idParams }), roles.remove)
