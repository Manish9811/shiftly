// ---------------------------------------------------------------------------
// All API routes, mounted under /api
// Everything except /health and /auth requires a signed-in user (requireAuth),
// and every controller only reads/writes rows of that user's company.
// ---------------------------------------------------------------------------
import { Router } from 'express'
import { requireAuth } from '../middleware/auth.js'
import { checkDatabase } from '../config/database.js'
import authRoutes from './authRoutes.js'
import employeeRoutes from './employeeRoutes.js'
import { locationRouter, roleRouter, teamRouter } from './organizationRoutes.js'
import { attendanceRouter, shiftRouter, timeClockRouter, timesheetRouter } from './scheduleRoutes.js'
import { leaveRouter, postRouter, taskRouter } from './teamworkRoutes.js'
import { companyRouter, dashboardRouter, demoRouter, notificationRouter, reportRouter, settingsRouter } from './adminRoutes.js'

const router = Router()

// Health check for uptime monitors and deploy platforms
router.get('/health', async (req, res) => {
  try {
    await checkDatabase()
    res.json({ success: true, data: { status: 'ok', database: 'connected', time: new Date().toISOString() } })
  } catch {
    res.status(503).json({ success: false, error: { message: 'Database unavailable', code: 'DB_UNAVAILABLE' } })
  }
})

router.use('/auth', authRoutes)

// ---- Everything below needs a valid login cookie
router.use(requireAuth)
router.use('/companies', companyRouter)
router.use('/settings', settingsRouter)
router.use('/employees', employeeRoutes)
router.use('/locations', locationRouter)
router.use('/teams', teamRouter)
router.use('/roles', roleRouter)
router.use('/shifts', shiftRouter)
router.use('/timesheets', timesheetRouter)
router.use('/time-clock', timeClockRouter)
router.use('/attendance', attendanceRouter)
router.use('/leave', leaveRouter)
router.use('/tasks', taskRouter)
router.use('/posts', postRouter)
router.use('/notifications', notificationRouter)
router.use('/dashboard', dashboardRouter)
router.use('/reports', reportRouter)
router.use('/demo', demoRouter)

export default router
