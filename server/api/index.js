// ---------------------------------------------------------------------------
// Vercel entry point. Vercel runs the Express app as a serverless function,
// so there is no app.listen() here (server.js is used everywhere else).
// server/vercel.json sends every request to this file.
// ---------------------------------------------------------------------------
import { app } from '../app.js'

export default app
