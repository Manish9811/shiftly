// Structured JSON logging with pino (pretty enough to read, easy for log tools to parse)
import pino from 'pino'

export const logger = pino({
  level: process.env.LOG_LEVEL || (process.env.NODE_ENV === 'production' ? 'info' : 'debug'),
  // Never write secrets to the logs
  redact: ['req.headers.cookie', 'req.headers.authorization', 'password', 'passwordHash', '*.password'],
  base: undefined,
})
