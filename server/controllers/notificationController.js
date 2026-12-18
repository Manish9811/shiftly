// In-app notifications = the company's latest activity, with an unread count per user
import { Op } from 'sequelize'
import { Activity } from '../models/index.js'
import { ok } from '../utils/query.js'
import { serializeActivity } from '../utils/serialize.js'

// GET /api/notifications?limit=30
export async function list(req, res) {
  const { companyId, user } = req.auth
  const limit = req.validatedQuery.limit || 30
  const seenAt = user.notificationsSeenAt
  const [rows, unread] = await Promise.all([
    Activity.findAll({ where: { companyId }, order: [['createdAt', 'DESC']], limit }),
    Activity.count({ where: { companyId, ...(seenAt && { createdAt: { [Op.gt]: seenAt } }) } }),
  ])
  ok(res, rows.map(serializeActivity), { unread, seenAt })
}

// POST /api/notifications/read-all
export async function markAllRead(req, res) {
  await req.auth.user.update({ notificationsSeenAt: new Date() })
  ok(res, { unread: 0, seenAt: req.auth.user.notificationsSeenAt })
}
