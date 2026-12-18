// ---------------------------------------------------------------------------
// Turns any thrown error into a consistent JSON response:
//   { success: false, error: { message, code, details? } }
// Stack traces and database internals are never sent in production.
// ---------------------------------------------------------------------------
import { ForeignKeyConstraintError, UniqueConstraintError, ValidationError, DatabaseError, ConnectionError } from 'sequelize'
import { config } from '../config/env.js'
import { AppError } from '../utils/AppError.js'

export function notFoundHandler(req, res) {
  res.status(404).json({ success: false, error: { message: `Route ${req.method} ${req.path} not found.`, code: 'ROUTE_NOT_FOUND' } })
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  let status = 500
  let body = { message: 'Something went wrong on our side. Please try again.', code: 'INTERNAL_ERROR' }

  if (err instanceof AppError) {
    status = err.status
    body = { message: err.message, code: err.code, details: err.details }
  } else if (err instanceof UniqueConstraintError) {
    status = 409
    body = { message: 'A record with these details already exists.', code: 'DUPLICATE', details: err.fields }
  } else if (err instanceof ForeignKeyConstraintError) {
    status = 409
    body = { message: 'This record is still linked to other records, or refers to one that doesn’t exist.', code: 'IN_USE' }
  } else if (err instanceof ValidationError) {
    status = 400
    body = { message: err.errors?.[0]?.message || 'Invalid data.', code: 'VALIDATION_ERROR' }
  } else if (err instanceof ConnectionError) {
    status = 503
    body = { message: 'The database is unavailable right now. Please try again shortly.', code: 'DB_UNAVAILABLE' }
  } else if (err instanceof DatabaseError && /invalid input syntax for type uuid/.test(err.message)) {
    status = 404
    body = { message: 'Record not found.', code: 'NOT_FOUND' }
  } else if (err.type === 'entity.parse.failed') {
    status = 400
    body = { message: 'The request body isn’t valid JSON.', code: 'INVALID_JSON' }
  } else if (err.type === 'entity.too.large') {
    status = 413
    body = { message: 'The request is too large.', code: 'PAYLOAD_TOO_LARGE' }
  }

  if (status >= 500) req.log?.error({ err }, 'Unhandled error')
  if (!config.isProduction && status >= 500) body.stack = err.stack

  res.status(status).json({ success: false, error: body })
}
