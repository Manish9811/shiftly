// ---------------------------------------------------------------------------
// Express application: security headers, CORS, parsers, logging, routes, errors.
// (server.js starts it; tests could import it without opening a port.)
// ---------------------------------------------------------------------------
import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import cookieParser from 'cookie-parser'
import { pinoHttp } from 'pino-http'
import { config } from './config/env.js'
import { logger } from './utils/logger.js'
import { apiLimiter, requireAjaxHeader } from './middleware/security.js'
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js'
import routes from './routes/index.js'

export const app = express()

if (config.trustProxy) app.set('trust proxy', 1) // correct client IPs (rate limits) behind a proxy
app.disable('x-powered-by')

app.use(helmet())
app.use(
  cors({
    // Only the configured frontend(s) may call the API with cookies
    origin(origin, callback) {
      if (!origin || config.clientUrls.includes(origin)) return callback(null, true)
      return callback(null, false)
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'X-Requested-With'],
    maxAge: 600,
  })
)
app.use(express.json({ limit: '100kb' }))
app.use(cookieParser())
app.use(
  pinoHttp({
    logger,
    autoLogging: { ignore: (req) => req.url === '/api/health' },
    customLogLevel: (req, res, err) => (err || res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info'),
    serializers: {
      req: (req) => ({ method: req.method, url: req.url }),
      res: (res) => ({ statusCode: res.statusCode }),
    },
  })
)

app.get('/', (req, res) => res.json({ success: true, data: { name: 'Shiftly API', docs: 'See server/README.md' } }))
app.use('/api', apiLimiter, requireAjaxHeader, routes)

app.use(notFoundHandler)
app.use(errorHandler)
