// An error with an HTTP status code. Throw it anywhere; the error handler turns it into JSON.
export class AppError extends Error {
  constructor(status, message, code = undefined, details = undefined) {
    super(message)
    this.status = status
    this.code = code
    this.details = details
  }
}

export const badRequest = (message, code, details) => new AppError(400, message, code || 'BAD_REQUEST', details)
export const unauthorized = (message = 'Please sign in to continue.', code = 'UNAUTHORIZED') => new AppError(401, message, code)
export const forbidden = (message = 'You don’t have permission to do that.', code = 'FORBIDDEN') => new AppError(403, message, code)
export const notFound = (what = 'Record') => new AppError(404, `${what} not found.`, 'NOT_FOUND')
export const conflict = (message, code = 'CONFLICT') => new AppError(409, message, code)
