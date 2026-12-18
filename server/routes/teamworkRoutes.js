// /api/leave, /api/tasks and /api/posts
import { Router } from 'express'
import { z } from 'zod'
import * as leave from '../controllers/leaveController.js'
import * as tasks from '../controllers/taskController.js'
import * as posts from '../controllers/postController.js'
import { requirePermission } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'
import { idParams, isoDate, optionalUuid, text, uuid } from '../utils/schemas.js'
import { listQuery } from '../utils/query.js'
import { LEAVE_TYPES } from '../utils/workforce.js'

const bool = z.enum(['true', 'false']).transform((v) => v === 'true')

// ---- Leave
export const leaveRouter = Router()
leaveRouter.get('/', validate({ query: z.object({ ...listQuery, status: z.enum(['pending', 'approved', 'declined', 'cancelled']).optional(), type: z.enum(LEAVE_TYPES).optional(), employeeId: uuid.optional(), from: isoDate.optional(), to: isoDate.optional() }) }), leave.list)
leaveRouter.get('/balances', validate({ query: z.object({ employeeId: uuid.optional() }) }), leave.balances)
leaveRouter.post('/', validate({ body: z.object({ type: z.enum(LEAVE_TYPES), startDate: isoDate, endDate: isoDate, reason: text(1000).min(1, 'Please add a short reason.') }) }), leave.create)
leaveRouter.post('/:id/cancel', validate({ params: idParams }), leave.cancel)
leaveRouter.post('/:id/review', requirePermission('approveLeave'), validate({ params: idParams, body: z.object({ status: z.enum(['approved', 'declined']), note: text(1000).optional(), releaseShifts: z.boolean().optional() }) }), leave.review)

// ---- Tasks
const taskBody = z.object({
  title: text(200).min(3, 'Give the task a short title (3+ characters).'),
  description: text(5000).optional(),
  assigneeId: optionalUuid,
  locationId: optionalUuid,
  dueDate: isoDate,
  status: z.enum(['todo', 'in_progress', 'done']).optional(),
  priority: z.enum(['High', 'Medium', 'Low']).optional(),
})
export const taskRouter = Router()
taskRouter.get('/', validate({ query: z.object({ ...listQuery, status: z.enum(['todo', 'in_progress', 'done']).optional(), assigneeId: uuid.optional(), priority: z.enum(['High', 'Medium', 'Low']).optional(), locationId: uuid.optional(), mine: bool.optional() }) }), tasks.list)
taskRouter.post('/', validate({ body: taskBody }), tasks.create)
taskRouter.patch('/:id', validate({ params: idParams, body: taskBody.partial() }), tasks.update)
taskRouter.delete('/:id', validate({ params: idParams }), tasks.remove)

// ---- Newsfeed
const bodyText = z.object({ body: text(5000).min(1, 'Write something before posting.') })
export const postRouter = Router()
postRouter.get('/', validate({ query: z.object({ ...listQuery, locationId: uuid.optional() }) }), posts.list)
postRouter.post('/', validate({ body: bodyText.extend({ locationId: optionalUuid, pinned: z.boolean().optional() }) }), posts.create)
postRouter.delete('/:id', validate({ params: idParams }), posts.remove)
postRouter.patch('/:id/pin', validate({ params: idParams, body: z.object({ pinned: z.boolean() }) }), posts.pin)
postRouter.post('/:id/like', validate({ params: idParams }), posts.toggleLike)
postRouter.post('/:id/comments', validate({ params: idParams, body: bodyText }), posts.addComment)
postRouter.delete('/:id/comments/:commentId', validate({ params: z.object({ id: uuid, commentId: uuid }) }), posts.removeComment)
