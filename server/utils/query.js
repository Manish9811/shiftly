// ---------------------------------------------------------------------------
// Helpers shared by controllers: pagination, sorting and company-scoped lookups
// ---------------------------------------------------------------------------
import { z } from 'zod'
import { badRequest, notFound } from './AppError.js'

/** Common query params: ?page=1&limit=50&sort=-date */
export const listQuery = {
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(500).optional(),
  sort: z.string().max(40).optional(),
  search: z.string().trim().max(100).optional(),
}

/** Returns Sequelize { limit, offset } plus the meta to send back */
export function paginate(query, defaultLimit = 100) {
  const page = query.page || 1
  const limit = query.limit || defaultLimit
  return { page, limit, offset: (page - 1) * limit }
}

export function paginationMeta({ page, limit }, total) {
  return { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) }
}

/**
 * "?sort=-date,start" → [['date','DESC'],['start','ASC']], allowing only known fields
 * so users can't sort by private columns.
 */
export function parseSort(sort, allowed, fallback) {
  if (!sort) return fallback
  const order = []
  for (const part of sort.split(',')) {
    const desc = part.startsWith('-')
    const field = desc ? part.slice(1) : part
    if (!allowed.includes(field)) throw badRequest(`Can’t sort by "${field}".`)
    order.push([field, desc ? 'DESC' : 'ASC'])
  }
  return order
}

/** Find a record by id inside the signed-in user's company, or throw 404 */
export async function findInCompany(Model, id, companyId, label, options = {}) {
  const record = await Model.findOne({ where: { id, companyId }, ...options })
  if (!record) throw notFound(label)
  return record
}

/**
 * Make sure ids sent by the browser (locationId, employeeId…) belong to the same
 * company. Never trust ids from the client without this check.
 */
export async function assertInCompany(Model, id, companyId, label) {
  if (id === null || id === undefined || id === '') return
  const count = await Model.count({ where: { id, companyId } })
  if (!count) throw badRequest(`${label} not found in your organization.`, 'INVALID_REFERENCE')
}

/** Standard success envelope */
export const ok = (res, data, meta, status = 200) => res.status(status).json({ success: true, data, ...(meta ? { meta } : {}) })
