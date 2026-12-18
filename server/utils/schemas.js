// Reusable zod building blocks for request validation
import { z } from 'zod'

export const uuid = z.uuid({ message: 'must be a valid id' })
export const optionalUuid = z.union([uuid, z.literal(''), z.null()]).optional().transform((v) => v || null)
export const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'must be a date (YYYY-MM-DD)')
export const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'must be a time (HH:MM)')
export const email = z.string().trim().toLowerCase().max(254).pipe(z.email({ message: 'must be a valid email address' }))
export const password = z
  .string()
  .min(8, 'must be at least 8 characters')
  .max(128, 'must be at most 128 characters')
  .refine((p) => /[A-Za-z]/.test(p) && /\d/.test(p), 'must contain a letter and a number')
export const text = (max) => z.string().trim().max(max)
export const idParams = z.object({ id: uuid })
