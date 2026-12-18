// Validates req.body / req.query with a zod schema and replaces it with the cleaned value.
// Usage: router.post('/', validate({ body: createShiftSchema }), controller.create)
import { badRequest } from '../utils/AppError.js'

export function validate({ body, query, params }) {
  return (req, res, next) => {
    const parts = { body, query, params }
    for (const [key, schema] of Object.entries(parts)) {
      if (!schema) continue
      const result = schema.safeParse(req[key] ?? {})
      if (!result.success) {
        const fields = {}
        for (const issue of result.error.issues) {
          const path = issue.path.join('.') || key
          if (!fields[path]) fields[path] = issue.message
        }
        const first = Object.entries(fields)[0]
        throw badRequest(first ? `${first[0]}: ${first[1]}` : 'Invalid request.', 'VALIDATION_ERROR', fields)
      }
      // Express 5 makes req.query a getter, so store cleaned values separately
      if (key === 'query') req.validatedQuery = result.data
      else req[key] = result.data
    }
    next()
  }
}
