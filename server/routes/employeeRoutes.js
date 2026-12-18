import { Router } from 'express'
import { z } from 'zod'
import * as employees from '../controllers/employeeController.js'
import { requirePermission } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'
import { emailLimiter } from '../middleware/security.js'
import { email, idParams, isoDate, optionalUuid, text, uuid } from '../utils/schemas.js'
import { listQuery } from '../utils/query.js'
import { ACCESS_LEVELS } from '../utils/permissions.js'
import { EMPLOYMENT_TYPES } from '../models/Employee.js'

const router = Router()
const manage = requirePermission('managePeople')

const employeeBody = z.object({
  firstName: text(80).min(1, 'First name is required.'),
  lastName: text(80).min(1, 'Last name is required.'),
  email,
  phone: text(40).optional(),
  roleId: uuid,
  locationId: uuid,
  teamId: optionalUuid,
  accessLevel: z.enum(ACCESS_LEVELS).optional(),
  employmentType: z.enum(EMPLOYMENT_TYPES).optional(),
  hourlyRate: z.coerce.number().min(0, 'must be 0 or more').max(10000),
  status: z.enum(['active', 'inactive']).optional(),
  startDate: z.union([isoDate, z.literal(''), z.null()]).optional().transform((v) => v || null),
  emergencyContact: text(200).optional(),
})

const listSchema = z.object({
  ...listQuery,
  locationId: uuid.optional(),
  roleId: uuid.optional(),
  teamId: uuid.optional(),
  status: z.enum(['active', 'inactive']).optional(),
  accessLevel: z.enum(ACCESS_LEVELS).optional(),
})

router.get('/', validate({ query: listSchema }), employees.list)
router.get('/:id', validate({ params: idParams }), employees.getOne)
router.post('/', manage, validate({ body: employeeBody }), employees.create)
// Permission is checked inside: managers edit anyone, people edit a few fields of their own profile
router.patch('/:id', validate({ params: idParams, body: employeeBody.partial() }), employees.update)
router.delete('/:id', manage, validate({ params: idParams }), employees.remove)
router.post('/:id/invite', manage, emailLimiter, validate({ params: idParams }), employees.invite)

export default router
